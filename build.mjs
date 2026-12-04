import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { provisionInitialStaff } from './lib/initial-staff.js';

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

await provisionInitialStaff();
