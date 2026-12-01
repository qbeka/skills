# Evidence

Measured on 2026-12-01 with `scripts/band_check.py` (defaults: FAIL above
0.5% banded or blockiness 1.4). macOS, Chrome stable, Playwright Chromium /
Firefox / WebKit builds, ffmpeg with libx264, libx265, SVT-AV1 4.2, libvpx.
Headless browser builds can differ from shipping browsers on a GPU, so treat
the browser rows as "check it", not "never check it".

## Browsers (1920x1080, DPR 1)

Gradient: `#0a0a14 → #2a1f5c 60% → #5b3fd1`, top to bottom. Blobs: three
`filter: blur(140px)` circles on `#0a0a14`.

| Variant | Chromium | Firefox | WebKit |
|---|---|---|---|
| Plain CSS `linear-gradient` | PASS (dithered by the browser) | **FAIL** 60% | PASS |
| `smooth-gradient.js` canvas | PASS | PASS | PASS |
| Blurred blobs | **FAIL** 16% | **FAIL** 14% | **FAIL** 16% |
| Blurred blobs + `grain.css` | PASS | PASS | PASS |
| CSS + `grain.css` | PASS | PASS | PASS |

Painter radial, conic and a dark 2-stop linear: PASS at DPR 1 and 2.
Reference GLSL shader: FAIL with `uDither = 0`, PASS with 1.

`grain.css` shifts the average color by about 1.3 levels and adds grain with
a standard deviation of 0.85 levels.

False-positive check: github.com, stripe.com, linear.app, vercel.com
homepages all PASS.

## Video (1920x1080, 30 fps, moving radial glow on a dark background)

Source baked with triangular mono grain of +-A levels, cell size S px.

| Source | Encode | Size (3 s) | Result |
|---|---|---|---|
| no grain | x264 defaults (CRF 23) | 240 KB | FAIL 41-49% |
| A=1 | x264 defaults | 324 KB | FAIL 38-52% |
| A=1 | x264 CRF 14, tune grain, aq-mode 3 | 4.1 MB | FAIL 0.9% |
| A=1 | x265 10-bit CRF 16 | 172 KB | FAIL 3-5% |
| A=1 | AV1 10-bit CRF 24, film-grain 8 | 60 KB | PASS |
| A=2 | x264 CRF 18, aq-mode 3, deblock -2 | 1.5 MB | PASS |
| A=2 | x264 CRF 20, same | 940 KB | PASS, barely (0.38%) |
| A=2 | x265 10-bit CRF 18, tune grain | 960 KB | PASS |
| A=2 | AV1 CRF 30, film-grain 8 | 52 KB | PASS |
| A=2 | AV1 CRF 30, no film grain | 44 KB | FAIL 38% |
| A=2 | VP9 10-bit CRF 28 | 20 KB | FAIL 55% |
| A=2, static grain | x264 CRF 16 tuned | 3.0 MB | PASS |
| A=2, new grain every frame | x264 CRF 16 tuned | 5.1 MB | PASS |

Surviving a platform re-encode (tuned upload, then x264 CRF 23 as a
stand-in for YouTube/X):

| Grain | After re-encode |
|---|---|
| A=1..3, S=1 | FAIL 32-57% |
| A=2, S=2 | FAIL 17% |
| A=3, S=2 | FAIL 0.4% (borderline) |
| A=4, S=2 | PASS |

`encode.sh` on an already-banded, lossless 8-bit source:

| Command | Result |
|---|---|
| `--target web-h264` | FAIL |
| `--target web-h264 --grain 2` | PASS |
| `--target web-hevc --grain 2` | PASS |
| `--target web-av1` | FAIL |
| `--target web-av1 --grain 1` | PASS (52 KB) |
| `--target upload --grain 4 --grain-size 2`, then CRF 23 re-encode | PASS |
| `--target master --grain 2` | PASS |
| `--target gif --grain 2` | PASS |
