#!/bin/bash
set -eu
# Run in reel/ with a production build served at BASE (default http://localhost:8111).
# Set TOOLS to the directory containing installed HyperFrames and GSAP packages.
TOOLS=${TOOLS:-./node_modules}
cp "$TOOLS/gsap/dist/gsap.min.js" .
if [ "${REUSE_CAPTURE:-0}" != 1 ]; then
  node capture.cjs
  ffmpeg -loglevel error -y -framerate 24 -i frames/%03d.jpg -frames:v 211 \
    -vf 'tpad=stop_mode=clone:stop_duration=2,format=yuv420p' -vcodec libx264 -threads 4 -crf 15 walk.mp4
fi
"$TOOLS/.bin/hyperframes" lint .
"$TOOLS/.bin/hyperframes" render . --strict --workers 1 --fps 24 --crf 18 -o ../evidence/concourse.mp4
