import test from 'node:test';
import assert from 'node:assert/strict';
import { experiences, findMatches, findPlace, groups, mall, offers, placeLocation, places, todayHours } from '../src/data.js';
import { initialMap, listedMarkers, mapResults, mapView } from '../src/map.js';
import { mapArrivalView } from '../src/map-arrival.js';
import { googleDirections, googleMapEmbed } from '../src/mall-location.js';
import { directoryView, eventView, exploreView, searchResults, transportView } from '../src/views.js';
import { pathFor, safe } from '../src/ui.js';

test('mall listings have unique ids and configured categories', () => {
  assert.equal(places.length,72);
  assert.equal(places.length,new Set(places.map(place => place.id)).size);
  assert(places.every(place => Object.hasOwn(groups[place.group].categories,place.category)));
  for (const [group,config] of Object.entries(groups)) {
    for (const name of Object.keys(config.categories)) assert(directoryView(group,name).includes(safe(name)));
  }
  assert(offers.every(offer => findPlace(offer.place)));
  assert(experiences.every(item => eventView(item.id)));
});

test('search handles name variants, accents, units and missing entries', () => {
  assert.deepEqual(findMatches(places,' FOOD   LOVERS ').map(place => place.id).sort(),['food-lovers-market','seattle-coffee-company']);
  assert(findMatches(places,'  CAFES ').some(place => place.id === 'mugg-and-bean'));
  assert(findMatches(places,'11').some(place => place.id === 'checkers-hyper'));
  assert.match(searchResults('no such store'),/No results/);
});

test('store locator uses known units and directs visitors to the published layout', () => {
  const map = initialMap('place','checkers-hyper');
  assert.equal(map.selected,'checkers-hyper');
  assert.match(mapResults(map),/Shop 11/);
  assert(mapView(map).includes(mall.map));
  assert.match(mapResults(initialMap('amenity','washroom')),/published layout/);
  assert.equal(placeLocation(findPlace('plumblink-plus')),'Shop number unavailable');
  assert.equal(placeLocation(findPlace('webuycars')),'Parking Lot Pod');
  assert.match(searchResults('Makro'),/Standalone store/);
  assert.match(mapResults(initialMap('place','makro')),/destination=Makro\+Alberton/);
  assert.equal(findPlace('decathlon'),undefined);
  assert.equal(findPlace('mr-price-home').unit,'59');
  assert.equal(findPlace('yuppiechef').unit,'37');
  assert.equal(placeLocation(findPlace('seattle-coffee-company')), 'At Food Lover’s Market');
  map.query = 'virgin active';
  assert.deepEqual(listedMarkers(map).map(place => place.id),['virgin-active']);
});

test('standard centre schedule follows the Johannesburg local day', () => {
  assert.equal(todayHours(new Date('2026-11-27T22:01:00Z')),'09:00–17:00');
  assert.equal(todayHours(new Date('2026-11-28T22:01:00Z')),'09:00–15:00');
  assert.equal(todayHours(new Date('2026-11-29T22:01:00Z')),'09:00–18:00');
});

test('public and observed holidays use holiday hours in Johannesburg', () => {
  assert.equal(todayHours(new Date('2026-12-24T22:00:00Z')),'09:00–15:00');
  assert.equal(todayHours(new Date('2026-12-25T22:00:00Z')),'09:00–15:00');
  assert.equal(todayHours(new Date('2027-03-22T09:00:00Z')),'09:00–15:00');
  assert.equal(todayHours(new Date('2027-03-29T09:00:00Z')),'09:00–15:00');
});

test('unknown routes and special characters resolve safely', () => {
  assert.equal(exploreView('constructor'),null);
  assert.equal(directoryView('shop','<unknown>'),null);
  assert.equal(transportView('constructor',{}),null);
  assert.equal(pathFor('directory','services','Banking & ATMs'),'#/directory/services/Banking%20%26%20ATMs');
  assert.equal(safe('<>&"\''),'&lt;&gt;&amp;&quot;&#39;');
});

test('every suggested visit resolves to directory listings and recognises previously saved stops', async () => {
  const { plannerView, visitPlans } = await import('../src/views.js');
  for (const [id,plan] of Object.entries(visitPlans)) {
    assert(plan.stops.every(stop => findPlace(stop)));
    assert.match(plannerView(id,{wander:[]}),/Save these stops/);
    assert.match(plannerView(id,{wander:plan.stops}),/Open saved plan/);
  }
});

test('the gallery uses published photos and the locator uses the supplied reference', async () => {
  const { photos } = await import('../src/media.js');
  const { homeView } = await import('../src/views.js');
  const markup = homeView({wander:[]});
  for (const photo of [photos.exterior,photos.entrance,photos.cafe]) assert(markup.includes(photo.url));
  assert(mapView(initialMap()).includes(photos.layout.url));
});

test('map trace stays on the supplied artwork and omits the historical unit 59 tenant', async () => {
  const {artwork, buildings, entrancePins, planPoint, shopPins} = await import('../src/map-layout.js');
  assert.deepEqual(planPoint([artwork.width,artwork.height]),['100.0000%','100.0000%']);
  assert.equal(artwork.width / artwork.height,2048 / 1446);
  const points = [...Object.values(shopPins),...entrancePins.map(pin => pin.point),...buildings.flatMap(building => building.outline)];
  assert(points.every(([x,y]) => x >= 0 && x <= artwork.width && y >= 0 && y <= artwork.height));
  assert(Object.keys(shopPins).length > 30);
  assert.equal(shopPins['mr-price-home'],undefined);
});

test('arrival directions reach the same mall for each travel mode', () => {
  const embed = new URL(googleMapEmbed);
  assert.equal(embed.hostname,'www.google.com');
  assert.equal(embed.searchParams.get('output'),'embed');
  for (const mode of ['driving','walking','transit']) {
    const route = new URL(googleDirections(mode));
    assert.equal(route.pathname,'/maps/dir/');
    assert.equal(route.searchParams.get('api'),'1');
    assert.equal(route.searchParams.get('destination'),embed.searchParams.get('q'));
    assert.equal(route.searchParams.get('travelmode'),mode);
    assert.equal(route.searchParams.get('origin'),null);
  }
  assert.equal(new URL(googleDirections('unsupported')).searchParams.get('travelmode'),'driving');
  assert.match(mapArrivalView('walking'),/<iframe[^>]*title="Google Maps location of Mall at Newmarket in Alberton"/);
  assert.match(mapArrivalView('walking'),/value="walking" checked/);
  assert.doesNotMatch(mapView(initialMap()),/map-google-frame/);
});
