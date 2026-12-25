import { units, siteUnit, siteHref } from '../src/site-units.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {findMatches, findPlace, places} from '../src/data.js';
import {newDraft, suggestedOrder, tripSummary, visitBuilder} from '../src/visit-builder.js';
import {discoverySuggestions, newStop, placesForNeed, splitErrands, taskMatches} from '../src/errands.js';
import {mapView, initialMap, mapResults, visitModel} from '../src/map.js';
import {shopPins} from '../src/map-layout.js';
import {estimateVisitRoute, passportStatus} from '../src/mall-experience.js';
import {renderDirectoryResults} from '../src/explore-directory.js';
import {homeView,savedView} from '../src/views.js';
import {stops, walkthroughHref} from '../src/concourse.js';

const base = {wander:[], favourites:[], visited:[], routine:[], bookmarks:[], stamps:[]};
const coffeeRun = ['mugg-and-bean','dis-chem','checkers-hyper'];
const ids = term => findMatches(places,term).map(p=>p.id);

test('the full centre directory includes banking, dining and lifestyle in both layouts', () => {
  assert.equal(places.length,72);
  for (const layout of ['cards','list']) {
    const markup = renderDirectoryResults('all','','',false,{layout});
    assert.equal((markup.match(/class="directory-cell"/g) || []).length, places.length);
    for (const p of places) assert.ok(markup.includes('href="#/place/'+p.id+'"'),p.name);
  }
  assert.match(renderDirectoryResults('shop','','fnb'),/href="#\/directory\/all"/);
  assert.match(renderDirectoryResults('all','','Woolies'),/Woolworths/);
});

test('unit lookups handle ranged units, letter suffixes, shared shops and adjacent lots', () => {
  for (const term of ['11','Shop 11','winkel 11','store number 11','#11','unit no. 11']) {
    assert.deepEqual(ids(term),['checkers-hyper','checkers-medirite']);
  }
  assert.deepEqual(ids('19a'),['the-crazy-store']);
  assert.deepEqual(ids('46'),['absa-and-atms']);
  assert.deepEqual(ids('17'),['incredible-connection']);
  assert.deepEqual(ids('1611'),[]);
});

test('local vocabulary, common store names and an unfamiliar term resolve safely', () => {
  for (const [term,id] of [
    ['Woolies','woolworths'], ['Apteek','dis-chem'], ['ikhemisi','dis-chem'],
    ['koffie','mugg-and-bean'], ['ikhofi','mugg-and-bean'], ['coffee shop','mugg-and-bean'],
    ['kruideniersware','checkers-hyper'], ['takkies','mr-price-sport'],
    ['Mugg and Bean','mugg-and-bean'], ['dischem','dis-chem'], ['chekers','checkers-hyper'],
    ['unfindablexyz',''],
  ]) assert.equal(newStop(term).id,id,term);
  assert.equal(ids('groceries')[0],'checkers-hyper');
  assert.ok(!ids('boots').includes('bargain-books'));
  assert.ok(!placesForNeed('checkers').some(p=>p.id==='checkers-liquor'));
  assert.equal(newStop('Checkers Liquor').id,'checkers-liquor');
});

test('shortcuts and suggestions distinguish errands from facilities, parking and arrivals', () => {
  assert.deepEqual(splitErrands('Mugg & Bean + groceries, pharmacy then books; ATM'),['Mugg & Bean','groceries','pharmacy','books','ATM']);
  assert.equal(taskMatches('ingang C')[0].href,'#/navigate/from/c');
  assert.equal(taskMatches('indawo yokupaka')[0].href,'#/transport/find-my-car');
  assert.equal(taskMatches('indlu yangasese')[0].href,'#/service/washrooms');
  assert.equal(taskMatches('amahora')[0].href,'#/hours');
  assert.equal(taskMatches('carpets').length,0);
  assert.match(discoverySuggestions('coffee + ATM'),/href="#\/plan-trip\/list\/coffee%20%2B%20ATM"/);
  assert.match(discoverySuggestions('Woolies'),/href="#\/place\/woolworths"/);
  assert.doesNotMatch(discoverySuggestions('Woolies'),/View Woolworths on map/);
});

