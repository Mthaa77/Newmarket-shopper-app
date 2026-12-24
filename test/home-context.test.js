import test from 'node:test';
import assert from 'node:assert/strict';
import {homeContext} from '../src/home-context.js';
import {contextAction} from '../src/context-actions.js';
import {homeView} from '../src/views.js';
import {setHoursVerified, centreExceptions} from '../src/data.js';
import {refresh} from '../src/promotions.js';
import {today, samples} from '../src/campaigns.js';
const places=[{id:'one',name:'First store'},{id:'two',name:'Second store'}];
test('home prioritises saved visits and parking without inventing a next stop',()=>{
 const empty=homeContext({state:{wander:[],visited:[],car:null},directory:places});
 assert.deepEqual(empty.actions.map(x=>x.id),['stores','map','arrival','offers']);assert.equal(empty.resume,null);
 const visit=homeContext({state:{wander:['one','two'],visited:['one'],car:{bay:'A4'}},directory:places});
 assert.equal(visit.resume.next,'Second store');assert.equal(visit.resume.count,2);
 assert.equal(homeContext({state:{wander:[],car:{bay:'A4'}},directory:places}).resume.bay,'A4');
 assert.equal(homeContext({state:{wander:['unknown']},directory:places}).resume,null);
});
test('context action has a valid destination and is absent from protected and map routes',()=>{
 assert.deepEqual(contextAction('home',{wander:['one'],car:{bay:'A4'}}).route,['wander']);
 assert.deepEqual(contextAction('explore',{wander:[],car:{bay:'A4'}}).route,['commute']);
 for(const page of ['studio','redeem-pass','navigate','place','wander'])assert.equal(contextAction(page,{wander:['one']}),null);
 assert.equal(contextAction('home',{wander:[]}),null);
});
test('home renders usable task links and does not claim backup power or free parking',()=>{
 const html=homeView({wander:[],visited:[],car:null,favourites:[],bookmarks:[]});
 for(const href of ['#/navigate','#/promotions','#/commute','#/directory/shop'])assert.ok(html.includes('href="'+href+'"'),href);
 assert.doesNotMatch(html,/Backup power ready|Free open-air parking|Peak terrace dining/);
 const quick = html.match(/<section class="today-actions"[\s\S]*?<\/section>/)[0];
 assert.deepEqual([...quick.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['#/directory/shop','#/navigate','#/commute','#/promotions']);
 const start = ['aria-label="Featured at Newmarket"', 'aria-label="Quick actions"', 'id="gallery-title">A look around', 'Trading hours', 'About Newmarket', 'Around Alberton', 'Open 360° Explorer','Exhibit at Newmarket'];
 let position = -1;
 for (const key of start) {
   const next = html.indexOf(key, position + 1);
   assert.ok(next > position, key);
   position = next;
 }
 assert.equal((html.match(/href="#\/navigate"/g) || []).length,2);
 const gallery=html.match(/<section class="section gallery-section"[\s\S]*?<\/section>/)[0];
 assert.match(gallery,/href="#\/navigate"/);
 assert.equal((gallery.match(/data-scene=/g)||[]).length,7);
 assert.ok(html.indexOf('gallery-section') < html.indexOf('class="day-more"'));
 assert.doesNotMatch(html,/data-carousel="home-spotlight"/);
});

const emptyState={wander:[],visited:[],car:null,favourites:[],bookmarks:[]};

test('Home shows a labelled published schedule while live hours load, then the verified SAST status', () => {
 const midnight = new Date('2026-12-08T22:16:00Z');
 try {
   setHoursVerified(false);
   let html = homeView(emptyState, null, midnight);
   assert.match(html,/Published today: 09:00–18:00/);
   assert.doesNotMatch(html,/Hours unavailable|data-status="open"/);
   setHoursVerified(true);
   html = homeView(emptyState, null, midnight);
   assert.match(html,/Closed · Opens at 09:00/);
   assert.match(html,/<time data-home-clock datetime="00:16">00:16<\/time>/);
   assert.match(homeView(emptyState,null,new Date('2026-12-09T07:00:00Z')),/Open now/);
   assert.match(homeView(emptyState,null,new Date('2026-12-09T16:00:00Z')),/Closed now/);
   centreExceptions['2026-12-09'] = '10:00–16:00';
   html = homeView(emptyState, null, midnight);
   assert.match(html,/Opens at 10:00/);
   assert.match(homeView(emptyState,null,new Date('2026-12-09T14:00:00Z')),/Closed now/);
 } finally {
   delete centreExceptions['2026-12-09'];
   setHoursVerified(true);
 }
});

test('Home features one active published offer, never a demo, future or expired listing', async () => {
 const original = globalThis.fetch;
 const day = today();
 const base = {store:'checkers-hyper',cover:'groceries',start:day,end:day,status:'approved',period:'Weekly'};
 async function load(items) {
   globalThis.fetch = async () => new Response(JSON.stringify({mode:'live',items}), {headers:{'content-type':'application/json'}});
   await refresh();
 }
 try {
   await load(samples(day));
   let html = homeView(emptyState);
   assert.match(html,/Your day at Newmarket/);
   const feature = html.match(/<section class="day-hero"[\s\S]+?<\/section>/)[0];
   assert.match(feature,/newmarket-entrance\.webp/);
   assert.match(feature,/href="#\/plan-trip"/);
   assert.doesNotMatch(html,/View promotion/);
   await load([
     ...samples(day),
     {...base,id:'expired',title:'Expired offer',start:'2000-01-01',end:'2000-01-02',featured:true},
     {...base,id:'future',title:'Future offer',start:'2099-01-01',end:'2099-01-02',featured:true},
     {...base,id:'second',title:'Second published offer'},
     {...base,id:'lead',title:'Featured published offer',featured:true},
   ]);
   html = homeView(emptyState);
   assert.match(html,/Featured published offer/);
   assert.match(html,/Checkers Hyper · Ends \d{1,2} /);
   assert.match(html,/href="#\/promotion\/lead"/);
   assert.equal((html.match(/View promotion/g)||[]).length,1);
   assert.doesNotMatch(html,/Second published offer|Expired offer|Future offer|Make time for lunch/);
 } finally {
   await load([]);
   globalThis.fetch = original;
 }
});

test('next stop, parking and completed trips take priority over the generic visit card',()=>{
 const trip={...emptyState,wander:['dis-chem'],car:{bay:'South 2'}};
 assert.match(homeView(trip),/My Visit · Next stop/);
 assert.match(homeView({...trip,visited:trip.wander}),/Find my car/);
 assert.match(homeView({...trip,visited:trip.wander,car:null}),/All stops done/);
});

test('a partial itinerary shows saved stops and allows adding the rest', async () => {
  const {plannerView} = await import('../src/views.js');
  const html = plannerView('errands', {wander:['dis-chem']});
  assert.match(html, /1 selected/);
  assert.match(html, /value="dis-chem" checked disabled/);
  assert.equal((html.match(/ checked/g) || []).length, 1);
  assert.match(html, /Open saved plan/);
  assert.match(html, /data-action="planner-save"/);
});
