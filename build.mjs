import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const path of ['index.html', 'src', 'public']) {
  await cp(path, `dist/${path}`, { recursive: true });
}

const deploymentHost = process.env.VERCEL_ENV === 'production'
  ? process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
  : process.env.VERCEL_URL;
if (deploymentHost) {
  const html = await readFile('dist/index.html', 'utf8');
  const socialPath = '/public/brand/newmarket-shopper-poster.jpg';
  const imageUrl = new URL(socialPath, 'https://' + deploymentHost).href;
  await writeFile('dist/index.html', html.replace('content="' + socialPath + '"', 'content="' + imageUrl + '"'));
}

await import('./build-pwa.mjs');

// Keep the perspective preview self-contained, including its renderer license.
for (const name of ['three.module.min.js', 'three.core.min.js']) {
  await cp('node_modules/three/build/' + name, 'dist/public/navigate/' + name);
}
await cp('node_modules/three/LICENSE', 'dist/public/navigate/three-LICENSE.txt');

// Optional review assets stay outside both the application bundle and PWA cache.
await cp('evidence', 'dist/public/navigate/review', {
  recursive: true,
  filter: path => path === 'evidence' || /\.(jpg|mp4)$/.test(path)
});
