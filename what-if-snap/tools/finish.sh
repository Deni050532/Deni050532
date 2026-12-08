#!/usr/bin/env bash
# Final master: one linear gain to -14 LUFS + -1 dBFS peak limiter, H.264 (CRF 19, peaks capped at 9 Mbps,
# keyframe every 2 s so phones and in-app players stream it without stalling) + AAC, QA.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="out/What_If_Thanos_Snapped_The_Other_Half.mp4"
FR=$(ls work/frames/*.jpg | wc -l)
DUR=$(python3 -c "print(f'{$FR/30:.4f}')")
I=$(ffmpeg -hide_banner -nostats -i work/mix.wav -af ebur128=framelog=quiet -f null - 2>&1 | awk '/I:/{v=$2} END{print v}')
GAIN=$(python3 -c "print(f'{-14-($I):.2f}')")
echo "mix integrated $I LUFS -> gain $GAIN dB"
ffmpeg -hide_banner -loglevel error -y -i work/mix.wav -t "$DUR" \
  -af "volume=${GAIN}dB,alimiter=limit=0.85:attack=2:release=60:level=false,afade=t=out:st=$(python3 -c "print($DUR-0.4)"):d=0.4" \
  -ar 48000 -c:a pcm_s16le work/master.wav
ffmpeg -hide_banner -loglevel error -y -framerate 30 -i work/frames/f%04d.jpg -i work/master.wav \
  -c:v libx264 -preset slow -crf 19 -maxrate 9M -bufsize 12M -g 60 -keyint_min 30 \
  -pix_fmt yuv420p -profile:v high -level 4.2 -r 30 \
  -c:a aac -b:a 192k -ar 48000 -frames:v "$FR" -t "$DUR" -movflags +faststart \
  -metadata title="What If Thanos Snapped The Other Half? (fan theory)" "$OUT"
echo "== probe"; ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration -show_entries format=duration,size -of compact "$OUT"
echo "== loudness"; ffmpeg -hide_banner -nostats -i "$OUT" -af ebur128=peak=true:framelog=quiet -f null - 2>&1 | grep -E "I:|Peak:|LRA:" | head -4
echo "== black frames (none expected)"; ffmpeg -hide_banner -nostats -i "$OUT" -vf blackdetect=d=0.05:pic_th=0.97:pix_th=0.08 -an -f null - 2>&1 | grep -o "black_start.*" || echo "no black segments"
echo "== frozen spans >=0.4s (none expected)"; ffmpeg -hide_banner -nostats -i "$OUT" -vf freezedetect=n=0.002:d=0.4 -an -f null - 2>&1 | grep -oE "freeze_(start|duration): [0-9.]+" || echo "no frozen spans"
mkdir -p work/qa && rm -f work/qa/*.jpg
for s in $(seq 0 2 74); do ffmpeg -hide_banner -loglevel error -y -ss $s -i "$OUT" -frames:v 1 -q:v 3 work/qa/f$(printf %04d $((s*30))).jpg; done
python3 tools/sheet.py work/qa out/qa_sheet.jpg 10
