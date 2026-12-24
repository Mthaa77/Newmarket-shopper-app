// All checks run in a clean environment. Never forward hosting or database secrets.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createClient } from '@redis/client';

const suite = process.argv[2] || 'all';
const env = {};
for (const name of [
  'PATH', 'HOME', 'SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'TMPDIR', 'USERPROFILE',
  'LD_LIBRARY_PATH', 'CHROMIUM_PATH', 'BROWSER_ENGINE', 'PLAYWRIGHT_BROWSERS_PATH',
  'PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS', 'MESA_SHADER_CACHE_DIR',
]) {
  if (process.env[name]) env[name] = process.env[name];
}

async function run(args, settings = {}) {
  const child = spawn(process.execPath, args, { stdio: 'inherit', env: { ...env, ...settings } });
  const [status] = await once(child, 'exit');
  if (status !== 0) throw Error('Check failed: node ' + args.join(' '));
}

// Mirror just the REST command contract used by this project. Bind the adapter
// to loopback, reject browser requests and use an isolated, non-persistent Redis.
function adapter(client) {
  return createServer(async (req, res) => {
    const host = '127.0.0.1:' + req.socket.localPort;
    if (req.method !== 'POST' || req.url !== '/' || req.headers.host !== host ||
        req.headers.origin || req.headers['sec-fetch-site']) {
      res.writeHead(403).end();
      return;
    }
    res.setHeader('Content-Type', 'application/json');
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 2 * 1024 * 1024) throw Error('Oversized test command');
        chunks.push(chunk);
      }
      const cmd = JSON.parse(Buffer.concat(chunks).toString());
      const result = await client.sendCommand(cmd.map(String));
      res.end(JSON.stringify({ result }));
    } catch {
      res.writeHead(400).end(JSON.stringify({ error: 'Local Redis command failed' }));
    }
  });
}

async function withRedis(args) {
  const dir = await mkdtemp(join(tmpdir(), 'newmarket-'));
  const path = join(dir, 'redis.sock');
  let redis, client, server;
  try {
    redis = spawn('redis-server', [
      '--dir', dir, '--port', '0', '--unixsocket', path, '--unixsocketperm', '700',
      '--save', '', '--appendonly', 'no', '--loglevel', 'warning',
    ], { env, stdio: ['ignore', 'ignore', 'inherit'] });
    await once(redis, 'spawn');
    for (let i = 0; i < 250; i++) {
      if (redis.exitCode !== null) throw Error('Local Redis failed to start');
      if (await stat(path).catch(() => false)) break;
      await delay(20);
    }
    client = createClient({ socket: { path, reconnectStrategy: false }, RESP: 2 });
    client.on('error', () => console.error('Local Redis connection closed unexpectedly'));
    await client.connect();
    server = adapter(client);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    await run(args, { TEST_REDIS_REST_URL: 'http://127.0.0.1:' + server.address().port });
  } finally {
    server?.close();
    if (client?.isOpen) client.destroy();
    if (redis?.pid && redis.exitCode === null && redis.signalCode === null) {
      const exited = once(redis, 'exit');
      redis.kill();
      await exited;
    }
    await rm(dir, { recursive: true, force: true });
  }
}

switch (suite) {
  case 'unit': await run(['--test']); break;
  case 'all': await withRedis(['--test']); break;
  case 'hub': await withRedis(['tools/hub-smoke.mjs']); break;
  case 'map':
    await run(['build.mjs'], { VERCEL_ENV: 'preview' });
    await run(['tools/map-smoke.mjs'], { NODE_ENV:'production', VERCEL_ENV:'preview' });
    break;
  case 'shopper':
    await run(['build.mjs'], { VERCEL_ENV: 'preview' });
    await run(['tools/shopper-smoke.mjs']);
    break;
  case 'e2e':
    await run(['build.mjs']);
    await run(['tools/e2e-smoke.mjs']);
    break;
  default: throw Error('Unknown check: ' + suite);
}
