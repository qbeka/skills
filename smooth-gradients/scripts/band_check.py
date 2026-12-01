#!/usr/bin/env python3
"""Find visible banding and block artifacts in a rendered image or video.

Usage:
  band_check.py IMAGE_OR_VIDEO [--frames N] [--min-band PX] [--heatmap OUT.png]
                               [--region x,y,w,h] [--json]

Checks what the viewer actually sees: a screenshot, an exported PNG, or frames
decoded from a final video file. Exit code 0 = PASS, 1 = FAIL, 2 = error.

Banding shows up as a staircase: three or more flat runs in a row, each one
or a few 8-bit levels apart, all stepping the same way. Dithered or
high-precision gradients have no long flat runs, so they pass. Flat UI areas
have no staircase, so they are ignored.
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image

VIDEO_EXT = {".mp4", ".mov", ".webm", ".mkv", ".m4v", ".gif", ".avi"}


def load_frames(path, n_frames):
    ext = os.path.splitext(path)[1].lower()
    if ext not in VIDEO_EXT:
        img = Image.open(path)
        if img.mode in ("I;16", "I;16B", "I"):
            arr = np.asarray(img).astype(np.float64)
            arr = np.round(arr / arr.max() * 255) if arr.max() > 255 else arr
            arr = np.stack([arr] * 3, axis=-1)
        else:
            arr = np.asarray(img.convert("RGB")).astype(np.float64)
        return [(path, arr.astype(np.int16))]

    dur = float(subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nw=1:nk=1", path],
        capture_output=True, text=True, check=True).stdout.strip() or 0)
    frames = []
    with tempfile.TemporaryDirectory() as tmp:
        for i in range(n_frames):
            t = dur * (i + 0.5) / n_frames
            out = os.path.join(tmp, f"f{i}.png")
            subprocess.run(
                ["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", path,
                 "-frames:v", "1", "-pix_fmt", "rgb24", out, "-y"],
                check=True)
            arr = np.asarray(Image.open(out).convert("RGB")).astype(np.int16)
            frames.append((f"{path}@{t:.2f}s", arr))
    return frames


def staircase_mask_1d(lines, min_band, max_step, min_steps):
    """lines: 2D int array, each row is one scan line (already summed over a
    few neighbouring lines, so random dither cannot form flat runs). Returns a
    bool mask of banded pixels and the widest interior band."""
    mask = np.zeros(lines.shape, dtype=bool)
    widest = 0
    for r in range(lines.shape[0]):
        v = lines[r]
        edges = np.flatnonzero(np.diff(v)) + 1
        starts = np.concatenate(([0], edges))
        ends = np.concatenate((edges, [len(v)]))
        lengths = ends - starts
        steps = np.diff(v[starts])
        n = len(starts)
        i = 0
        while i < n:
            if lengths[i] < min_band:
                i += 1
                continue
            j = i
            direction = 0
            while j + 1 < n and lengths[j + 1] >= min_band:
                s = steps[j]
                if not (1 <= abs(s) <= max_step):
                    break
                d = 1 if s > 0 else -1
                if direction and d != direction:
                    break
                direction = d
                j += 1
            if j - i + 1 >= min_steps:
                inner = lengths[i + 1:j]
                cap = int(np.median(inner))
                widest = max(widest, int(inner.max()))
                mask[r, starts[i + 1]:ends[j - 1]] = True
                # The outer runs may be a flat background; count only a band's worth.
                mask[r, max(starts[i], ends[i] - cap):ends[i]] = True
                mask[r, starts[j]:min(ends[j], starts[j] + cap)] = True
                i = j
            else:
                i += 1
    return mask, widest


def coherent_lines(ch, stride, k):
    """Sum each sampled scan line with its k-1 neighbours below it."""
    h = ch.shape[0]
    idx = np.arange(0, h - k + 1, stride)
    acc = np.zeros((len(idx), ch.shape[1]), dtype=np.int32)
    for o in range(k):
        acc += ch[idx + o]
    return idx, acc


def blockiness(gray):
    """Edge energy on the 8px codec grid vs at offset 4, in smooth areas, both
    directions. Offset 4 shares alignment with 2px and 4px grain, so grain
    alone scores ~1.0. Above ~1.4 means visible codec blocks. Only meaningful
    on frames at the encoded resolution."""
    if min(gray.shape) < 64:
        return 1.0
    on, off = [], []
    for g in (gray, gray.T):
        d = np.abs(np.diff(g, axis=1))
        smooth = d < 8
        cols = np.arange(d.shape[1])
        for want, bucket in ((7, on), (3, off)):
            sel = (cols % 8) == want
            bucket.append(d[:, sel][smooth[:, sel]])
    a, b = np.concatenate(on), np.concatenate(off)
    if a.size == 0 or b.size == 0:
        return 1.0
    if b.mean() < 0.05:  # perfectly flat image
        return 1.0 if a.mean() < 0.05 else float(a.mean() / 0.05)
    return float(a.mean() / b.mean())


def analyse(arr, args):
    if args.region:
        x, y, w, h = args.region
        arr = arr[y:y + h, x:x + w]
    h, w, _ = arr.shape
    stride = max(1, args.stride)
    mask = np.zeros((h, w), dtype=bool)
    widest = 0
    k = max(1, args.coherence)
    rows_hit = cols_hit = None
    for c in range(3):
        ch = arr[:, :, c].astype(np.int32)
        ridx, rows = coherent_lines(ch, stride, k)
        m, wd = staircase_mask_1d(rows, args.min_band, args.max_step * k, args.min_steps)
        mask[ridx] |= m
        widest = max(widest, wd)
        cidx, cols = coherent_lines(ch.T, stride, k)
        m, wd = staircase_mask_1d(cols, args.min_band, args.max_step * k, args.min_steps)
        mask[:, cidx] |= m.T
        widest = max(widest, wd)
        rows_hit, cols_hit = ridx, cidx
    sampled = np.zeros((h, w), dtype=bool)
    sampled[rows_hit] = True
    sampled[:, cols_hit] = True
    banded_pct = 100.0 * mask[sampled].mean()
    gray = (arr[:, :, 0] * 0.2126 + arr[:, :, 1] * 0.7152 + arr[:, :, 2] * 0.0722)
    block = blockiness(gray)
    return {
        "size": [w, h],
        "banded_pct": round(float(banded_pct), 2),
        "widest_band_px": widest,
        "blockiness": round(block, 2),
    }, mask, arr


def write_heatmap(arr, mask, out):
    gray = arr.mean(axis=2)
    base = np.stack([gray * 0.6] * 3, axis=-1)
    dil = mask.copy()
    for s in (1, 2):
        dil[s:] |= mask[:-s]
        dil[:, s:] |= mask[:, :-s]
    base[dil] = [255, 40, 40]
    Image.fromarray(base.clip(0, 255).astype(np.uint8)).save(out)


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("path")
    p.add_argument("--frames", type=int, default=6, help="frames to sample from a video")
    p.add_argument("--min-band", type=int, default=6,
                   help="flat run length (px) that counts as a band; use ~3x DPR")
    p.add_argument("--max-step", type=int, default=4, help="largest level jump inside a staircase")
    p.add_argument("--min-steps", type=int, default=3, help="bands in a row to call it a staircase")
    p.add_argument("--stride", type=int, default=3, help="scan every Nth row/column")
    p.add_argument("--coherence", type=int, default=4,
                   help="neighbouring lines a band must span (filters random dither)")
    p.add_argument("--max-banded", type=float, default=0.5, help="fail above this %% of sampled pixels")
    p.add_argument("--max-block", type=float, default=1.4, help="fail above this blockiness ratio")
    p.add_argument("--region", type=lambda s: [int(v) for v in s.split(",")],
                   help="x,y,w,h crop to check only the gradient area")
    p.add_argument("--heatmap", help="write a PNG with banded pixels in red (first failing frame)")
    p.add_argument("--json", action="store_true")
    args = p.parse_args()

    try:
        frames = load_frames(args.path, args.frames)
    except Exception as e:  # noqa: BLE001
        print(f"error: {e}", file=sys.stderr)
        sys.exit(2)

    results, failed, heat_done = [], False, False
    for name, arr in frames:
        r, mask, cropped = analyse(arr, args)
        r["frame"] = name
        r["pass"] = bool(r["banded_pct"] <= args.max_banded and r["blockiness"] <= args.max_block)
        failed |= not r["pass"]
        results.append(r)
        if args.heatmap and (not r["pass"] or len(frames) == 1) and not heat_done:
            write_heatmap(cropped, mask, args.heatmap)
            heat_done = True

    if args.json:
        print(json.dumps({"pass": not failed, "frames": results}, indent=2))
    else:
        for r in results:
            tag = "PASS" if r["pass"] else "FAIL"
            print(f"{tag}  {r['frame']}  banded={r['banded_pct']}%  "
                  f"widest_band={r['widest_band_px']}px  blockiness={r['blockiness']}")
        print("RESULT:", "FAIL" if failed else "PASS")
        if args.heatmap and heat_done:
            print("heatmap:", args.heatmap)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
