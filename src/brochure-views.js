import { anchorIds, approachLabels, brochureMedia, brochureURL, courts, distanceGroups, driveThruArea,
  exhibitionRules, mainEntrances, precinctFeatures, weeklyCourtRate } from './brochure-content.js';
import { brochureDirectory } from './brochure-directory.js';
import { today } from './campaigns.js';
import { findPlace, mall } from './data.js';
import { courtFor } from './exhibition-records.js';
import { googleDirections, googleEntranceDirections } from './mall-location.js';
import { button, heading, icon, link, pathFor, row, safe, section } from './ui.js';

const path = pathFor;
const external = (url, label, classes) => link(safe(url), label, classes, 'target="_blank" rel="noopener noreferrer"');
const money = value => 'R' + new Intl.NumberFormat('en-ZA').format(value);
const cards = content => '<div class="brochure-grid">' + content + '</div>';
const rows = content => '<div class="rows">' + content + '</div>';
const photo = (name, alt, attributes = 'loading="lazy"') => `<img src="${brochureMedia(name)}" alt="${safe(alt)}" ${attributes}>`;
const brochureLink = () => external(brochureURL, 'Open the 2026 building brochure', 'pill');
const call = () => link('tel:' + mall.tel, icon('phone') + ' ' + safe(mall.phone), 'pill');
const photoCards = [
  ['frontage', 'Main frontage', 'Recognise the entrance and storefronts from the car park.', ['commute']],
  ['cafes', 'Café corridor', 'Choose somewhere to stop for coffee or a meal.', ['directory', 'dine']],
  ['concourse', 'Sculptural concourse', 'Use this interior landmark to orient yourself.', ['site-plan']],
  ['aerial', 'Newmarket from above', 'See how the mall and surrounding precinct fit together.', ['site-plan', 'precinct']],
];

export function brochureHomeLinks() {
  return `<nav class="home-discovery" aria-label="Get to know Newmarket">
    ${[
      ['about-mall','info','About Newmarket','The mall’s story and key facts'],
      ['around-alberton','pin','Around Alberton','Places to visit nearby'],
    ].map(([route,glyph,title,detail]) => link(path(route),
      `<span class="today-action-icon">${icon(glyph)}</span><span><strong>${title}</strong><small>${detail}</small></span>${icon('right')}`,
      'today-action home-discovery-link')).join('')}
  </nav>`;
}

function venueFacts() {
  return `<div class="brochure-facts"><div><strong>43,776.65 m²</strong><span>Retail floor area</span></div>
    <div><strong>69</strong><span>Stores listed in the brochure’s fast facts</span></div>
    <div><strong>1,803</strong><span>Parking bays recorded in the brochure</span></div>
    <div><strong>77.3 ha</strong><span>Wider property</span></div></div>
    <p class="muted brochure-note">Figures are from the 2026 building brochure. Follow on-site signs for parking and accessible bays.</p>`;
}

