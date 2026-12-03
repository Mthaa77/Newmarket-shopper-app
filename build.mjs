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
  const socialPath = '/public/brand/newmarket-preview.jpg';
  const imageUrl = new URL(socialPath, 'https://' + deploymentHost).href;
  await writeFile('dist/index.html', html.replace('content="' + socialPath + '"', 'content="' + imageUrl + '"'));
}

if (process.env.VERCEL_ENV === 'preview' && process.env.PROMOTIONS_PREVIEW_NAMESPACE === 'promotion-studio-upgrade') {
  const { promotionStorage } = await import('./lib/promotion-storage.js');
  const { accountKey, auditEntry, auditKey } = await import('./lib/studio-access.js');
  const { mode, redis, key } = promotionStorage();
  if (mode !== 'live') throw new Error('Staging account storage unavailable');
  const account = {"id":"kabelo-bc94","name":"Kabelo Kadiaka","role":"marketing","store":"","active":true,"codeHash":"3fb809738432eb18173f0ddbe851c5abbc75422a9b5a7c9cc54b2d1bb821c51d"};
  const issue = `
    local record = redis.call('HGET', KEYS[1], ARGV[1])
    if record then return record == ARGV[2] and 1 or 0 end
    redis.call('HSET', KEYS[1], ARGV[1], ARGV[2])
    redis.call('LPUSH', KEYS[2], ARGV[3])
    redis.call('LTRIM', KEYS[2], 0, 1999)
    return 1
  `;
  const issued = await redis('EVAL', issue, 2, accountKey(key), auditKey(key), account.id,
    JSON.stringify(account), auditEntry({ id: 'bootstrap', name: 'Setup administrator' }, 'staff.bootstrap', account.id));
  if (Number(issued) !== 1) throw new Error('Staging account already exists with different credentials');
  console.log('Named staging account provisioned.');
} else if (process.env.VERCEL_ENV) {
  throw new Error('Provisioning build is scoped to the Newmarket Studio staging environment');
}
