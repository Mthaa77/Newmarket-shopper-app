import { publisherCard } from './publisher.js';
import { canLocate, visitView } from './map-model.js';
import { siteHref } from './site-units.js';
import { issues, walkthroughHref } from './concourse.js';
import { discoverySuggestions, splitErrands, planLink, taskMatches } from './errands.js';
import { searchIntent } from './search-intent.js';
import { wayfindingPoints } from './wayfinding-points.js';
import { brochureHomeLinks, brochureSearch } from './brochure-views.js';
import { courts } from './brochure-content.js';
import * as promos from './promotions.js';
import { today } from './campaigns.js';
import { groupedHours, hasBranchHours } from './branch-hours.js';
import { isPublicHoliday } from './public-holidays.js';
import { publishedPreview, amenities, events, findMatches, findPlace, groups, isOpenNow, localTimeSAST, mall, parking, placeLocation, places, publishedHoursToday, serviceGroups, services, todayHours, tradingHours, tradingStatus } from './data.js';
import { button, directions, empty, exploreTabs, heading, icon, iconLink, image, link, mapHref, pathFor, placeCard, placeHref, placeRow, row, safe, searchInput, section, statusBadge } from './ui.js';
import { mallImage, photos } from './media.js';
import { editorialImage, groupPhotos, tenantImage } from './image-assets.js';
import { galleryView } from './gallery.js';
import { homeContext } from './home-context.js';
import { entranceForParking, entrancePins, nearestEntranceForStops, shopPins, walkingRoute } from './map-layout.js';
import {
  accessibilityHighlights, bulkyLoadingZones, carMeetupNote, centreTrustPillars, closingSoonStops,
  companionsAlongRoute, estimateVisitRoute, isAgeRestricted, mallTrails, nearbyPairings, nearestGateForPlace,
  passportStatus, provenanceSources, rideshareNote, storeQuickAction, tradingCountdownLabel, trustMetadata, visitMoment,
} from './mall-experience.js';
import { exploreGroupThemes, renderDirectoryResults, renderDirectoryView, renderExploreView } from './explore-directory.js';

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
const explorePortals = [
  {
    id: 'shop',
    theme: 'gold',
    glyph: 'bag',
    title: 'Shop',
    copy: 'Groceries, fashion, home & tech',
    cta: 'Browse stores',
    path: directory('shop'),
  },
  {
    id: 'dine',
    theme: 'red',
    glyph: 'dine',
    title: 'Eat & drink',
    copy: 'Cafés, sit-down dining & takeaways',
    cta: 'View dining',
    path: directory('dine'),
  },
  {
    id: 'entertain',
    theme: 'blue',
    glyph: 'spark',
    title: 'Lifestyle',
    copy: 'Fitness club, gaming & leisure',
    cta: 'See lifestyle',
    path: browse('entertain'),
  },
  {
    id: 'services',
    theme: 'royal',
    glyph: 'info',
    title: 'Services',
    copy: 'Banks, pharmacies, optics & care',
    cta: 'Find services',
    path: browse('services'),
  },
];

export function exploreMallTiles(allPlaces = places) {
  return explorePortals.map(portal => {
    const count = allPlaces.filter(place => place.group === portal.id).length;
    const unit = portal.id === 'shop' ? 'stores' : portal.id === 'dine' ? 'spots' : portal.id === 'entertain' ? 'venues' : 'services';
    return {
      ...portal,
      count,
      countLabel: `${count} ${unit}`,
    };
  });
}

const featured = {
  shop:['checkers-hyper','food-lovers-market','woolworths','builders-warehouse'],
  dine:['mugg-and-bean','rocomamas','spur','seattle-coffee-company'],
};
export const visitPlans = {
  errands:{ name:'Quick errands',icon:'bag',copy:'Pick up groceries and stop by the pharmacy.',stops:['checkers-hyper','dis-chem','food-lovers-market'] },
  lunch:{ name:'Coffee & lunch',icon:'dine',copy:'Start with a coffee, then settle in for lunch or pick up a takeaway.',stops:['seattle-coffee-company','mugg-and-bean','rocomamas'] },
  weekend:{ name:'Weekend',icon:'spark',copy:'Fit in a workout, pick up supplies and grab a bite.',stops:['virgin-active','builders-warehouse','spur'] },
};
const external = (path, content, cls='pill', attrs='') => link(path,content,cls,`target="_blank" rel="noopener noreferrer" ${attrs}`);
const contact = () => `<div class="detail-actions">${link('tel:'+mall.tel,`${icon('phone')} ${mall.phone}`,'pill primary')}${link('mailto:'+mall.email,`${icon('mail')} Email reception`,'pill')}</div>`;
function eventCard(event) {
  return link(pathFor('event',event.id),`${image(event.image)}<div class="event-copy"><span>${event.label}</span><strong>${event.name}</strong></div>${icon('arrow')}`,'event-card');
}

export function plannerView(selected, state) {
  const activeKey = Object.hasOwn(visitPlans, selected) ? selected : visitMoment().plan;
  const plan = visitPlans[activeKey];
  const included = plan.stops.filter(id => state.wander.includes(id));
  const saved = included.length === plan.stops.length;
  return `<div class="planner-options" role="group" aria-label="Visit suggestions">${Object.entries(visitPlans).map(([key,value]) => button('planner-choose',`${icon(value.icon)} ${value.name}`,'chip',`data-plan="${key}" aria-pressed="${key === activeKey}"`)).join('')}</div>
    <div class="plan-summary"><p>${plan.copy}</p></div>
    <ul class="plan-stops">${plan.stops.map(id => {
      const place=findPlace(id);
      return `<li><label class="stop-select"><input type="checkbox" name="plan-stop" value="${place.id}" ${!included.length || included.includes(id) ? 'checked' : ''} ${included.includes(id) ? 'disabled' : ''} aria-label="Include ${safe(place.name)}"></label>${link(placeHref(place),`<span class="plan-stop-icon">${icon(groups[place.group].icon)}</span><span><strong>${safe(place.name)}</strong><small>${safe(placeLocation(place))}</small></span>${icon('right')}`,'plan-stop')}</li>`;
    }).join('')}</ul>
    <div class="plan-foot"><output aria-live="polite">${saved ? 'All stops saved' : (included.length || plan.stops.length)+' selected'}</output><div class="plan-actions">${included.length ? link(pathFor('wander'),`${icon('check')} Open saved plan`,'pill primary') : ''}${saved ? '' : button('planner-save',`${icon('pin')} Save these stops`,'pill primary',`data-plan="${activeKey}" ${included.length ? 'hidden' : ''}`)}</div></div>`;
}

export function homeHoursCopy(date = new Date()) {
  const status = tradingStatus(null, date);
  if (status.state === 'unknown') {
    return `<small>Published today: ${safe(publishedHoursToday(date))}</small><small>Live status not confirmed</small>`;
  }
  const label = status.label.startsWith('Opens at ') ? 'Closed · ' + status.label
    : status.state === 'closing' ? 'Open now · ' + status.label : status.label;
  const visibleStatus = status.state === 'open' ? {...status, label:'Open now'} : {...status, label};
  return `${statusBadge(visibleStatus)}${status.state === 'open' ? `<small>${safe(status.label)}</small>` : ''}`;
}

