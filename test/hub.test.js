import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import studio from '../api/studio.js';
import campaigns from '../api/campaigns.js';
import { hashAccountSecret } from '../lib/studio-access.js';
import { presentationEnabled } from '../lib/showcase.js';
import { today } from '../src/campaigns.js';

const secret = randomUUID();
const id = 'mugg-and-bean';
const endpoint = process.env.TEST_REDIS_REST_URL;
const enabled = endpoint && /^http:\/\/(127\.0\.0\.1|localhost):\d+\/?$/.test(endpoint);
function settings(t) {
  const namespace='showcase-'+randomUUID().slice(0,8);
  const vars = {
    VERCEL_ENV:'preview', PROMOTIONS_PREVIEW_NAMESPACE:namespace, PROMOTION_NAMED_ACCOUNTS:'1',
    PROMOTION_ADMIN_KEY:randomUUID(),UPSTASH_REDIS_REST_URL:endpoint||'http://localhost:9999',
    UPSTASH_REDIS_REST_TOKEN:'test', NEWMARKET_PRESENTER_HASH:hashAccountSecret(secret),
  };
  for (const [k,v] of Object.entries(vars)) {
    const old = process.env[k];
    process.env[k]=v;
    t.after(()=>{if(old===undefined)delete process.env[k];else process.env[k]=old;});
  }
}

async function send(handler, cookie, body, query={}, origin='http://localhost') {
  const res={
    headers:{}, code:200,
    setHeader(k,v){this.headers[k]=v;},
    status(n){this.code=n;return this;},json(r){this.data=r;},end(){},
  };
  await handler({headers:{cookie,host:'localhost',origin},method:body?'POST':'GET',body,query},res);
  res.cookie=res.headers['Set-Cookie']?.split(';')[0];
  assert.equal(res.headers['Cache-Control'],'no-store');
  return res;
}
const open = (role='marketing') => send(studio,null,{action:'present',role,code:secret});
const workspace = cookie => send(studio,cookie,null,{workspace:'1'});
const offer = () => ({action:'submit',store:id,cover:'coffee',period:'Weekly',start:today(),end:today(),title:'Coffee tasting',terms:'Test only',requestId:randomUUID()});

test('presentation requires all preview guardrails and never runs in production',t=>{
  settings(t);
  assert.equal(presentationEnabled({isPreview:true}),true);
  assert.equal(presentationEnabled({isPreview:false}),false);
  for(const [key,other] of [['VERCEL_ENV','production'],['PROMOTION_NAMED_ACCOUNTS','0'],['PROMOTIONS_PREVIEW_NAMESPACE','unrelated'],['NEWMARKET_PRESENTER_HASH','']]){
    const previous=process.env[key];
    process.env[key]=other;
    assert.equal(presentationEnabled({isPreview:true}),false);
    process.env[key]=previous;
  }
});

test('presenter sessions enforce scope, expiry, rotation, logout and a repeatable rehearsal',{skip:!enabled},async t=>{
  settings(t);
  const signIn={action:'present',role:'marketing',code:secret};
  assert.equal((await send(studio,null,signIn,{},'https://other.example')).code,403);
  assert.equal((await send(studio,null,{...signIn,code:'wrong'})).code,401);
  assert.equal((await send(studio,null,{action:'switch',role:'marketing'})).code,403);
  const manager=await open();
  assert.equal(manager.code,200);
  assert.match(manager.headers['Set-Cookie'],/Max-Age=7200; HttpOnly; Secure; SameSite=Strict/);
  const initial=(await workspace(manager.cookie)).data;
  assert.equal(initial.campaigns.length,5);
  assert.ok(initial.account.presenter);
  assert.doesNotMatch(JSON.stringify(initial),/codeHash|NEWMARKET_PRESENTER_HASH/);
  assert.equal((await send(studio,manager.cookie,{action:'disable',id:'demo.retailer'})).code,403);
  const retailer=await send(studio,manager.cookie,{action:'switch',role:'retailer'});
  assert.equal(retailer.data.expiresAt,manager.data.expiresAt);
  assert.equal((await workspace(manager.cookie)).data.account,null);
  assert.ok((await workspace(retailer.cookie)).data.weekly.offers.every(c=>c.store===id));
  assert.equal((await send(studio,retailer.cookie,{action:'issue',id:'retailer'})).code,403);
  assert.equal((await workspace((await open()).cookie)).data.campaigns.length,5);
  await send(studio,retailer.cookie,{action:'logout'});
  assert.equal((await workspace(retailer.cookie)).data.account,null);
  const other=await open();
  process.env.NEWMARKET_PRESENTER_HASH=hashAccountSecret(randomUUID());
  assert.equal((await workspace(other.cookie)).data.account,null);
});