export function aboutMallView() {
  return `<article class="brochure-hero">${photo('entrance', 'Main Mall at Newmarket entrance', 'fetchpriority="high"')}
    <div class="brochure-hero-copy"><p class="eyebrow">Alberton, Gauteng</p>
    <h1>From racecourse to Newmarket</h1><p>Enjoy more value, every day.</p>
    <div class="detail-actions">${link(path('plan-trip'), 'Plan your visit', 'pill primary')}${brochureLink()}</div></div></article>
    ${section('The Newmarket story', `<div class="brochure-story">${photo('heritage', 'Horse sculpture at the mall entrance')}
      <div><p>Mall at Newmarket opened on 22 October 2015 on the former Newmarket Racecourse site. The horse sculpture at the entrance recalls Alberton’s racing history.</p>
      <p>Alberton is on Gauteng’s East Rand, with a local economy spanning manufacturing, finance, retail and wholesale.</p>
      <p>Groceries, hardware, healthcare, fitness, dining and drive-through options sit in the same precinct. Makro has its own building and directions.</p></div></div>`)}
    ${section('Newmarket in numbers', venueFacts())}
    ${section('Anchor stores', rows(anchorIds.map(id => row(path('place', id), 'bag', findPlace(id)?.name || id)).join('')))}
    ${section('Recognise it when you arrive', cards(photoCards.map(([img, title, description, route]) =>
      link(path(...route), `${photo(img, title)}<span><strong>${title}</strong><small>${description}</small></span>`, 'brochure-photo-card')
    ).join('')))}
    ${section('Contact the mall', `<p>${safe(mall.address)}</p><div class="detail-actions">${call()}
      ${external(mall.website, 'Official mall website', 'pill')}${external(mall.directions, 'Directions', 'pill')}
      ${button('copy-mall-address', 'Copy address', 'pill')}${link(path('exhibitions'), 'Exhibition enquiries', 'pill')}
      ${link('mailto:gm@mallatnewmarket.co.za', 'Email management', 'pill')}</div>
      <p class="muted brochure-note">Brochure credits include Linton, Rejem Development and Moolman Group.</p>`)}
    ${rows(row(path('brochure-directory'), 'list', '2026 directory reference') + row(path('around-alberton'), 'map', 'Around Alberton'))}`;
}

export function brochureDirectoryView() {
  return `${heading('2026 directory reference', 'Browse the building brochure’s store names and units. Open a store profile for current app information.')}
    ${brochureDirectory.map(([category, stores]) => `<details class="brochure-accordion"><summary>${safe(category)} <small>${stores.length}</small></summary>
    ${rows(stores.map(([name, unit, id]) => id ? row(path('place', id), 'bag', name, unit === 'n/a' ? 'Unit unspecified in brochure' : 'Brochure unit ' + unit)
      : `<div class="brochure-reference-row"><strong>${safe(name)}</strong><small>Brochure unit ${safe(unit)} · confirm with reception</small></div>`).join(''))}</details>`).join('')}
    <div class="detail-actions">${brochureLink()}${link(path('search'), 'Search the app directory', 'pill primary')}</div>`;
}

function planMarker(label, x, y, route, active, muted = '') {
  return link(route, safe(label), 'brochure-marker ' + muted,
    `style="left:${x}%;top:${y}%" aria-label="${safe(active)}"`);
}

