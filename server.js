import express from 'express';
import { existsSync } from 'node:fs';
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
const useDist = process.env.NODE_ENV === 'production' && existsSync(join(root, 'dist', 'index.html'));
const staticRoot = useDist ? join(root, 'dist') : root;

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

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
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  res.type('application/javascript').sendFile(join(root, 'dist', 'sw.js'));
});
app.get('/manifest.webmanifest', (_req, res) => {
  res.type('application/manifest+json').sendFile(join(staticRoot, 'manifest.webmanifest'));
});
app.use('/src', express.static(join(staticRoot, 'src')));
app.use('/public', express.static(join(staticRoot, 'public')));
app.get('/', (_req, res) => {
  res.sendFile(join(staticRoot, 'index.html'));
});
app.get('/index.html', (_req, res) => {
  res.sendFile(join(staticRoot, 'index.html'));
});

export default app;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  app.listen(port, host, () => {
    console.log(`Mall at Newmarket server listening on http://${host}:${port}`);
  });
}
