import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import handler from '../api/passes.js';
import { passSvg } from '../src/pass-qr.js';
import { activityKey, createPlacement, readReport } from '../lib/campaign-attribution.js';
import {
  claimPass, confirmPass, issueStaffKey, passStatus, publicPass, setPassLimit,
} from '../lib/weekend-passes.js';
import { reportCsv, reportRows } from '../src/campaign-report.js';
import { holdMinutes } from '../src/pass-format.js';

async function redis(...command) {
  const response = await fetch(process.env.TEST_REDIS_REST_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(command),
  });
  const data = await response.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

test('a valid shopper QR opens a store-scoped staff screen', async () => {
  const request = async (store, qr) => {
    const res = {
      code: 200,
      setHeader() {},
      status(code) { this.code = code; return this; },
      send(svg) { this.svg = svg; },
      end() {},
    };
    await handler({ method: 'GET', headers: { host: 'preview.example' }, query: { store, qr } }, res);
    return res;
  };
  const svg = (await request('checkers-hyper','A12BC34DE567')).svg;
  assert.match(svg, /^<svg/);
  assert.equal(svg, passSvg('https://preview.example','checkers-hyper','A12BC34DE567'));
  assert.equal((await request('unknown-store','A12BC34DE567')).code, 400);
  assert.equal((await request('checkers-hyper','not a code')).code, 400);
});

test('Redis holds the last voucher once, releases it at expiry and credits its verified redemption', {
  skip: !process.env.TEST_REDIS_REST_URL,
}, async t => {
  const key = `weekend-test:${randomUUID()}`;
  const storage = { redis, key, adminKey:'local-test-admin' };
  t.after(async () => {
    const testKeys = await redis('KEYS', key + '*');
    if (testKeys.length) await redis('DEL', ...testKeys);
  });
  const now = Date.parse('2026-12-02T14:00:00+02:00');
  const day = '2026-12-02';
  const offer = { id:randomUUID(), store:'checkers-hyper', status:'approved', start:day, end:day, title:'Weekend test' };
  await redis('HSET', key, offer.id, JSON.stringify(offer));
  const placement = await createPlacement(storage, { id:offer.id, type:'entrance', label:'Entrance B', point:'b' });
  const right = await issueStaffKey(storage, offer.store);
  const other = await issueStaffKey(storage, 'dis-chem');
  assert.deepEqual(await setPassLimit(storage,{campaign:offer.id,limit:-1},now), ['invalid']);
  assert.deepEqual(await setPassLimit(storage,{campaign:offer.id,limit:1},now), ['ok']);
  const attempts = Array.from({length:8}, () => ({campaign:offer.id, visitor:randomUUID(), source:placement.id}));
  const results = await Promise.all(attempts.map(body => claimPass(storage,body,'',now)));
  assert.equal(results.filter(result => result[0] === 'ok').length, 1);
  assert.equal(results.filter(result => result[0] === 'sold-out').length, 7);

  const index = results.findIndex(result => result[0] === 'ok');
  const first = publicPass(results[index][1]);
  assert.equal(first.expiresAt, now + holdMinutes * 60000);
  assert.deepEqual(publicPass((await claimPass(storage,attempts[index],'',now+50))[1]), first);
  assert.deepEqual(await setPassLimit(storage,{campaign:offer.id,limit:0},now+50), ['below-stock-used']);
  assert.deepEqual(await passStatus(storage,{code:first.code,visitor:attempts[(index+1)%attempts.length].visitor},now), ['missing']);
  assert.deepEqual(await confirmPass(storage,{store:'dis-chem',code:first.code,request:randomUUID()},other,now), ['wrong-store']);
  assert.deepEqual(await confirmPass(storage,{store:offer.store,code:first.code,request:randomUUID()},other,now), ['unauthorized']);

  const nextTime = first.expiresAt;
  assert.deepEqual(await confirmPass(storage,{store:offer.store,code:first.code,request:randomUUID()},right,nextTime), ['expired']);
  assert.deepEqual(await passStatus(storage,{code:first.code,visitor:attempts[index].visitor},nextTime), ['expired']);
  const body = attempts[(index + 1) % attempts.length];
  const retries = await Promise.all(Array.from({length:3}, () => claimPass(storage,body,'',nextTime)));
  assert.equal(retries.every(result => result[0] === 'ok'), true);
  assert.equal(new Set(retries.map(result => publicPass(result[1]).code)).size, 1);
  const second = publicPass(retries[0][1]);
  assert.notEqual(second.code, first.code);
  const redemption = { store:offer.store, code:second.code, request:randomUUID() };
  const concurrent = await Promise.all([
    confirmPass(storage,redemption,right,nextTime + 50),
    confirmPass(storage,redemption,right,nextTime + 50),
  ]);
  assert.equal(concurrent.every(result => result[0] === 'ok'), true);
  assert.deepEqual(concurrent[0], concurrent[1]);
  assert.equal(publicPass(concurrent[0][1]).redeemedAt, nextTime + 50);
  assert.equal((await confirmPass(storage,{...redemption,request:randomUUID()},right,nextTime + 100))[0], 'already-redeemed');
  assert.equal((await passStatus(storage,{code:second.code,visitor:body.visitor},nextTime+100))[0], 'ok');
  assert.deepEqual(await claimPass(storage,{campaign:offer.id,visitor:randomUUID()},'',nextTime + 100), ['sold-out']);

  const report = await readReport(storage,day);
  const rows = reportRows([offer], report.placements, report.activity, offer.id);
  assert.deepEqual(rows[1].counts, {view:0,save:0,share:0,map:0,claim:2,redeem:1});
  assert.match(reportCsv(rows,day,day,()=>'Checkers'), /"Entrance B","Entrance poster","0","0","0","0","2","1"/);
  assert.equal(await redis('HGET',activityKey(key,day),`${offer.id}:${placement.id}:redeem`), '1');

  assert.notEqual(await issueStaffKey(storage,offer.store), right);
  assert.deepEqual(await confirmPass(storage,redemption,right,nextTime + 100), ['unauthorized']);
});

test('a final hold stops at Johannesburg midnight and withdrawal stops redemption', {
  skip: !process.env.TEST_REDIS_REST_URL,
}, async t => {
  const key = `weekend-test:${randomUUID()}`;
  const storage = { redis, key, adminKey:'local-test-admin' };
  t.after(async () => {
    const testKeys = await redis('KEYS', key + '*');
    if (testKeys.length) await redis('DEL', ...testKeys);
  });
  const now = Date.parse('2026-12-02T23:58:00+02:00');
  const offer = { id:randomUUID(), store:'checkers-hyper', status:'approved', start:'2026-12-02', end:'2026-12-02', passLimit:2 };
  const body = { campaign:offer.id, visitor:randomUUID() };
  await redis('HSET',key,offer.id,JSON.stringify(offer));
  assert.deepEqual(await claimPass(storage,body,'',now-86400000), ['inactive']);
  const saved = publicPass((await claimPass(storage,body,'',now))[1]);
  assert.equal(saved.expiresAt, Date.parse('2026-12-03T00:00:00+02:00'));
  const staffKey = await issueStaffKey(storage,offer.store);
  await redis('HSET',key,offer.id,JSON.stringify({...offer,status:'withdrawn'}));
  assert.deepEqual(await confirmPass(storage,{store:offer.store,code:saved.code,request:randomUUID()},staffKey,now+1), ['inactive']);
});
