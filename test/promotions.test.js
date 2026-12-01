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
 assert.match(promos.catalogue('Weekly'),/Make time for lunch/);
 await promos.moderate('preview-0','withdraw');assert.doesNotMatch(promos.shelf('mugg-and-bean'),/Make time for lunch/);
 await promos.moderate('preview-0','approve');assert.match(promos.shelf('mugg-and-bean'),/Make time for lunch/);
});