test('a draft allows a shop swap, respects time and merges each new stop once in order', () => {
  const draft=newDraft('coffee + pharmacy + groceries + COFFEE');
  assert.deepEqual(draft.items.map(row=>row.id),coffeeRun);
  draft.minutes=30;
  const summary=tripSummary(draft);
  assert.equal(summary.estimate.gate.id,'c');
  assert.ok(summary.difference>0);
  assert.match(visitBuilder(draft,base),/min over/);
  draft.minutes=90;
  draft.items[2].id='food-lovers-market';
  const prior=['fnb-and-atms','dis-chem'];
  const merged=tripSummary(draft,prior);
  assert.deepEqual(merged.ids,[...prior,'mugg-and-bean','food-lovers-market']);
  assert.deepEqual(prior,['fnb-and-atms','dis-chem']);
  assert.ok(merged.difference<0);
  assert.deepEqual(tripSummary(newDraft('apteek + Dis-Chem')).newIds,['dis-chem']);
  assert.match(visitBuilder(draft,base),/value="food-lovers-market" selected/);
});

test('unmatched requests stay editable, do not inject markup or offer a fictitious route', () => {
  const draft=newDraft('coffee + <testx onclick="noop">');
  assert.ok(tripSummary(draft).unresolved);
  const html=visitBuilder(draft,base);
  assert.doesNotMatch(html,/<testx|vb-gate/);
  assert.match(html,/data-action="draft-edit"/);
  assert.match(html,/data-action="draft-save" disabled/);
  assert.match(html,/&lt;testx onclick=&quot;noop&quot;&gt;/);
});

test('missing pins suppress the line and totals but retain every visit stop', () => {
  const draft=newDraft('coffee + Woolies + groceries');
  const summary=tripSummary(draft);
  assert.equal(summary.estimate,null);
  assert.equal(summary.ids.length,3);
  assert.equal(summary.mapped.length,2);
  assert.equal(suggestedOrder(summary.ids),summary.ids);
  assert.match(visitBuilder(draft,base),/2 of 3 stops mapped/);
  const state=initialMap('visit','','2d','',summary.ids);
  assert.equal(state.start,'');
  assert.deepEqual(visitModel(state,summary.ids).points,[]);
  assert.deepEqual(visitModel(state,summary.ids).pins.map(p=>p.number),[1,3]);
  assert.doesNotMatch(mapView(state,{visitStops:summary.ids}),/map-route-line/);
  assert.match(mapResults(initialMap('place','woolworths','2d')),/Map pin pending/);
  assert.doesNotMatch(mapResults(initialMap('place','woolworths')),/Map pin pending/);
  assert.deepEqual(visitModel({...state,mode:'3d'},summary.ids).pins.map(p=>p.number),[1,2,3]);
});

test('a complete visit fits the 2D reference with a gate, a route and ordered markers', () => {
  const state=initialMap('visit','','2d','',coffeeRun);
  assert.equal(state.mode,'2d');
  assert.equal(state.start,'c');
  assert.ok(state.camera.zoom>1);
  const model=visitModel(state,coffeeRun);
  assert.deepEqual(model.pins.map(p=>p.id),coffeeRun);
  assert.equal(model.gate,'C');
  assert.ok(model.points.length>=4);
  assert.ok(model.points.flat().every(n=>n>=0 && n<=1));
  assert.equal(visitModel({...state,selected:coffeeRun[0]},coffeeRun),null);
  const html=mapView(state,{visitStops:coffeeRun});
  assert.match(html,/map-route-line/);
  for(const num of [1,2,3])assert.ok(html.includes('data-visit-order="'+num+'"'));
  assert.match(mapResults(initialMap('from','c','2d','dis-chem')),/2024 brochure/);
});