export function sitePlanView(layer = 'courts', item = '') {
  const layers = [['courts', 'Courts'], ['approaches', 'Road approaches'], ['precinct', 'Precinct']];
  const active = layers.some(([id]) => id === layer) ? layer : 'courts';
  const court = courtFor(item);
  let markers;
  let details;
  if (active === 'approaches') {
    markers = mainEntrances.map(([x,y], index) => {
      const id = 'abcde'[index];
      return planMarker(id.toUpperCase(), x, y, path('site-plan','approaches',id), approachLabels[index], id === item ? 'selected' : '');
    });
    const index = 'abcde'.indexOf(item);
    details = item && index >= 0 ? `<article class="brochure-inline-card"><h2>${approachLabels[index]}</h2>
      <p>Road approach ${item.toUpperCase()} in the 2026 brochure. Use the roadside panorama to recognise the area and follow the centre’s signs on arrival.</p>
      <div class="detail-actions">${external(googleEntranceDirections(item), 'Directions to road approach', 'pill primary')}
      ${link(path('navigate','arrival',item,'streetview'), 'See 360° view', 'pill')}</div></article>` : '';
  } else if (active === 'precinct') {
    markers = precinctFeatures.map(([name,[x,y]],index) =>
      planMarker(String(index+1),x,y,path('site-plan','precinct',String(index+1)),name,String(index+1) === item ? 'selected' : ''));
    const selected = precinctFeatures[Number(item) - 1];
    const selectedDetail = selected ? `<article class="brochure-inline-card"><h2>${safe(selected[0])}</h2><p>${safe(selected[2])}</p>
      ${selected[0] === 'Makro' ? link(path('place','makro'),'Open standalone store details','pill primary') : ''}
      ${selected[0] === 'Netcare Alberton Hospital' ? external(googleDirections('driving','Netcare Alberton Hospital, Alberton, South Africa'),'Open hospital directions','pill primary') : ''}</article>` : '';
    details = selectedDetail + rows(precinctFeatures.map(([name,,caption],index) =>
      row(path('site-plan','precinct',String(index+1)),'pin',name,caption)).join(''));
  } else {
    markers = courts.map(c => planMarker(c.id, ...c.point, path('site-plan','courts',c.id), c.name, c.id === item ? 'selected' : ''));
    details = court ? `<article class="brochure-inline-card"><h2>${safe(court.name)}</h2><p>${safe(court.landmark)}${court.gate ? ' · ' + safe(court.gate) : ''}</p>
      <div class="detail-actions">${link(path('exhibitions',court.id),'View court and dates','pill primary')}${call()}
      ${link('/api/wayfinding?qr=' + encodeURIComponent('/map/court-' + court.id),'Download court info QR','pill','download="Newmarket-Court-' + court.id + '.svg"')}</div></article>`
      : rows(courts.map(c => row(path('site-plan','courts',c.id),'pin',`Court ${c.id} · ${c.name}`,c.landmark)).join(''));
  }
  return `${heading('Explore the published site plan', 'Browse the precinct, road approaches and exhibition courts on the 2026 layout.')}
    <nav class="brochure-tabs" aria-label="Site plan layers">${link(path('site-plan','stores'),'Store plan','pill')}${layers.map(([key,label]) => link(path('site-plan',key),label,'pill',key === active ? 'aria-current="page"' : '')).join('')}</nav>
    <div class="brochure-map-scroll" tabindex="0" aria-label="Scrollable site plan"><div class="brochure-map-art">
      ${photo('layout','Published site plan for Mall at Newmarket with units, courts, roads, car parks and precinct landmarks')}
      ${markers.join('')}</div></div>
    <p class="muted brochure-note">Pins show positions on the brochure artwork. Follow signs on site for entrances, accessible paths and parking.</p>
    ${details}
    ${active === 'approaches' ? rows(approachLabels.map((name,index) => row(path('site-plan','approaches','abcde'[index]),'route',name)).join('')) : ''}
    <div class="detail-actions">${link(path('navigate'),'Open store locator','pill')}${link(brochureMedia('layout'),'Download 2D plan','pill','download="Newmarket-Site-Plan.webp"')}${brochureLink()}</div>`;
}

export function aroundAlbertonView(layer) {
  const views = { region: ['Regional map', 'Macro map and 5 km radius'], nearby: ['Nearby landmarks','Shopping centres, schools and services'],
    orientation: ['Site approach map','N3 and N12 approaches, plus routes from Voortrekker, Heidelberg, Ascot and Ring roads'] };
  const active = Object.hasOwn(views, layer) ? layer : 'region';
  const groups = active === 'region' ? ['Roads and regional destinations','Suburbs on the regional map','Area landmarks']
    : ['Nearby retail','Primary schools','High schools','Area landmarks'];
  return `${heading('Around Alberton', 'Get your bearings before you head to the mall. Distances are from the 2026 building brochure.')}
    <nav class="brochure-tabs" aria-label="Area map layers">${Object.entries(views).map(([id,[name]]) =>
      link(path('around-alberton',id),name,'pill',id === active ? 'aria-current="page"' : '')).join('')}</nav>
    <figure class="brochure-region">${photo(active,views[active][1])}<figcaption>${safe(views[active][1])}</figcaption></figure>
    ${active === 'orientation' ? rows(approachLabels.map((name,index) => row(path('site-plan','approaches','abcde'[index]),'route',name)).join(''))
    : groups.map(group => `<details class="brochure-accordion"><summary>${safe(group)}</summary><ul>${distanceGroups[group].map(item =>
      Array.isArray(item) ? `<li>${safe(item[0])} · <strong>${safe(item[1])}</strong></li>` : `<li>${safe(item)}</li>`).join('')}</ul></details>`).join('')}
    <div class="detail-actions">${external(googleDirections('driving','Netcare Alberton Hospital, Alberton, South Africa'), 'Directions to Netcare Alberton Hospital', 'pill')}${brochureLink()}</div>`;
}

