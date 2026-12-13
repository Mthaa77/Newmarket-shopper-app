# Optional HyperFrames film

The 10-second silent composition uses screenshots of the production build. It opens on the 2D orientation view and dissolves into the same Court 2 to Food Lover’s Market trip in 3D. The last shot holds on the frontage stop. HyperFrames handles titles, timing and compositing. Three.js renders the application. Neither the reel nor its tooling loads in the app.

To reproduce, run npm ci and npm run build from the repository root with Node 24. Serve dist on port 8111, for example with python -m http.server 8111 --directory dist. In another shell, from reel/ run the following with Chromium and FFmpeg installed.

```sh
npm install --prefix . --no-save --package-lock=false hyperframes@0.10.40 gsap@3.15.1 playwright@1.62.1
CHROMIUM_PATH=/usr/bin/chromium HYPERFRAMES_BROWSER_PATH=/usr/bin/chromium bash render.sh
```

The capture script supplies deterministic timestamps to the app's animation callback at 24 fps. The interactive scene, projection and route come from the same source used on the preview. Browser and GPU differences may affect pixels. The MP4 goes to evidence/concourse.mp4 in the repo. Build again to include it in the isolated preview assets.
