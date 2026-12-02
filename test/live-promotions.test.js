import assert from 'node:assert/strict';
import test from 'node:test';
import campaigns from '../api/campaigns.js';
import preview from '../api/preview.js';
import { today } from '../src/campaigns.js';

const envKeys = ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'PROMOTION_ADMIN_KEY', 'VERCEL_ENV', 'PROMOTIONS_PREVIEW_FIXTURES'];

async function request(handler, { body, key, query = {} } = {}) {
  const response = {
    statusCode: 200,
    setHeader() {},
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; },
    send(value) { this.body = value; },
    redirect(code, url) { this.statusCode = code; this.location = url; },
    end() {},
  };
  await handler({ method: body ? 'POST' : 'GET', body, query, headers: { authorization: key && `Bearer ${key}` } }, response);
  return response;
}

test('live campaigns need complete storage configuration and publish across requests', async t => {
  for (const name of envKeys) {
    const previous = process.env[name];
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
    delete process.env[name];
  }
  assert.deepEqual((await request(campaigns)).body, { mode: 'preview' });
  process.env.KV_REST_API_URL = 'https://redis.test';
  assert.equal((await request(campaigns)).statusCode, 503);
  process.env.PROMOTIONS_PREVIEW_FIXTURES = '1';
  process.env.VERCEL_ENV = 'preview';
  assert.deepEqual((await request(campaigns)).body, { mode: 'preview' });
  process.env.VERCEL_ENV = 'production';
  assert.equal((await request(campaigns)).statusCode, 503);

  process.env.KV_REST_API_TOKEN = 'test-storage-token';
  const key = process.env.PROMOTION_ADMIN_KEY = 'test-studio-key';
  const rows = new Map();
  const metrics = new Map();
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://redis.test');
    assert.equal(options.headers.Authorization, 'Bearer test-storage-token');
    const [command, ...args] = JSON.parse(options.body);
    let result;
    switch (command) {
      case 'HVALS': result = [...rows.values()]; break;
      case 'HGET': result = rows.get(args[1]) ?? null; break;
      case 'HSET': rows.set(args[1], args[2]); result = 1; break;
      case 'HGETALL': result = [...metrics.entries()].flat(); break;
      case 'HINCRBY':
        result = (metrics.get(args[1]) ?? 0) + args[2];
        metrics.set(args[1], result);
        break;
      case 'EVAL':
        result = Number(rows.get(args[3]) === args[4]);
        if (result) rows.set(args[3], args[5]);
        break;
      default: assert.fail(`Unexpected command ${command}`);
    }
    return Response.json({ result });
  });

  assert.deepEqual((await request(campaigns)).body, { mode: 'live', items: [], metrics: {} });
  assert.equal((await request(campaigns, { query: { studio: '1' } })).statusCode, 401);
  const store = 'checkers-hyper';
  const { body: { token } } = await request(campaigns, { key, body: { action: 'invite', store } });
  const offer = { action: 'submit', store, token, title: 'Sample workflow check', terms: 'Demo campaign terms', start: today(), end: today(), period: 'Weekly', cover: 'groceries' };
  assert.equal((await request(campaigns, { body: { ...offer, token: 'invalid' } })).statusCode, 403);
  assert.equal((await request(campaigns, { body: offer })).statusCode, 200);
  assert.deepEqual((await request(campaigns)).body.items, []);

  const studio = { key, query: { studio: '1' } };
  const { id } = (await request(campaigns, studio)).body.items[0];
  assert.equal((await request(campaigns, { key, body: { action: 'approve', id } })).statusCode, 200);
  assert.equal((await request(campaigns)).body.items[0].id, id);
  assert.match((await request(preview, { query: { id } })).body, /Sample workflow check/);
  assert.equal((await request(campaigns, { body: { action: 'metric', id, event: 'view' } })).statusCode, 200);
  assert.equal((await request(campaigns, studio)).body.metrics[`${id}:view`], 1);
  assert.equal((await request(campaigns, { key, body: { action: 'withdraw', id } })).statusCode, 200);
  assert.deepEqual((await request(campaigns)).body.items, []);
  assert.equal((await request(preview, { query: { id } })).location, '/#/promotions');
});
