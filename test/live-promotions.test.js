import assert from 'node:assert/strict';
import test from 'node:test';
import campaigns from '../api/campaigns.js';
import preview from '../api/preview.js';
import wayfinding from '../api/wayfinding.js';
import { today } from '../src/campaigns.js';
import { initialMap, mapResults } from '../src/map.js';
import { reportCsv, reportDays, reportRows } from '../src/campaign-report.js';

const envKeys = ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'PROMOTION_ADMIN_KEY', 'VERCEL_ENV', 'PROMOTIONS_PREVIEW_FIXTURES', 'PROMOTIONS_PREVIEW_NAMESPACE', 'PROMOTION_NAMED_ACCOUNTS'];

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
  await handler({ method: body ? 'POST' : 'GET', body, query, headers: { host:'localhost','content-type':'application/json', origin:'http://localhost', authorization: key && `Bearer ${key}` } }, response);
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
  assert.equal((await request(campaigns)).statusCode, 503);
  process.env.VERCEL_ENV = 'production';
  assert.equal((await request(campaigns)).statusCode, 503);
  delete process.env.VERCEL_ENV;
  process.env.KV_REST_API_URL = 'https://redis.test';
  assert.equal((await request(campaigns)).statusCode, 503);
  process.env.PROMOTIONS_PREVIEW_FIXTURES = '1';
  process.env.VERCEL_ENV = 'preview';
  assert.deepEqual((await request(campaigns)).body, { mode: 'preview' });
  process.env.VERCEL_ENV = 'production';
  assert.equal((await request(campaigns)).statusCode, 503);
  delete process.env.VERCEL_ENV;
  process.env.VERCEL_ENV = 'production';
  assert.equal((await request(campaigns)).statusCode, 503);

  process.env.KV_REST_API_TOKEN = 'test-storage-token';
  const key = process.env.PROMOTION_ADMIN_KEY = 'test-studio-key';
  const hashes = new Map();
  function hash(name) {
    if (!hashes.has(name)) hashes.set(name, new Map());
    return hashes.get(name);
  }
  const increment = (name, field) => hash(name).set(field, (hash(name).get(field) ?? 0) + 1);
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://redis.test');
    assert.equal(options.headers.Authorization, 'Bearer test-storage-token');
    const [command, ...args] = JSON.parse(options.body);
    let result;
    switch (command) {
      case 'HVALS': result = [...hash(args[0]).values()]; break;
      case 'HGET': result = hash(args[0]).get(args[1]) ?? null; break;
      case 'HSETNX':
        result = Number(!hash(args[0]).has(args[1]));
        if (result) hash(args[0]).set(args[1],args[2]);
        break;
      case 'HSET': hash(args[0]).set(args[1], args[2]); result = 1; break;
      case 'HGETALL': result = [...hash(args[0]).entries()].flat(); break;
      case 'EVAL':
        if (args[0].includes('HGETALL')) {
          assert.equal(args[1],8);
          result=[[...hash(args[2]).values()],...args.slice(3).map(day=>[...hash(day).entries()].flat())];
        } else if (args[0].includes('EXPIRE')) {
          const [script, keys, first, next, firstField, secondField] = args;
          if (keys === 2) {
            assert.match(script, /HINCRBY/);
            increment(first, firstField);
            increment(next, secondField);
          } else increment(first, next);
          result = 1;
        } else {
          result = Number(hash(args[2]).get(args[3]) === args[4]);
          if (result) hash(args[2]).set(args[3], args[5]);
        }
        break;
      default: assert.fail(`Unexpected command ${command}`);
    }
    return Response.json({ result });
  });

  // Production always uses named staff, even without the rollout flag.
  assert.equal((await request(campaigns)).body.namedAccounts, true);
  assert.equal((await request(campaigns, { key, query:{studio:'1'} })).statusCode, 401);
  // Exercise legacy compatibility only in two isolated preview namespaces.
  process.env.VERCEL_ENV = 'preview';
  process.env.PROMOTIONS_PREVIEW_FIXTURES = '0';
  process.env.PROMOTIONS_PREVIEW_NAMESPACE = 'legacy-test';
  assert.deepEqual((await request(campaigns)).body, { mode: 'live', items: [], metrics: {}, isPreview:true });
  assert.equal((await request(campaigns, { query: { studio: '1' } })).statusCode, 401);
  const store = 'checkers-hyper';
  const { body: { token } } = await request(campaigns, { key, body: { action: 'invite', store } });
  const offer = { action: 'submit', store, token, title: 'Sample workflow check', terms: 'Demo campaign terms', start: today(), end: today(), period: 'Weekly', cover: 'groceries' };
  assert.equal((await request(campaigns, { body: { ...offer, token: 'invalid' } })).statusCode, 403);
  assert.equal((await request(campaigns, { body: offer })).statusCode, 200);
  assert.deepEqual((await request(campaigns)).body.items, []);

  const studio = { key, query: { studio: '1' } };
  const { id } = (await request(campaigns, studio)).body.items[0];
  const edit = {...offer, id, action:'edit', title:'Sample workflow check updated'};
  assert.equal((await request(campaigns, {body:edit})).statusCode,403);
  assert.equal((await request(campaigns, {key,body:edit})).statusCode,200);
  assert.equal((await request(campaigns, studio)).body.items[0].title,edit.title);
  assert.equal((await request(campaigns, {body:{action:'demo'}})).statusCode,403);
  const placementRequest = { action: 'placement', id, label: 'Entrance poster B', type: 'entrance', point: 'b' };
  assert.equal((await request(campaigns, { key, body: placementRequest })).statusCode, 400);
  assert.equal((await request(campaigns, { key, body: { action: 'approve', id } })).statusCode, 200);
  assert.equal((await request(campaigns)).body.items[0].id, id);
  assert.equal((await request(campaigns, {key,body:edit})).statusCode,409);
  const share = (await request(preview, { query: { id } })).body;
  assert.match(share, /Sample workflow check/);
  assert.ok(share.includes('id="offer" href="/#/promotion/' + id + '"'));
  assert.ok(share.includes('<script defer src="/public/open-offer.js"></script>'));
  assert.equal((await request(campaigns, { body: { action: 'metric', id, event: 'view' } })).statusCode, 200);
  assert.equal((await request(campaigns, studio)).body.metrics[`${id}:view`], 1);
  const { body: { placement } } = await request(campaigns, { key, body: placementRequest });
  assert.match((await request(preview, { query: { id, s: placement.id } })).body, new RegExp(`#/promotion/${id}/${placement.id}/b`));
  assert.doesNotMatch((await request(preview, { query: { id, s: '000000000000' } })).body, /000000000000/);
  assert.equal((await request(campaigns, { body: { action: 'metric', id, event: 'save', source: '000000000000' } })).statusCode, 400);
  for (const event of ['view','save','share','map']) {
    assert.equal((await request(campaigns, { body: { action: 'metric', id, event, source: placement.id } })).statusCode, 200);
  }
  assert.equal((await request(campaigns, { body: { action: 'metric', event: 'map-entry', point: 'b' } })).statusCode, 200);
  assert.equal((await request(campaigns, { body: { action: 'metric', id, event: 'claim' } })).statusCode, 400);
  assert.equal((await request(campaigns, { body: { action: 'metric', id, event: 'redeem' } })).statusCode, 400);
  const query = { report: '1', end: today() };
  assert.equal((await request(campaigns, { query })).statusCode, 401);
  assert.equal((await request(campaigns, { key, query: { ...query, end: '2026-02-31' } })).statusCode, 400);
  const { body: report } = await request(campaigns, { key, query });
  assert.deepEqual(report.placements, [placement]);
  const rows = reportRows((await request(campaigns, studio)).body.items, report.placements, report.activity, id);
  assert.deepEqual(rows.map(row => row.counts), [{view:1,save:0,share:0,map:0,claim:0,redeem:0},{view:1,save:1,share:1,map:1,claim:0,redeem:0}]);
  assert.equal(report.activity['map-entry:b'], 1);
  assert.match(reportCsv(rows, report.starts, report.ends, () => 'Checkers'), /"Entrance poster B","Entrance poster","1","1","1","1"/);
  process.env.VERCEL_ENV = 'preview';
  process.env.PROMOTIONS_PREVIEW_FIXTURES = '0';
  process.env.PROMOTIONS_PREVIEW_NAMESPACE = 'phase-one-test';
  assert.deepEqual((await request(campaigns, studio)).body.items, []);
  assert.equal((await request(campaigns, studio)).body.isPreview, true);
  assert.equal((await request(campaigns, { key, query })).body.placements.length, 0);
  assert.equal((await request(campaigns,{body:{action:'demo'}})).statusCode,403);
  const demo = await request(campaigns,{key,body:{action:'demo'}});
  assert.equal(demo.statusCode,200);
  assert.deepEqual((await request(campaigns,{key,body:{action:'demo'}})).body,demo.body);
  const shared = (await request(campaigns)).body.items;
  assert.equal(shared.length,1);
  assert.equal(shared[0].demo,true);
  assert.equal(shared[0].id,demo.body.id);
  process.env.PROMOTIONS_PREVIEW_NAMESPACE = 'legacy-test';
  assert.equal((await request(campaigns, { key, body: { action: 'withdraw', id } })).statusCode, 200);
  assert.deepEqual((await request(campaigns)).body.items, []);
  assert.equal((await request(preview, { query: { id } })).location, '/#/promotions');
});

test('a wayfinding sign routes to the published entrance and shows the same start when a store is selected', async () => {
  assert.equal((await request(wayfinding, { query: { point: 'b' } })).location, '/#/navigate/from/b/sign');
  assert.equal((await request(wayfinding, { query: { point: 'unknown' } })).statusCode, 404);
  assert.match((await request(wayfinding, { query: { qr: '/map/b' } })).body, /^<svg[\s>]/);
  assert.equal((await request(wayfinding, { query: { qr: 'https://example.com' } })).statusCode, 400);
  const state = initialMap('from','b','2d','checkers-hyper');
  assert.equal(state.start, 'b');
  assert.match(mapResults(state), /Heidelberg Road/);
  assert.match(mapResults(state), /Checkers Hyper/);
  assert.equal(reportDays('2027-01-03')[0], '2026-12-28');
});