function routinePanel(state) {
  const routine = (state.routine || []).map(findPlace).filter(Boolean);
  const current = state.wander.length;
  if (!current && !routine.length) return '';
  const same = current && state.wander.join() === routine.map(p=>p.id).join();
  return `<section class="day-routine"><div><strong>${routine.length ? 'My usual stops' : 'Do this trip again?'}</strong>
    <p>${routine.length ? routine.map(p=>safe(p.name)).join(' · ') : 'Keep this list on this device for next time.'}</p></div>
    <div class="detail-actions">
    ${current && !same ? button('save-routine',routine.length ? 'Replace routine' : 'Save routine','pill primary') : ''}
    ${routine.length ? button('use-routine',same ? 'Start again' : current ? 'Add usual stops' : 'Start my routine','pill primary') + button('delete-routine','Forget routine','pill') : ''}
    ${current ? button('finish-trip','Finish trip','pill') : ''}</div></section>`;
}

export function dayMatches(query) {
  return discoverySuggestions(query);
}

const extraCollections = [
  ['Groceries','shop','Groceries','groceries'],
  ['Coffee stops','dine','Cafés','coffee'],
  ['Health & beauty','services','Health & personal care','beauty'],
  ['Home & DIY','shop','Home & hardware','decor'],
];

function discoveryRail() {
  const collections = [
    ...exploreMallTiles().map(portal => ({...portal, title:portal.id === 'shop' ? 'Shopping' : portal.title, photo:groupPhotos[portal.id]})),
    ...extraCollections.map(([title,group,category,photo]) => ({
      title, photo, path:directory(group,category), cta:'Browse '+title,
      countLabel:places.filter(p=>p.group===group && p.category===category).length+' places',
    })),
  ];
  return `<section class="section explore-mall-section" aria-labelledby="explore-mall-title">
    <div class="collection-heading">
      <h2 id="explore-mall-title">Explore Newmarket</h2>
      <div class="collection-buttons">
        ${button('open-now-directory', 'All stores', 'collection-all')}
        ${button('collection-step',icon('left'),'nm-round','data-dir="-1" aria-label="Previous categories" disabled')}
        ${button('collection-step',icon('right'),'nm-round','data-dir="1" aria-label="More categories"')}
      </div>
    </div>
    <div class="collection-rail" tabindex="0" aria-label="Shop by category">
      ${collections.map(({title,path,photo,countLabel,cta,theme})=>link(path,`
        <img src="/public/media/discover/${photo}.webp" alt="" loading="lazy" width="640" height="500">
        <span class="collection-caption"><span><strong>${safe(title)}</strong><small>${safe(countLabel)}</small></span>${icon('northeast')}</span>`,
        'collection-card'+(theme && theme!=='gold' ? ' overview-tile--'+theme : ''), `aria-description="${safe(cta)}"`)).join('')}
    </div>
  </section>`;
}

function featureView(feature) {
  const stories = [
    feature,
    {photo:'/public/media/brochure/cafes.webp', label:'Eat & drink', title:'Coffee, lunch & more', href:directory('dine'), action:'Browse dining'},
    {photo:'/public/media/brochure/concourse.webp', label:'Newmarket trails', title:'Three stops, one outing', href:'#/events', action:'Pick a trail'},
  ];
  return `<section class="day-hero" aria-label="Featured at Newmarket" aria-roledescription="carousel">
    <div class="nm-hero-stage">
      <div class="nm-stories" aria-live="polite">
        ${stories.map((story,i)=>`<article class="nm-story" ${i ? 'hidden' : ''}>
          <div class="nm-scene"><img src="${safe(story.photo)}" alt="${safe(story.alt || '')}" ${i?'loading="lazy"':'fetchpriority="high"'}></div>
          <div class="nm-headline">
            <p class="nm-eyebrow">${icon(i===1?'dine':i===2?'route':story.intro?'pin':'bookmark')} ${safe(story.label)}</p>
            <h1${story.intro?' aria-label="Your day at Newmarket"':''} class="${story.intro ? 'nm-intro' : 'nm-feature'}">${story.intro ? 'Your day at <em>Newmarket</em>' : safe(story.title)}</h1>
            ${story.description ? `<p class="nm-lead">${safe(story.description)}</p>` : ''}
          </div>
        </article>`).join('')}
      </div>
      <form id="overview-search" class="nm-finder" role="search">
        ${icon('search')}<input name="query" type="search" aria-label="Find a store, restaurant or service" placeholder="Find stores, dining & more" autocomplete="off" maxlength="100" enterkeyhint="search" aria-controls="day-results">
        <button type="submit" aria-label="Search the mall">${icon('arrow')}</button>
        <div id="day-results" aria-live="polite" hidden></div>
      </form>
      <div class="nm-hero-foot">
        ${stories.map((story,i)=>link(story.href,`${safe(story.action)} ${icon('arrow')}`,'nm-cta',`data-story-action="${i}" ${i?'hidden':''}`)).join('')}
        <div class="nm-slides">
          <div class="day-tabs" role="group" aria-label="Choose a feature">
            ${stories.map(({title},i)=>button('day-slide','<span></span>','',`data-slide="${i}" aria-pressed="${i===0}" aria-label="${safe(title)}"`)).join('')}
          </div>
          ${button('story-step',icon('left'),'nm-round','data-dir="-1" aria-label="Previous feature"')}
          ${button('story-step',icon('right'),'nm-round','data-dir="1" aria-label="Next feature"')}
        </div>
      </div>
    </div>
  </section>`;
}

