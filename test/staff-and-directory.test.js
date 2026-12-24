import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import studio from '../api/studio.js';
import campaigns from '../api/campaigns.js';
import directory from '../api/directory.js';
import passes from '../api/passes.js';
import preview from '../api/preview.js';
import { today } from '../src/campaigns.js';
import { findPlace, tradingHours } from '../src/data.js';
import { applyDirectory, readDirectoryUpdate } from '../src/directory-content.js';
import { refreshShopPins, shopPins } from '../src/map-layout.js';

const store = 'checkers-hyper';
const latest = { id: store, name: 'Checkers Hyper', unit: '200', phone: '011 000 0000',
  description: 'Groceries and household essentials', weekday: '09:00-18:00', saturday: 'Closed', sunday: '' };

test('directory revisions preserve store IDs and suppress unverified pins', () => {
  const oldUnit = findPlace(store).unit;
  assert.ok(shopPins[store]);
  assert.equal(readDirectoryUpdate({ ...latest, weekday: '18:00-09:00' }), null);
  assert.equal(readDirectoryUpdate({ ...latest, phone: 'tel:other' }), null);
  const record = readDirectoryUpdate(latest);
  try {
    applyDirectory({ [store]: record, 'centre-hours': { hours: ['Closed', 'Closed', 'Closed'] } });
    refreshShopPins();
    assert.equal(findPlace(store).id, store);
    assert.equal(findPlace(store).unit, '200');
    assert.deepEqual(findPlace(store).hours, ['09:00–18:00', 'Closed', '']);
    assert.equal(tradingHours[0].hours, 'Closed');
    assert.equal(shopPins[store], undefined);
  } finally {
    applyDirectory({});
    refreshShopPins();
  }
  assert.equal(findPlace(store).unit, oldUnit);
  assert.equal(findPlace(store).hours, undefined);
});

async function request(handler, { body, query = {}, cookie, key } = {}) {
  const res = {
    code: 200, headers: {}, setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; }, json(data) { this.data = data; }, send(data) { this.data = data; },
    redirect(code, location) { this.code = code; this.location = location; }, end() {},
  };
  await handler({ body, query, method: body ? 'POST' : 'GET', headers: { host:'localhost','content-type':'application/json', origin:'http://localhost', cookie, authorization: key && 'Bearer ' + key } }, res);
  return res;
}