function* permutations(list) {
  if (!list.length) yield [];
  for(const id of list) for(const rest of permutations(list.filter(other=>other!==id))) yield [id,...rest];
}

test('shorter walk matches an exhaustive comparison, including two tenants at the same point', () => {
  const input=[...coffeeRun,'builders-warehouse','checkers-medirite'];
  const before=[...input];
  for (const gate of ['a','c','e']) {
    const distance=stops=>estimateVisitRoute(stops,gate).totalMeters;
    const best=Math.min(...Array.from(permutations(input),distance));
    const order=suggestedOrder(input,gate);
    assert.deepEqual(new Set(order),new Set(input));
    assert.deepEqual(input,before);
    assert.equal(distance(order),best);
    assert.equal(suggestedOrder(order,gate),order);
  }
});

test('long plans use a bounded fallback that never drops stores or lengthens the estimated walk', () => {
  const input=Object.keys(shopPins).slice(0,20).reverse();
  const next=suggestedOrder(input);
  assert.deepEqual(new Set(next), new Set(input));
  assert.ok(estimateVisitRoute(next).totalMeters<=estimateVisitRoute(input).totalMeters);
});

test('the active trip resumes at the next stop and returns to parking when complete', () => {
  const state={...base,wander:coffeeRun,visited:coffeeRun.slice(0,1),car:{bay:'A & B',garage:'ascot',entrance:'c'}};
  assert.match(homeView(state),/My Visit · Next stop/);
  assert.match(savedView('wander',state),/aria-label="Mark Dis-Chem as done"/);
  assert.match(savedView('wander',state),/aria-label="Stops visited" aria-valuenow="1"/);
  const done=savedView('wander',{...state,visited:coffeeRun});
  assert.match(done,/Visit complete/);
  assert.match(done,/A &amp; B/);
  assert.match(done,/Open parking/);
  assert.doesNotMatch(done,/class="visit-next-done"/);
  assert.doesNotMatch(done.match(/href="https:\/\/wa\.me[^"]+"/)?.[0] || '',/A%20%26%20B/);
  assert.match(passportStatus({visited:['checkers-hyper','food-lovers-market','woolworths']}).summary,/different mall category/);
});

test('court directions are linked only for traced, unchanged frontages', () => {
  assert.equal(Object.keys(stops).length,5);
  for (const id of Object.keys(stops)) {
    assert.equal(walkthroughHref(findPlace(id)),'/public/navigate/?shop='+id);
    assert.equal(walkthroughHref({...findPlace(id),mapUnitChanged:true}),'');
  }
  assert.equal(walkthroughHref(findPlace('dis-chem')),'');
  assert.equal(walkthroughHref({id:'constructor'}),'');
});

test('the 2026 plan separates matching shop outlines from route coverage', () => {
  const mapped=places.filter(siteUnit);
  assert.equal(mapped.length,52);
  assert.equal(mapped.filter(p=>!shopPins[p.id]).length,11);
  assert.equal(siteHref(findPlace('woolworths')),'#/site-plan/stores/woolworths');
  assert.equal(siteUnit(findPlace('woolworths'))[0],'63');
  assert.equal(siteUnit(findPlace('checkers-medirite')),siteUnit(findPlace('checkers-hyper')));
  assert.equal(siteHref(findPlace('spur')),'');
  assert.equal(siteHref({...findPlace('woolworths'),mapUnitChanged:true}),'');
  const links=units.flatMap(unit=>unit[4]);
  assert.equal(links.length,new Set(links).size);
  for(const id of links) {
    const place=findPlace(id);
    const [number,x,y,footprint]=siteUnit(place);
    assert.ok(footprint.split(' ').length>=3 && Number.isFinite(x) && Number.isFinite(y));
    if (!['bay-wash','webuycars','absa-and-atms','vodacom-repair-store'].includes(id))assert.equal(place.unit,number,id);
  }
});