export function homeView(state, selected, date = new Date()) {
  const moment = visitMoment(date);
  const context = homeContext({state, directory: places});
  const next = state.wander.map(findPlace).find(p => p && !(state.visited || []).includes(p.id));
  const complete = state.wander.length && !next;
  const routine = (state.routine || []).map(findPlace).filter(Boolean);

  const featuredToday = next ? {
    label: 'My Visit · Next stop', title: next.name, description: placeLocation(next) + ' · ' + tradingStatus(next).label,
    href: canLocate(next) ? mapHref(next) : siteHref(next) || placeHref(next), action: canLocate(next) || siteHref(next) ? 'Show on map' : 'Store details',photo:photos.interior.url
  } : state.car ? {
    label:'Saved parking',title:'Find my car',description: state.car.bay,href:'#/transport/find-my-car',action:'View parking',photo:photos.forecourt.url
  } : complete ? {
    label:'My Visit',title:'All stops done',description:'Save this route for another day.',href:'#/wander',action:'Finish trip',photo:photos.exterior.url
  } : promos.homeFeaturedPromotion() || {
    intro: true, title: 'Your day at Newmarket',
    label: 'Alberton, Gauteng',
    description: '',
    photo: photos.entrance.url,
    alt: photos.entrance.alt,
    href: '#/plan-trip',
    action: 'Plan my visit',
  };
  const shortLabel = {stores:'Stores',map:'Map',arrival:'Directions',offers:'Offers'};
  const quickIcons = {stores:'bag',map:'map',arrival:'location',offers:'tag'};
  return `
    ${featureView(featuredToday)}
    <div class="nm-shortcuts">
      <section class="today-actions" aria-label="Quick actions">
        ${context.actions.map(action=>link(pathFor(...action.route),`<span class="nm-symbol">${icon(quickIcons[action.id])}</span><span><strong><span class="long-name">${safe(action.label)}</span><span class="short-name">${shortLabel[action.id]}</span></strong><small>${safe(action.detail)}</small></span>`,'nm-quick nm-'+action.id)).join('')}
      </section>
      ${link(pathFor('hours'),`<span class="nm-symbol">${icon('clock')}</span><span><strong><span class="long-name">Trading hours</span><span class="short-name">Hours</span></strong><span data-home-hours>${homeHoursCopy(date)}</span></span>`,'nm-quick nm-hours')}
    </div>
    ${state.car && next ? link('#/transport/find-my-car',icon('car')+' Find my car '+icon('right'),'nm-parking-link') : ''}
    ${routine.length && !state.wander.length ? routinePanel(state) : ''}
    ${promos.homeOfferRail()}
    ${discoveryRail()}
    ${galleryView()}
    <div class="home-concierge-band">
      <section class="centre-brief-strip" aria-label="Right now at Newmarket">
        <img class="nm-brief-photo" src="/public/media/discover/${({morning:'coffee',midday:'lunch',afternoon:'groceries',evening:'dining'})[moment.id]}.webp" alt="" loading="lazy">
        <div class="centre-brief-lead">
          <p class="eyebrow">Ideas for your visit</p>
          <h2>${safe(moment.heading)}</h2>
          <p class="muted">${safe(({morning:'Start with a coffee at Seattle Coffee Company, then pick up groceries at Checkers Hyper.',midday:'Take a lunch break at Mugg & Bean or grab a bite at RocoMamas.',afternoon:'Stop at Dis-Chem before picking up dinner at Food Lover’s Market.',evening:'Pick a trail for tomorrow and keep your favourite stops together in My Visit.'})[moment.id])}</p>
          <div class="detail-actions">
            ${link(pathFor('events'), `${icon('spark')} Explore 3-stop trails`, 'pill')}
            ${link(pathFor('service', 'accessibility'), `${icon('access')} Step-free & family info`, 'pill')}
          </div>
        </div>
      </section>
      <section class="planner-panel" aria-labelledby="planner-title">
        <div class="planner-intro"><p class="trip-kicker">${icon('list')} My Visit</p><h2 id="planner-title">Build your itinerary</h2><p>Choose a theme and tick the stops you want.</p></div>
        <div id="visit-planner">${plannerView(selected || moment.plan, state)}</div>
        ${link(pathFor('plan-trip'), `Build a custom plan ${icon('arrow')}`, 'text-link trip-link')}
      </section>
    </div>
    <div class="nm-local"><span>${icon('clock')} Alberton <time data-home-clock datetime="${safe(localTimeSAST(date))}">${safe(localTimeSAST(date))}</time> SAST</span>${link('#/hours','Trading hours '+icon('right'))}</div>
    ${brochureHomeLinks()}
    <details class="day-more"><summary>360° entrance guide ${icon('down')}</summary>
    ${(() => {
      const smart = state.wander.length && state.wander.every(id=>shopPins[id]) ? nearestEntranceForStops(state.wander) : null;
      const featuredGateId = smart?.entrance?.id || 'a';
      return `<section class="home-arrival-studio" aria-labelledby="home-arrival-title">
        <div class="home-arrival-head">
          <div class="home-arrival-copy">
            <h2 id="home-arrival-title">${smart ? `Recommended entry: Gate ${safe(smart.entrance.label)} · ${safe(smart.entrance.name)}` : 'See the approach in 360°'}</h2>
            <p>${smart ? `Matched to your ${state.wander.length} saved ${state.wander.length === 1 ? 'stop' : 'stops'}.` : 'Explore all five approaches in Street View and choose your entrance.'}</p>
          </div>
          <div class="home-arrival-actions">
            ${link(pathFor('navigate', 'arrival', featuredGateId, 'streetview'), `${icon('route')} Open 360° Explorer`, 'pill light')}
            ${external(mall.directions, `Get directions ${icon('arrow')}`, 'pill outline-light')}
          </div>
        </div>
        <nav class="home-arrival-gates" aria-label="Entrance directions">
          ${arrivalGates.map(gate => link(
            pathFor('navigate', 'arrival', gate.id, 'streetview'),
            `<span class="home-gate-top"><span>Gate ${safe(gate.label)}</span>${icon('right')}</span><strong>${safe(gate.road)}</strong><small>${safe(gate.curbsideTag)}</small>`,
            `home-gate-card${smart?.entrance?.id === gate.id ? ' is-smart' : ''}`,
          )).join('')}
        </nav>
      </section>`;
    })()}
    </details><section class="section home-business" aria-label="For businesses">
      <p class="eyebrow">For businesses</p>
      ${link(pathFor('exhibitions'), `<span class="today-action-icon">${icon('calendar')}</span><span><strong>Exhibit at Newmarket</strong><small>Compare all ${courts.length} exhibition courts, rates and locations</small></span>${icon('right')}`, 'today-action home-exhibition-link')}
    </section>`;
}
export function exploreView(group) {
  return renderExploreView(group);
}
export function directoryResults(group, category, query, openOnly = false, options = {}) {
  return renderDirectoryResults(group, category, query, openOnly, options);
}
export function directoryView(group, category, openOnly = false, options = {}) {
  return renderDirectoryView(group, category, openOnly, options);
}
const searchTrails = mallTrails.map(trail => ({...trail, description:trail.copy}));
const searchEntrances = wayfindingPoints.map(point => ({...point, name:point.title}));
const quickSearchTerms = ['Coffee','Banks & ATMs','Pharmacy','Groceries','Hardware','Optometrist','Exhibition courts'];
export function searchResults(query, { recent = [], openOnly = false, stops = [] } = {}) {
  const intent = searchIntent(query, places, openOnly);
  const shortcuts = !intent.openOnly && !intent.anchor ? taskMatches(query) : [];
  const quickLinks = shortcuts.map(item=>row(item.href,item.glyph,item.title)).join('');
  if (splitErrands(query).length>1 && !intent.openOnly) return planLink(query);
  if (intent.choices) return `<h2>Which store are you near?</h2><div class="rows">${intent.choices.map(p=>row(pathFor('search',intent.term+' near '+p.name+(intent.openOnly?' open now':'')),'pin',p.name,placeLocation(p))).join('')}</div>`;
  ({ term: query, openOnly } = intent);
  if (openOnly && tradingStatus().state === 'unknown') return empty('Open now unavailable',publishedPreview ? 'This preview uses published centre hours.' : 'Reconnect to check trading hours.', link(pathFor('hours'),'View trading hours','pill primary') + (query ? link(pathFor('search',query),'Search without hours','pill') : ''));
  if (!query.trim() && !openOnly && !intent.anchor) {
    const recentMarkup = recent.length ? `<div class="search-suggestions"><div class="search-suggestions-head"><h2>Recent searches</h2>${button('clear-recent-searches','Clear','text-link')}</div><div class="chips">${recent.map(term => button('use-recent-search',safe(term),'chip',`data-query="${safe(term)}"`)).join('')}</div></div>` : '';
    const quickMarkup = `<div class="search-suggestions"><h2>Popular searches</h2><div class="chips">${quickSearchTerms.map(term => button('use-recent-search',safe(term),'chip',`data-query="${safe(term)}"`)).join('')}</div></div>`;
    return `${recentMarkup}${quickMarkup}<div class="rows">${row(directory('all'),'bag','Browse the whole directory')}${row(directory('dine'),'dine','Find a restaurant or café')}${row(pathFor('navigate'),'map','Look up a shop number')}</div>`;
  }
  const matchedPlaces = findMatches(places,query);
  const anchorPin = shopPins[intent.anchor?.id];
  const foundPlaces = (openOnly ? matchedPlaces.filter(item => isOpenNow(item)) : matchedPlaces)
    .filter(item => item !== intent.anchor);
  if (anchorPin) {
    const distance = item => walkingRoute(anchorPin, shopPins[item.id])?.meters ?? Infinity;
    foundPlaces.sort((a, b) => distance(a) - distance(b));
  }
  const proximity = intent.anchor ? `<p class="muted">${anchorPin ? 'Mapped stores ordered by approximate walking distance from ' : 'Walking distance unavailable from '}${safe(intent.anchor.name)}.</p>` : '';
  const foundServices = openOnly || intent.anchor ? [] : findMatches(services,query);
  const foundEvents = openOnly || intent.anchor ? [] : findMatches(events,query);
  const foundAmenities = openOnly || intent.anchor ? [] : findMatches(amenities,query);
  const foundTrails = openOnly || intent.anchor ? [] : findMatches(searchTrails,query);
  const entrances = openOnly || intent.anchor ? [] : findMatches(searchEntrances,query);
  const promotionMatches = openOnly ? '' : promos.matches(query);
  const fromBrochure = openOnly || intent.anchor ? [] : brochureSearch(query);
  const total = foundPlaces.length + foundServices.length + foundEvents.length + foundTrails.length + foundAmenities.length + entrances.length + fromBrochure.length;
  if (!total && quickLinks) return quickLinks;
  if (!total && promotionMatches) return `<section><h2>Offers</h2>${promotionMatches}</section>`;
  if (!total) return proximity + empty('No results', openOnly ? 'No matching places have confirmed open hours right now.' : 'Try a place name, category or service.');
  const group = (title, content) => content ? `<section class="search-result-group"><h2>${title}</h2><div class="rows">${content}</div></section>` : '';
  return quickLinks + proximity + `<p class="result-count">${[ [foundPlaces.length,'store'],[foundTrails.length,'trail'],[total-foundPlaces.length-foundTrails.length,'other result'] ].filter(([count])=>count).map(([count,type])=>count+' '+type+(count===1?'':'s')).join(' · ')}${openOnly ? ' · Open now' : ''}</p>` +
    group('Stores & dining',foundPlaces.map(item => {
      const saved = stops.includes(item.id);
      const call = storePhoneLinks(item)[0];
      return `<div>${placeRow(item, tradingStatus(item), {showDirections:false})}<div class="search-quick-actions" role="group" aria-label="Actions for ${safe(item.name)}">
        ${item.destination ? external(googleDirections('driving',item.destination),'Get directions','pill small')
          : Object.hasOwn(shopPins,item.id) ? link(mapHref(item),'Navigate','pill small') : siteHref(item) ? link(siteHref(item),'Store plan','pill small') : ''}
        ${button('wander', saved ? 'In My Visit' : 'Add to My Visit','pill small',`data-id="${item.id}" aria-pressed="${saved}"`)}
        ${call ? link(call.href,'Call','pill small') : ''}
      </div></div>`;
    }).join('')) +
    group('Services',foundServices.map(item => row(pathFor('service',item.id),item.icon,item.name,item.category)).join('')) +
    group('Experiences',foundEvents.map(item => row(pathFor('event',item.id),'compass',item.name,item.label)).join('')) +
    group('Visit trails',foundTrails.map(item => row(pathFor('events'),'compass',item.name,item.badge)).join('')) +
    group('Amenities',foundAmenities.map(item => row(pathFor('navigate','amenity',item.id),item.icon,item.name)).join('')) +
    group('Entrances',entrances.map(point => row(pathFor('navigate','from',point.id),'pin',point.title)).join('')) +
    group('Brochure and court locations',fromBrochure.join('')) +
    (promotionMatches ? `<section class="search-result-group"><h2>Offers</h2>${promotionMatches}</section>` : '');
}
export function searchView(query = '', options = {}) {
  const openOnly = Boolean(options.openOnly);
  const hasHours = tradingStatus().state !== 'unknown' && places.some(p => tradingStatus(p).state !== 'unknown');
  return `${heading('Search Newmarket','Look up a shop, facility or gate. Join errands with a + to plan a visit.') }
    ${searchInput('global-search','Woolies, Shop 11 or coffee + pharmacy',query)}
    ${hasHours || openOnly ? `<div class="search-filter-bar">${button('toggle-open-now',`${icon('clock')} Open now`,`chip open-filter-chip${openOnly ? ' active' : ''}`,`aria-pressed="${openOnly}"`)}</div>` : ''}
    <div id="search-results" class="search-results" aria-live="polite">${searchResults(query, options)}</div>`;
}
function storePhoneLinks(place) {
  return place.phone.split(/\s*\/\s*/).map(phone => ({ phone, href:'tel:'+phone.replace(/[^0-9+]/g,'') }))
    .filter(({ href }) => /^tel:\+?\d{7,15}$/.test(href));
}

