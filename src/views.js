import * as promos from './promotions.js';
import { today } from './campaigns.js';
import { isPublicHoliday } from './public-holidays.js';
import { events, findMatches, findPlace, groups, isOpenNow, localTimeSAST, mall, parking, placeLocation, places, serviceGroups, services, todayHours, tradingHours, tradingStatus } from './data.js';
import { button, directions, empty, exploreTabs, heading, icon, iconLink, image, link, mapHref, pathFor, placeCard, placeHref, placeRow, row, safe, searchInput, section, statusBadge } from './ui.js';
import { mallImage, photos } from './media.js';
import { categoryImage, tenantImage } from './image-assets.js';
import { galleryView } from './gallery.js';
import { entranceForParking, entrancePins, nearestEntranceForStops, shopPins } from './map-layout.js';
import {
  accessibilityHighlights, bulkyLoadingZones, centreNotices, centreTrustPillars, closingSoonStops,
  isAgeRestricted, mallTrails, nearbyPairings, nearestGateForPlace, passportStatus, provenanceSources, rideshareNote,
  storeQuickAction, trustMetadata, visitMoment,
} from './mall-experience.js';

const browse = group => pathFor('explore',group);
import { arrivalGates, googleDirections } from './mall-location.js';

const directory = (group, category = '') => pathFor('directory', ...[group,category].filter(Boolean));
const pile = (items, cls = 'card-grid') => `<div class="${cls}">${items.map(place => placeCard(place)).join('')}</div>`;
export function carousel(id, items, template, panelLabel, controls = '') {
  return `<div class="carousel" data-carousel="${id}" aria-label="${panelLabel}">
    <div class="slides" tabindex="0" aria-label="${panelLabel} slides">${items.map((item,index) => `<div class="slide">${template(item,index)}</div>`).join('')}</div>
    <div class="carousel-controls">
      ${button('carousel-step',icon('left'),'carousel-arrow', 'data-dir="-1" aria-label="Previous slide"')}
      <div class="carousel-dots">${items.map((item,index) => button('carousel-go','', 'dot', `data-index="${index}" aria-label="Slide ${index+1} of ${items.length}" aria-current="${index === 0}"`)).join('')}</div>
      ${button('carousel-step',icon('right'),'carousel-arrow', 'data-dir="1" aria-label="Next slide"')}
      ${controls}
    </div>
  </div>`;
}
const shortcuts = [
  ['bag','Shop','Groceries, fashion and home essentials',directory('shop')],
  ['dine','Eat & drink','Cafés, restaurants and takeaways',directory('dine')],
  ['spark','Lifestyle','Fitness and things to do',browse('entertain')],
  ['info','Services','Banks, pharmacies and reception',browse('services')],
];
const featured = {
  shop:['checkers-hyper','food-lovers-market','woolworths','builders-warehouse'],
  dine:['mugg-and-bean','rocomamas','spur','seattle-coffee-company'],
};
export const visitPlans = {
  errands:{ name:'Quick errands',icon:'bag',copy:'Pick up groceries and stop by the pharmacy.',stops:['checkers-hyper','dis-chem','food-lovers-market'] },
  lunch:{ name:'Coffee & lunch',icon:'dine',copy:'Start with a coffee, then settle in for lunch or pick up a takeaway.',stops:['seattle-coffee-company','mugg-and-bean','rocomamas'] },
  weekend:{ name:'Weekend to-do list',icon:'spark',copy:'Fit in a workout, pick up supplies and grab a bite.',stops:['virgin-active','builders-warehouse','spur'] },
};
const external = (path, content, cls='pill') => link(path,content,cls,'target="_blank" rel="noopener noreferrer"');
const contact = () => `<div class="detail-actions">${link('tel:'+mall.tel,`${icon('phone')} ${mall.phone}`,'pill primary')}${link('mailto:'+mall.email,`${icon('mail')} Email reception`,'pill')}</div>`;
function eventCard(event) {
  return link(pathFor('event',event.id),`${image(event.image)}<div class="event-copy"><span>${event.label}</span><strong>${event.name}</strong></div>${icon('arrow')}`,'event-card');
}

export function plannerView(selected, state) {
  const activeKey = Object.hasOwn(visitPlans, selected) ? selected : visitMoment().plan;
  const plan = visitPlans[activeKey];
  const saved = plan.stops.every(id => state.wander.includes(id));
  return `<div class="planner-options" role="group" aria-label="Visit suggestions">${Object.entries(visitPlans).map(([key,value]) => button('planner-choose',`${icon(value.icon)} ${value.name}`,'chip',`data-plan="${key}" aria-pressed="${key === activeKey}"`)).join('')}</div>
    <div class="plan-summary"><p>${plan.copy}</p><div class="plan-actions">${saved ? link(pathFor('wander'),`${icon('check')} Open saved plan`,'pill primary') : button('planner-save',`${icon('pin')} Save these stops`,'pill primary',`data-plan="${activeKey}"`)}</div></div>
    <ul class="plan-stops">${plan.stops.map(id => {
      const place=findPlace(id);
      return `<li><input type="checkbox" name="plan-stop" value="${place.id}" checked aria-label="Include ${safe(place.name)}">${link(placeHref(place),`<span class="plan-stop-icon">${icon(groups[place.group].icon)}</span><span><strong>${safe(place.name)}</strong><small>${safe(placeLocation(place))}</small></span>${icon('right')}`,'plan-stop')}</li>`;
    }).join('')}</ul>`;
}

