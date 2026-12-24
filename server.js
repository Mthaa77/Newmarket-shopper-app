import express from 'express';
import { promotionStorage } from './lib/promotion-storage.js';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import campaignsHandler from './api/campaigns.js';
import directoryHandler from './api/directory.js';
import exhibitionsHandler from './api/exhibitions.js';
import mapsConfigHandler from './api/maps-config.js';
import passesHandler from './api/passes.js';
import previewHandler from './api/preview.js';
import studioHandler from './api/studio.js';
import wayfindingHandler from './api/wayfinding.js';

const root = dirname(fileURLToPath(import.meta.url));
const useDist = process.env.NODE_ENV === 'production';
if (useDist && !existsSync(join(root, 'dist', 'index.html'))) {
  throw Error('Production files missing. Run npm run build before starting the server.');
}
const staticRoot = useDist ? join(root, 'dist') : root;

const app = express();
app.disable('x-powered-by');
// Use the same response policy on Express, browser tests and Vercel.
const { headers } = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
const defaults = headers.find(rule => rule.source === '/(.*)').headers;
app.use((_req, res, next) => {
  for (const { key, value } of defaults) res.setHeader(key, value);
  next();
});
app.use('/api', express.json({ limit: '1mb', inflate: false }));

function invoke(handler, extraQuery = {}) {
  return (req, res, next) => {
    const wrappedReq = Object.create(req);
    Object.defineProperty(wrappedReq, 'query', {
      value: { ...req.query, ...extraQuery },
      writable: true,
      enumerable: true,
      configurable: true,
    });
    return Promise.resolve(handler(wrappedReq, res)).catch(next);
  };
}

app.all('/api/campaigns', invoke(campaignsHandler));
app.all('/api/directory', invoke(directoryHandler));
app.all('/api/exhibitions', invoke(exhibitionsHandler));
app.all('/api/passes', invoke(passesHandler));
app.all('/api/preview', invoke(previewHandler));
app.all('/api/studio', invoke(studioHandler));
app.all('/api/wayfinding', invoke(wayfindingHandler));
app.all('/api/maps-config', invoke(mapsConfigHandler));

app.get('/p/:id', (req, res, next) => invoke(previewHandler, { id: req.params.id })(req, res, next));
app.get('/map/:point', (req, res, next) => invoke(wayfindingHandler, { point: req.params.point })(req, res, next));

app.get('/sw.js', (_req, res) => {
  if (!useDist) return res.status(404).end();
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  res.type('application/javascript').sendFile(join(root, 'dist', 'sw.js'));
});
app.get('/manifest.webmanifest', (_req, res) => {
  res.type('application/manifest+json').sendFile(join(staticRoot, 'manifest.webmanifest'));
});
if (!useDist) {
  // Source modules use relative browser imports. Bundle the QR adapter's
  // npm dependency without publishing node_modules on the development server.
  app.get('/src/pass-qr.js', async (_req, res) => {
    const { build } = await import('esbuild');
    const result = await build({
      entryPoints:[join(root, 'src/pass-qr.js')], format:'esm', bundle:true, write:false,
    });
    res.type('application/javascript').send(result.outputFiles[0].text);
  });
  // The production build copies exactly these runtime modules.
  for (const name of ['three.module.min.js', 'three.core.min.js']) {
    app.get('/public/navigate/' + name, (_req, res) =>
      res.sendFile(join(root, 'node_modules', 'three', 'build', name)));
  }
}
// Mount the static tree after development-only module adapters.
app.use('/src', express.static(join(staticRoot, 'src')));
app.use('/public', express.static(join(staticRoot, 'public')));
app.get(['/', '/index.html'], (_req, res) => {
  const file = join(staticRoot, 'index.html');
  if (!useDist && promotionStorage().mode === 'unavailable') {
    // Local development needs neither a database nor staff credentials.
    const html = readFileSync(file, 'utf8');
    return res.type('html').send(html.replace('<html lang="en-ZA">', '<html lang="en-ZA" data-directory="published">'));
  }
  res.sendFile(file);
});

// Never copy JSON parser details, submitted fields or stacks into the response.
app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const status = [400, 403, 404, 413, 415].includes(error.status) ? error.status : 500;
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json({ error: status === 500 ? 'Service unavailable.' : 'Request not accepted.' });
});

export default app;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '127.0.0.1';
  app.listen(port, host, () => {
    console.log(`Mall at Newmarket server listening on http://${host}:${port}`);
  });
}