const arriveHubNav = active => `<nav class="arrive-hub-nav" aria-label="Arrival & parking tools">
  ${link(pathFor('navigate', 'arrival'), `${icon('route')} <span>360° Gates A–E</span>`, `arrive-hub-link${active === 'arrival' ? ' is-active' : ''}`, active === 'arrival' ? 'aria-current="page"' : '')}
  ${link(pathFor('commute'), `${icon('compass')} <span>Rideshare &amp; bays</span>`, `arrive-hub-link${active === 'commute' ? ' is-active' : ''}`, active === 'commute' ? 'aria-current="page"' : '')}
  ${link(pathFor('transport', 'find-my-car'), `${icon('car')} <span>Find my car</span>`, `arrive-hub-link${active === 'car' ? ' is-active' : ''}`, active === 'car' ? 'aria-current="page"' : '')}
</nav>`;

const meetupSpotOptions = [
  ['', 'Car bay only (no store meetup)'],
  ['checkers-hyper', 'Checkers Hyper · Shop 11'],
  ['mugg-and-bean', 'Mugg & Bean · Entrance terrace'],
  ['seattle-coffee-company', 'Seattle Coffee · At Food Lover’s Market'],
  ['spur', 'Spur Steak Ranches · Family dining'],
  ['dis-chem', 'Dis-Chem Pharmacy · West concourse'],
  ['woolworths', 'Woolworths · Centre concourse'],
];

