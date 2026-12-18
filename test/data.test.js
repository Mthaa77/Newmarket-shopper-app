import test from 'node:test';
import assert from 'node:assert/strict';
import { experiences, findMatches, findPlace, groups, isOpenNow, mall, offers, parking, placeLocation, places, todayHours, tradingStatus } from '../src/data.js';
import { initialMap, listedMarkers, mapResults, mapView } from '../src/map.js';
import { mapArrivalView } from '../src/map-arrival.js';
import { googleDirections, googleEntranceDirections, googleEntranceEmbed, googleEntrancePin } from '../src/mall-location.js';
import { directoryView, eventView, exploreView, placeView, savedView, searchResults, transportView } from '../src/views.js';
import { pathFor, placeRow, safe } from '../src/ui.js';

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

test('search handles name variants, accents, units, synonyms and missing entries', () => {
  assert.deepEqual(findMatches(places,' FOOD   LOVERS ').map(place => place.id).sort(),['food-lovers-market','seattle-coffee-company']);
  assert(findMatches(places,'  CAFES ').some(place => place.id === 'mugg-and-bean'));
  assert(findMatches(places,'11').some(place => place.id === 'checkers-hyper'));
  assert(findMatches(places,'atm').some(place => place.category === 'Banking & ATMs'));
  assert(findMatches(places,'specs').some(place => place.id === 'icare-optometrist'));
  assert(findMatches(places,'coffee').some(place => place.id === 'seattle-coffee-company'));
  assert(findMatches(places,'hardware').some(place => place.id === 'builders-warehouse'));
  assert(findMatches(places,'braai').some(place => place.id === 'bruchs-biltong'));
  assert(findMatches(places,'chekers').some(place => place.id === 'checkers-hyper'));
  const ranked = [{name:'Other',unit:'11',description:'Checkers',category:''},{name:'Checkers',unit:'12',description:'',category:''}];
  assert.equal(findMatches(ranked,'checkers')[0].name,'Checkers');
  assert.equal(findMatches(ranked,'11')[0].unit,'11');
  assert.match(searchResults('coffee'),/Stores &amp; dining|Stores & dining/);
  assert.match(searchResults('coffee'),/Visit trails/);
  assert.match(searchResults('coffee open now'),/Open now|confirmed open hours/);
  assert.match(searchResults('no such store'),/No results/);
});