test('named staff enforce role and store scope, audit changes and redeem with a retailer session', {
  skip: !process.env.TEST_REDIS_REST_URL,
}, async t => {
  const namespace = 'staff-test-' + randomUUID().slice(0, 8);
  const variables = {
    VERCEL_ENV:'preview', PROMOTIONS_PREVIEW_NAMESPACE:namespace, PROMOTIONS_PREVIEW_FIXTURES:'0',
    PROMOTION_NAMED_ACCOUNTS:'1', PROMOTION_BOOTSTRAP_KEY:'bootstrap-test-key', PROMOTION_ADMIN_KEY:'legacy-test-key',
    UPSTASH_REDIS_REST_URL:process.env.TEST_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN:'test',
  };
  for (const [name, value] of Object.entries(variables)) {
    const old = process.env[name];
    process.env[name] = value;
    t.after(() => { if (old === undefined) delete process.env[name]; else process.env[name] = old; });
  }
  const redis = async (...args) => (await (await fetch(variables.UPSTASH_REDIS_REST_URL, { method:'POST', body:JSON.stringify(args) })).json()).result;
  t.after(async () => {
    const keys = await redis('KEYS', 'newmarket:campaigns:v1:preview:' + namespace + '*');
    if (keys.length) await redis('DEL', ...keys);
  });
  const created = await request(studio, { key:variables.PROMOTION_BOOTSTRAP_KEY, body:{action:'bootstrap',id:'marketing',name:'Marketing Lead'} });
  assert.equal(created.code, 200);
  assert.equal(created.data.account.role, 'marketing');
  assert.equal((await request(studio, { key:variables.PROMOTION_BOOTSTRAP_KEY, body:{action:'bootstrap',id:'second-marketing',name:'Second'} })).code,409);
  const signIn = async (id, code) => {
    const reply = await request(studio, { body:{action:'login',id,code} });
    assert.equal(reply.code, 200);
    assert.match(reply.headers['Set-Cookie'], /^__Host-newmarket_studio=[A-Za-z0-9_-]{43}; Path=\/; Max-Age=28800; HttpOnly; Secure; SameSite=Strict$/);
    return reply.headers['Set-Cookie'].split(';')[0];
  };
  const marketing = await signIn('marketing',created.data.code);
  const issue = async (id, storeId) => (await request(studio, { cookie:marketing, body:{
    action:'issue', role:'retailer', id, name:id, store:storeId,
  } })).data.code;
  const retailer = await signIn('retailer', await issue('retailer',store));
  const other = await signIn('other-retailer', await issue('other-retailer','dis-chem'));
  const day = today();
  const jpeg = await readFile(new URL('../public/brand/newmarket-preview.jpg', import.meta.url));
  const photo = 'data:image/jpeg;base64,' + jpeg.toString('base64');
  const offer = { photo, action:'submit', store, title:'Studio integration offer', terms:'Valid today', period:'Weekly', start:day, end:day, cover:'shop' };
  assert.equal((await request(campaigns,{ cookie:other, body:offer })).code,403);
  assert.equal((await request(campaigns,{ key:variables.PROMOTION_ADMIN_KEY, query:{studio:'1'} })).code,401);
  assert.equal((await request(campaigns,{ cookie:retailer, body:{ ...offer, photo:'data:image/jpeg;base64,aGVsbG8=' } })).code,400);
  const { data:{ id } } = await request(campaigns,{ cookie:retailer, body:offer });
  const imageQuery = { id, image:'1' };
  assert.equal((await request(preview,{ query:imageQuery })).code,302);
  const protectedImage={...imageQuery,staff:'1'};
  assert.equal((await request(preview,{query:protectedImage})).code,404);
  assert.equal((await request(preview,{query:protectedImage,cookie:other})).code,404);
  for (const cookie of [retailer,marketing]) {
    const desk=(await request(studio,{cookie,query:{workspace:'1'}})).data;
    const row=(desk.campaigns||desk.weekly.offers).find(c=>c.id===id);
    assert.ok(row.imageUrl.endsWith('&staff=1'));
    assert.equal(row.photo,undefined);
    assert.equal((await request(preview,{query:protectedImage,cookie})).code,200);
  }
  assert.equal((await request(campaigns,{ cookie:retailer, body:{action:'approve',id} })).code,403);
  assert.equal((await request(campaigns,{ cookie:marketing, body:{action:'approve',id} })).code,200);
  assert.equal((await request(campaigns,{ cookie:marketing, body:{...offer, action:'edit', id, store:'dis-chem', terms:'Changed', title:'Updated headline'} })).code,200);
  const { data:{ items:[published] } } = await request(campaigns);
  assert.equal(published.store,store);
  assert.equal(published.terms,offer.terms);
  assert.equal(published.title,'Updated headline');
  assert.equal(published.photo,undefined);
  assert.equal(published.imageUrl,'/api/preview?id=' + id + '&image=1');
  const image = await request(preview,{ query:imageQuery });
  assert.equal(image.headers['Content-Type'],'image/jpeg');
  assert.equal(image.headers['X-Content-Type-Options'],'nosniff');
  assert.deepEqual(image.data,jpeg);
  assert.equal((await request(campaigns,{ cookie:marketing, query:{studio:'1'} })).data.items[0].photo,photo);
  const proposal = {action:'propose',id:store,note:'Review Saturday hours'};
  assert.equal((await request(studio,{cookie:other,body:proposal})).code,403);
  assert.equal((await request(studio,{cookie:retailer,body:proposal})).code,200);
  assert.equal((await request(studio,{cookie:retailer,body:proposal})).code,409);
  assert.equal((await request(directory)).data.records[store],undefined);
  const review = (await request(studio,{cookie:marketing})).data.reviews[0];
  assert.equal(review.note,proposal.note);
  assert.equal((await request(studio,{cookie:marketing,body:{...review,action:'reviewed'}})).code,200);
  const update = { ...latest, action:'directory', revision:'' };
  assert.equal((await request(studio,{ cookie:retailer, body:update })).code,403);
  assert.equal((await request(studio,{ cookie:marketing, body:update })).code,200);
  assert.equal((await request(studio,{ cookie:marketing, body:update })).code,409);
  assert.equal((await request(directory)).data.records[store].unit,'200');

  assert.equal((await request(passes,{ cookie:marketing, body:{action:'settings',campaign:id,limit:1} })).code,200);
  const shopper = await request(passes,{ body:{ action:'claim',campaign:id,visitor:randomUUID() } });
  assert.equal(shopper.code,200);
  const redemption = { action:'redeem', store, request:randomUUID(), code:shopper.data.pass.code };
  assert.equal((await request(passes,{ cookie:other, body:redemption })).code,401);
  assert.equal((await request(passes,{ cookie:retailer, body:redemption })).code,200);
  assert.equal((await request(passes,{ cookie:retailer, body:{ ...redemption, request:randomUUID() } })).data.alreadyRedeemed,true);

  const week = (await request(studio,{cookie:retailer,query:{retailer:'1'}})).data;
  assert.equal(week.totals.redeem,1);
  assert.equal((await request(studio,{cookie:other,query:{retailer:'1',store}})).data.totals.redeem,0);
  const { data:{ audit, accounts } } = await request(studio,{ cookie:marketing });
  for (const action of ['campaign.approve','campaign.edit','campaign.pass-limit','directory.update']) {
    assert.ok(audit.some(event => event.action===action && event.actor==='marketing'));
  }
  assert.ok(audit.some(event => event.action==='campaign.submit' && event.actor==='retailer'));
  assert.ok(accounts.every(account => !Object.hasOwn(account, 'codeHash')));
  await issue('retailer',store);
  assert.equal((await request(studio,{ cookie:retailer, query:{session:'1'} })).data.account,null);

  // Competing staff updates must always leave a manager who can sign in.
  const second = await request(studio, { cookie:marketing, body:{
    action:'issue', role:'marketing', id:'deputy', name:'Deputy',
  } });
  const deputy = await signIn('deputy', second.data.code);
  const results = await Promise.all([
    request(studio, { cookie:marketing, body:{action:'disable',id:'deputy'} }),
    request(studio, { cookie:deputy, body:{action:'disable',id:'marketing'} }),
  ]);
  assert.equal(results.filter(r => r.code === 200).length, 1);
  const sessions = await Promise.all([marketing,deputy].map(cookie =>
    request(studio, { cookie, query:{session:'1'} })));
  assert.equal(sessions.filter(r => r.data.account?.role === 'marketing').length, 1);
});
