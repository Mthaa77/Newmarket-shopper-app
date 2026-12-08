import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { promotionStorage } from '../lib/promotion-storage.js';
import { allowedWrite } from '../lib/write-origin.js';
import { loginAllowed } from '../lib/studio-access.js';
import studio from '../api/studio.js';
import campaigns from '../api/campaigns.js';
import passes from '../api/passes.js';
import { directoryStatus, refreshDirectory } from '../src/studio-admin.js';

test('shared preview requires a valid namespace and complete storage; fixtures require opt-in', t => {
  const names = ['VERCEL_ENV','PROMOTIONS_PREVIEW_NAMESPACE','PROMOTIONS_PREVIEW_FIXTURES','UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN','KV_REST_API_URL','KV_REST_API_TOKEN','PROMOTION_ADMIN_KEY'];
  for (const name of names) { const before=process.env[name]; t.after(() => before === undefined ? delete process.env[name] : process.env[name]=before); delete process.env[name]; }
  process.env.VERCEL_ENV='preview';
  assert.equal(promotionStorage().mode,'unavailable');
  process.env.PROMOTIONS_PREVIEW_NAMESPACE='bad namespace';
  assert.equal(promotionStorage().mode,'unavailable');
  process.env.PROMOTIONS_PREVIEW_NAMESPACE='test-preview';
  process.env.UPSTASH_REDIS_REST_URL='https://redis.example.test';
  assert.equal(promotionStorage().mode,'unavailable');
  process.env.UPSTASH_REDIS_REST_TOKEN='test-token'; process.env.PROMOTION_ADMIN_KEY='test-key';
  assert.equal(promotionStorage().key,'newmarket:campaigns:v1:preview:test-preview');
  process.env.UPSTASH_REDIS_REST_URL='invalid';
  assert.equal(promotionStorage().mode,'unavailable');
  process.env.PROMOTIONS_PREVIEW_FIXTURES='1';
  assert.equal(promotionStorage().mode,'preview');
  process.env.VERCEL_ENV='production';
  assert.equal(promotionStorage().mode,'unavailable');
});

test('write origin policy accepts same origin and rejects missing or mismatched browser origins', () => {
  const request = headers => ({headers});
  assert.equal(allowedWrite(request({host:'example.test',origin:'https://example.test','sec-fetch-site':'same-origin'})),true);
  assert.equal(allowedWrite(request({host:'example.test',origin:'https://other.test'})),false);
  assert.equal(allowedWrite(request({host:'example.test',cookie:'session=x'})),false);
  assert.equal(allowedWrite(request({host:'example.test',origin:'https://example.test','sec-fetch-site':'same-site'})),false);
  assert.equal(allowedWrite(request({host:'example.test',authorization:'Bearer local-test'})),true);
});

test('login attempts are bounded by a shared storage counter', async () => {
  let count=0;
  const redis = async (...args) => { assert.equal(args[0],'EVAL'); return ++count; };
  const store={redis,key:'test'};
  for (let i=0;i<5;i++) assert.equal(await loginAllowed(store,'person'),true);
  assert.equal(await loginAllowed(store,'person'),false);
});

test('directory refresh reports failures and clears the state after recovery', async t => {
  t.mock.method(globalThis,'fetch',async () => ({ok:false}));
  await refreshDirectory();
  assert.equal(directoryStatus.unavailable,true);
  globalThis.fetch.mock.mockImplementation(async () => ({ok:true,json:async () => ({records:{}})}));
  await refreshDirectory();
  assert.equal(directoryStatus.unavailable,false);
});

test('navigation recovers after animation setup failure and cancellation', async () => {
  const source = await readFile(new URL('../src/app.js',import.meta.url),'utf8');
  const start = source.indexOf('function fadeTo(commit) {');
  const end = source.indexOf('function openPath(',start);
  assert.ok(start >= 0 && end > start);
  let mode='throw', commits=0;
  const content = { animate() { if (mode === 'throw') throw Error('animation unavailable'); return {finished:Promise.reject(Error('cancelled')),cancel(){}}; } };
  const scope = {document:{getElementById:() => content},reduceMotion:() => false,getComputedStyle:() => ({opacity:1})};
  const fade = runInNewContext('let pendingNavigation; '+source.slice(start,end)+'; fadeTo',scope);
  fade(() => commits++);
  mode='cancel'; fade(() => commits++);
  await new Promise(resolve => setImmediate(resolve));
  fade(() => commits++);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(commits,3);
});

test('ordinary build has no staff provisioning call', async () => {
  const source = await readFile(new URL('../build.mjs',import.meta.url),'utf8');
  assert.doesNotMatch(source,/provisionInitialStaff|initial-staff/);
});

test('staff, campaign and pass endpoints reject mismatched write origins before storage access', async t => {
  const variables={VERCEL_ENV:'preview',PROMOTIONS_PREVIEW_NAMESPACE:'test-preview',PROMOTIONS_PREVIEW_FIXTURES:'0',UPSTASH_REDIS_REST_URL:'https://redis.example.test',UPSTASH_REDIS_REST_TOKEN:'test-token',PROMOTION_ADMIN_KEY:'test-key',PROMOTION_NAMED_ACCOUNTS:'1'};
  for (const [name,value] of Object.entries(variables)) { const previous=process.env[name]; t.after(() => previous===undefined ? delete process.env[name] : process.env[name]=previous); process.env[name]=value; }
  t.mock.method(globalThis,'fetch',async () => { throw Error('Storage must not be contacted'); });
  for (const handler of [studio,campaigns,passes]) {
    const response={code:200,setHeader(){},status(code){this.code=code;return this;},json(){return this;},end(){return this;}};
    await handler({method:'POST',query:{},body:{action:'login'},headers:{host:'example.test',origin:'https://other.test'}},response);
    assert.equal(response.code,403);
  }
});
