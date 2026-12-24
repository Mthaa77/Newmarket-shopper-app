import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import studio from '../api/studio.js';
import directory from '../api/directory.js';
import exhibitions from '../api/exhibitions.js';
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
  await handler({headers:{cookie,host:'localhost','content-type':'application/json',origin},method:body?'POST':'GET',body,query},res);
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

test('shared exhibition demos reject real details and publish only reviewed samples',{skip:!enabled},async t=>{
  settings(t);
  const marketing=(await open()).cookie;
  const retailer=(await open('retailer')).cookie;
  const example={action:'example',court:'2',email:'ignore@example.com'};
  const list=async()=>(await send(exhibitions,null)).data;
  assert.deepEqual(await list(),{mode:'showcase',events:[]});
  assert.equal((await send(exhibitions,marketing,{action:'enquire'})).code,403);
  assert.equal((await send(exhibitions,retailer,example)).code,403);
  assert.equal((await send(exhibitions,null,example)).code,403);
  const post=body=>send(exhibitions,marketing,body);
  const first=await post(example);
  assert.equal(first.code,201);
  const reference=first.data.reference;
  assert.equal((await post(example)).data.reference,reference);
  const inbox=async()=>(await send(exhibitions,marketing,null,{staff:'1'})).data.records;
  const rows=await inbox();
  assert.equal(rows.length,1);
  assert.equal(rows[0].email,'');
  assert.equal((await list()).events.length,0);
  const publish={...rows[0],action:'review',status:'confirmed',contract:true,paid:true,published:true};
  assert.equal((await post({...publish,paid:false})).code,400);
  assert.equal((await post(publish)).code,200);
  assert.equal((await post(publish)).code,409);
  const [event]=(await list()).events;
  assert.equal(event.example,true);
  assert.equal(event.title,publish.title);
  assert.equal(event.id,reference);
  assert.equal(event.court,'2');
  assert.doesNotMatch(JSON.stringify(event),/contract|organisation|contact|email|quote|paid|revision/);
  await post({action:'example',court:'3'});
  const overlap=(await inbox()).find(row=>row.court==='3');
  assert.equal((await post({...publish,id:overlap.id,revision:overlap.revision})).code,409);
  const current=(await inbox()).find(row=>row.court==='2');
  assert.equal((await post({...current,action:'review',published:false})).code,200);
  assert.equal((await list()).events.length,0);
});

test('the live board aggregates current offer activity and hides the queue and private data',{skip:!enabled},async t=>{
  settings(t);
  const marketing=(await open()).cookie;
  const retailer=(await open('retailer')).cookie;
  const board=cookie=>send(studio,cookie,null,{results:'1'});
  assert.equal((await board(null)).code,403);
  assert.equal((await board(retailer)).code,403);
  const start=await board(marketing);
  assert.equal(start.code,200);
  const [first]=start.data.campaigns;
  assert.equal(start.data.campaigns.length,3);
  assert.equal(first.featured,true);
  assert.equal(first.counts.view,0);
  const placement=await send(campaigns,marketing,{action:'placement',id:first.id,type:'counter',label:'Test counter'});
  for(const body of [{event:'view'},{event:'view',source:placement.data.placement.id},{event:'save'}]) {
    assert.equal((await send(campaigns,null,{action:'metric',id:first.id,...body})).code,200);
  }
  const report=(await board(marketing)).data;
  assert.equal(report.day,today());
  assert.equal(report.campaigns[0].counts.view,2);
  assert.equal(report.campaigns[0].counts.save,1);
  assert.equal(report.campaigns[1].counts.view,0);
  assert.doesNotMatch(JSON.stringify(report),/account|audit|terms|codeHash|photo|Test counter|demo.marketing/);
  await send(campaigns,marketing,{action:'withdraw',id:first.id,revision:1});
  assert.equal((await board(marketing)).data.campaigns.length,2);
});

test('preview directory loads branch schedules and protects centre overrides on refresh',{skip:!enabled},async t=>{
  settings(t);
  const listing=async()=> (await send(directory)).data.records[id];
  const original=await listing();
  assert.equal(original.weekdays[4],'07:00–20:00');
  assert.equal(original.revision,undefined);
  const {cookie:manager}=await open();
  const {cookie:store}=await open('retailer');
  const update={action:'directory',id,revision:'',name:original.name,unit:original.unit,description:original.description,
    phone:original.phone,weekday:'07:00-19:00',friday:'07:00-21:00',saturday:'08:00-18:00',sunday:'08:00-18:00',
    holiday:'',exceptions:'2026-12-25 Closed'};
  const propose={action:'propose',id,note:'Extend Friday trading.'};
  assert.equal((await send(studio,store,propose)).code,200);
  const first=(await workspace(manager)).data.reviews[0];
  assert.equal((await send(studio,manager,{id,action:'reviewed',revision:first.revision})).code,200);
  assert.equal((await send(studio,store,propose)).code,200);
  const publish={...update,reviewRevision:first.revision};
  assert.equal((await send(studio,store,publish)).code,403);
  assert.equal((await send(studio,manager,publish)).code,409);
  assert.deepEqual(await listing(),original);
  assert.equal((await workspace(store)).data.weekly.pending,true);
  publish.reviewRevision=(await workspace(manager)).data.reviews[0].revision;
  assert.equal((await send(studio,manager,publish)).data.reviewClosed,true);
  assert.equal((await workspace(store)).data.weekly.pending,false);
  assert.equal((await send(studio,manager,publish)).code,409);
  const published=await listing();
  assert.equal(published.weekdays[4],'07:00–21:00');
  assert.equal(published.exceptionHours['2026-12-25'],'Closed');
  assert.equal(published.branchSource,undefined);
  assert.ok(published.revision);
  assert.equal((await send(studio,manager,{...update,revision:published.revision,friday:'bad'})).code,400);
  assert.deepEqual(await listing(),published);
  delete process.env.NEWMARKET_PRESENTER_HASH;
  assert.equal((await send(directory)).data.records['bargain-books'],undefined);
});
