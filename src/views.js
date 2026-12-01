import * as promos from './promotions.js';
import { events, findMatches, findPlace, groups, mall, offers, parking, placeLocation, places, serviceGroups, services, todayHours, tradingHours } from './data.js';
import { button, directions, empty, exploreTabs, heading, icon, iconLink, image, link, mapHref, pathFor, placeCard, placeHref, placeRow, row, safe, searchInput, section } from './ui.js';
import { mallImage, photos } from './media.js';
import { categoryImage, tenantImage } from './image-assets.js';
import { galleryView } from './gallery.js';

const browse = group => pathFor('explore',group);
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

export function plannerView(selected = 'errands', state) {
  const plan = visitPlans[selected];
  const saved = plan.stops.every(id => state.wander.includes(id));
  return `<div class="planner-options" role="group" aria-label="Visit suggestions">${Object.entries(visitPlans).map(([key,value]) => button('planner-choose',`${icon(value.icon)} ${value.name}`,'chip',`data-plan="${key}" aria-pressed="${key === selected}"`)).join('')}</div>
    <div class="plan-summary"><p>${plan.copy}</p><div class="plan-actions">${saved ? link(pathFor('wander'),`${icon('check')} Open saved plan`,'pill primary') : button('planner-save',`${icon('pin')} Save these stops`,'pill primary',`data-plan="${selected}"`)}</div></div>
    <ul class="plan-stops">${plan.stops.map(id => {
      const place=findPlace(id);
      return `<li><input type="checkbox" name="plan-stop" value="${place.id}" checked aria-label="Include ${safe(place.name)}">${link(placeHref(place),`<span class="plan-stop-icon">${icon(groups[place.group].icon)}</span><span><strong>${safe(place.name)}</strong><small>${safe(placeLocation(place))}</small></span>${icon('right')}`,'plan-stop')}</li>`;
    }).join('')}</ul>`;
}

