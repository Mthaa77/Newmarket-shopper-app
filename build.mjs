import { build } from 'esbuild';
import { promotionStorage, validateRelease } from './lib/promotion-storage.js';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';

validateRelease();

// Public files are copied verbatim. Stop on local configs, key material,
// archives or symlinks before clearing the previous build.
for (const entry of await readdir('public', { recursive:true, withFileTypes:true })) {
  if (entry.isSymbolicLink() || entry.name.startsWith('.') ||
      (!entry.isDirectory() && !/\.(html|js|css|woff2|svg|webp|jpg|png|txt|md)$/i.test(entry.name))) {
    throw Error('Unexpected file in public/. Move it outside the published tree: ' + entry.name);
  }
}
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const path of ['index.html', 'public']) {
  await cp(path, `dist/${path}`, { recursive: true });
}

// The standalone concourse imports just these data modules from src.
// Production serves the rest of the shopper code from content-hashed bundles.
await mkdir('dist/src', { recursive: true });
for (const name of ['concourse.js', 'tenants.js']) {
  await cp('src/' + name, 'dist/src/' + name);
}
const shell = await readFile('dist/index.html','utf8');
const styles = [...shell.matchAll(/<link rel="stylesheet" href="(src\/[\w-]+\.css)">/g)];
const config = {
  bundle:true, minify:true, format:'esm', target:['es2022','safari16'],
  entryNames:'newmarket-[hash]', outdir:'dist/src', metafile:true,
};
const [scripts, sheets] = await Promise.all([
  build({...config,entryPoints:['src/app.js']}),
  build({...config,stdin:{
    contents:styles.map(([,file])=>`@import "./${file}";`).join('\n'),
    loader:'css',resolveDir:process.cwd(),
  },external:['/public/*']}),
]);
const asset = (result, ext) => {
  const file = Object.keys(result.metafile.outputs).find(path=>path.endsWith(ext));
  if (!file) throw new Error(`Missing bundled ${ext}`);
  return file.slice('dist/'.length);
};
const compiled = shell.replace(/<link rel="stylesheet" href="src\/[\w-]+\.css">\s*/g, '')
  .replace('</head>',`<link rel="stylesheet" href="${asset(sheets,'.css')}">\n</head>`)
  .replace('src="src/app.js"',`src="${asset(scripts,'.js')}"`);
await writeFile('dist/index.html',compiled);

const deploymentHost = process.env.VERCEL_ENV === 'production'
  ? process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
  : process.env.VERCEL_URL;
if (deploymentHost) {
  const html = await readFile('dist/index.html', 'utf8');
  const socialPath = '/public/brand/newmarket-carter-digitals.jpg';
  const imageUrl = new URL(socialPath, 'https://' + deploymentHost).href;
  await writeFile('dist/index.html', html.replace('content="' + socialPath + '"', 'content="' + imageUrl + '"'));
}

// Unconfigured previews can browse the packaged directory without fetching
// unprovisioned staff services. Never inject secrets or enable sample campaigns.
if (process.env.VERCEL_ENV === 'preview' && promotionStorage().mode === 'unavailable') {
  const html = await readFile('dist/index.html', 'utf8');
  await writeFile('dist/index.html', html.replace('<html lang="en-ZA">','<html lang="en-ZA" data-directory="published">'));
}
await import('./build-pwa.mjs');

// Keep the perspective preview self-contained, including its renderer license.
for (const name of ['three.module.min.js', 'three.core.min.js']) {
  await cp('node_modules/three/build/' + name, 'dist/public/navigate/' + name);
}
await cp('node_modules/three/LICENSE', 'dist/public/navigate/three-LICENSE.txt');
