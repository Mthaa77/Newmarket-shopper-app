import { createHash } from 'node:crypto';
import { cp, readdir, readFile, writeFile } from 'node:fs/promises';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const paths = (await readdir('dist/src', {withFileTypes:true}))
  .filter(entry => entry.isFile() && /\.(?:js|css)$/.test(entry.name))
  .map(entry => '/src/' + entry.name).sort();
paths.push('/public/brand/brand.css', '/public/brand/open-sans-400.woff2',
  '/public/brand/open-sans-700.woff2', '/public/brand/playfair-display-700.woff2',
  '/public/brand/arch-pattern.webp', '/public/brand/wordmark-navy.png',
  '/public/brand/wordmark-white.png', '/public/brand/icon.png',
  '/public/brand/favicon.png', '/public/brand/pwa/icon-512.png',
  '/public/brand/pwa/maskable-512.png', '/public/media/mall-map-reference.jpg',
  '/public/media/newmarket-entrance.webp', '/public/media/brochure/entrance.webp',
  '/public/media/brochure/layout.webp');
await cp('manifest.webmanifest', 'dist/manifest.webmanifest');
const sourceHtml = await readFile('dist/index.html', 'utf8');
const input = await Promise.all(paths.map(path => readFile('dist' + path)));
const template = await readFile('sw.js','utf8');
const manifest = await readFile('manifest.webmanifest');
const version = hash(Buffer.concat([Buffer.from(sourceHtml), ...input, Buffer.from(template), manifest])).slice(0,20);
const html = sourceHtml.replace('content="__NEWMARKET_BUILD__"', `content="${version}"`);
if (html === sourceHtml) throw Error('Missing shell version marker');
await writeFile('dist/index.html',html);
const assets = [{url:'/index.html',sha256:hash(Buffer.from(html))},
  ...paths.map((url,index) => ({url,sha256:hash(input[index])}))];
await writeFile('dist/sw.js',template.replace('__PUBLIC_SHELL__',JSON.stringify({version,assets})));