test('an unmapped retailer profile offers the general map and does not claim to be open', () => {
  const place = {...findPlace('checkers-hyper'), id:'synthetic-unmapped', hours:[]};
  const page = placeView(place,{wander:[],visited:[]});
  assert.match(page,/detail-monogram/);
  assert.match(page,/Retailer hours unconfirmed/);
  assert.match(page,/View centre map/);
  assert.doesNotMatch(page,/View shop location/);
  assert.match(placeRow(place),/View centre map/);
  assert.doesNotMatch(placeRow(place),/#\/navigate\/place\/synthetic-unmapped/);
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

test('live tradingStatus and isOpenNow reflect SAST hours and store overrides', () => {
  assert.equal(tradingStatus(null, new Date('2026-12-01T10:00:00+02:00')).state, 'open');
  assert.equal(tradingStatus(null, new Date('2026-12-01T17:15:00+02:00')).state, 'closing');
  assert.equal(tradingStatus(null, new Date('2026-12-01T07:30:00+02:00')).state, 'closed');
  assert.equal(isOpenNow(null, new Date('2026-12-01T18:30:00+02:00')), false);
  assert.equal(tradingStatus(null, new Date('2026-12-25T14:30:00+02:00')).state, 'closing');

  const closedSundayPlace = { id: 'sample', hours: ['08:00–17:00', '08:00–13:00', 'Closed'] };
  assert.equal(tradingStatus(closedSundayPlace, new Date('2026-11-29T11:00:00+02:00')).state, 'closed');
  assert.equal(isOpenNow(closedSundayPlace, new Date('2026-11-29T11:00:00+02:00')), false);
  assert.equal(tradingStatus(closedSundayPlace, new Date('2026-12-01T08:30:00+02:00')).state, 'open');
  assert.equal(tradingStatus({id:'unknown'}, new Date('2026-12-01T10:00:00+02:00')).state, 'unknown');
  assert.equal(isOpenNow({id:'unknown'}, new Date('2026-12-01T10:00:00+02:00')), false);
  assert.equal(tradingStatus({id:'partial',hours:['By appointment','','']}, new Date('2026-12-01T10:00:00+02:00')).state, 'unknown');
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

test('wayfinding helpers compute routes, entrance suggestions and walk ordering', async () => {
  const { entranceForParking, entrancePins, nearestEntranceForStops, orderStopsForWalk, shopPins, walkingRoute } = await import('../src/map-layout.js');
  assert.equal(entranceForParking('heidelberg'), 'b');
  const suggestion = nearestEntranceForStops(['checkers-hyper', 'dis-chem']);
  assert(suggestion?.entrance?.id);
  const ordered = orderStopsForWalk(['builders-warehouse', 'checkers-hyper', 'dis-chem'], 'b');
  assert.equal(ordered.length, 3);
  assert.equal(ordered[0], 'checkers-hyper');
  const route = walkingRoute(entrancePins[0].point, shopPins['builders-warehouse']);
  assert(route.points.length >= 2);
  assert(route.meters >= 20);
  assert(route.minutes >= 1);
  assert(typeof route.direction === 'string');

  const routeMap = initialMap('from', 'a', '2d', 'checkers-hyper');
  assert.match(mapResults(routeMap), /min walk/);
  assert.match(mapView(routeMap), /id="map-route-svg"/);

  const visitMap = initialMap('visit');
  assert.equal(visitMap.visitMode, true);
  assert.match(mapResults(visitMap, { visitStops: ['checkers-hyper', 'dis-chem'] }), /My Visit · 2 stops/);
});

test('saved visit progress and find-my-car summary render expected shopper details', () => {
  const wanderHtml = savedView('wander', {
    wander: ['checkers-hyper', 'dis-chem'],
    visited: ['checkers-hyper'],
    favourites: [],
  });
  assert.match(wanderHtml, /1 of 2 stops visited/);
  assert.match(wanderHtml, /Suggested entrance:/);
  assert.match(wanderHtml, /Suggest an order/);

  const carHtml = transportView('find-my-car', {
    car: { garage: 'heidelberg', entrance: 'b', bay: 'Row 4 near pillars', savedAt: '11:20' },
    carPhoto: 'data:image/jpeg;base64,abc',
  });
  assert.match(carHtml, /Saved at 11:20 SAST/);
  assert.match(carHtml, /Heidelberg Road side/);
  assert.match(carHtml, /Row 4 near pillars/);
  assert.match(carHtml, /Show entrance on mall map/);
  assert.match(carHtml, /car-saved-photo/);
});

test('arrival directions keep the selected approach for each travel mode', () => {
  const embed = new URL(googleEntranceEmbed('c'));
  assert.equal(embed.hostname,'www.google.com');
  assert.equal(embed.searchParams.get('output'),'embed');
  for (const mode of ['driving','walking','transit']) {
    const route = new URL(googleEntranceDirections('c', mode));
    assert.equal(route.pathname,'/maps/dir/');
    assert.equal(route.searchParams.get('api'),'1');
    assert.equal(route.searchParams.get('destination'),embed.searchParams.get('q'));
    assert.equal(route.searchParams.get('travelmode'),mode);
    assert.equal(route.searchParams.get('origin'),null);
  }
  assert.equal(new URL(googleDirections('unsupported')).searchParams.get('travelmode'),'driving');
  assert.match(mapArrivalView('walking'),/<iframe[^>]*title="Google Maps entrance approach at Mall at Newmarket in Alberton"/);
  assert.match(mapArrivalView('walking'),/value="walking" checked/);
  assert.doesNotMatch(mapView(initialMap()),/map-google-frame/);
});

test('mall-experience features power time-of-day guidance, nearby pairings, trails, rideshare gates and loading bays', async () => {
  const {
    centreNotices, nearbyPairings, passportStatus, rideshareNote, storeQuickAction, visitMoment,
  } = await import('../src/mall-experience.js');
  const { commuteView, eventsView, placeView, serviceView, sharedVisitView } = await import('../src/views.js');

  assert.equal(visitMoment(new Date('2026-12-01T09:15:00+02:00')).id, 'morning');
  assert.equal(visitMoment(new Date('2026-12-01T12:30:00+02:00')).id, 'midday');
  assert.equal(visitMoment(new Date('2026-12-01T16:15:00+02:00')).id, 'afternoon');
  assert.equal(visitMoment(new Date('2026-12-01T20:00:00+02:00')).id, 'evening');
  assert(centreNotices().some(n => n.id === 'power'));

  const pairings = nearbyPairings('dis-chem', 3);
  assert.equal(pairings.length, 3);
  assert(pairings.every(item => item.place.id !== 'dis-chem' && item.route?.minutes >= 1));

  assert.equal(storeQuickAction(findPlace('icare-optometrist'))?.label, 'Book an eye test');
  assert.equal(storeQuickAction(findPlace('spur'))?.label, 'Call to book / order');

  const completedPassport = passportStatus({ visited: ['checkers-hyper', 'dis-chem', 'spur'] });
  assert.equal(completedPassport.completed, true);
  assert.equal(passportStatus({ visited: ['checkers-hyper', 'food-lovers-market', 'woolworths'] }).completed, false);

  assert.match(rideshareNote('b').message, /Entrance B \(Heidelberg Road\)/);
  assert.match(placeView(findPlace('builders-warehouse'), { wander: [], visited: [] }), /While you’re nearby/);
  assert.match(placeView(findPlace('builders-warehouse'), { wander: [], visited: [] }), /Easy loading & access/);
  assert.match(commuteView({ wander: [], car: null }, 'c'), /Entrance C/);
  assert.match(commuteView({ wander: [], car: null }, 'c'), /Bulky loading/);
  assert.match(serviceView('accessibility'), /Single-level open-air concourse/);
  assert.match(eventsView(), /Curated 3-stop mall trails/);
  assert.match(sharedVisitView(['checkers-hyper', 'spur']), /Save all 2 stops to My Visit/);
});

test('enterprise trust pages, verification metadata, 18+ notices and hub governance health render accurately', async () => {
  const { isAgeRestricted, trustMetadata } = await import('../src/mall-experience.js');
  const { trustFooter, trustView } = await import('../src/trust.js');
  const { directoryView, hoursView, placeView, referenceView } = await import('../src/views.js');
  const { studioHub } = await import('../src/studio-hub.js');

  assert.equal(isAgeRestricted(findPlace('checkers-liquor')), true);
  assert.equal(isAgeRestricted(findPlace('goldrush-bingo')), true);
  assert.equal(isAgeRestricted(findPlace('vuse')), true);
  assert.equal(isAgeRestricted(findPlace('checkers-hyper')), false);

  const liquorHtml = placeView(findPlace('checkers-liquor'), { wander: [], visited: [] });
  assert.match(liquorHtml, /18\+ Responsible Retail/);
  assert.match(liquorHtml, /Directory audit: 4 Dec 2026/);
  assert.match(liquorHtml, /Suggest a store correction/);

  assert.match(directoryView('shop'), /72 verified centre listings/);
  assert.match(hoursView(), /Holiday &amp; centre schedule governance|Holiday & centre schedule governance/);
  assert.match(referenceView(), /Moolman Group Property Profile/);
  assert.match(trustView('privacy'), /One-tap erasure/);
  assert.match(trustView('terms'), /Data provenance/);
  assert.match(trustView('support'), /id="trust-feedback-form"/);
  assert.match(trustView('support'), /011 907 1000/);
  assert.match(trustFooter(), new RegExp(trustMetadata.auditShort));

  const hubHtml = studioHub({ tab: 'overview', mode: 'live', admin: true, campaigns: [], week: null });
  assert.match(hubHtml, /Directory &amp; governance health/);
  assert.match(hubHtml, />72</);
});

test('arrival view renders Smart-Gate Entrance A-E selector, coordinate directions and 360 links', async () => {
  const { arrivalGates, gateById, streetViewForGate } = await import('../src/mall-location.js');
  const { gateWalkPreview, nearestGateForPlace, rideshareNote } = await import('../src/mall-experience.js');
  const { commuteView, homeView, placeView, savedView, transportView } = await import('../src/views.js');

  assert.equal(arrivalGates.length, 5);
  assert.equal(gateById('b').road, 'Heidelberg Road');

  const walkStops = gateWalkPreview('c', ['checkers-hyper']);
  assert.equal(walkStops.length, 1);
  assert.equal(walkStops[0].id, 'checkers-hyper');
  assert(walkStops[0].minutes >= 1 && walkStops[0].meters > 0);
  assert.equal(nearestGateForPlace('checkers-hyper')?.id, 'c');

  const arrivalHtml = mapArrivalView('driving', { visitStops: ['checkers-hyper'] });
  assert.match(arrivalHtml, /My Visit suggests Entrance C/);
  assert.match(arrivalHtml, /Entrance C · Ascot Road/);
  assert.match(arrivalHtml, /id="gmp-arrival-stage"/);
  assert.match(arrivalHtml, /id="arrival-stage-switcher"/);
  assert.match(arrivalHtml, /data-view-mode="streetview"/);
  assert.match(mapArrivalView('driving', { gate: 'c', view: 'entrances' }), /data-view-mode="entrances"/);
  assert.equal((arrivalHtml.match(/class="arrival-plan-pin"/g) || []).length, 5);
  assert.match(arrivalHtml, /aria-label="Pin Entrance C · Ascot Road" aria-pressed="true"/);
  assert.match(arrivalHtml, /newmarket-entrance-plan\.webp/);
  assert.match(arrivalHtml, /<iframe[^>]+title="Street View · Entrance C · Ascot Road approach/);
  assert.match(arrivalHtml, /Drag to look around · Captured Mar 2026/);
  const pins = new Set();
  const panoramas = arrivalGates.map(gate => {
    const camera = streetViewForGate(gate.id);
    const params = new URL(camera.link).searchParams;
    const gatePage = mapArrivalView('driving', { gate: gate.id, view: 'streetview' });
    assert.equal(params.get('pano'), camera.pano);
    assert.equal(params.get('heading'), String(camera.heading));
    assert.match(gatePage, /data-view-mode="streetview"/);
    assert.ok(gatePage.includes(camera.embed));
    assert.ok(camera.embed.includes(camera.pano));
    const pin = new URL(googleEntrancePin(gate.id));
    const query = pin.searchParams.get('query');
    assert.equal(pin.pathname, '/maps/search/');
    assert.equal(query, `${camera.location.lat.toFixed(6)},${camera.location.lng.toFixed(6)}`);
    assert.equal(new URL(googleEntranceDirections(gate.id)).searchParams.get('destination'), query);
    assert.equal(new URL(googleEntranceEmbed(gate.id)).searchParams.get('q'), query);
    const pickup = rideshareNote(gate.id);
    assert.equal(new URL(pickup.whatsapp).searchParams.get('text'), pickup.shareText);
    assert.ok(pickup.shareText.endsWith(pin.href));
    assert.ok(gatePage.includes(`data-arrival-share aria-label="Share Entrance ${gate.label} on WhatsApp"`));
    pins.add(query);
    return camera.pano;
  });
  assert.equal(pins.size, 5);
  assert.equal(new Set(panoramas).size, 5);
  assert.match(arrivalHtml, /Open indoor map from Entrance C/);
  assert.match(arrivalHtml, /<details class="arrival-deck-card arrival-curbside">/);
  assert.match(arrivalHtml, /Copy pickup point/);
  assert.match(arrivalHtml, /Inside walk from Entrance C to My Visit/);

  assert.match(homeView({ wander: ['checkers-hyper'] }), /Recommended entry: Gate C/);
  assert.match(homeView({ wander: [] }), /Open 360° Explorer/);
  const commuteHtml = commuteView({ wander: [], car: null }, 'c');
  assert.match(commuteHtml, /360° Gate preview/);
  assert.match(commuteHtml, /data-rideshare-share/);
  assert.match(placeView(findPlace('builders-warehouse'), { wander: [], visited: [] }), /360° gate preview/);
  assert.match(placeView(findPlace('checkers-hyper'), { wander: [], visited: [] }), /Gate C in 360°/);
  assert.match(savedView('wander', { wander: ['checkers-hyper'], visited: [], favourites: [] }), /360° Entrance C/);
  assert.match(transportView('find-my-car', { car: { garage: 'heidelberg', entrance: 'b', bay: 'Row 4' } }), /360° Entrance B/);
  assert.match(mapResults(initialMap('from', 'c')), /Find a shop from here/);
});

test('explore portal counts cover all listings; Home puts the store directory above the other portals', async () => {
  const { exploreMallTiles, homeView } = await import('../src/views.js');
  const portals = exploreMallTiles();
  assert.deepEqual(portals.map(item => item.theme), ['gold', 'red', 'blue', 'royal']);
  assert.equal(portals.reduce((sum, item) => sum + item.count, 0), places.length);

  const html = homeView({ wander: [] });
  assert.match(html, /class="section explore-mall-section"/);
  assert.match(html, /href="#\/directory\/shop"[^>]*>.*Find a store/);
  assert.doesNotMatch(html, /overview-tile--gold/);
  for (const portal of portals.filter(item => item.id !== 'shop')) {
    assert(html.includes(`overview-tile--${portal.theme}`));
    assert(html.includes(portal.countLabel));
    assert(html.includes(portal.cta));
  }
});

test('revamped explore view renders themed hubs and precinct guide cleanly', async () => {
  const { renderExploreView } = await import('../src/explore-directory.js');
  assert.equal(renderExploreView('constructor'), null);

  const shopExplore = exploreView('shop');
  assert.match(shopExplore, /explore-tab--gold/);
  assert.match(shopExplore, /Browse by category/);
  assert.match(shopExplore, /Store spotlight/);

  const precinctExplore = exploreView('precinct');
  assert.match(precinctExplore, /More around Mall at Newmarket/);
  assert.match(precinctExplore, /Five entrance gates at a glance/);
  assert.match(precinctExplore, /Gate E/);
});

test('directory sorting, A-Z grouping, compact list layout and inline details render accurately', async () => {
  const { groupPlacesByLetter, sortDirectoryPlaces } = await import('../src/explore-directory.js');
  const { directoryResults } = await import('../src/views.js');

  const shopPlaces = places.filter(p => p.group === 'shop');
  const byUnit = sortDirectoryPlaces(shopPlaces, 'unit');
  const firstUnitMatch = String(byUnit[0].unit || '').match(/^(\d+)/);
  assert.ok(firstUnitMatch && Number(firstUnitMatch[1]) <= 10);

  const mixedSample = [
    { id: 'closed-one', name: 'Zebra Store', hours: ['08:00–12:00', '08:00–12:00', 'Closed'] },
    { id: 'open-one', name: 'Alpha Store', hours: ['08:00–20:00', '08:00–20:00', '08:00–20:00'] },
  ];
  const openFirst = sortDirectoryPlaces(mixedSample, 'open', new Date('2026-12-01T15:00:00+02:00'));
  assert.equal(openFirst[0].id, 'open-one');

  const buckets = groupPlacesByLetter(sortDirectoryPlaces(shopPlaces, 'az'));
  assert.ok(buckets.length >= 10);
  assert.ok(buckets.every(b => b.letter.length === 1 && b.items.length > 0));

  const cardsHtml = directoryView('shop', '', false, { sort: 'az', layout: 'cards', savedIds: ['checkers-hyper'] });
  assert.match(cardsHtml, /directory-az-bar/);
  assert.match(cardsHtml, /directory-card-grid/);
  assert.match(cardsHtml, /Hours, phone & access/);
  assert.match(cardsHtml, /In My Visit/);

  const listHtml = directoryResults('shop', '', '', false, { sort: 'unit', layout: 'list', savedIds: ['checkers-hyper'] });
  assert.match(listHtml, /Sorted by shop number/);
  assert.match(listHtml, /directory-compact-rows/);
  assert.doesNotMatch(listHtml, /directory-az-bar/);
});

test('trip estimators, route companions, closing countdown and car meetup sharing work cleanly', async () => {
  const {
    carMeetupNote, companionsAlongRoute, estimateVisitRoute, tradingCountdownLabel,
  } = await import('../src/mall-experience.js');
  const { menuView } = await import('../src/navigation.js');
  const { catalogue } = await import('../src/promotions.js');
  const { commuteView, homeView, placeView, savedView, transportView } = await import('../src/views.js');

  const estimate = estimateVisitRoute(['checkers-hyper', 'dis-chem', 'mugg-and-bean']);
  assert.equal(estimate.stopCount, 3);
  assert.equal(estimate.mappedCount, 3);
  assert.ok(estimate.gate?.label);
  assert.ok(estimate.totalMeters > 0 && estimate.walkMinutes >= 2 && estimate.errandMinutes > estimate.walkMinutes);

  const companions = companionsAlongRoute(['checkers-hyper', 'builders-warehouse'], 3);
  assert.equal(companions.length, 3);
  assert.ok(companions.every(c => c.place && c.place.id !== 'checkers-hyper' && c.place.id !== 'builders-warehouse'));

  const countdown = tradingCountdownLabel(null, new Date('2026-12-01T17:45:00+02:00'));
  assert.equal(countdown, 'Closes in 15 min');

  const meetup = carMeetupNote({ garage: 'heidelberg', entrance: 'b', bay: 'Row 2' }, 'mugg-and-bean', parking);
  assert.match(meetup.message, /Heidelberg Road/);
  assert.match(meetup.message, /Mugg & Bean/);
  assert.match(meetup.whatsapp, /^https:\/\/wa\.me\/\?text=/);

  const nonPhotoHtml = placeView(findPlace('builders-warehouse'), { wander: [], visited: [] });
  assert.match(nonPhotoHtml, /detail-visual--crest/);
  assert.match(nonPhotoHtml, /store-schedule-card/);
  assert.match(nonPhotoHtml, /Published centre hours/);

  const homeHtml = homeView({ wander: [] });
  assert.match(homeHtml, /home-concierge-band/);
  assert.match(homeHtml, /data-action="open-now-directory"/);

  const wanderHtml = savedView('wander', {
    wander: ['checkers-hyper', 'builders-warehouse'],
    visited: ['checkers-hyper'],
    favourites: [],
  });
  assert.match(wanderHtml, /visit-route-metrics/);
  assert.match(wanderHtml, /visit-done-pill/);
  assert.match(wanderHtml, /On your route/);
  assert.match(wanderHtml, /saved-trolley-hint/);

  const carHtml = transportView('find-my-car', {
    car: { garage: 'heidelberg', entrance: 'b', bay: 'Bay 12' },
    carMeetup: 'mugg-and-bean',
  });
  assert.match(carHtml, /arrive-hub-nav/);
  assert.match(carHtml, /data-car-meetup/);
  assert.match(carHtml, /Copy car &amp; meetup pin|Copy car & meetup pin/);
  assert.match(commuteView({ wander: [], car: null }, 'a'), /arrive-hub-nav/);

  const menuHtml = menuView();
  assert.doesNotMatch(menuHtml, /Decathlon/i);
  assert.match(menuHtml, /data-action="open-suggestions"/);

  assert.match(catalogue('All', 'all'), /Checking offers/);
});

test('partial trips never present a complete itinerary or a made-up shortcut',()=>{
  const wander=['dis-chem','woolworths'];
  const result=savedView('wander',{wander,visited:[]});
  assert.match(result,/1 of 2 stops mapped/);
  assert.doesNotMatch(result,/Suggested entrance:|visit-route-metrics|Suggest an order|On your route/);
  assert.match(mapResults(initialMap('visit'),{visitStops:wander}),/Woolworths · Store plan only/);
  assert.match(mapResults(initialMap('visit'),{visitStops:['the-crazy-store']}),/The Crazy Store · Location pending/);
});

test('routines survive finishing a trip and stay out of the share link',()=>{
  const state={wander:[],visited:[],routine:['dis-chem']};
  assert.match(savedView('wander',state),/Start my routine/);
  const result=savedView('wander',{...state,wander:['checkers-hyper']});
  assert.match(result,/Replace routine/);
  assert.doesNotMatch(result,/wa.me[^"]*dis-chem/);
  assert.match(searchResults('pharmacy'),/2 stores · 1 trail/);
});

test('curated trails recognise all three checked stops even in one category',()=>{
  const wander=['builders-warehouse','bruchs-biltong','checkers-hyper'];
  assert.match(savedView('wander',{wander,visited:wander}),/Trail complete/);
  assert.doesNotMatch(savedView('wander',{wander,visited:wander.slice(1)}),/Trail complete/);
});