test('a pairing code works once across simultaneous sign-ins and cannot switch into the presentation',{skip:!enabled},async t=>{
  settings(t);
  const manager=(await open()).cookie;
  const issue={action:'issue',role:'retailer',id:'counter',name:'Test team',store:id};
  const issued=await send(studio,manager,issue);
  const pair=async()=> (await send(studio,manager,{action:'pair',id:'counter'})).data;
  const login=code=>send(studio,null,{action:'login',id:'counter',code});
  const {code,expiresAt}=await pair();
  assert.match(code,/^\d{8}$/);
  assert.ok(expiresAt>Date.now() && expiresAt<=Date.now()+600000);
  const results=await Promise.all([login(code),login(code)]);
  assert.deepEqual(results.map(r=>r.code).sort(),[200,401]);
  const session=results.find(r=>r.cookie);
  assert.equal((await send(studio,session.cookie,{action:'switch',role:'marketing'})).code,403);
  assert.equal((await login(issued.data.code)).code,200);
  const replacement=await pair();
  await send(studio,manager,issue);
  assert.equal((await login(replacement.code)).code,401);
  assert.equal((await workspace(session.cookie)).data.account,null);
  assert.doesNotMatch(JSON.stringify((await workspace(manager)).data.audit),new RegExp(code+'|'+issued.data.code));
});

test('retailer revisions, stale approvals, counting and private feedback survive role changes',{skip:!enabled},async t=>{
  settings(t);
  const manager=(await open()).cookie;
  const tenant=(await open('retailer')).cookie;
  const submit=offer();
  const change=(cookie,body)=>send(campaigns,cookie,body);
  const results=await Promise.all([change(tenant,submit),change(tenant,submit)]);
  const campaign=results[0].data.id;
  assert.equal(results[1].data.id,campaign);
  const request={action:'changes',id:campaign,revision:1,note:'Add the café opening time'};
  assert.equal((await change(tenant,request)).code,403);
  assert.equal((await change(manager,request)).code,200);
  const own=(await workspace(tenant)).data.weekly.offers.find(c=>c.id===campaign);
  assert.equal(own.reviewNote,request.note);
  const update={...submit,action:'resubmit',id:campaign,revision:2,terms:'Test only, 09:00'};
  assert.equal((await change(tenant,{...update,store:'dis-chem'})).code,403);
  assert.equal((await change(tenant,update)).code,200);
  assert.equal((await change(tenant,update)).code,409);
  assert.equal((await send(campaigns)).data.items.some(c=>c.id===campaign),false);
  const approval={action:'approve',id:campaign};
  assert.equal((await change(manager,{...approval,revision:1})).code,409);
  assert.equal((await change(manager,{...approval,revision:3})).code,200);
  assert.equal((await change(manager,{action:'feature',id:campaign})).code,200);
  const feed=(await send(campaigns)).data;
  assert.equal(feed.items.filter(c=>c.featured).length,1);
  assert.equal(feed.items.find(c=>c.featured).id,campaign);
  assert.doesNotMatch(JSON.stringify(feed),/requestFingerprint|reviewNote|demo\.retailer|revision/);
  assert.equal((await change(null,{action:'metric',id:campaign,event:'view'})).code,200);
  const desk=(await workspace(manager)).data;
  assert.equal(desk.week.series.at(-1).counts.view,1);
  assert.equal(desk.audit.filter(e=>e.action==='campaign.submit'&&e.target===campaign).length,1);
  assert.equal((await change(manager,{action:'withdraw',id:campaign})).code,200);
  assert.equal((await change(manager,approval)).code,409);
  assert.equal((await send(campaigns)).data.items.some(c=>c.id===campaign),false);
});

test('failed logins throttle only that channel and a verified pairing can restore staff access',{skip:!enabled},async t=>{
  settings(t);
  const manager=(await open()).cookie;
  const staffId='presentation';
  const issued=await send(studio,manager,{action:'issue',role:'retailer',id:staffId,name:'Test counter',store:id});
  assert.equal(issued.code,200);
  const login=code=>send(studio,null,{action:'login',id:staffId,code});
  for(let i=0;i<5;i++) assert.equal((await login('bad-code')).code,401);
  assert.equal((await login(issued.data.code)).code,429);
  assert.equal((await open('retailer')).code,200);
  const pair=await send(studio,manager,{action:'pair',id:staffId});
  assert.equal((await login(pair.data.code)).code,200);
  for(let i=0;i<5;i++) {
    const signed=await send(studio,null,{action:'present',role:'retailer',code:'mistyped'});
    assert.equal(signed.code,401);
  }
  assert.equal((await open()).code,429);
  assert.equal((await login(issued.data.code)).code,200);
  assert.equal((await workspace(manager)).data.account.id,'demo.marketing');
});
