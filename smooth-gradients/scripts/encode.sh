#!/usr/bin/env bash
# Encode a demo or render without crushing its gradients into bands.
#
#   encode.sh INPUT OUTPUT [--target T] [--grain N] [--grain-size PX] [--fps N]
#
# INPUT    a video, or an image sequence pattern like frames/%05d.png
# --target web-av1  AV1 10-bit + film-grain synthesis. Smallest by far.
#                   Chrome, Firefox, Edge; Safari only on AV1 hardware.
#          web-hevc HEVC 10-bit, tune grain. Safari and most Chrome.
#          web-h264 H.264 8-bit, tuned. Plays everywhere. (default)
#          upload   H.264 at near-master quality for YouTube, X, LinkedIn,
#                   which re-encode it. Pair with --grain 4 --grain-size 2.
#          master   ProRes 422 HQ 10-bit .mov for editing.
#          gif      GIF with a full-stats palette and error diffusion.
# --grain N         add static mono grain of +-N 8-bit levels before encoding.
#                   Use when the input is already banded (screen recordings,
#                   8-bit renders without dither). 2 for web, 4 for upload.
# --grain-size PX   grain cell size; 2 survives platform re-encodes better.
# --fps N           frame rate for image sequences (default 30).
#
# Always finish with:  python3 band_check.py OUTPUT
set -euo pipefail

usage() { sed -n '2,22p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }
[[ $# -lt 2 ]] && usage
IN=$1; OUT=$2; shift 2
TARGET=web-h264; GRAIN=0; GSIZE=1; FPS=30
while [[ $# -gt 0 ]]; do
  case $1 in
    --target) TARGET=$2; shift 2 ;;
    --grain) GRAIN=$2; shift 2 ;;
    --grain-size) GSIZE=$2; shift 2 ;;
    --fps) FPS=$2; shift 2 ;;
    *) usage ;;
  esac
done

INPUT=(-i "$IN")
[[ $IN == *%* ]] && INPUT=(-framerate "$FPS" -i "$IN")

read -r W H < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height \
  -of csv=p=0:s=x "$IN" | tr x ' ')
# yuv420p needs even dimensions
W=$(( W / 2 * 2 )); H=$(( H / 2 * 2 ))

# RGB -> YUV with the BT.709 matrix. ffmpeg's default is BT.601, which players
# then decode as 709: colors shift and dark gradients look washed out.
TO709="scale=${W}:${H}:out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int"
TO709+=",setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv"
TAGS=(-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv)

BASE="[0:v]null"; EXTRA=(); AUDIO=(-c:a aac -b:a 192k)
if [[ $GRAIN != 0 ]]; then
  TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
  PLATE=$TMP/grain.png
  python3 - "$PLATE" "$W" "$H" "$GRAIN" "$GSIZE" <<'PY'
import sys, numpy as np
from PIL import Image
out, w, h, amp, size = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4]), int(sys.argv[5])
rng = np.random.default_rng(7)
gh, gw = h // size + 1, w // size + 1
n = (rng.random((gh, gw)) - rng.random((gh, gw))) * amp  # triangular, zero mean
n = np.repeat(np.repeat(n, size, 0), size, 1)[:h, :w]
Image.fromarray(np.clip(np.round(128 + n), 0, 255).astype(np.uint8)).convert("RGB").save(out)
PY
  # grainmerge = A + B - 128: mean-preserving. Same plate every frame, so the
  # encoder spends bits once instead of chasing new noise each frame.
  EXTRA=(-loop 1 -i "$PLATE")
  BASE="[0:v]scale=${W}:${H},format=gbrp[a];[1:v]format=gbrp[b];[a][b]blend=all_mode=grainmerge:shortest=1"
fi
FILTER="${BASE},${TO709}"

# shellcheck disable=SC2054  # the commas belong to x264 option values
case $TARGET in
  web-av1)
    ENC=(-c:v libsvtav1 -preset 6 -crf 30 -pix_fmt yuv420p10le
         -svtav1-params film-grain=8:enable-variance-boost=1 -movflags +faststart) ;;
  web-hevc)
    ENC=(-c:v libx265 -preset slow -crf 18 -tune grain -pix_fmt yuv420p10le -tag:v hvc1
         -x265-params log-level=error -movflags +faststart) ;;
  web-h264)
    ENC=(-c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -profile:v high
         -x264-params aq-mode=3:aq-strength=1.0:deblock=-2,-2:psy-rd=1.0,0.25 -movflags +faststart) ;;
  upload)
    ENC=(-c:v libx264 -preset slow -crf 12 -pix_fmt yuv420p -profile:v high
         -x264-params aq-mode=3:aq-strength=1.0:deblock=-2,-2:psy-rd=1.0,0.25 -movflags +faststart) ;;
  master)
    ENC=(-c:v prores_ks -profile:v 3 -pix_fmt yuv422p10le -vendor apl0); AUDIO=(-c:a pcm_s16le) ;;
  gif)
    # GIF has 256 colors total. Palette from every frame, error-diffusion dither.
    ffmpeg -v error -y "${INPUT[@]}" ${EXTRA[@]+"${EXTRA[@]}"} -filter_complex \
      "${BASE},fps=${FPS},split[s0][s1];[s0]palettegen=stats_mode=full:max_colors=256[p];[s1][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle" \
      "$OUT"
    echo "wrote $OUT"; exit 0 ;;
  *) echo "unknown --target $TARGET"; exit 2 ;;
esac

ffmpeg -v error -y "${INPUT[@]}" ${EXTRA[@]+"${EXTRA[@]}"} -filter_complex "${FILTER}[v]" -map '[v]' \
  -map '0:a?' "${AUDIO[@]}" "${ENC[@]}" "${TAGS[@]}" "$OUT"
echo "wrote $OUT"