export function homeView(state, selected) {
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
      ${link(pathFor('hours'),`<span class="visit-icon">${icon('clock')}</span><span><small>Standard hours today</small><strong>${todayHours()}</strong></span>${icon('right')}`,'visit-tile')}
      ${link(pathFor('navigate'),`<span class="visit-icon">${icon('map')}</span><span><small>Find a shop number</small><strong>Mall layout</strong></span>${icon('right')}`,'visit-tile')}
      ${link(pathFor('commute'),`<span class="visit-icon">${icon('car')}</span><span><small>Getting here</small><strong>Directions & parking</strong></span>${icon('right')}`,'visit-tile')}
    </section>
    ${section('Explore the mall',`<div class="overview-grid">${shortcuts.map(([glyph,title,copy,path]) => link(path,`<span class="shortcut-icon">${icon(glyph)}</span><div><strong>${title}</strong><small>${copy}</small></div>${icon('arrow')}`,'overview-tile')).join('')}</div>`)}
    <section class="planner-panel" aria-labelledby="planner-title">
      <div class="planner-intro"><span class="planner-icon">${icon('list')}</span><h2 id="planner-title">Make the most of your visit</h2><p>Pick a ready-made itinerary, then keep your stops together in My Visit.</p></div>
      <div id="visit-planner">${plannerView(selected,state)}</div>
    </section>
    ${section('A look around Newmarket',galleryView())}
    ${section('Shop the essentials',pile(featured.shop.map(findPlace),'tile-rail'),directory('shop'))}
    <section class="heritage-panel" aria-labelledby="heritage-title">
      <div><p class="eyebrow">The Newmarket story</p><h2 id="heritage-title">From racecourse to retail</h2><p>The mall opened on the former Newmarket Racecourse in October 2015. A 2023 expansion brought new shops and refreshed the entrances and common areas.</p>
        ${external(mall.property,`Read the centre’s story ${icon('arrow')}`,'text-link')}</div>
      <dl><div><dt>Opened</dt><dd>2015</dd></div><div><dt>Expanded</dt><dd>2023</dd></div></dl>
    </section>
    <section class="location-panel">
      <div class="location-content"><span class="location-icon">${icon('pin')}</span><div><h2>See you in Alberton</h2><p>${mall.address}</p></div></div>
      <div class="location-actions">${external(mall.directions,`Get directions ${icon('arrow')}`,'pill light')}${link(pathFor('service','guest-services'),'Contact reception','pill outline-light')}</div>
    </section>`;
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
export function directoryResults(group, category, query) {
  const items = findMatches(places.filter(item => item.group === group && (!category || item.category === category)),query);
  return items.length ? `<p class="result-count">${items.length} ${items.length === 1 ? 'place' : 'places'}</p><div class="rows">${items.map(placeRow).join('')}</div>` : empty('No matching places','Try another search or category.');
}
export function directoryView(group, category) {
  const config = groups[group];
  if (!Object.hasOwn(groups,group) || (category && !Object.hasOwn(config.categories,category))) return null;
  return `${heading(safe(category || (group === 'shop' ? 'Store directory' : group === 'dine' ? 'Dining directory' : group === 'services' ? 'Services directory' : 'Lifestyle directory')), '',`Explore · ${config.name}`)}
    ${searchInput('directory-search','Search this directory')}
    <nav class="chips" aria-label="Categories">${[['','All places'], ...Object.keys(config.categories).map(key => [key,key])].map(([key,name]) => link(directory(group,key),safe(name),`chip ${key === (category || '') ? 'active' : ''}`,key === (category || '') ? 'aria-current="page"' : '')).join('')}</nav>
    <div id="directory-results" aria-live="polite">${directoryResults(group,category,'')}</div>`;
}
export function searchResults(query) {
  if (!query.trim()) return `<div class="rows">${row(directory('shop'),'bag','Browse stores')}${row(directory('dine'),'dine','Find a restaurant or café')}${row(pathFor('navigate'),'map','Look up a shop number')}</div>`;
  const foundPlaces = findMatches(places,query);
  const foundServices = findMatches(services,query);
  const foundEvents = findMatches(events,query);
  const foundOffers = findMatches(offers,query);
  const total = foundPlaces.length + foundServices.length + foundEvents.length + foundOffers.length;
  if (!total && promos.matches(query))return promos.matches(query);
  if (!total) return empty('No results','Try a place name, category or service.');
  return promos.matches(query)+`<p class="result-count">${total} ${total === 1 ? 'result' : 'results'}</p><div class="rows">${foundPlaces.map(placeRow).join('')}${foundServices.map(item => row(pathFor('service',item.id),item.icon,item.name,item.category)).join('')}${foundEvents.map(item => row(pathFor('event',item.id),'compass',item.name,item.label)).join('')}${foundOffers.map(item => row(pathFor('offer',item.id),'tag',item.name,'Sample offer')).join('')}</div>`;
}
export function searchView(query = '') {
  return `${heading('Search Newmarket','Know where you’re headed? Search by name, category or shop number.')}${searchInput('global-search','Search Newmarket',query)}<div id="search-results" class="search-results" aria-live="polite">${searchResults(query)}</div>`;
}
export function placeView(place,state) {
  const saved = state.wander.includes(place.id);
  const phones = place.phone.split(' / ');
  const photo = tenantImage(place.id);
  const visual = photo ? `<div class="detail-visual"><img class="media" src="${photo.url}" alt="${safe(photo.label)}" fetchpriority="high"><span class="image-note">${safe(photo.label)}</span></div>` : '';
  return `<article class="detail">${visual}
    <div class="detail-copy">${heading(safe(place.name),safe(placeLocation(place)),safe(place.category))}
      <p>${safe(place.description)}.</p>
      <div class="detail-actions">${link(mapHref(place),`${icon('map')} View shop location`,'pill primary')}${button('wander',`${icon(saved ? 'check' : 'pin')} ${saved ? 'Pinned to My Visit' : 'Pin to My Visit'}`,'pill',`data-id="${place.id}" aria-pressed="${saved}"`)}</div>
      <div class="rows">${phones.map(phone => row('tel:'+phone.replace(/[^0-9+]/g,''),'phone',phone,'Published store number')).join('')}${row(pathFor('service','guest-services'),'info','Ask mall reception','Confirm store-specific hours and facilities')}</div>
    </div></article>`;
}
export function commuteView(state) {
  return `${heading('Plan your arrival',mall.address,'Getting here')}
    <section class="parking-highlight">${mallImage('exterior',{eager:true})}<div class="arrival-content"><h2>Arriving by car</h2><div class="detail-actions">${external(mall.directions,`Get directions ${icon('arrow')}`,'pill light')}${link(pathFor('transport','find-my-car'),`${state.car ? 'View saved parking' : 'Save where I parked'}`,'pill outline-light')}</div></div></section>
    ${section('Parking & access',`<div class="rows">${row(pathFor('service','parking'),'car','Surface parking','Follow on-site signs for bays and access')}${row(pathFor('navigate'),'map','Mall layout and store units')}${row(pathFor('service','accessibility'),'info','Accessibility enquiries')}</div>`)}`;
}
export function transportView(id,state) {
  if (id !== 'find-my-car') return null;
  return `${heading('Find my car','Save your bay and entrance before you head in. Your note stays on this device.','Getting here')}
  <form class="form-card" id="parking-form">
    <label>Parking area<select name="garage" required><option value="">Choose an area</option>${parking.map(area => `<option value="${area.id}" ${state.car?.garage === area.id ? 'selected' : ''}>${safe(area.name)}</option>`).join('')}</select></label>
    <label>Bay or landmark<input name="bay" maxlength="72" required placeholder="Example: Near the store entrance" value="${safe(state.car?.bay)}"></label>
    <button type="submit" class="pill primary">${icon('check')} Save parking location</button>${state.car ? button('clear-parking','Clear saved location','pill') : ''}
  </form>`;
}
export function serviceView(id) {
  const item = services.find(item => item.id === id);
  if (!item) return null;
  return `${heading(item.name,safe(item.description),item.category)}${contact()}<div class="rows">
    ${item.id === 'parking' ? row(pathFor('transport','find-my-car'),'car','Save a parking note') : row(pathFor('navigate'),'map','Mall layout')}
    ${row(pathFor('hours'),'clock','Centre trading hours')}</div>`;
}
export function moreView(state) {
  return `${heading('Your visit','Pick up where you left off, check opening hours or get help with your visit.','More')}
  <div class="profile-card">${icon('user')}<div><strong>${state.profile ? safe(state.profile.name) : 'Guest mode'}</strong><p>${state.profile ? 'Demo profile saved on this device' : 'Set up a local demo profile to try rewards.'}</p></div>${link(pathFor('account'),state.profile ? 'Account' : 'Set up profile','pill light')}</div>
  ${link('#/studio','Promotion Studio','pill')} ${section('Your plans',`<div class="rows">${row(pathFor('favourites'),'heart','Favourites',`${state.favourites.length} saved`)}${row(pathFor('wander'),'list','My Visit',`${state.wander.length} pinned`)}${row(pathFor('offers'),'tag','Offers')}${row(pathFor('rewards'),'gift','Rewards preview')}${row(pathFor('notifications'),'bell','Notifications')}</div>`)}
  ${section('Visitor information',`<div class="rows">${row(pathFor('hours'),'clock','Opening hours')}${row(pathFor('service','guest-services'),'chat','Guest services')}${row(pathFor('reference'),'info','Reference coverage')}</div>`)}`;
}
export function savedView(kind,state) {
  const wander = kind === 'wander';
  const title = wander ? 'My Visit' : 'Favourites';
  const items = state[wander ? 'wander' : 'favourites'].map(findPlace).filter(Boolean);
  return `${heading(title,wander ? 'Keep your stops in order and share your plan when you’re ready.' : 'Find the shops and restaurants you’d like to come back to.','Your visit')}
    ${wander&&items.length?link('https://wa.me/?text='+encodeURIComponent('My Newmarket visit · '+items.map(p=>p.name).join(', ')+' '+new URL(pathFor('shared-visit',items.map(p=>p.id).join(',')),location.href).href),'Share visit on WhatsApp','pill primary'):''}
    ${items.length ? `<div class="rows">${items.map(item => `<div class="saved-row">${placeRow(item)}${wander?[-1,1].map(step=>button('move-stop',step<0?'↑':'↓','pill',`data-id="${item.id}" data-step="${step}" aria-label="Move ${safe(item.name)} ${step<0?'up':'down'}" ${!items[items.indexOf(item)+step]?'disabled':''}`)).join(''):''}${button(wander ? 'wander' : 'favourite',icon('close'),'icon-button',`data-id="${item.id}" aria-label="Remove ${safe(item.name)}"`)}</div>`).join('')}</div>` : empty(`Your ${title.toLowerCase()} is empty`,wander ? 'Open a place and pin it to build your visit.' : 'Tap the heart on any listing to keep it handy.',link(browse('shop'),'Explore stores','pill primary'))}`;
}
export function offerList(group) {
  if (group && !['shop','dine','entertain'].includes(group)) return null;
  return `${heading('Offers','Preview how future Newmarket promotions could appear here.','Your visit')}
    <nav class="chips" aria-label="Offer categories">${[['','All offers'],['shop','Shop'],['dine','Dine'],['entertain','Lifestyle']].map(([id,label]) => link(id ? pathFor('offers',id) : pathFor('offers'),label,`chip ${(group || '') === id ? 'active' : ''}`)).join('')}</nav>
    <div class="rows">${offers.filter(item => !group || item.group === group).map(item => row(pathFor('offer',item.id),'tag',item.name,findPlace(item.place).name)).join('')}</div>`;
}
export function offerView(id,state) {
  const offer = offers.find(item => item.id === id);
  if (!offer) return null;
  const claimed = state.claimed.includes(id);
  return `${heading(offer.name,safe(offer.terms),'Sample offer')}<div class="detail-actions">
    ${claimed ? '<p class="claim-code">Demo code <strong>NEWMARKET-DEMO-' + (offers.indexOf(offer)+1) + '</strong></p>' : button('claim-offer',`${icon('tag')} Claim demo offer`,'pill primary',`data-id="${id}"`)}
    ${link(placeHref(findPlace(offer.place)),'View place','pill')}</div>`;
}
export function accountView(state) {
  return `${heading('Account','This demo profile is saved on this device. Use sample details.','Your visit')}
    <form id="account-form" class="form-card">
      <label>Display name<input name="name" required maxlength="50" value="${safe(state.profile?.name)}" autocomplete="off"></label>
      <label>Email address <span class="muted">(optional)</span><input name="email" type="email" maxlength="100" value="${safe(state.profile?.email)}" autocomplete="off"></label>
      <button type="submit" class="pill primary">${icon('check')} Save demo profile</button>
      ${state.profile ? button('sign-out','Remove demo profile','pill') : ''}
    </form>`;
}
export const rewardsView = state => `${heading('Rewards','Explore the sample rewards programme.','Your visit')}<div class="rewards-card">${icon('gift')}<div><strong>${state.profile ? '240 demo points' : 'Demo membership'}</strong><p>${state.profile ? 'Sample balance for this prototype.' : 'Create a demo profile to see a sample balance.'}</p></div></div><div class="detail-actions">${link(state.profile ? pathFor('offers') : pathFor('account'),state.profile ? 'Browse sample offers' : 'Set up demo profile','pill primary')}</div>`;
export const notificationsView = state => `${heading('Notifications','Updates for this demo visit.','Your visit')}<div class="rows">${row(pathFor('event',events[0].id),'bell',events[0].name,state.readNotice ? 'Read · sample update' : 'New · sample update')}</div>${state.readNotice ? '' : `<div class="detail-actions">${button('read-notice','Mark as read','pill')}</div>`}`;
export const eventsView = () => `${heading('Things to do','Meet for a meal, stock up for the week or make time for a workout.')}${section('Explore the mall',`<div class="tile-rail">${events.map(eventCard).join('')}</div>`)}`;
export function eventView(id) {
  const event = events.find(item => item.id === id);
  return event ? `<article class="detail"><div class="detail-visual">${image(event.image)}</div><div class="detail-copy">${heading(event.name,'',event.label)}<p>${event.description}</p>${row(pathFor(...event.path),'arrow','Browse related places')}</div></article>` : null;
}
export const hoursView = () => `${heading('Trading hours','Centre hours published by Mall at Newmarket. Individual stores may trade at different times.','Visit')}
  <div class="rows hours">${tradingHours.map(item => `<div><strong>${item.days}</strong><span>${item.hours}</span></div>`).join('')}</div>
  ${contact()}`;
export const referenceView = () => `${heading('About this preview','An independent shopper app prototype for Mall at Newmarket.')}
  ${section('Visitor information',`<p>Trading hours, the centre’s contact details and the store directory are based on the mall’s published information. The history comes from Moolman Group.</p><div class="detail-actions">${external(mall.website,'Official mall website')}${external(mall.directory,'Official store directory')}${external(mall.property,'Moolman Group property profile')}</div>`)}
  ${section('Prototype features',`<p>Offers, rewards and notifications are examples. Saved places, the demo profile and parking notes stay on your device. The gallery credits Mall at Newmarket, Alberton Record and Sunbird Solar. The interactive map uses the supplied reference image and links to the current mall PDF. For help inside the mall, use the published layout or call reception.</p>`)}`;
export {exploreTabs};
