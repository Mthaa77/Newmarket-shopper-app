import test from 'node:test';
import assert from 'node:assert/strict';
import {active,today,ordered,samples} from '../src/campaigns.js';
import {findMatches,places} from '../src/data.js';
import * as promos from '../src/promotions.js';
test('offers cross Johannesburg midnight and expire after the final day',()=>{
 const c=samples('2026-11-30')[0];
 assert.equal(today(new Date('2026-11-29T22:01Z')),'2026-11-30');
 assert.ok(active(c,'2026-12-06'));assert.ok(!active(c,'2026-12-07'));assert.ok(!active({...c,status:'withdrawn'},c.start));
 assert.equal(ordered([{...c,id:'old',featuredAt:1},{...c,id:'new',featuredAt:2}])[0].id,'new');
});
test('shopper intent finds relevant listings',()=>{
 for(const q of ['lunch','chemist','checkrs'])assert.ok(findMatches(places,q).length,q);
});
test('preview submission, approval, store placement and withdrawal',async()=>{
 const values=new Map();globalThis.localStorage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 globalThis.fetch=async()=>new Response(null,{status:404});await promos.refresh();
 assert.match(promos.catalogue('Weekly'),/temporarily unavailable/);
 globalThis.fetch=async()=>Response.json({mode:'preview'});await promos.refresh();
 assert.match(promos.catalogue('Weekly'),/Make time for lunch/);
 await promos.moderate('preview-0','withdraw');assert.doesNotMatch(promos.shelf('mugg-and-bean'),/Make time for lunch/);
 await promos.moderate('preview-0','approve');assert.match(promos.shelf('mugg-and-bean'),/Make time for lunch/);
});

test('an empty live catalogue excludes samples without tracking or issuing a voucher', async t => {
 const writes=[];
 t.mock.method(globalThis,'fetch',async (url,options)=>{
   if(options?.method === 'POST') writes.push(url);
   return Response.json({mode:'live',items:[]});
 });
 const originalLocation=globalThis.location;
 globalThis.location={href:'https://newmarket.example/#/promotions'};
 t.after(()=>{globalThis.location=originalLocation;});
 await promos.refresh();
 const catalogue=promos.catalogue('All');
 assert.doesNotMatch(catalogue,/Demo offer/);
 assert.doesNotMatch(catalogue,/Make time for lunch/);
 assert.doesNotMatch(promos.catalogue('Monthly'),/Fresh picks for your basket/);
 const detail=promos.detail('preview-0',{bookmarks:[],wander:[]});
 assert.match(detail,/Promotion unavailable/);
 assert.doesNotMatch(detail,/Claim Weekend Pass/);
 assert.doesNotMatch(detail,/newmarket\.example%2F%23%2Fpromotion%2Fpreview-0/);
 promos.track('preview-0','view');
 assert.deepEqual(writes,[]);
});

test('urgency labels, cross-category filters, saved deal wallet and group highlights work accurately', async t => {
 globalThis.fetch = async () => Response.json({mode:'preview'});
 const originalLocation = globalThis.location;
 globalThis.location = { href: 'https://newmarket.example/#/promotions' };
 t.after(() => { globalThis.location = originalLocation; });
 await promos.refresh();

 assert.equal(promos.daysRemaining('2026-12-08', '2026-12-06'), 2);
 assert.equal(promos.urgencyLabel('2026-12-05', '2026-12-06'), 'Offer ended');
 assert.equal(promos.urgencyLabel('2026-12-06', '2026-12-06'), 'Ends today');
 assert.equal(promos.urgencyLabel('2026-12-07', '2026-12-06'), 'Ends tomorrow');
 assert.equal(promos.urgencyLabel('2026-12-09', '2026-12-06'), '3 days left');
 assert.match(promos.urgencyLabel('2026-12-12', '2026-12-06'), /^Until /);

 const all = samples('2026-12-06');
 assert.ok(promos.filterCampaigns(all, { period: 'EndingSoon', day: '2026-12-06' }).length >= 2);
 assert.ok(promos.filterCampaigns(all, { group: 'shop', day: '2026-12-06' }).some(c => c.store === 'woolworths'));
 assert.ok(promos.filterCampaigns(all, { group: 'entertain', day: '2026-12-06' }).some(c => c.store === 'virgin-active'));
 assert.ok(promos.filterCampaigns(all, { group: 'services', day: '2026-12-06' }).some(c => c.store === 'dis-chem'));
 assert.equal(promos.filterCampaigns(all, { query: 'pharmacy', day: '2026-12-06' })[0]?.store, 'dis-chem');

 const catWithWallet = promos.catalogue('All', 'all', { bookmarks: ['preview-0', 'preview-3'], wander: ['mugg-and-bean'] }, '');
 assert.match(catWithWallet, /offers-wallet/);
 assert.match(catWithWallet, /Pin 1 offer store to My Visit/);
 assert.match(catWithWallet, /id="offer-search"/);
 assert.doesNotMatch(catWithWallet, /<a\b[^>]*>(?:(?!<\/a>)[\s\S])*?<button/i);
 assert.match(catWithWallet, /Nearest entry: Entrance [A-E] · [A-Z]/);

 assert.deepEqual(promos.savedOfferStores(['preview-0', 'preview-3', 'preview-0']), ['mugg-and-bean', 'woolworths']);
 for (const group of ['dine', 'shop', 'entertain', 'services']) {
   const highlight = promos.groupPromotionHighlight(group);
   assert.ok(highlight?.offer?.id, group);
   assert.ok(highlight?.photo, group);
 }

 const detailMarkup = promos.detail('preview-0', { bookmarks: ['preview-0'], wander: [] });
 assert.match(detailMarkup, /More offers at Newmarket/);
 assert.match(detailMarkup, /Store details/);
});