export function placeView(place,state) {
  const saved = state.wander.includes(place.id);
  const visited = Boolean(state.visited?.includes(place.id));
  const rawStatus = tradingStatus(place);
  const status = { ...rawStatus, label: tradingCountdownLabel(place) };
  const walkthrough = walkthroughHref(place);
  const phones = storePhoneLinks(place);
  const quickAction = phones.length && storeQuickAction(place);
  const loadingBay = bulkyLoadingZones.find(item => item.storeId === place.id);
  const nearby = nearbyPairings(place.id, 3).filter(({ place: peer }) => peer.id !== place.id);
  const nearestGate = nearestGateForPlace(place.id);
  const theme = exploreGroupThemes[place.group] || 'slate';
  const supplied=hasBranchHours(place);
  const scheduleRows=supplied ? groupedHours(place) : tradingHours;
  const dateKey=today();
  const future=Object.entries(place.exceptionHours||{}).filter(([date])=>date>dateKey).sort();
  const dayLabel=date=>new Intl.DateTimeFormat('en-ZA',{weekday:'short',day:'numeric',month:'short',
    year:date.slice(0,4)!==dateKey.slice(0,4)?'numeric':undefined,timeZone:'Africa/Johannesburg'}).format(new Date(date+'T12:00:00Z'));
  const source=place.branchSource?.startsWith('https://') && place.reviewedOn
    ? `<p class="nm-hours-source">${external(safe(place.branchSource),'Retailer website '+icon('northeast'),'text-link')}
        <span>Checked ${dayLabel(place.reviewedOn)}</span></p>` : '';
  const special=future.length ? `<details class="nm-special-hours"><summary>Upcoming changes</summary>
    <dl class="store-hours">${future.map(([date,hours])=>`<div><dt>${dayLabel(date)}</dt><dd>${safe(hours)}</dd></div>`).join('')}</dl></details>` : '';
  const storeHours = `<div class="store-schedule-card">
    <div class="store-schedule-head">
      <h3>Trading hours</h3>${rawStatus.state === "unknown" ? `<span>${safe(rawStatus.label)}</span>` : ""}
      <span>${supplied ? (place.id==='dis-chem'?'Store hours. Clinic and service hours may differ.':'Regular store hours · SAST') : 'Published centre hours. Retailer hours may differ.'}</span>
    </div>
    ${rawStatus.custom?`<p class="nm-store-today"><strong>Today${place.exceptionHours?.[dateKey]?' · Special hours':''}</strong>${safe(rawStatus.hours)}</p>`:''}
    <dl class="store-hours">${scheduleRows.map(entry => `<div><dt>${safe(entry.days)}</dt><dd>${safe(entry.hours)}</dd></div>`).join('')}</dl>
    ${special}${source}
  </div>`;
  const mapped = canLocate(place);
  const locationAction = place.destination
    ? external(googleDirections('driving', place.destination), `${icon('map')} Get directions`, 'pill primary')
    : mapped
      ? link(mapHref(place), `${icon('map')} View shop location`, 'pill primary')
      : siteHref(place) ? link(siteHref(place),icon('map')+' View on 2026 plan','pill primary')
      : link(pathFor('navigate'), `${icon('map')} View centre map`, 'pill primary');
  const photo = tenantImage(place.id);
  const visual = `<div class="detail-visual detail-visual--crest detail-crest--${theme}">
    <img class="media" src="${photo && !photo.isBrand ? photo.url : editorialImage(place)}" alt="${photo && !photo.isBrand ? safe(photo.label) : ''}" fetchpriority="high">
    ${photo?.isBrand ? `<span class="nm-retailer-logo"><img src="${safe(photo.url)}" alt="${safe(photo.label)}"></span>` : ''}
    ${!photo ? `<span class="nm-retailer-monogram detail-monogram" aria-hidden="true">${safe(place.name.split(/\s+/).filter(w=>w!=='&').slice(0,2).map(w=>w[0]).join('').toUpperCase())}</span>` : ''}
    <span class="nm-scene-label">${safe(photo && !photo.isBrand ? photo.label : place.category)}</span>
  </div>`;
  const nearbySection = nearby.length ? `<section class="nearby-section" aria-label="${Object.hasOwn(shopPins,place.id) ? 'While you’re nearby' : 'More to explore'}">
    <div class="nearby-head"><h2>More to explore</h2><p class="muted">Pair this stop with coffee, a meal or another essential.</p></div>
    <div class="nearby-grid">${nearby.map(({ place: peer, route }) => {
      const peerSaved = state.wander.includes(peer.id);
      const peerStatus = tradingStatus(peer);
      const walkLabel = safe(placeLocation(peer));
      return `<article class="nearby-card">
        <div class="nearby-card-meta"><span>${safe(peer.category)}</span><span aria-hidden="true">·</span><span>${walkLabel}</span></div>
        <h3>${link(placeHref(peer), safe(peer.name))}</h3>
        <p class="nearby-card-status">${peerStatus.state === 'unknown' ? '' : statusBadge(peerStatus)}</p>
        <div class="nearby-card-actions">
          ${button('wander', `${icon(peerSaved ? 'check' : 'pin')} ${peerSaved ? 'In My Visit' : 'Pin stop'}`, 'pill small', `data-id="${peer.id}" aria-pressed="${peerSaved}"`)}
          ${link(canLocate(peer) ? mapHref(peer) : pathFor('navigate'), canLocate(peer) ? 'Map' : 'Centre map', 'text-link')}
        </div>
      </article>`;
    }).join('')}</div>
  </section>` : '';
  const correctionHref = 'mailto:' + mall.email + '?subject=' + encodeURIComponent(`Store listing update: ${place.name}`) + '&body=' + encodeURIComponent(`Store: ${place.name} (${placeLocation(place)})\nRequested update:\n`);
  return `<article class="detail">${visual}
    <div class="detail-copy">
      ${heading(safe(place.name), '', safe(place.category))}
      <div class="nm-shop-unit">${icon('storefront')} ${safe(place.destination ? `External precinct · ${placeLocation(place)}` : placeLocation(place))}
        ${nearestGate ? link(pathFor('navigate','arrival',nearestGate.id,'streetview'), `${icon('pin')} Gate ${safe(nearestGate.label)} · ${safe(nearestGate.road)}`, 'nm-gate-hint') : ''}
      </div>
      ${rawStatus.state !== 'unknown' || visited ? `<div class="place-status-row">${rawStatus.state !== 'unknown' ? statusBadge(status) : ''}${visited ? '<span class="status-badge" data-status="visited">Visited on this trip</span>' : ''}</div>` : ''}
      <p>${safe(place.description)}.</p>
      ${isAgeRestricted(place) ? '<p class="age-restriction-notice" role="note"><strong>18+ Responsible Retail</strong> Valid South African ID is required at point of sale under applicable law.</p>' : ''}
      <div class="detail-actions">
        ${locationAction}
        ${button('wander',`${icon(saved ? 'check' : 'pin')} ${saved ? 'Pinned to My Visit' : 'Pin to My Visit'}`,'pill',`data-id="${place.id}" aria-pressed="${saved}"`)}
        ${phones.length ? link(phones[0].href, `${icon('phone')} ${safe(quickAction?.href === phones[0].href ? quickAction.label : 'Call store')}`, 'pill') : ''}
      </div>
      ${place.destination ? '' : `<div class="nm-store-travel">${siteHref(place) && mapped ? link(siteHref(place),icon('layers')+' 2026 store plan','text-link') : ''}${link(pathFor('plan-trip',place.id),icon('route')+' Plan arrival','text-link')}${nearestGate ? link(pathFor('navigate','arrival',nearestGate.id,'streetview'),`Gate ${safe(nearestGate.label)} in 360° ${icon('northeast')}`,'text-link') : ''}</div>`}
      ${walkthrough && globalThis.navigator?.onLine !== false ? link(walkthrough, `${icon('walk')}<span><strong>Preview the walk in 3D</strong><small>Illustrative route from one of three courts</small></span>${icon('right')}`, 'nm-walkthrough') : ''}
      ${Object.hasOwn(issues,place.id) && !place.mapUnitChanged ? `<p class="nm-plan-caution">${icon('info')}<span>${safe(issues[place.id])} Please check the signs at the mall.</span></p>` : ''}
      ${storeHours}
      <details class="day-more"><summary>Meet here ${icon('whatsapp')}</summary>
        <p>Meet me at ${safe(place.name)} · ${safe(placeLocation(place))}, Mall at Newmarket.</p>
        ${external('https://wa.me/?text='+encodeURIComponent('Meet me at '+place.name+' · '+placeLocation(place)+', Mall at Newmarket. '+new URL(placeHref(place),globalThis.location?.href || 'https://newmarket.example/').href),'Share meeting point on WhatsApp','pill primary')}
      </details>
      ${loadingBay && Object.hasOwn(shopPins,place.id) ? `<div class="place-access-note">${icon('car')}<div><strong>Easy loading & access:</strong> ${safe(loadingBay.bay)} — ${safe(loadingBay.note)} ${link(pathFor('navigate', 'from', loadingBay.entranceId, place.id), 'Route from entrance', 'text-link')} · ${link(pathFor('navigate', 'arrival', loadingBay.entranceId, 'streetview'), '360° gate preview', 'text-link')}</div></div>` : ''}
      <details class="day-more"><summary>Contacts & listing details ${icon('down')}</summary>
        <div class="rows">${phones.map(({phone, href}) => row(href,'phone',phone,'Published store number')).join('')}${row(pathFor('service','guest-services'),'info','Ask mall reception','Confirm store-specific hours and facilities')}${row(correctionHref,'mail','Suggest a store correction',`Flag changed hours, phone or unit for ${place.name}`)}</div>
        <p class="store-trust-bar">Directory audit: ${safe(trustMetadata.auditShort)} · ${phones.length ? 'Published tenant number' : 'Assisted via reception'}</p>
      </details>
    </div></article>${nearbySection}`;
}
export function commuteView(state, selectedGate = 'a') {
  const pickup = rideshareNote(selectedGate);
  return `${heading('Plan your arrival',mall.address,'Getting here')}${arriveHubNav('commute')}
    <div class="brochure-tabs">${link(pathFor('plan-trip'),'Plan a store visit','pill primary')}${link(pathFor('site-plan','approaches'),'2026 access plan','pill')}${link(pathFor('around-alberton'),'Around Alberton','pill')}</div>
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
          ${link(pathFor('navigate', 'arrival', pickup.entrance.id, 'streetview'), `${icon('expand')} 360° Gate preview`, 'pill', 'data-rideshare-360')}
          ${link(pathFor('navigate', 'from', pickup.entrance.id), `${icon('map')} Show on map`, 'pill')}
          ${external(pickup.whatsapp, `${icon('whatsapp')} Share on WhatsApp`, 'pill', 'data-rideshare-share')}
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
          <div class="loading-bay-links">${link(pathFor('navigate', 'from', zone.entranceId, zone.storeId), `Route to ${safe(store?.name)} ${icon('arrow')}`, 'text-link')} · ${link(pathFor('navigate', 'arrival', zone.entranceId, 'streetview'), '360° bay preview', 'text-link')}</div>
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
  const meetup = car ? carMeetupNote({ ...car, entrance: entranceId }, state.carMeetup || '', parking) : null;
  const savedCard = car ? `<section class="car-saved-card" aria-label="Saved parking spot">
    <div class="car-saved-copy">
      <p class="eyebrow">Parked here${car.savedAt ? ' · Saved at ' + safe(car.savedAt) + ' SAST' : ''}</p>
      <h2>${safe(areaName || 'Surface parking')}</h2>
      <p class="car-saved-bay">${safe(car.bay)}</p>
      ${entrance ? `<p class="muted">Nearest entrance: Entrance ${entrance.label} · ${safe(entrance.name)}</p>` : ''}
      <div class="detail-actions">
        ${link(entrance ? pathFor('navigate','from',entrance.id) : pathFor('navigate','amenity','parking'),`${icon('map')} Show entrance on mall map`,'pill primary')}
        ${entrance ? link(pathFor('navigate','arrival',entrance.id, 'streetview'),`${icon('route')} 360° Entrance ${safe(entrance.label)}`,'pill') : ''}
        ${state.carPhoto ? button('remove-car-photo','Remove photo','pill') : ''}
      </div>
      ${meetup ? `<div class="car-meetup-strip">
        <label class="car-meetup-select">Family / lift meetup spot
          <select name="car-meetup" data-car-meetup>${meetupSpotOptions.map(([val, label]) => `<option value="${safe(val)}"${(state.carMeetup || '') === val ? ' selected' : ''}>${safe(label)}</option>`).join('')}</select>
        </label>
        <p class="car-meetup-preview" data-car-meetup-msg>${safe(meetup.message)}</p>
        <div class="detail-actions">
          ${button('copy-car-meetup', `${icon('share')} Copy car & meetup pin`, 'pill small')}
          ${external(meetup.whatsapp, `${icon('whatsapp')} Share on WhatsApp`, 'pill small', 'data-car-whatsapp')}
        </div>
      </div>` : ''}
    </div>
    ${state.carPhoto ? `<img class="car-saved-photo" src="${state.carPhoto}" alt="Saved photo of your parking bay">` : ''}
  </section>` : '';
  return `${heading('Find my car','Save your bay, nearest entrance and an optional photo before you head in. Everything stays on this device.','Getting here')}${arriveHubNav('car')}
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
  ${section('Visitor information',`<div class="rows">${row(pathFor('hours'),'clock','Opening hours')}${row(pathFor('about-mall'),'info','About Newmarket')}${row(pathFor('brochure-directory'),'list','2026 directory reference')}${row(pathFor('events'),'calendar','What’s On')}${row(pathFor('exhibitions'),'calendar','Exhibit at Newmarket')}${row(pathFor('support'),'info','Help and feedback')}${row(pathFor('accessibility'),'map','Accessibility and access')}</div>`)}`;
}
function nextStopCard(next, state) {
  const mapped = next && (canLocate(next) || siteHref(next));
  const parked = !next && state.car;
  const picture = next ? editorialImage(next) : parked ? photos.forecourt.url : photos.entrance.url;
  const target = next ? placeHref(next) : parked ? '#/transport/find-my-car' : '#/events';
  const title = next ? next.name : parked ? 'Find my car' : 'You’re all done';
  const detail = next ? placeLocation(next) : parked ? parked.bay : 'Discover another trail at Newmarket.';
  return `<section class="visit-next" aria-label="${next ? 'Next stop' : 'Visit complete'}">
    <img alt="" width="90" height="96" src="${picture}">
    <div class="visit-next-place">
      <p>${next ? 'Next stop' : 'Visit complete'}</p>
      <h2>${link(target,safe(title))}</h2>
      <span>${safe(detail)}</span>
    </div>
    <div class="visit-next-actions">
      ${next ? link(mapped ? (canLocate(next) ? mapHref(next) : siteHref(next)) : target,icon(mapped ? 'map':'storefront')+(mapped ? ' Show on map':' Store details'),'visit-next-open')
        + button('toggle-visited',icon('check')+' Done','visit-next-done',`data-id="${next.id}" aria-label="Mark ${safe(next.name)} as done"`)
        : link(target,icon(parked?'car':'route')+(parked?' Open parking':' Browse trails'),'visit-next-open')}
    </div>
  </section>`;
}

export function savedView(kind,state) {
  const wander = kind === 'wander';
  const title = wander ? 'My Visit' : 'Favourites';
  const items = state[wander ? 'wander' : 'favourites'].map(findPlace).filter(Boolean);
  const visitedSet = new Set(state.visited || []);
  const visitedCount = wander ? items.filter(item => visitedSet.has(item.id)).length : 0;
  const pinnedCount = wander ? items.filter(item => Object.hasOwn(shopPins, item.id)).length : 0;
  const partial = wander && pinnedCount < items.length;
  const usingModel = wander && visitView(items.map(item=>item.id))==='3d';
  const hasMap = usingModel || pinnedCount>0;
  const suggestion = wander && !partial && items.length ? nearestEntranceForStops(items.map(item => item.id)) : null;
  const routeEstimate = wander && !partial && items.length ? estimateVisitRoute(items.map(item => item.id), suggestion?.entrance?.id) : null;
  const companions = wander && !partial && items.length ? companionsAlongRoute(items.map(item => item.id), 3) : [];
  const closingSoon = wander && items.length ? closingSoonStops(items.map(item => item.id)) : [];
  const passport = wander ? passportStatus(state) : null;
  const trail = wander && mallTrails.find(t=>t.stops.every(id=>state.wander.includes(id)));
  const collected = trail && trail.stops.filter(id=>visitedSet.has(id)).length;
  const closingBanner = closingSoon.length ? `<section class="closing-alert-card" role="status">
    <div><strong>Closing soon on this list:</strong> ${closingSoon.map(c => `${safe(c.place.name)} (${safe(tradingCountdownLabel(c.place))})`).join(', ')}</div>
    ${items.length > 1 ? button('prioritize-closing', `${icon('clock')} Put closing-soon stops first`, 'pill small') : ''}
  </section>` : '';
  const next = items.find(item=>!visitedSet.has(item.id));
  const progress = wander && items.length ? `<div class="visit-brief">
    ${nextStopCard(next,state)}
    <section class="visit-progress" aria-label="Trip progress">
    <div class="visit-progress-head"><strong>${visitedCount} of ${items.length} ${items.length === 1 ? 'stop' : 'stops'} visited</strong>
      ${visitedCount ? button('clear-visited','Reset checks','text-link') : ''}</div>
    <div class="visit-progress-bar" role="progressbar" aria-label="Stops visited" aria-valuenow="${visitedCount}" aria-valuemin="0" aria-valuemax="${items.length}"><span style="width:${Math.round(visitedCount / items.length * 100)}%"></span></div>
    ${trail ? `<div class="trail-ticket" role="status">
      <small>NEWMARKET TRAILS · ${collected}/3</small><strong>${safe(trail.name)}</strong>
      <div class="trail-stamps">${trail.stops.map((id,i)=>link(placeHref(findPlace(id)),`<b>${visitedSet.has(id)?icon('check'):i+1}</b>${safe(findPlace(id).name)}`,visitedSet.has(id)?'collected':'')).join('')}</div>
      <p>${collected===3 ? 'Trail complete · Your stamp is saved on this device.' : 'Tick each stop as you go. Collect all three for a digital stamp.'}</p>
    </div>` : `<p class="visit-trail-note">${safe(passport.summary)} ${passport.completed ? link(pathFor('promotions'), 'Browse offers →', 'text-link') : ''}</p>`}
  </section></div>` : '';
  const shareUrl = new URL(pathFor('shared-visit',items.map(p=>p.id).join(',')),globalThis.location?.href||'https://newmarket.example/').href;
  const routeMetricsBar = routeEstimate?.mappedCount ? `<div class="visit-route-metrics" aria-label="Visit walk and errand estimate">
    <div><span>Suggested entrance:</span><strong>Entrance ${safe(routeEstimate.gate.label)} · ${safe(routeEstimate.gate.road)}</strong></div>
    <div><span>Approximate walk</span><strong>~${routeEstimate.walkMinutes} min · ${routeEstimate.totalMeters} m</strong></div>
    <div><span>Estimated time</span><strong>~${routeEstimate.errandMinutes} min total trip</strong></div>
  </div>` : '';
  const plannerCard = wander && items.length ? `<section class="visit-suggestion-card" aria-label="Trip wayfinding">
    <div><p class="eyebrow">Your route</p>
    </div>
    ${partial ? `<p class="route-gap"><strong>${pinnedCount} of ${items.length} stops mapped for walking on the 2D plan</strong><br>${usingModel ? 'Open the 3D trip map for available pins. ' : ''}Missing from the 2D plan · ${items.filter(p=>!shopPins[p.id]).map(p=>link(siteHref(p) || placeHref(p),safe(p.name)+(siteHref(p)?' (store plan)':''),'text-link')).join(', ')}.</p>` : routeMetricsBar}
    <div class="detail-actions">
      ${hasMap ? link(pathFor('navigate','visit'),`${icon('map')} View stops on map`,'pill primary') : ''}
      ${suggestion ? link(pathFor('navigate','arrival',suggestion.entrance.id, 'streetview'),`${icon('expand')} 360° Entrance ${suggestion.entrance.label}`,'pill') : ''}
      ${suggestion ? link(pathFor('navigate','from',suggestion.entrance.id,next?.id || items[0].id),`Start at Entrance ${suggestion.entrance.label}`,'pill') : ''}
      ${!partial && pinnedCount >= 2 ? button('optimize-wander',`${icon('route')} Suggest an order`,'pill') : ''}
      ${button('copy-visit-invite',`${icon('share')} Copy invite card`,'pill')}
      ${link('https://wa.me/?text='+encodeURIComponent('Join my Newmarket visit · '+items.map(p=>p.name).join(', ')+(suggestion ? ' (Suggested entrance: '+suggestion.entrance.label+')' : '')+' '+shareUrl),'Share on WhatsApp','pill','target="_blank" rel="noopener noreferrer"')}
    </div>
  </section>` : '';
  const companionsSection = wander && companions.length ? `<section class="section wander-companions" aria-label="On your route">
    <div class="section-heading"><h2>On your route</h2><p class="muted">Quick coffee, pharmacy or meal stops near your pinned stores.</p></div>
    <div class="nearby-grid">${companions.map(({ place: peer, route }) => {
      const peerStatus = tradingStatus(peer);
      const walkLabel = route ? `~${route.minutes} min detour · ${route.meters} m` : safe(placeLocation(peer));
      return `<article class="nearby-card">
        <div class="nearby-card-meta"><span>${safe(peer.category)}</span><span aria-hidden="true">·</span><span>${walkLabel}</span></div>
        <h3>${link(placeHref(peer), safe(peer.name))}</h3>
        <p class="nearby-card-status">${peerStatus.state === 'unknown' ? '' : statusBadge(peerStatus)}</p>
        <div class="nearby-card-actions">
          ${button('wander', `${icon('pin')} Pin stop`, 'pill small', `data-id="${peer.id}" aria-pressed="false"`)}
          ${link(mapHref(peer), 'Map', 'text-link')}
        </div>
      </article>`;
    }).join('')}</div>
  </section>` : '';
  return `${heading(title,wander ? (items.length ? '' : 'Tick off stops as you go, or share your plan with a friend.') : 'Find the shops and restaurants you’d like to come back to.',wander && items.length?'':'Your visit')}
    ${wander ? `<div class="visit-tools">
      ${hasMap?link('#/navigate/visit',icon('map')+' Trip map','pill primary'):items.some(siteHref)?link(siteHref(next || items[0]) || '#/site-plan/stores',icon('map')+' Store plan','pill primary'):''}
      ${link('#/plan-trip',icon('plus')+(items.length?' Add stops':' Plan my visit'),hasMap?'pill':'pill primary')}
      ${link('#/transport/find-my-car',icon('car')+(state.car?' Find my car':items.length?' Parking':' Save parking'),'pill')}
    </div>` : ''}
    ${closingBanner}${progress}
    <div class="visit-workspace${wander && items.length?' has-trip':''}">
    ${items.length ? plannerCard : wander ? routinePanel(state) : ''}
    ${items.length ? `<div class="rows">${items.map(item => {
      const done = wander && visitedSet.has(item.id);
      const rowStatus = tradingStatus(item);
      const loadingZone = wander ? bulkyLoadingZones.find(z => z.storeId === item.id) : null;
      return `<div class="saved-row${done ? ' is-visited' : ''}">${wander ? button('toggle-visited',icon('check'),`icon-button visited-toggle${done ? ' is-visited' : ''}`,`data-id="${item.id}" aria-pressed="${done}" aria-label="${done ? 'Mark not visited' : 'Mark visited'} ${safe(item.name)}"`) : ''}<div class="saved-row-main">${placeRow(item, rowStatus.state==='unknown'?null:rowStatus)}${loadingZone ? `<p class="saved-trolley-hint">${icon('car')} ${safe(loadingZone.bay)}</p>` : ''}</div>${done ? '<span class="status-badge visit-done-pill" data-status="visited">Visited</span>' : ''}${wander?[-1,1].map(step=>button('move-stop',step<0?'↑':'↓','pill',`data-id="${item.id}" data-step="${step}" aria-label="Move ${safe(item.name)} ${step<0?'up':'down'}" ${!items[items.indexOf(item)+step]?'disabled':''}`)).join(''):''}${button(wander ? 'wander' : 'favourite',icon('close'),'icon-button',`data-id="${item.id}" aria-label="Remove ${safe(item.name)}"`)}</div>`;
    }).join('')}</div>` : empty(`Your ${title.toLowerCase()} is empty`,wander ? 'Open a place and pin it to build your visit. You can also load one of our 3-stop mall trails.' : 'Tap the heart on any listing to keep it handy.',link(wander ? pathFor('events') : browse('shop'),wander ? 'Explore 3-stop trails' : 'Explore stores','pill primary'))}
    </div>${wander && items.length ? routinePanel(state) : ''}${companionsSection}`;
}
export function sharedVisitView(stopIds) {
  const stops = [...new Set(stopIds)].map(findPlace).filter(Boolean);
  if (!stops.length) return heading('Shared visit', 'No recognised mall stops were found in this link.') + link(pathFor('explore'), 'Explore Newmarket', 'pill primary');
  const suggestion = stops.every(s=>shopPins[s.id]) ? nearestEntranceForStops(stops.map(s => s.id)) : null;
  return `${heading('Join this Newmarket visit', `${stops.length} ${stops.length === 1 ? 'stop' : 'stops'} planned${suggestion ? ` · Suggested meeting point: Entrance ${suggestion.entrance.label} (${safe(suggestion.entrance.name)})` : ''}.`, 'Shared itinerary')}
    <section class="shared-visit-card">
      <div class="rows">${stops.map((place, index) => `<div class="shared-visit-row"><span class="visit-order-badge">${index + 1}</span>${placeRow(place, tradingStatus(place).state==='unknown'?null:tradingStatus(place))}</div>`).join('')}</div>
      <div class="detail-actions">
        ${button('import-visit', `${icon('pin')} Save all ${stops.length} stops to My Visit`, 'pill primary')}
        ${suggestion ? link(pathFor('navigate', 'from', suggestion.entrance.id, stops[0].id), `${icon('map')} Start at Entrance ${suggestion.entrance.label}`, 'pill') : ''}
      </div>
    </section>`;
}
export const eventsView = (state={},exhibitions='') => `${heading('Things to do','Meet for a meal, load a curated 3-stop trail or make time for a workout.')}
  ${exhibitions}
  ${section('Curated 3-stop mall trails',`<p>Explore at your own pace. Stamps are souvenirs, with no purchase or prize attached.</p><div class="passport-trails">${mallTrails.map((trail,index) => {
    const placesList = trail.stops.map(findPlace).filter(Boolean);
    return `<article class="passport-trail-card">
      <div class="trail-cover"><img src="${[photos.cafe.url,photos.forecourt.url,'/public/media/brochure/cafes.webp'][index]}" alt="" loading="lazy">
        <strong>${state.stamps?.includes(trail.id) ? '✓ Collected' : 'Trail 0'+(index+1)}</strong></div>
      <p class="eyebrow">${safe(trail.badge)}</p>
      <h3>${safe(trail.name)}</h3>
      <p class="muted">${safe(trail.copy)}</p>
      <p class="trail-stops-line">${placesList.map(p => link(placeHref(p),safe(p.name),'text-link')).join(' · ')}</p>
      <p class="muted">${placesList.filter(p=>shopPins[p.id]).length} of 3 stops mapped</p>
      <div class="detail-actions">
        ${button('load-trail', `${icon('pin')} Load trail into My Visit`, 'pill primary', `data-id="${safe(trail.id)}"`)}
      </div>
    </article>`;
  }).join('')}</div>`)}
  ${section('Explore the mall',`<div class="tile-rail">${events.map(eventCard).join('')}</div>`)}`;
export function eventView(id) {
  const event = events.find(item => item.id === id);
  return event ? `<article class="detail"><div class="detail-visual">${image(event.image)}</div><div class="detail-copy">${heading(event.name,'',event.label)}<p>${event.description}</p>${row(pathFor(...event.path),'arrow','Browse related places')}</div></article>` : null;
}
export function hoursBanner(date = new Date()) {
  const status = tradingStatus(null,date);
  const holiday = isPublicHoliday(today(date));
  const label = status.state === 'unknown'
    ? `<strong>Published today · ${safe(publishedHoursToday(date))}</strong>` : statusBadge(status);
  return `${label}<span>${holiday ? 'Public holiday · ' : ''}Alberton · ${localTimeSAST(date)} SAST</span>`;
}
export const hoursView = () => `${heading('Trading hours','Centre hours published by Mall at Newmarket. Individual stores may trade at different times.','Visit')}
  <div class="hours-live-banner">${hoursBanner()}</div>
  <div class="rows hours">${tradingHours.map(item => `<div><strong>${item.days}</strong><span>${item.hours}</span></div>`).join('')}</div>
  <p class="nm-note">On South African public holidays, use the holiday hours above. Check with the store before a special trip.</p>
  <div class="detail-actions">${link('#/directory/all',icon('storefront')+' Find a store','pill primary')}${link('tel:'+mall.phone.replace(/\s/g,''), icon('phone')+' Call reception','pill')}</div>
  <details class="day-more"><summary>Holiday &amp; centre schedule governance ${icon('down')}</summary><p>For changes to normal hours or evening trading, contact reception on ${safe(mall.phone)}.</p></details>
  ${contact()}`;

export const referenceView = () => `${heading('About the app', '', 'Mall at Newmarket')}
  ${publisherCard()}
  ${section('Visiting Newmarket',`<div class="trust-pillars-grid">${centreTrustPillars.map(pillar => `<article class="trust-pillar-card"><span class="trust-pillar-icon">${icon(pillar.icon)}</span><div><h3>${safe(pillar.title)}</h3><p class="muted">${safe(pillar.detail)}</p></div></article>`).join('')}</div>`)}
  ${section('Information sources',`<div class="trust-table-wrap"><table class="trust-table"><thead><tr><th scope="col">Source</th><th scope="col">Audit cadence</th><th scope="col">Coverage</th></tr></thead><tbody>${provenanceSources.map(row => `<tr><th scope="row">${safe(row.source)}</th><td>${safe(row.cadence)}</td><td>${safe(row.scope)}</td></tr>`).join('')}</tbody></table></div>`)}
  ${section('Official centre links',`<p>Trading hours, centre contact details and the store directory align with Mall at Newmarket’s published records and ${safe(trustMetadata.propertyOwner)}’s property profile.</p><div class="detail-actions">${external(mall.website,'Official mall website')}${external(mall.directory,'Official store directory')}${external(mall.property,'Moolman Group property profile')}${link(pathFor('support'),'Safety & correction desk','pill')}</div>`)}
  ${section('Offers, photos and maps',`<p>Campaigns appear when published through Promotion Hub with staff audit logging. The gallery credits Mall at Newmarket, Alberton Record and Sunbird Solar. The interactive map uses the supplied reference image and links to the current mall PDF.</p>`)}`;
export {exploreTabs};