export function planTripView(storeId, gateId) {
  const store = findPlace(storeId);
  const index = gateId?.length === 1 ? 'abcde'.indexOf(gateId) : -1;
  const storeLabel = store ? safe(store.name) : 'Find your store';
  return `${heading(store ? 'Plan a visit to ' + storeLabel : 'Plan your visit',
      'Choose a store, preview how you’ll arrive and keep your parking spot handy.')}
    <div class="brochure-trip">
      <article class="brochure-inline-card"><h2>${storeLabel}</h2><p>${store ? safe(store.unit || 'Ask reception for the shop location.') : 'Search by store, category or shop number.'}</p>
      ${store ? link(path('place',store.id),'Store details and My Visit','pill primary') : link(path('search'),'Find a store','pill primary')}</article>
      <article class="brochure-inline-card"><h2>Pick a road approach</h2>
      <div class="brochure-tabs">${approachLabels.map((label,i) => link(path('plan-trip',storeId || 'mall','abcde'[i]),safe(label),'pill',i === index ? 'aria-current="page"' : '')).join('')}</div>
      ${index >= 0 ? `<div class="detail-actions">${external(googleEntranceDirections(gateId),'Open Google Maps','pill primary')}
      ${link(path('navigate','arrival',gateId,'streetview'),'Preview road in 360°','pill')}</div>` : external(mall.directions,'Directions to the mall','pill')}</article>
      <article class="brochure-inline-card"><h2>Find your way inside</h2><p>Use the layout as a reference and follow on-site signs.</p>
      <div class="detail-actions">${link(store ? path('navigate','place',store.id) : path('navigate'), 'Open store locator','pill primary')}
      ${link(path('site-plan','approaches',gateId || ''),'View published plan','pill')}
      ${link(path('transport','find-my-car'),'Save parking spot','pill')}</div></article>
    </div>
    ${section('Drive-through area', rows(driveThruArea.map(([id,name]) =>
      row(path('place',id),'dine',name,'Brochure location · confirm service with the retailer')).join('')))}
    ${rows(row(path('around-alberton'),'map','See nearby landmarks') + row(path('hours'),'clock','Check centre trading hours'))}`;
}

