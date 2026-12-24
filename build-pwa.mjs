import { createHash } from 'node:crypto';
import { cp, readdir, readFile, writeFile } from 'node:fs/promises';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const paths = (await readdir('dist/src', {withFileTypes:true}))
  .filter(entry => entry.isFile() && /^newmarket-[A-Z0-9]+\.(?:js|css)$/.test(entry.name))
  .map(entry => '/src/' + entry.name).sort();
// Keep new search, parking and itinerary screens usable offline. The full
// WebGL scenes and third-party services stay outside the shell.
paths.push(...(await readdir('dist/public/media/discover')).filter(name=>name.endsWith('.webp')).sort()
  .map(name=>'/public/media/discover/'+name));
paths.push('/public/media/brochure/cafes.webp', '/public/media/brochure/concourse.webp',
  '/public/media/brochure/aerial.webp', '/public/media/newmarket-interior.webp',
  '/public/media/newmarket-aerial.webp','/public/media/newmarket-expansion.webp',
  '/public/media/newmarket-forecourt.webp','/public/media/newmarket-exterior.webp',
  '/public/media/newmarket-cafe.webp','/public/media/newmarket-entrance-plan.webp',
  '/public/media/checkers-directory.webp','/public/media/food-lovers-brand.webp',
  '/public/fonts/dm-sans.woff2', '/public/fonts/playfair-display.woff2', '/public/fonts/playfair-italic.woff2',
  '/public/brand/brand.css', '/public/brand/open-sans-400.woff2',
  '/public/brand/open-sans-700.woff2', '/public/brand/playfair-display-700.woff2',
  '/public/brand/arch-pattern.webp', '/public/brand/wordmark-navy.png',
  '/public/brand/wordmark-white.png', '/public/brand/icon.png',
  '/public/brand/carter-digitals.png', '/public/brand/favicon.png', '/public/brand/pwa/icon-512.png',
  '/public/brand/pwa/maskable-512.png', '/public/media/mall-map-reference.jpg',
  '/public/media/newmarket-entrance.webp', '/public/media/brochure/entrance.webp',
  '/public/media/brochure/layout.webp');
await cp('manifest.webmanifest', 'dist/manifest.webmanifest');
paths.push('/manifest.webmanifest');
const preview = process.env.VERCEL_ENV === 'preview';
const entry = await readFile('dist/index.html', 'utf8');
// WebKit omits credentials on its first manifest request even with
// use-credentials. On protected previews, wait for the verified cached file.
const sourceHtml = preview ? entry.replace('rel="manifest" href=', 'rel="manifest" data-preview-href=') : entry;
const input = await Promise.all(paths.map(path => readFile('dist' + path)));
const template = await readFile('sw.js','utf8');
// Preview HTML is reconstructed offline. Preserve only the static security policy.
const rules = JSON.parse(await readFile('vercel.json', 'utf8')).headers;
const securityHeaders = Object.fromEntries(rules.find(rule => rule.source === '/(.*)').headers
  .map(({key, value}) => [key, value]));
const version = hash(Buffer.concat([
  Buffer.from(sourceHtml), ...input, Buffer.from(template), Buffer.from(JSON.stringify(securityHeaders)),
])).slice(0,20);
const html = sourceHtml.replace('content="__NEWMARKET_BUILD__"', `content="${version}"`);
if (html === sourceHtml) throw Error('Missing shell version marker');
await writeFile('dist/index.html',html);
const assets = [{url:'/index.html',sha256:hash(Buffer.from(html))},
  ...paths.map((url,index) => ({url,sha256:hash(input[index])}))];
// A protected preview may decorate HTML with the developer toolbar. Only
// cache the exact static HTML we built, never the user's authenticated page.
const previewHtml = preview ? html : undefined;
await writeFile('dist/sw.js',template.replace('__PUBLIC_SHELL__',JSON.stringify({version,assets,previewHtml,securityHeaders})));
