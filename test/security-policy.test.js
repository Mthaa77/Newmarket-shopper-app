import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import app from '../server.js';
import { validateRelease } from '../lib/promotion-storage.js';
import { studioActor, namedAccounts } from '../lib/studio-access.js';
import { acceptRequest, allowedWrite } from '../lib/write-origin.js';
import campaigns from '../api/campaigns.js';
import passes from '../api/passes.js';
import studio from '../api/studio.js';
import exhibitions from '../api/exhibitions.js';

const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
const rules = config.headers.find(rule => rule.source === '/(.*)').headers;

async function localServer(t) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  return 'http://127.0.0.1:' + server.address().port;
}

test('Express serves Vercel security headers and the map works with external scripts', async t => {
  const origin = await localServer(t);
  // In source mode the browser cannot resolve an npm package specifier.
  const qr = await fetch(origin + '/src/pass-qr.js');
  assert.equal(qr.status, 200);
  const adapter = await qr.text();
  assert.doesNotMatch(adapter, /from ['"]qrcode-generator['"]/);
  assert.match(adapter, /function passSvg/);
  for (const path of ['/', '/public/maps/mall-newmarket-3d.html', '/public/navigate/']) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200);
    for (const { key, value } of rules) assert.equal(response.headers.get(key), value);
    const policy = response.headers.get('content-security-policy');
    assert.match(policy, /frame-ancestors 'self'/);
    assert.match(policy, /object-src 'none'/);
    assert.doesNotMatch(policy.match(/script-src [^;]+/)[0], /unsafe-|data:|blob:/);
    const html = await response.text();
    assert.doesNotMatch(html, /<base\b/i);
    const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g)];
    assert.ok(scripts.length > 0);
    assert.equal(scripts.length, html.match(/<script\b/g).length);
    for (const [, src] of scripts) {
      const url = new URL(src, response.url);
      assert.equal(url.origin, origin);
      const script = await fetch(url);
      assert.equal(script.status, 200);
      assert.match(script.headers.get('content-type'), /javascript/);
      await script.body.cancel();
    }
  }
});

test('malformed JSON returns a generic non-cacheable response', async t => {
  const origin = await localServer(t);
  const response = await fetch(origin + '/api/studio', {
    method:'POST', headers:{'content-type':'application/json', origin}, body:'{"incomplete":',
  });
  assert.equal(response.status, 400);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { error:'Request not accepted.' });
});

const headers = { host:'localhost', origin:'http://localhost', 'content-type':'application/json' };
function reply() {
  return { code:200, setHeader(){}, status(n){ this.code = n; return this; }, json(){} };
}

test('all four write APIs enforce one method, media type and body policy before storage', async t => {
  const network = t.mock.method(globalThis, 'fetch', () => { throw Error('Unexpected network request'); });
  for (const handler of [campaigns, passes, studio, exhibitions]) {
    for (const [changes, expected] of [
      [{ method:'PUT' }, 405],
      [{ headers:{...headers, origin:'https://elsewhere.test'} }, 403],
      [{ headers:{...headers, 'content-type':'text/plain'} }, 415],
      [{ body:[] }, 400],
      [{ body:{ value:'x'.repeat(512 * 1024) } }, 413],
    ]) {
      const res = reply();
      await handler({ method:'POST', headers, body:{}, query:{}, ...changes }, res);
      assert.equal(res.code, expected);
    }
  }
  assert.equal(network.mock.callCount(), 0);
  assert.ok(acceptRequest({ method:'POST', body:{}, headers:{
    ...headers, 'content-type':'application/json; charset=utf-8',
  } }, reply()));
  assert.equal(allowedWrite({ headers:{ authorization:'Bearer example', 'sec-fetch-mode':'cors' } }), false);
});

test('production validation is offline and rejects mixed deployment settings', t => {
  const saved = process.env;
  t.after(() => { process.env = saved; });
  process.env = { VERCEL_ENV:'production' };
  assert.equal(namedAccounts(), true);
  assert.throws(validateRelease, /Redis/);
  Object.assign(process.env, {
    KV_REST_API_URL:'http://localhost:3000', KV_REST_API_TOKEN:'fixture', PROMOTION_ADMIN_KEY:'fixture',
  });
  assert.throws(validateRelease, /Redis/);
  process.env.KV_REST_API_URL = 'https://redis.example.test';
  assert.doesNotThrow(validateRelease);
  for (const name of ['PROMOTIONS_PREVIEW_NAMESPACE','NEWMARKET_PRESENTER_HASH','PROMOTIONS_PREVIEW_FIXTURES']) {
    process.env[name] = '1';
    assert.throws(validateRelease, /preview-only/);
    delete process.env[name];
  }
});

test('session checks require a matching, active, unexpired account and role', async () => {
  const version = 'a'.repeat(64);
  const session = { id:'manager', version, expiresAt:Date.now()+3600000 };
  const account = { id:'manager', active:true, role:'marketing', codeHash:version };
  const request = { headers:{ cookie:'__Host-newmarket_studio=' + 'a'.repeat(43) } };
  const resolve = (details, record) => studioActor(request, {
    key:'test', redis:async command => JSON.stringify(command === 'GET' ? details : record),
  });
  assert.equal((await resolve(session, account)).id, account.id);
  for (const patch of [{expiresAt:0},{expiresAt:undefined},{version:undefined}]) {
    assert.equal(await resolve({...session, ...patch}, account), null);
  }
  for (const patch of [{active:false},{active:'false'},{id:'other'},{role:'unknown'},{codeHash:'b'.repeat(64)}]) {
    assert.equal(await resolve(session, {...account, ...patch}), null);
  }
});
