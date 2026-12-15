#!/bin/zsh
# Low-memory render: the pictures in three chunks (resumable), the soundtrack on its own, then joined.
set -e
cd "$(dirname "$0")/.."
FLAGS=(--concurrency 3 --offthreadvideo-cache-size-in-bytes 600000000 --timeout 90000 --log warn)
[ -d out/bundle ] || npx remotion bundle src/index.ts --out-dir out/bundle --log warn
for range in 0-2792 2793-5585 5586-8378; do
  part=out/part-$range.mp4
  if [ -f $part ]; then echo "have $part"; continue; fi
  echo "rendering frames $range"
  npx remotion render out/bundle Demo $part.tmp.mp4 --frames=$range --muted --crf 18 --color-space bt709 $FLAGS
  mv $part.tmp.mp4 $part
done
echo "rendering the soundtrack"
npx remotion render out/bundle Demo out/audio.wav --codec=wav $FLAGS
printf "file 'part-0-2792.mp4'\nfile 'part-2793-5585.mp4'\nfile 'part-5586-8378.mp4'\n" > out/parts.txt
ffmpeg -v error -y -f concat -safe 0 -i out/parts.txt -c copy out/tug-of-tails-demo.mp4
node scripts/mux.mjs out/tug-of-tails-demo-final.mp4
echo "ALL DONE"
