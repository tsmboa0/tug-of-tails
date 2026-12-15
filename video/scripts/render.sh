#!/bin/zsh
# Low-memory render: the pictures in three chunks (resumable), the soundtrack on its own, then joined.
# Env: PART (chunk file prefix), VIDEO (joined pictures), FINAL (with sound), SKIP_AUDIO=1 to reuse out/audio.wav.
set -e
cd "$(dirname "$0")/.."
PART=${PART:-part}
VIDEO=${VIDEO:-out/tug-of-tails-demo.mp4}
FINAL=${FINAL:-out/tug-of-tails-demo-final.mp4}
FLAGS=(--concurrency 3 --offthreadvideo-cache-size-in-bytes 600000000 --timeout 90000 --log warn)
[ -d out/bundle ] || npx remotion bundle src/index.ts --out-dir out/bundle --log warn
for range in 0-2792 2793-5585 5586-8378; do
  part=out/$PART-$range.mp4
  if [ -f $part ]; then echo "have $part"; continue; fi
  echo "rendering frames $range"
  npx remotion render out/bundle Demo $part.tmp.mp4 --frames=$range --muted --crf 18 --color-space bt709 $FLAGS
  mv $part.tmp.mp4 $part
done
if [ "$SKIP_AUDIO" != 1 ]; then
  echo "rendering the soundtrack"
  npx remotion render out/bundle Demo out/audio.wav --codec=wav $FLAGS
fi
printf "file '$PART-0-2792.mp4'\nfile '$PART-2793-5585.mp4'\nfile '$PART-5586-8378.mp4'\n" > out/$PART-list.txt
ffmpeg -v error -y -f concat -safe 0 -i out/$PART-list.txt -c copy $VIDEO
VIDEO=$VIDEO node scripts/mux.mjs $FINAL
echo "ALL DONE"
