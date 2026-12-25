import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDINGS, MARKERS, DECALS, PARCELS } from '../public/maps/g1-plan.js';
import { gateRoute } from '../public/maps/g1-walks.js';
import { places, findPlace } from '../src/data.js';
import { matchesStore, modelPoint, modelRoute, modelVisit } from '../src/map-model.js';
import { initialMap, mapResults, visitModel } from '../src/map.js';
import { savedView } from '../src/views.js';
import { siteUnit } from '../src/site-units.js';

test('each confirmed 2026 listing maps to exactly one G1 footprint, including shared units', () => {
  assert.equal(BUILDINGS.length,62);
  const listings=places.filter(siteUnit);
  assert.equal(listings.length,52);
  for (const place of listings) {
    const matches=BUILDINGS.filter(b=>matchesStore({unit:b.num,name:b.name,kind:'store'},place));
    assert.equal(matches.length,1,place.id);
    const moved={...place,mapUnitChanged:true};
    assert.equal(matchesStore({kind:'store',unit:matches[0].num},moved),false);
    assert.equal(modelPoint(moved),null);
  }
});

test('all five G1 gates route from the visible marker to the selected 2026 shop', () => {
  // Markers F, G and H are landmarks in the G1 legend, not entrances.
  const gates=MARKERS.filter(m=>/^[A-E]$/.test(m.k));
  assert.equal(gates.length,5);
  for (const {k,at} of gates) {
    for (const place of places.filter(siteUnit)) {
      const route=modelRoute(k.toLowerCase(),place.id);
      assert.deepEqual(route.points[0],at);
      assert.deepEqual(route.points.at(-1),modelPoint(place));
      assert.ok(route.points.flat().every(Number.isFinite));
      assert.ok(route.meters>0 && route.minutes>0);
    }
  }
  assert.equal(gateRoute('Z',[500,500]),null);
});

test('precinct landmarks share the scene coordinates without suggesting pedestrian crossings', () => {
  for (const {name,at} of DECALS) {
    const [place]=places.filter(p=>matchesStore({kind:'dining',name},p));
    assert.deepEqual(modelPoint(place),at);
    assert.equal(modelRoute('a',place.id),null);
  }
  const makro=PARCELS.find(p=>p.id==='makro');
  assert.ok(matchesStore({kind:'site',name:makro.name},findPlace('makro')));
  assert.deepEqual(modelPoint(findPlace('makro')),[109,605]);
});

test('G1 itineraries keep the original order and never draw past a missing stop', () => {
  const complete=modelVisit('c',['woolworths','dis-chem']);
  assert.equal(complete.gate,'C');
  assert.deepEqual(complete.points[0],MARKERS.find(m=>m.k==='C').at);
  assert.deepEqual(complete.points.at(-1),complete.pins.at(-1).point);
  const partial=modelVisit('c',['woolworths','mr-price-home','dis-chem']);
  assert.deepEqual(partial.pins.map(p=>p.number),[1,3]);
  assert.deepEqual(partial.points,[]);
  assert.deepEqual(modelVisit('a',['kfc','woolworths']).points,[]);
  assert.equal(modelVisit('a',['mr-price-home']),null);
});

test('My Visit follows the preferred view and keeps legacy-only stops on the original plan',()=>{
  const ids=['woolworths','dis-chem'];
  const state=initialMap('visit','','3d','',ids);
  assert.equal(state.mode,'3d');
  assert.ok(state.start);
  assert.deepEqual(visitModel(state,ids).pins.map(pin=>pin.id),ids);
  assert.equal(initialMap('visit','','2d','',ids).mode,'2d');
  assert.equal(initialMap('visit','','3d','',['bidvest-waltons','dis-chem']).mode,'2d');
  assert.match(savedView('wander',{wander:['woolworths'],visited:[]}),/href="#\/navigate\/visit"/);
});

test('sharing a map selection includes a gate only when the view can show the route',()=>{
  const route=mapResults(initialMap('from','c','3d','woolworths'));
  assert.match(route,/data-action="share-map"[^>]*data-id="woolworths" data-gate="c"/);
  assert.match(mapResults(initialMap('place','woolworths')),/data-gate=""/);
  assert.doesNotMatch(mapResults(initialMap('from','c','3d','mr-price-home')),/data-action="share-map"/);
});
