#!/usr/bin/env bash
# aamotion Pro Final Encoder & QA Runner (finish.sh)
# Usage: bash tools/finish.sh <project_dir> <output_name> [audio_file]
# Encodes 1080x1920 30fps H.264 High CRF 17 + -14 LUFS AAC 192k +faststart
# Automatically runs qa_check.py on the final MP4!
set -euo pipefail

P="${1:?Usage: bash tools/finish.sh <project_dir> <output_name> [audio_file]}"
NAME="${2:-aamotion-short}"
AUDIO="${3:-}"

if [ -z "$AUDIO" ]; then
  if [ -f "$P/work/mix.wav" ]; then
    AUDIO="$P/work/mix.wav"
  elif [ -f "$P/work/voice.wav" ]; then
    AUDIO="$P/work/voice.wav"
  fi
fi

mkdir -p "$P/out"
OUT_MP4="$P/out/${NAME}.mp4"

encode_one() {
  local frames_dir="$1"
  local target_mp4="$2"
  if [ -n "$AUDIO" ] && [ -f "$AUDIO" ]; then
    ffmpeg -y -framerate 30 -i "$frames_dir/f%05d.png" -i "$AUDIO" \
      -c:v libx264 -profile:v high -level 4.1 -pix_fmt yuv420p -crf 17 -preset medium \
      -af "loudnorm=I=-14:TP=-1.5:LRA=11" -c:a aac -b:a 192k -ar 44100 \
      -movflags +faststart -shortest "$target_mp4"
  else
    ffmpeg -y -framerate 30 -i "$frames_dir/f%05d.png" \
      -c:v libx264 -profile:v high -level 4.1 -pix_fmt yuv420p -crf 17 -preset medium \
      -movflags +faststart "$target_mp4"
  fi
  echo "[finish] Encoded -> $target_mp4"
}

encode_one "$P/work/frames" "$OUT_MP4"

# Also encode clean (no-subtitle) MP4 if work/frames_nosubs exists
if [ -d "$P/work/frames_nosubs" ] && ls "$P/work/frames_nosubs"/f*.png >/dev/null 2>&1; then
  encode_one "$P/work/frames_nosubs" "$P/out/${NAME}-clean.mp4"
fi

# Run Zero-Bug QA Gate on final MP4
if [ -f "$P/tools/qa_check.py" ]; then
  python3 "$P/tools/qa_check.py" "$P" --mp4 "$OUT_MP4"
fi