const courtOptions = selected => courts.map(c => `<option value="${c.id}" ${selected === c.id ? 'selected' : ''}>Court ${c.id} · ${safe(c.name)}</option>`).join('');
export function exhibitionsView(id, mode) {
  const selected = courtFor(id);
  return `<article class="brochure-hero">${photo('exhibition','An exhibition area inside Mall at Newmarket','fetchpriority="high"')}
    <div class="brochure-hero-copy"><p class="eyebrow">Mall at Newmarket · Alberton</p>
    <h1>${selected ? safe(selected.name) : 'Exhibit at Newmarket'}</h1>
    <p>Bring your brand or product demonstration to one of four mall exhibition courts.</p>
    <div class="detail-actions">${link(path('site-plan','courts',selected?.id || ''),'Find courts on the plan','pill primary')}${call()}</div></div></article>
    ${section('Compare the four courts', cards(courts.map(c => `<article class="brochure-inline-card${selected === c ? ' selected' : ''}">
      <p class="eyebrow">Court ${c.id}${c.gate ? ' · ' + safe(c.gate) : ''}</p><h3>${safe(c.name)}</h3>
      <p>4 m × 4 m · ${safe(c.landmark)}</p>
      <dl class="brochure-rates"><div><dt>Daily</dt><dd>${money(c.daily)}</dd></div><div><dt>Weekly</dt><dd>${money(weeklyCourtRate)}</dd></div></dl>
      <div class="detail-actions">${link(path('exhibitions',c.id),'Choose court','pill')}${link(path('site-plan','courts',c.id),'See location','text-link')}</div>
      </article>`).join('')) + '<p class="muted brochure-note">2026 brochure rates exclude VAT. The mall confirms availability, current pricing and applicable weekly terms.</p>')}
    ${section('Request dates', mode === 'unavailable' ? `<p>Online enquiries are unavailable. Call mall reception to request dates.</p>${call()}`
    : mode === 'loading' ? '<p role="status">Checking enquiry availability…</p>'
    : mode === 'showcase' ? `<p>Presentation preview. Marketing can try a sample booking without entering contact details. No enquiry will be sent.</p>
      <div class="detail-actions">${link(path('studio','exhibitions',selected?.id || '2'),'Try a sample in Promotion Hub','pill primary')}</div>`
    : `<p>${mode === 'preview' ? 'Preview mode. The sample request stays in this browser tab.' : 'Mall staff will review availability and respond using your contact details.'}</p>
      ${mode === 'preview' ? '<form id="exhibition-example" class="brochure-form"><button type="submit" class="pill primary">Create a sample enquiry</button><p role="status" tabindex="-1"></p></form>'
      : `<form id="exhibition-enquiry" class="brochure-form">
        <div class="brochure-fields"><label>Preferred court<select name="court" required><option value="">Choose a court</option>${courtOptions(selected?.id)}</select></label>
        <label>Alternative court<select name="alternate"><option value="">No alternative</option>${courtOptions()}</select></label>
        <label>First day<input required type="date" name="start" min="${today()}"></label>
        <label>Last day<input required type="date" name="end" min="${today()}"></label>
        <label>Organisation<input name="organisation" required maxlength="100" autocomplete="organization"></label>
        <label>Contact name<input name="contact" required maxlength="80" autocomplete="name"></label>
        <label>Email<input type="email" name="email" required maxlength="160" autocomplete="email"></label>
        <label>Phone (optional)<input type="tel" name="phone" maxlength="35" autocomplete="tel"></label></div>
        <label>Tell us about the activation and any setup needs <textarea name="description" required maxlength="700" rows="4"></textarea></label>
        <div hidden><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
        <label class="brochure-check"><input name="rules" type="checkbox" required> I’ve read the exhibition rules and agree that staff can use these details to respond.</label>
        <div class="detail-actions"><button type="submit" class="pill primary">Send exhibition enquiry</button>${link(path('privacy'),'Privacy notice','text-link')}</div>
        <p role="status" tabindex="-1"></p></form>`}`)}
    ${section('Exhibitor rules', `<ul class="brochure-rule-list">${exhibitionRules.map(rule => `<li>${safe(rule)}</li>`).join('')}</ul>`)}
    ${section('The venue',venueFacts() + `<p class="muted">The brochure describes the nearby Netcare Alberton Hospital as a 427-bed hospital with a Level 1 trauma facility, a cardiac centre and specialist care in paediatrics, neurosurgery, plastic surgery, orthopaedics, gynaecology and obstetrics. The brochure notes inpatient accommodation across three floors. Contact Netcare for current services.</p>
    <div class="detail-actions">${link(path('around-alberton','nearby'),'Explore local landmarks','pill')}${brochureLink()}</div>`) }`;
}

export function brochureSearch(query) {
  const term = query.toLowerCase().trim().replace(/[^a-z0-9 ]+/g, '');
  if (term.length < 3) return [];
  const courtResults = courts.filter(c => term === 'exhibition courts' || `court ${c.id} ${c.name.toLowerCase()}`.includes(term));
  const landmarks = precinctFeatures.filter(([name]) => name.toLowerCase().includes(term)).map(([name]) => name);
  const results = courtResults.map(c => row(path('site-plan','courts',c.id),'pin',`Court ${c.id} · ${c.name}`,'Exhibition court'));
  for (const name of landmarks) {
    const index = precinctFeatures.findIndex(([label]) => label === name);
    results.push(row(path('site-plan','precinct',String(index + 1)),'pin',name,precinctFeatures[index][2]));
  }
  if (/^drive\s*(thru|through)/.test(term)) results.push(row(path('plan-trip'),'car','Drive-through area','See the sites from the brochure'));
  return results;
}

export { courtOptions };