export function homeView(state, selected) {
  const centreStatus = tradingStatus();
  const moment = visitMoment();
  const notices = centreNotices();
  const activities = events.map(event => ({
    title: event.name,
    label: event.label,
    description: event.description,
    photo: event.id === 'active-day' ? photos.interior.url : categoryImage(event.image),
    href: pathFor('event', event.id),
    action: 'Explore activity',
  }));
  const promotions = promos.heroPromotions();
  const slides = [activities[0], ...promotions, ...activities.slice(1)];
  const renderSlide = (slide, index) => `<article class="spotlight-slide">
    <img src="${safe(slide.photo)}" alt="" ${index === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}>
    <div class="spotlight-copy"><p>${safe(slide.label)}</p><h2>${safe(slide.title)}</h2>
      <p>${safe(slide.description)}</p>
      ${link(slide.href, safe(slide.action) + icon('arrow'), 'spotlight-action')}
    </div>
  </article>`;
  return `
    <section class="home-spotlight" aria-labelledby="spotlight-title">
      <div class="spotlight-heading"><h1 id="spotlight-title">Find your next reason to visit</h1>
        ${link(pathFor('promotions'), 'See all offers ' + icon('arrow'), 'text-link')}</div>
      ${carousel('home-spotlight', slides, renderSlide, 'Mall promotions and activities',
        '<button type="button" class="spotlight-play" data-rotation>Pause</button>')}
    </section>
    <form id="overview-search" class="overview-search spotlight-search" role="search">
      ${icon('search')}<input name="query" type="search" aria-label="Find a store, restaurant or service" placeholder="Search shops, dining and services" autocomplete="off"><button type="submit" aria-label="Search the mall">${icon('arrow')}</button>
    </form>
    ${state.wander.length?link('#/wander',`Continue my visit · ${state.wander.length} stops ${icon('right')}`,'pill primary'):''}
    ${promos.shelf()}
    <section class="visit-strip" aria-label="Visitor essentials">
      ${link(pathFor('hours'),`<span class="visit-icon">${icon('clock')}</span><span><small>Standard hours today</small><strong>${todayHours()}</strong>${statusBadge(centreStatus)}</span>${icon('right')}`,'visit-tile')}
      ${link(pathFor('navigate'),`<span class="visit-icon">${icon('map')}</span><span><small>Find a shop number</small><strong>Mall layout</strong></span>${icon('right')}`,'visit-tile')}
      ${link(pathFor('navigate', 'arrival'),`<span class="visit-icon">${icon('route')}</span><span><small>Curb-to-counter</small><strong>360° Entrances &amp; routes</strong></span>${icon('right')}`,'visit-tile')}
    </section>
    <section class="centre-brief-strip" aria-label="Right now at Newmarket">
      <div class="centre-brief-lead">
        <p class="eyebrow">${safe(moment.focusNote)}</p>
        <h2>${safe(moment.heading)}</h2>
        <p class="muted">${safe(moment.summary)}</p>
        <div class="detail-actions">
          ${link(pathFor('events'), `${icon('spark')} Explore 3-stop trails`, 'pill')}
          ${link(pathFor('service', 'accessibility'), `${icon('access')} Step-free & family info`, 'pill')}
        </div>
      </div>
      <div class="centre-brief-facts">
        ${notices.map(item => `<div class="centre-fact"><span class="centre-fact-icon">${icon(item.icon)}</span><div><strong>${safe(item.title)}</strong><small>${safe(item.detail)}</small></div></div>`).join('')}
      </div>
    </section>
    ${section('Explore the mall',`<div class="overview-grid">${shortcuts.map(([glyph,title,copy,path]) => link(path,`<span class="shortcut-icon">${icon(glyph)}</span><div><strong>${title}</strong><small>${copy}</small></div>${icon('arrow')}`,'overview-tile')).join('')}</div>`)}
    <section class="planner-panel" aria-labelledby="planner-title">
      <div class="planner-intro"><span class="planner-icon">${icon('list')}</span><h2 id="planner-title">Make the most of your visit</h2><p>Pick a ready-made itinerary, then keep your stops together in My Visit.</p></div>
      <div id="visit-planner">${plannerView(selected || moment.plan, state)}</div>
    </section>
    ${section('A look around Newmarket',galleryView())}
    ${section('Shop the essentials',pile(featured.shop.map(findPlace),'tile-rail'),directory('shop'))}
    <section class="heritage-panel" aria-labelledby="heritage-title">
      <div><p class="eyebrow">The Newmarket story · ${safe(trustMetadata.propertyOwner)}</p><h2 id="heritage-title">From racecourse to retail</h2><p>The mall opened on the former Newmarket Racecourse in October 2015. A 2023 expansion brought new shops and refreshed the entrances and common areas.</p>
        <div class="detail-actions">${external(mall.property,`Read the centre’s story ${icon('arrow')}`,'text-link')}${link(pathFor('reference'),'Governance & data standards','text-link')}</div></div>
      <dl><div><dt>Opened</dt><dd>2015</dd></div><div><dt>Expanded</dt><dd>2023</dd></div><div><dt>Listings</dt><dd>${places.length}</dd></div><div><dt>Audited</dt><dd>${safe(trustMetadata.auditShort)}</dd></div></dl>
    </section>
    ${section('Safety, reliability & privacy',`<div class="trust-pillars-grid">${centreTrustPillars.map(pillar => `<article class="trust-pillar-card"><span class="trust-pillar-icon">${icon(pillar.icon)}</span><div><h3>${safe(pillar.title)}</h3><p class="muted">${safe(pillar.detail)}</p></div></article>`).join('')}</div>`,pathFor('support'))}
    ${(() => {
      const smart = state.wander.length ? nearestEntranceForStops(state.wander) : null;
      const featuredGateId = smart?.entrance?.id || 'a';
      return `<section class="home-arrival-studio" aria-labelledby="home-arrival-title">
        <div class="home-arrival-head">
          <div class="home-arrival-copy">
            <p class="eyebrow">Curb-to-counter arrival · Alberton</p>
            <h2 id="home-arrival-title">${smart ? `Recommended entry: Gate ${safe(smart.entrance.label)} · ${safe(smart.entrance.name)}` : 'Preview every entrance in 360°'}</h2>
            <p>${safe(mall.address)}${smart ? ` · Matched to your ${state.wander.length} saved ${state.wander.length === 1 ? 'stop' : 'stops'}.` : ' · Scout your curb approach and step onto the indoor mall map.'}</p>
          </div>
          <div class="home-arrival-actions">
            ${link(pathFor('navigate', 'arrival', featuredGateId), `${icon('route')} Open 360° Explorer`, 'pill light')}
            ${external(mall.directions, `Get directions ${icon('arrow')}`, 'pill outline-light')}
          </div>
        </div>
        <div class="home-arrival-gates" aria-label="Quick 360-degree entrance previews">
          ${arrivalGates.map(gate => link(
            pathFor('navigate', 'arrival', gate.id),
            `<span class="home-gate-top"><span>Gate ${safe(gate.label)}</span>${icon('right')}</span><strong>${safe(gate.road)}</strong><small>${safe(gate.curbsideTag)}</small>`,
            `home-gate-card${smart?.entrance?.id === gate.id ? ' is-smart' : ''}`,
          )).join('')}
        </div>
      </section>`;
    })()}`;
}
export function exploreView(group) {
  if (!Object.hasOwn(groups, group)) return null;
  const config = groups[group];
  const listings = places.filter(place => place.group === group);
  const hero = `<div class="explore-cover">${image(config.image,'','fetchpriority="high"')}<div>
    <h1>${config.title}</h1>
    ${link(directory(group), 'See all listings ' + icon('arrow'), 'explore-directory')}
    </div></div>`;
  const categories = Object.entries(config.categories).map(([category, photo]) => {
    const count = listings.filter(place => place.category === category).length;
    return link(directory(group,category), `${['Groceries','Restaurants','Cafés'].includes(category) ? image(photo) : ''}<span class="explore-category-copy"><strong>${safe(category)}</strong><small>${count} ${count === 1 ? 'place' : 'places'}</small></span>${icon('right')}`, 'explore-category');
  }).join('');
  const picks = (featured[group] || []).map(findPlace).filter(Boolean);
  let highlights = '';
  if (group === 'services') {
    highlights = section('Visitor assistance', row(pathFor('service','guest-services'),'info','Mall reception') +
      `<div class="accordions">${serviceGroups.map(item => `<details><summary>${icon(item.icon)}<strong>${item.name}</strong>${icon('down')}</summary><div>${item.items.map(([id,name]) => row(pathFor('service',id),item.icon,name)).join('')}</div></details>`).join('')}</div>`);
  } else if (group === 'entertain') {
    highlights = section('Things to do',pile(listings,'attraction-grid'));
  } else {
    highlights = section(group === 'shop' ? 'Store spotlight' : 'Dining spotlight', pile(picks,'tile-rail'));
  }
  return `<div class="explore-top"><span>Explore Newmarket</span>${iconLink(pathFor('search'),'search','Search the mall')}</div>
    ${exploreTabs(group)}<div class="explore-feature">${hero}
      ${link(pathFor('promotions','All',group), `<span>${icon('tag')}<strong>${config.name} promotions</strong>${icon('arrow')}</span>`,'explore-promotion')}</div>
    ${section('Find what you came for', `<div class="explore-categories">${categories}</div>`)}
    ${highlights}`;
}
export function directoryResults(group, category, query, openOnly = false) {
  const matched = findMatches(places.filter(item => item.group === group && (!category || item.category === category)),query);
  const items = openOnly ? matched.filter(item => isOpenNow(item)) : matched;
  return items.length ? `<p class="result-count">${items.length} ${items.length === 1 ? 'place' : 'places'}${openOnly ? ' · Open now' : ''}</p><div class="rows">${items.map(item => placeRow(item, tradingStatus(item))).join('')}</div>` : empty('No matching places', openOnly ? 'No matching places are open right now. Try turning off the Open now filter.' : 'Try another search or category.');
}
export function directoryView(group, category, openOnly = false) {
  const config = groups[group];
  if (!Object.hasOwn(groups,group) || (category && !Object.hasOwn(config.categories,category))) return null;
  const openChip = button('toggle-open-now',`${icon('clock')} Open now`,`chip open-filter-chip${openOnly ? ' active' : ''}`,`aria-pressed="${Boolean(openOnly)}"`);
  return `${heading(safe(category || (group === 'shop' ? 'Store directory' : group === 'dine' ? 'Dining directory' : group === 'services' ? 'Services directory' : 'Lifestyle directory')), '',`Explore · ${config.name}`)}
    ${searchInput('directory-search','Search this directory')}
    <p class="directory-audit-line">${places.length} verified centre listings <span aria-hidden="true">·</span> Audited ${safe(trustMetadata.auditDate)} <span aria-hidden="true">·</span> ${link(pathFor('support'), 'Report a correction', 'text-link')} <span aria-hidden="true">·</span> ${external(mall.directory,'Official mall directory','text-link')}</p>
    <nav class="chips" aria-label="Categories">${openChip}${[['','All places'], ...Object.keys(config.categories).map(key => [key,key])].map(([key,name]) => link(directory(group,key),safe(name),`chip ${key === (category || '') ? 'active' : ''}`,key === (category || '') ? 'aria-current="page"' : '')).join('')}</nav>
    <div id="directory-results" aria-live="polite">${directoryResults(group,category,'',openOnly)}</div>`;
}
const quickSearchTerms = ['Coffee','Banks & ATMs','Pharmacy','Groceries','Hardware','Optometrist'];
export function searchResults(query, { recent = [], openOnly = false } = {}) {
  if (!query.trim()) {
    const recentMarkup = recent.length ? `<div class="search-suggestions"><div class="search-suggestions-head"><h2>Recent searches</h2>${button('clear-recent-searches','Clear','text-link')}</div><div class="chips">${recent.map(term => button('use-recent-search',safe(term),'chip',`data-query="${safe(term)}"`)).join('')}</div></div>` : '';
    const quickMarkup = `<div class="search-suggestions"><h2>Popular searches</h2><div class="chips">${quickSearchTerms.map(term => button('use-recent-search',safe(term),'chip',`data-query="${safe(term)}"`)).join('')}</div></div>`;
    return `${recentMarkup}${quickMarkup}<div class="rows">${row(directory('shop'),'bag','Browse stores')}${row(directory('dine'),'dine','Find a restaurant or café')}${row(pathFor('navigate'),'map','Look up a shop number')}</div>`;
  }
  const matchedPlaces = findMatches(places,query);
  const foundPlaces = openOnly ? matchedPlaces.filter(item => isOpenNow(item)) : matchedPlaces;
  const foundServices = openOnly ? [] : findMatches(services,query);
  const foundEvents = openOnly ? [] : findMatches(events,query);
  const total = foundPlaces.length + foundServices.length + foundEvents.length;
  if (!total && promos.matches(query))return promos.matches(query);
  if (!total) return empty('No results', openOnly ? 'No matching places are open right now.' : 'Try a place name, category or service.');
  return promos.matches(query)+`<p class="result-count">${total} ${total === 1 ? 'result' : 'results'}${openOnly ? ' · Open now' : ''}</p><div class="rows">${foundPlaces.map(item => placeRow(item, tradingStatus(item))).join('')}${foundServices.map(item => row(pathFor('service',item.id),item.icon,item.name,item.category)).join('')}${foundEvents.map(item => row(pathFor('event',item.id),'compass',item.name,item.label)).join('')}</div>`;
}
export function searchView(query = '', options = {}) {
  const openOnly = Boolean(options.openOnly);
  return `${heading('Search Newmarket','Know where you’re headed? Search by name, category or shop number.')}${searchInput('global-search','Search Newmarket',query)}<div class="search-filter-bar">${button('toggle-open-now',`${icon('clock')} Open now`,`chip open-filter-chip${openOnly ? ' active' : ''}`,`aria-pressed="${openOnly}"`)}</div><div id="search-results" class="search-results" aria-live="polite">${searchResults(query, options)}</div>`;
}
export function placeView(place,state) {
  const saved = state.wander.includes(place.id);
  const visited = Boolean(state.visited?.includes(place.id));
  const status = tradingStatus(place);
  const phones = place.phone.split(/\s*\/\s*/).filter(Boolean);
  const quickAction = storeQuickAction(place);
  const loadingBay = bulkyLoadingZones.find(item => item.storeId === place.id);
  const nearby = nearbyPairings(place.id, 3);
  const storeHours = place.hours?.some(Boolean) ? `<dl class="store-hours">${tradingHours.map(({days}, index) => place.hours[index] ? `<div><dt>${safe(days)}</dt><dd>${safe(place.hours[index])}</dd></div>` : '').join('')}</dl>` : '';
  const locationAction = place.destination
    ? external(googleDirections('driving', place.destination), `${icon('map')} Get directions`, 'pill primary')
    : link(mapHref(place), `${icon('map')} View shop location`, 'pill primary');
  const photo = tenantImage(place.id);
  const visual = photo ? `<div class="detail-visual"><img class="media" src="${photo.url}" alt="${safe(photo.label)}" fetchpriority="high"><span class="image-note">${safe(photo.label)}</span></div>` : '';
  const nearbySection = nearby.length ? `<section class="nearby-section" aria-label="While you’re nearby">
    <div class="nearby-head"><h2>While you’re nearby</h2><p class="muted">Pair this stop with a quick coffee, meal or essential a short walk away.</p></div>
    <div class="nearby-grid">${nearby.map(({ place: peer, route }) => {
      const peerSaved = state.wander.includes(peer.id);
      const peerStatus = tradingStatus(peer);
      const walkLabel = route ? `~${route.minutes} min walk · ${route.meters} m` : safe(placeLocation(peer));
      return `<article class="nearby-card">
        <div class="nearby-card-meta"><span>${safe(peer.category)}</span><span aria-hidden="true">·</span><span>${walkLabel}</span></div>
        <h3>${link(placeHref(peer), safe(peer.name))}</h3>
        <p class="nearby-card-status">${statusBadge(peerStatus)}</p>
        <div class="nearby-card-actions">
          ${button('wander', `${icon(peerSaved ? 'check' : 'pin')} ${peerSaved ? 'In My Visit' : 'Pin stop'}`, 'pill small', `data-id="${peer.id}" aria-pressed="${peerSaved}"`)}
          ${link(mapHref(peer), 'Map', 'text-link')}
        </div>
      </article>`;
    }).join('')}</div>
  </section>` : '';
  const nearestGate = nearestGateForPlace(place.id);
  const correctionHref = 'mailto:' + mall.email + '?subject=' + encodeURIComponent(`Store listing update: ${place.name}`) + '&body=' + encodeURIComponent(`Store: ${place.name} (${placeLocation(place)})\nRequested update:\n`);
  return `<article class="detail">${visual}
    <div class="detail-copy">${heading(safe(place.name),safe(placeLocation(place)),safe(place.category))}
      <div class="place-status-row">${statusBadge(status, status.custom ? 'Store hours' : 'Centre hours')}${visited ? '<span class="status-badge" data-status="visited">Visited on this trip</span>' : ''}</div>
      <p class="store-trust-bar"><span>Directory audit: ${safe(trustMetadata.auditShort)}</span><span aria-hidden="true">·</span><span>${safe(placeLocation(place))}</span><span aria-hidden="true">·</span><span>${place.phone ? 'Published tenant number' : 'Assisted via reception'}</span></p>
      <p>${safe(place.description)}.</p>
      ${isAgeRestricted(place) ? '<p class="age-restriction-notice" role="note"><strong>18+ Responsible Retail:</strong> Valid South African ID is required at point of sale under applicable law.</p>' : ''}
      <div class="detail-actions">${locationAction}${nearestGate ? link(pathFor('navigate', 'arrival', nearestGate.id), `${icon('route')} Gate ${safe(nearestGate.label)} in 360°`, 'pill') : ''}${button('wander',`${icon(saved ? 'check' : 'pin')} ${saved ? 'Pinned to My Visit' : 'Pin to My Visit'}`,'pill',`data-id="${place.id}" aria-pressed="${saved}"`)}${quickAction ? link(quickAction.href, `${icon(quickAction.icon)} ${safe(quickAction.label)}`, 'pill') : ''}</div>
      ${loadingBay ? `<div class="place-access-note">${icon('car')}<div><strong>Easy loading & access:</strong> ${safe(loadingBay.bay)} — ${safe(loadingBay.note)} ${link(pathFor('navigate', 'from', loadingBay.entranceId, place.id), 'Route from entrance', 'text-link')} · ${link(pathFor('navigate', 'arrival', loadingBay.entranceId), '360° gate preview', 'text-link')}</div></div>` : ''}
      <div class="rows">${phones.map(phone => row('tel:'+phone.replace(/[^0-9+]/g,''),'phone',phone,'Published store number')).join('')}${row(pathFor('service','guest-services'),'info','Ask mall reception','Confirm store-specific hours and facilities')}${row(correctionHref,'mail','Suggest a store correction',`Flag changed hours, phone or unit for ${place.name}`)}</div>${storeHours}
    </div></article>${nearbySection}`;
}
export function commuteView(state, selectedGate = 'a') {
  const pickup = rideshareNote(selectedGate);
  return `${heading('Plan your arrival',mall.address,'Getting here')}
    <section class="parking-highlight">${mallImage('exterior',{eager:true})}<div class="arrival-content"><h2>Arriving by car</h2><div class="detail-actions">${external(mall.directions,`Get directions ${icon('arrow')}`,'pill light')}${link(pathFor('transport','find-my-car'),`${state.car ? 'View saved parking' : 'Save where I parked'}`,'pill outline-light')}</div></div></section>
    <section class="section rideshare-card" aria-label="E-hailing and pickup gate">
      <div>
        <p class="eyebrow">Uber, Bolt & lift pickup</p>
        <h2>Choose your pickup entrance</h2>
        <p class="muted">Pick an entrance gate to copy an exact meeting point before you step outside.</p>
      </div>
      <div class="rideshare-gates" role="group" aria-label="Pickup entrance">${entrancePins.map(pin =>
        button('select-rideshare', `<strong>Entrance ${pin.label}</strong><small>${safe(pin.name)}</small>`, 'rideshare-gate', `data-id="${pin.id}" aria-pressed="${pin.id === pickup.entrance.id}"`)
      ).join('')}</div>
      <div class="rideshare-preview">
        <p id="rideshare-message">${safe(pickup.message)}</p>
        <div class="detail-actions">
          ${button('copy-rideshare', `${icon('check')} Copy pickup message`, 'pill primary', `data-id="${pickup.entrance.id}"`)}
          ${link(pathFor('navigate', 'arrival', pickup.entrance.id), `${icon('expand')} 360° Gate preview`, 'pill', 'data-rideshare-360')}
          ${link(pathFor('navigate', 'from', pickup.entrance.id), `${icon('map')} Show on map`, 'pill')}
          ${external('https://wa.me/?text=' + encodeURIComponent(pickup.message), 'Send on WhatsApp', 'pill')}
        </div>
      </div>
    </section>
    <section class="section" aria-label="Bulky loading and click and collect">
      <div class="section-heading"><h2>Bulky loading & quick pickup</h2></div>
      <div class="loading-bay-grid">${bulkyLoadingZones.map(zone => {
        const store = findPlace(zone.storeId);
        return `<article class="loading-bay-card">
          <p class="eyebrow">Entrance ${zone.entranceId.toUpperCase()}</p>
          <h3>${safe(store?.name)}</h3>
          <p><strong>${safe(zone.bay)}</strong></p>
          <p class="muted">${safe(zone.note)}</p>
          <div class="loading-bay-links">${link(pathFor('navigate', 'from', zone.entranceId, zone.storeId), `Route to ${safe(store?.name)} ${icon('arrow')}`, 'text-link')} · ${link(pathFor('navigate', 'arrival', zone.entranceId), '360° bay preview', 'text-link')}</div>
        </article>`;
      }).join('')}</div>
    </section>
    ${section('Parking & access',`<div class="rows">${row(pathFor('service','parking'),'car','Surface parking','Follow on-site signs for bays and access')}${row(pathFor('navigate'),'map','Mall layout and store units')}${row(pathFor('service','accessibility'),'info','Family & step-free access','Ground-level aisles, prams and wheelchair bays')}</div>`)}`;
}
export function transportView(id,state) {
  if (id !== 'find-my-car') return null;
  const car = state.car;
  const areaName = car ? parking.find(area => area.id === car.garage)?.name : '';
  const entranceId = car?.entrance || (car ? entranceForParking(car.garage) : '');
  const entrance = entrancePins.find(pin => pin.id === entranceId);
  const savedCard = car ? `<section class="car-saved-card" aria-label="Saved parking spot">
    <div class="car-saved-copy">
      <p class="eyebrow">Parked here${car.savedAt ? ' · Saved at ' + safe(car.savedAt) + ' SAST' : ''}</p>
      <h2>${safe(areaName || 'Surface parking')}</h2>
      <p class="car-saved-bay">${safe(car.bay)}</p>
      ${entrance ? `<p class="muted">Nearest entrance: Entrance ${entrance.label} · ${safe(entrance.name)}</p>` : ''}
      <div class="detail-actions">
        ${link(entrance ? pathFor('navigate','from',entrance.id) : pathFor('navigate','amenity','parking'),`${icon('map')} Show entrance on mall map`,'pill primary')}
        ${entrance ? link(pathFor('navigate','arrival',entrance.id),`${icon('route')} 360° Entrance ${safe(entrance.label)}`,'pill') : ''}
        ${state.carPhoto ? button('remove-car-photo','Remove photo','pill') : ''}
      </div>
    </div>
    ${state.carPhoto ? `<img class="car-saved-photo" src="${state.carPhoto}" alt="Saved photo of your parking bay">` : ''}
  </section>` : '';
  return `${heading('Find my car','Save your bay, nearest entrance and an optional photo before you head in. Everything stays on this device.','Getting here')}
  ${savedCard}
  <form class="form-card" id="parking-form">
    <label>Parking area<select name="garage" required><option value="">Choose an area</option>${parking.map(area => `<option value="${area.id}" ${car?.garage === area.id ? 'selected' : ''}>${safe(area.name)}</option>`).join('')}</select></label>
    <label>Nearest entrance <small>(optional)</small><select name="entrance"><option value="">Auto-match from parking area</option>${entrancePins.map(pin => `<option value="${pin.id}" ${car?.entrance === pin.id ? 'selected' : ''}>Entrance ${pin.label} · ${safe(pin.name)}</option>`).join('')}</select></label>
    <label>Bay or landmark<input name="bay" maxlength="72" required placeholder="Example: Near Checkers entrance, row 3" value="${safe(car?.bay)}"></label>
    <label>Photo of bay or pillar <small>(optional)</small><input type="file" name="carPhoto" accept="image/*" capture="environment"></label>
    <div class="detail-actions"><button type="submit" class="pill primary">${icon('check')} Save parking location</button>${car ? button('clear-parking','Clear saved location','pill') : ''}</div>
  </form>`;
}
export function serviceView(id) {
  const item = services.find(item => item.id === id);
  if (!item) return null;
  const accessExtra = id === 'accessibility'
    ? `<section class="section" aria-label="Step-free and family access"><div class="access-highlights">${accessibilityHighlights.map(card =>
      `<article class="access-card"><span class="access-card-icon">${icon(card.icon)}</span><div><h3>${safe(card.title)}</h3><p class="muted">${safe(card.detail)}</p></div></article>`
    ).join('')}</div></section>`
    : '';
  return `${heading(item.name,safe(item.description),item.category)}${contact()}${accessExtra}<div class="rows">
    ${item.id === 'parking' ? row(pathFor('transport','find-my-car'),'car','Save a parking note') : row(pathFor('navigate'),'map','Mall layout')}
    ${row(pathFor('hours'),'clock','Centre trading hours')}</div>`;
}
export function moreView(state) {
  return `${heading('Your visit','Pick up where you left off, check opening hours or get help with your visit.','More')}
  ${section('Your plans',`<div class="rows">${row(pathFor('favourites'),'heart','Favourites',`${state.favourites.length} saved`)}${row(pathFor('wander'),'list','My Visit',`${state.wander.length} pinned`)}${row(pathFor('promotions'),'tag','Promotions')}</div>`)}
  ${section('Visitor information',`<div class="rows">${row(pathFor('hours'),'clock','Opening hours')}${row(pathFor('support'),'info','Help and feedback')}${row(pathFor('accessibility'),'map','Accessibility and access')}</div>`)}`;
}
export function savedView(kind,state) {
  const wander = kind === 'wander';
  const title = wander ? 'My Visit' : 'Favourites';
  const items = state[wander ? 'wander' : 'favourites'].map(findPlace).filter(Boolean);
  const visitedSet = new Set(state.visited || []);
  const visitedCount = wander ? items.filter(item => visitedSet.has(item.id)).length : 0;
  const pinnedCount = wander ? items.filter(item => Object.hasOwn(shopPins, item.id)).length : 0;
  const suggestion = wander && items.length ? nearestEntranceForStops(items.map(item => item.id)) : null;
  const suggestedArea = suggestion ? parking.find(area => area.id === suggestion.parking)?.name : '';
  const closingSoon = wander && items.length ? closingSoonStops(items.map(item => item.id)) : [];
  const passport = wander ? passportStatus(state) : null;
  const closingBanner = closingSoon.length ? `<section class="closing-alert-card" role="status">
    <div><strong>Closing soon on this list:</strong> ${closingSoon.map(c => `${safe(c.place.name)} (${safe(c.status.label)})`).join(', ')}</div>
    ${items.length > 1 ? button('prioritize-closing', `${icon('clock')} Put closing-soon stops first`, 'pill small') : ''}
  </section>` : '';
  const progress = wander && items.length ? `<section class="visit-progress" aria-label="Trip progress">
    <div class="visit-progress-head"><strong>${visitedCount} of ${items.length} ${items.length === 1 ? 'stop' : 'stops'} visited</strong>
      ${visitedCount ? button('clear-visited','Reset checks','text-link') : ''}</div>
    <div class="visit-progress-bar" role="progressbar" aria-valuenow="${visitedCount}" aria-valuemin="0" aria-valuemax="${items.length}"><span style="width:${Math.round(visitedCount / items.length * 100)}%"></span></div>
    <p class="visit-trail-note">${passport.completed ? `<strong>Trail unlocked:</strong> ${safe(passport.summary)} ` : safe(passport.summary)}${passport.completed ? link(pathFor('promotions'), 'Browse offers →', 'text-link') : ''}</p>
  </section>` : '';
  const shareUrl = new URL(pathFor('shared-visit',items.map(p=>p.id).join(',')),globalThis.location?.href||'https://newmarket.example/').href;
  const plannerCard = wander && items.length ? `<section class="visit-suggestion-card" aria-label="Trip wayfinding">
    <div><p class="eyebrow">Smart trip tools</p>
      ${suggestion ? `<p><strong>Suggested entrance: Entrance ${suggestion.entrance.label} · ${safe(suggestion.entrance.name)}</strong>${suggestedArea ? ` (${safe(suggestedArea)})` : ''}</p>` : '<p><strong>Share or map your saved stops</strong></p>'}
    </div>
    <div class="detail-actions">
      ${pinnedCount ? link(pathFor('navigate','visit'),`${icon('map')} View stops on map`,'pill primary') : ''}
      ${suggestion ? link(pathFor('navigate','arrival',suggestion.entrance.id),`${icon('expand')} 360° Entrance ${suggestion.entrance.label}`,'pill') : ''}
      ${suggestion ? link(pathFor('navigate','from',suggestion.entrance.id),`Start at Entrance ${suggestion.entrance.label}`,'pill') : ''}
      ${pinnedCount >= 2 ? button('optimize-wander',`${icon('route')} Order by shortest walk`,'pill') : ''}
      ${button('copy-visit-invite',`${icon('share')} Copy invite card`,'pill')}
      ${link('https://wa.me/?text='+encodeURIComponent('Join my Newmarket visit · '+items.map(p=>p.name).join(', ')+(suggestion ? ' (Suggested entrance: '+suggestion.entrance.label+')' : '')+' '+shareUrl),'Share on WhatsApp','pill','target="_blank" rel="noopener noreferrer"')}
    </div>
  </section>` : '';
  return `${heading(title,wander ? 'Keep your stops in order, tick them off as you go and share your plan when you’re ready.' : 'Find the shops and restaurants you’d like to come back to.','Your visit')}
    ${closingBanner}${progress}${plannerCard}
    ${items.length ? `<div class="rows">${items.map(item => {
      const done = wander && visitedSet.has(item.id);
      return `<div class="saved-row${done ? ' is-visited' : ''}">${wander ? button('toggle-visited',icon('check'),`icon-button visited-toggle${done ? ' is-visited' : ''}`,`data-id="${item.id}" aria-pressed="${done}" aria-label="${done ? 'Mark not visited' : 'Mark visited'} ${safe(item.name)}"`) : ''}${placeRow(item, tradingStatus(item))}${wander?[-1,1].map(step=>button('move-stop',step<0?'↑':'↓','pill',`data-id="${item.id}" data-step="${step}" aria-label="Move ${safe(item.name)} ${step<0?'up':'down'}" ${!items[items.indexOf(item)+step]?'disabled':''}`)).join(''):''}${button(wander ? 'wander' : 'favourite',icon('close'),'icon-button',`data-id="${item.id}" aria-label="Remove ${safe(item.name)}"`)}</div>`;
    }).join('')}</div>` : empty(`Your ${title.toLowerCase()} is empty`,wander ? 'Open a place and pin it to build your visit. You can also load one of our 3-stop mall trails.' : 'Tap the heart on any listing to keep it handy.',link(wander ? pathFor('events') : browse('shop'),wander ? 'Explore 3-stop trails' : 'Explore stores','pill primary'))}`;
}
export function sharedVisitView(stopIds) {
  const stops = [...new Set(stopIds)].map(findPlace).filter(Boolean);
  if (!stops.length) return heading('Shared visit', 'No recognised mall stops were found in this link.') + link(pathFor('explore'), 'Explore Newmarket', 'pill primary');
  const suggestion = nearestEntranceForStops(stops.map(s => s.id));
  return `${heading('Join this Newmarket visit', `${stops.length} ${stops.length === 1 ? 'stop' : 'stops'} planned${suggestion ? ` · Suggested meeting point: Entrance ${suggestion.entrance.label} (${safe(suggestion.entrance.name)})` : ''}.`, 'Shared itinerary')}
    <section class="shared-visit-card">
      <div class="rows">${stops.map((place, index) => `<div class="shared-visit-row"><span class="visit-order-badge">${index + 1}</span>${placeRow(place, tradingStatus(place))}</div>`).join('')}</div>
      <div class="detail-actions">
        ${button('import-visit', `${icon('pin')} Save all ${stops.length} stops to My Visit`, 'pill primary')}
        ${suggestion ? link(pathFor('navigate', 'from', suggestion.entrance.id, stops[0].id), `${icon('map')} Start at Entrance ${suggestion.entrance.label}`, 'pill') : ''}
      </div>
    </section>`;
}
export const eventsView = () => `${heading('Things to do','Meet for a meal, load a curated 3-stop trail or make time for a workout.')}
  ${section('Explore the mall',`<div class="tile-rail">${events.map(eventCard).join('')}</div>`)}
  ${section('Curated 3-stop mall trails',`<div class="passport-trails">${mallTrails.map(trail => {
    const placesList = trail.stops.map(findPlace).filter(Boolean);
    return `<article class="passport-trail-card">
      <p class="eyebrow">${safe(trail.badge)}</p>
      <h3>${safe(trail.name)}</h3>
      <p class="muted">${safe(trail.copy)}</p>
      <p class="trail-stops-line">${placesList.map(p => safe(p.name)).join(' · ')}</p>
      <div class="detail-actions">
        ${button('load-trail', `${icon('pin')} Load trail into My Visit`, 'pill primary', `data-id="${safe(trail.id)}"`)}
      </div>
    </article>`;
  }).join('')}</div>`)}`;
