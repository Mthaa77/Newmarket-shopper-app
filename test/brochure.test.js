import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import exhibitions from '../api/exhibitions.js';
import studio from '../api/studio.js';
import { brochureDirectory } from '../src/brochure-directory.js';
import { brochureSearch, sitePlanView } from '../src/brochure-views.js';
import { today } from '../src/campaigns.js';
import { findPlace, todayHours, tradingStatus } from '../src/data.js';
import { applyDirectory, readDirectoryUpdate } from '../src/directory-content.js';

test('the brochure preserves all reference listings and connects mapped courts to the app', () => {
  const rows = brochureDirectory.flatMap(([, entries]) => entries);
  assert.equal(rows.length, 72);
  assert.deepEqual(rows.filter(([, , id]) => !findPlace(id)).map(([name]) => name), ['Ackermans Connect']);
  assert.match(brochureSearch('Court 2').join(''), /#\/site-plan\/courts\/2/);
  assert.match(sitePlanView('courts', '2'), /\/api\/wayfinding\?qr=%2Fmap%2Fcourt-2/);
});

test('directory updates distinguish Sunday, holidays and one-off centre and store hours', () => {
  const weekly = { weekday: '09:00–18:00', saturday: '09:00–17:00', sunday: '09:00–15:00', holiday: '10:00–14:00' };
  const centre = { id: 'centre-hours', ...weekly, exceptions: '2026-12-25 Closed' };
  const store = { id: 'dis-chem', ...weekly, exceptions: '2026-12-25 10:00–12:00',
    name: 'Dis-Chem', unit: '9', phone: '', description: 'Pharmacy' };
  assert.equal(readDirectoryUpdate({ ...centre, exceptions: '2026-02-30 Closed' }), null);
  assert.equal(readDirectoryUpdate({ ...centre, exceptions: '2026-12-25 Closed\n2026-12-25 09:00–10:00' }), null);
  try {
    applyDirectory({ 'centre-hours': readDirectoryUpdate(centre), 'dis-chem': readDirectoryUpdate(store) });
    assert.equal(todayHours(new Date('2026-12-16T09:00:00+02:00')), '10:00–14:00');
    assert.equal(todayHours(new Date('2026-12-20T09:00:00+02:00')), '09:00–15:00');
    const christmas = new Date('2026-12-25T10:30:00+02:00');
    assert.equal(tradingStatus(findPlace('dis-chem'), christmas).state, 'open');
    assert.equal(tradingStatus(null, christmas).state, 'closed');
  } finally { applyDirectory({}); }
});

async function request(handler, { body, query = {}, cookie, key } = {}) {
  const res = {
    code: 200, headers: {}, setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; }, json(data) { this.data = data; }, end() {},
  };
  await handler({ body, query, method: body ? 'POST' : 'GET', headers: { host:'localhost','content-type':'application/json', origin:'http://localhost', 'sec-fetch-site':'same-origin', cookie, authorization: key && 'Bearer ' + key } }, res);
  return res;
}

test('exhibition enquiries are retry-safe and private, and confirmed courts cannot overlap', {
  skip: !process.env.TEST_REDIS_REST_URL,
}, async t => {
  const namespace = 'exhibition-test-' + randomUUID().slice(0, 8);
  const variables = {
    VERCEL_ENV: 'preview', PROMOTIONS_PREVIEW_NAMESPACE: namespace, PROMOTIONS_PREVIEW_FIXTURES: '0',
    PROMOTION_NAMED_ACCOUNTS: '1', PROMOTION_BOOTSTRAP_KEY: 'exhibition-bootstrap-test',
    PROMOTION_ADMIN_KEY: 'exhibition-admin-test', EXHIBITIONS_LIVE: '1',
    UPSTASH_REDIS_REST_URL: process.env.TEST_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN: 'test',
  };
  for (const [name,value] of Object.entries(variables)) {
    const original = process.env[name];
    process.env[name] = value;
    t.after(() => { if (original === undefined) delete process.env[name]; else process.env[name] = original; });
  }
  const redis = async (...args) => (await (await fetch(variables.UPSTASH_REDIS_REST_URL, { method:'POST', body:JSON.stringify(args) })).json()).result;
  t.after(async () => {
    const keys = await redis('KEYS', 'newmarket:campaigns:v1:preview:' + namespace + '*');
    if (keys.length) await redis('DEL', ...keys);
  });
  const setup = await request(studio, { key:variables.PROMOTION_BOOTSTRAP_KEY, body:{ action:'bootstrap', id:'marketing', name:'Marketing' } });
  const login = await request(studio, { body:{ action:'login', id:'marketing', code:setup.data.code } });
  const cookie = login.headers['Set-Cookie'].split(';')[0];
  const body = { action:'enquire', id:randomUUID(), court:'2', start:today(), end:today(), rules:true,
    organisation:'Test exhibitor', contact:'Private Contact', email:'test@example.com', description:'Demonstration' };
  assert.equal((await request(exhibitions, { body:{ ...body, end:'2026-02-30' } })).code, 400);
  assert.equal((await request(exhibitions, { body })).code, 201);
  assert.equal((await request(exhibitions, { body })).data.reference, body.id);
  assert.equal((await request(exhibitions, { body:{ ...body, description:'Different request' } })).code, 409);
  assert.equal((await request(exhibitions, { query:{ staff:'1' } })).code, 403);
  assert.equal((await request(exhibitions, { body:{ ...body, id:randomUUID() } })).code, 201);
  const inbox = await request(exhibitions, { cookie, query:{ staff:'1' } });
  assert.equal(inbox.data.records.length, 2);
  const [first, second] = inbox.data.records;
  const review = { action:'review', approvedCourt:'2', status:'confirmed', quote:5500,
    contract:true, paid:true, published:true, title:'Test showcase', summary:'Product demonstration' };
  const submit = (record, fields) => request(exhibitions, { cookie, body:{ ...review, id:record.id, revision:record.revision, ...fields } });
  assert.equal((await submit(first, { paid:false })).code, 400);
  const decisions = await Promise.all([submit(first), submit(second)]);
  assert.deepEqual(decisions.map(response => response.code).sort(), [200,409]);
  const published = (await request(exhibitions)).data.events;
  assert.equal(published.length, 1);
  assert.deepEqual(Object.keys(published[0]).sort(), ['court','end','id','start','summary','title']);
  const success = decisions.find(response => response.code === 200).data.record;
  assert.equal((await submit(success, { status:'declined', published:false })).code, 200);
  assert.deepEqual((await request(exhibitions)).data.events, []);
});