export function eventView(id) {
  const event = events.find(item => item.id === id);
  return event ? `<article class="detail"><div class="detail-visual">${image(event.image)}</div><div class="detail-copy">${heading(event.name,'',event.label)}<p>${event.description}</p>${row(pathFor(...event.path),'arrow','Browse related places')}</div></article>` : null;
}
export const hoursView = () => {
  const status = tradingStatus();
  const holiday = isPublicHoliday(today());
  return `${heading('Trading hours','Centre hours published by Mall at Newmarket. Individual stores may trade at different times.','Visit')}
  <div class="hours-live-banner">${statusBadge(status)}<span>${holiday ? 'Public holiday hours apply today · ' : ''}Current time in Alberton: ${localTimeSAST()} SAST</span></div>
  <div class="rows hours">${tradingHours.map(item => `<div><strong>${item.days}</strong><span>${item.hours}</span></div>`).join('')}</div>
  <div class="hours-governance-note"><strong>Holiday & centre schedule governance:</strong> South African public holidays and observed Mondays automatically apply 09:00–15:00 trading. Reception and centre security can confirm anchor or restaurant evening hours on ${safe(mall.phone)}.</div>
  ${contact()}`;
};
export const referenceView = () => `${heading('About & governance','An independent shopper app preview by Carter Digitals and Sihle Makama, operating with verified directory and safety standards.')}
  ${section('Enterprise trust standards',`<div class="trust-pillars-grid">${centreTrustPillars.map(pillar => `<article class="trust-pillar-card"><span class="trust-pillar-icon">${icon(pillar.icon)}</span><div><h3>${safe(pillar.title)}</h3><p class="muted">${safe(pillar.detail)}</p></div></article>`).join('')}</div>`)}
  ${section('Data provenance & audit schedule',`<div class="trust-table-wrap"><table class="trust-table"><thead><tr><th scope="col">Source</th><th scope="col">Audit cadence</th><th scope="col">Coverage</th></tr></thead><tbody>${provenanceSources.map(row => `<tr><th scope="row">${safe(row.source)}</th><td>${safe(row.cadence)}</td><td>${safe(row.scope)}</td></tr>`).join('')}</tbody></table></div>`)}
  ${section('Official centre links',`<p>Trading hours, centre contact details and the store directory align with Mall at Newmarket’s published records and ${safe(trustMetadata.propertyOwner)}’s property profile.</p><div class="detail-actions">${external(mall.website,'Official mall website')}${external(mall.directory,'Official store directory')}${external(mall.property,'Moolman Group property profile')}${link(pathFor('support'),'Safety & correction desk','pill')}</div>`)}
  ${section('Prototype architecture',`<p>Campaigns appear when published through Promotion Hub with staff audit logging. Saved stops, favourites and parking notes stay on this device under POPIA-aligned local storage. The gallery credits Mall at Newmarket, Alberton Record and Sunbird Solar. The interactive map uses the supplied reference image and links to the current mall PDF.</p>`)}`;
export {exploreTabs};
