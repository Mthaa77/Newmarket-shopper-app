import { photos } from './media.js';
import { campaignImage } from './image-assets.js';
import { publishedPreview, places, findPlace, findMatches, placeLocation, tradingStatus } from './data.js';
import { button, empty, safe, mapHref, pathFor, placeHref, link, heading, icon, searchInput, statusBadge } from './ui.js';
import { active, ordered, sampleOffer, samples, shopperOffers, today } from './campaigns.js';
import { nearestGateForPlace } from './mall-experience.js';
import { shopPins } from './map-layout.js';
import { placementId, reportCsv, reportRows } from './campaign-report.js';
import { placementPath, reportStoreName, studioPageHeading } from './studio-tools.js';
import { wayfindingPoint } from './wayfinding-points.js';
import { claimFromPage, passPanel, passRequest } from './weekend-pass.js';
import { refreshDirectory, refreshStaff, signInStaff, signOutAccount, staff, staffLogin, studioRequest, loadRetailer, loadAdmin } from './studio-admin.js';
import { campaignComposer, studioHub, studioPath } from './studio-hub.js';

let items = [], mode = 'loading', admin = '', inbox = [];
let metrics = {};
let previewDeployment = false;
const marketing = () => admin || staff.account?.role === 'marketing';
let issuedStaffKey;
let report, week, invitation, chosenCampaign = '', latestPlacement, signPoint = '';
const visitSources = new Map();

export function rememberPlacement(id, source, point) {
  if (!placementId(source)) return;
  const placement = { id: source, point: wayfindingPoint(point)?.id || '' };
  visitSources.set(id, placement);
  try { sessionStorage.setItem('newmarket.placement.' + id, JSON.stringify(placement)); } catch {}
}

function visitSource(id) {
  if (visitSources.has(id)) return visitSources.get(id);
  try {
    const source = JSON.parse(sessionStorage.getItem('newmarket.placement.' + id) || 'null');
    if (placementId(source?.id)) return source;
  } catch {}
  return null;
}

export function track(id, event) {
  const campaign = items.find(c => c.id === id);
  if (!campaign || !active(campaign) || (mode === 'live' && sampleOffer(campaign))) return;
  if (mode === 'live') {
    const source = visitSource(id);
    api({ action: 'metric', id, event, ...(source ? { source: source.id } : {}) }, '').catch(() => {});
    return;
  }
  if (mode === 'preview') {
    try {
      const counts = JSON.parse(localStorage.getItem('newmarket.preview.metrics') || '{}');
      const key = id + ':' + event;
      counts[key] = (counts[key] || 0) + 1;
      localStorage.setItem('newmarket.preview.metrics', JSON.stringify(counts));
      metrics = counts;
    } catch {}
  }
}

export function trackMapEntry(point) {
  if (mode !== 'live' || !wayfindingPoint(point)) return false;
  api({ action: 'metric', event: 'map-entry', point }, '').catch(() => {});
  return true;
}

const draftKey = 'newmarket.studio.preview';
const live = () => ordered(items.filter(c => active(c)));
const pill = (href, label) => link(href, label, 'pill');
const act = (id, action, label, cls = 'pill') => `<button type="button" class="${cls}" data-promo="${action}" data-id="${safe(id)}">${label}</button>`;
const img = campaignImage;
const displayDate = d => new Intl.DateTimeFormat('en-ZA', { day: 'numeric', month: 'short', timeZone: 'Africa/Johannesburg' }).format(new Date(d + 'T12:00:00Z'));

export function daysRemaining(end, day = today()) {
  const startMs = Date.parse(day + 'T00:00:00Z');
  const endMs = Date.parse(end + 'T00:00:00Z');
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return 0;
  return Math.round((endMs - startMs) / 86400000);
}

export function urgencyLabel(end, day = today()) {
  const days = daysRemaining(end, day);
  if (days < 0) return 'Offer ended';
  if (days === 0) return 'Ends today';
  if (days === 1) return 'Ends tomorrow';
  if (days <= 3) return `${days} days left`;
  return `Until ${displayDate(end)}`;
}

export function filterCampaigns(list, { period = 'All', group = 'all', query = '', day = today() } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  return list.filter(c => {
    const store = findPlace(c.store);
    const periodMatch = period === 'All'
      || (period === 'EndingSoon' ? (daysRemaining(c.end, day) >= 0 && daysRemaining(c.end, day) <= 3) : c.period === period);
    const groupMatch = group === 'all' || store?.group === group;
    if (!periodMatch || !groupMatch) return false;
    if (!needle) return true;
    const text = [c.title, store?.name, store?.category, c.period, c.terms].filter(Boolean).join(' ').toLowerCase();
    return text.includes(needle);
  });
}

export function groupPromotionHighlight(group) {
  const pool = live();
  const matching = pool.filter(c => findPlace(c.store)?.group === group);
  const lead = matching[0] || null;
  if (!lead) return null;
  const store = findPlace(lead.store);
  return {
    offer: lead,
    store,
    photo: img(lead),
    count: matching.length,
    urgency: urgencyLabel(lead.end),
    tag: sampleOffer(lead) ? 'Demo offer' : lead.preview || previewDeployment ? 'Preview' : lead.period,
  };
}

export async function refresh() {
  let response;
  try {
    response = await fetch('/api/campaigns');
    if (!response.ok || response.headers.get('content-type')?.includes('text/html')) throw Error();
    const data = await response.json();
    mode = data.mode;
    previewDeployment = Boolean(data.isPreview);
    if (mode === 'live') staff.enabled = Boolean(data.namedAccounts);
    if (mode === 'preview') {
      metrics = JSON.parse(localStorage.getItem('newmarket.preview.metrics') || '{}');
      const stored = JSON.parse(localStorage.getItem(draftKey) || 'null');
      inbox = Array.isArray(stored) ? stored : samples();
      items = inbox.filter(c => c.status === 'approved' && c.start <= today());
    } else {
      items = shopperOffers(data.items || []);
    }
  } catch {
    mode = 'error';
    items = [];
  }
}

export async function initialisePromotions() {
  if (publishedPreview) {
    // This build has no remote store. Keep edits, claims and live status unavailable.
    mode = 'error';
    return;
  }
  await Promise.all([refresh(), refreshDirectory().catch(() => {})]);
  if (mode === 'live') {
    await refreshStaff().catch(() => {});
    if (staff.account?.role === 'marketing') await restoreMarketing().catch(() => {});
  }
}

async function restoreMarketing() {
  const [, activity] = await Promise.all([reloadStudio(), loadReport(today())]);
  report = week = activity;
}

function offerMetaLine(c, store) {
  const kind = sampleOffer(c) ? 'Demo offer' : c.preview || previewDeployment ? 'Preview' : c.period;
  const parts = [store?.name, store ? placeLocation(store) : '', kind];
  if (c.passLimit && mode === 'live' && !sampleOffer(c)) parts.push('Weekend Pass');
  return parts.filter(Boolean).join(' · ');
}

function shelfCard(c, state = {}) {
  const store = findPlace(c.store);
  const saved = (state.bookmarks || []).includes(c.id);
  const pinned = (state.wander || []).includes(c.store);
  const soon = daysRemaining(c.end) <= 3;
  return `<article class="campaign-card promo-shelf-card">
    <a class="promo-shelf-link" href="${pathFor('promotion', c.id)}">
      <img loading="lazy" src="${safe(img(c))}" alt="">
      <div class="promo-shelf-copy">
        <small>${safe(store?.name)} · ${sampleOffer(c) ? 'Demo offer' : c.preview || previewDeployment ? 'Preview' : safe(c.period)}</small>
        <h3>${safe(c.title)}</h3>
        <span class="${soon ? 'is-urgent' : ''}">${safe(urgencyLabel(c.end))} ↗</span>
      </div>
    </a>
    <div class="promo-shelf-tools">
      <button type="button" class="promo-quick-btn${saved ? ' is-saved' : ''}" data-promo="bookmark" data-id="${safe(c.id)}" aria-pressed="${saved}" aria-label="${saved ? 'Remove saved offer' : 'Save offer'} for ${safe(c.title)}">${icon('heart')}<span>${saved ? 'Saved' : 'Save'}</span></button>
      ${store ? `<button type="button" class="promo-quick-btn${pinned ? ' is-pinned' : ''}" data-promo="stop" data-id="${safe(c.store)}" aria-pressed="${pinned}" aria-label="${pinned ? 'In My Visit' : 'Add store to My Visit'}">${icon(pinned ? 'check' : 'pin')}</button>` : ''}
    </div>
  </article>`;
}

function catalogueCard(c, state = {}) {
  const store = findPlace(c.store);
  const gate = store ? nearestGateForPlace(store.id) : null;
  const saved = (state.bookmarks || []).includes(c.id);
  const pinned = (state.wander || []).includes(c.store);
  const days = daysRemaining(c.end);
  const soon = days >= 0 && days <= 3;
  return `<article class="promo-editorial-card">
    <a class="promo-editorial-media" href="${pathFor('promotion', c.id)}" tabindex="-1" aria-hidden="true">
      <img loading="lazy" src="${safe(img(c))}" alt="">
    </a>
    <div class="promo-editorial-body">
      <p class="promo-editorial-meta">
        <span>${safe(offerMetaLine(c, store))}</span>
        <span class="${soon ? 'promo-deadline is-urgent' : 'promo-deadline'}">${safe(urgencyLabel(c.end))}</span>
      </p>
      <h3><a href="${pathFor('promotion', c.id)}">${safe(c.title)}</a></h3>
      ${gate
        ? `<p class="promo-editorial-gate">${icon('pin')} Nearest entry: Entrance ${safe(gate.label)} · ${safe(gate.road || gate.name)}</p>`
        : store ? `<p class="promo-editorial-gate">${icon('tag')} ${safe(store.category)}</p>` : ''}
      <div class="promo-editorial-actions">
        ${link(pathFor('promotion', c.id), `View deal ${icon('arrow')}`, 'promo-card-open')}
        <div class="promo-editorial-toggles">
          <button type="button" class="promo-toggle-btn${saved ? ' is-saved' : ''}" data-promo="bookmark" data-id="${safe(c.id)}" aria-pressed="${saved}" aria-label="${saved ? 'Remove saved offer' : 'Save offer'}">${icon('heart')}<span>${saved ? 'Saved' : 'Save'}</span></button>
          ${store ? `<button type="button" class="promo-toggle-btn${pinned ? ' is-pinned' : ''}" data-promo="stop" data-id="${safe(c.store)}" aria-pressed="${pinned}" aria-label="${pinned ? 'Remove store from My Visit' : 'Add store to My Visit'}">${icon(pinned ? 'check' : 'pin')}<span>${pinned ? 'In Visit' : 'Pin stop'}</span></button>` : ''}
        </div>
      </div>
    </div>
  </article>`;
}

export function homeFeaturedPromotion() {
  if (mode !== 'live') return null;
  const campaign = live().find(item => !item.preview && !sampleOffer(item));
  if (!campaign) return null;
  const store = findPlace(campaign.store);
  return {
    title: campaign.title,
    label: 'Featured offer',
    description: `${store ? store.name + ' · ' : ''}Ends ${displayDate(campaign.end)}`,
    photo: img(campaign),
    href: pathFor('promotion', campaign.id),
    action: 'View promotion',
  };
}

export function shelf(store, state = {}) {
  const rows = live().filter(c => !store || c.store === store).slice(0, 3);
  return rows.length
    ? `<section class="campaign-section"><header><h2>${store ? 'Current promotions' : 'This week at Newmarket'}</h2>${pill('#/promotions', store ? 'Browse all deals' : 'View all promotions')}</header><div class="campaign-grid">${rows.map(c => shelfCard(c, state)).join('')}</div></section>`
    : '';
}

export function catalogueResults(period = 'All', group = 'all', state = {}, query = '') {
  const allLive = live();
  const selectedPeriod = ['Weekly', 'Monthly', 'EndingSoon'].includes(period) ? period : 'All';
  const labels = { all: 'All categories', dine: 'Dining', shop: 'Shopping', entertain: 'Lifestyle', services: 'Services' };
  const selectedGroup = Object.hasOwn(labels, group) ? group : 'all';
  const rows = filterCampaigns(allLive, { period: selectedPeriod, group: selectedGroup, query });
  const featured = selectedPeriod === 'All' && selectedGroup === 'all' && !String(query || '').trim()
    ? rows.find(c => c.featured)
    : null;
  const remaining = rows.filter(c => c !== featured);

  if (!rows.length) {
    const message = mode === 'loading'
      ? 'Loading promotions…'
      : mode === 'error'
        ? 'Promotions are temporarily unavailable.'
        : 'No current promotions match this filter.';
    const reset = mode !== 'loading' && mode !== 'error' && (selectedPeriod !== 'All' || selectedGroup !== 'all' || String(query || '').trim())
      ? link('#/promotions', 'Show all deals', 'pill primary')
      : '';
    return `<div class="offer-empty" role="status"><p>${message}</p>${reset || (mode === 'live' ? pill(pathFor('explore'), 'Explore stores') : '')}</div>`;
  }

  let featuredMarkup = '';
  if (featured) {
    const store = findPlace(featured.store);
    const gate = store ? nearestGateForPlace(store.id) : null;
    const saved = (state.bookmarks || []).includes(featured.id);
    const pinned = (state.wander || []).includes(featured.store);
    const status = store ? tradingStatus(store) : null;
    featuredMarkup = `<article class="offer-feature">
      <div class="offer-feature-media"><img src="${safe(img(featured))}" alt="" width="640" height="420"></div>
      <div class="offer-feature-copy">
        <p class="eyebrow">Featured offer · ${safe(store?.name)}${store ? ` · ${safe(placeLocation(store))}` : ''}</p>
        <h2>${safe(featured.title)}</h2>
        <p class="offer-feature-meta">${sampleOffer(featured) ? 'Demo offer · ' : featured.preview || previewDeployment ? 'Preview campaign · ' : ''}${safe(urgencyLabel(featured.end))}${status ? ` · ${statusBadge(status)}` : ''}</p>
        ${gate ? `<p class="offer-feature-gate">${icon('pin')} Best arrival: Entrance ${safe(gate.label)} · ${safe(gate.road || gate.name)}</p>` : ''}
        <div class="detail-actions">
          ${link(pathFor('promotion', featured.id), `View offer ${icon('arrow')}`, 'pill primary')}
          <button type="button" class="pill" data-promo="bookmark" data-id="${safe(featured.id)}" aria-pressed="${saved}">${icon('heart')} ${saved ? 'Saved offer' : 'Save offer'}</button>
          ${store ? `<button type="button" class="pill" data-promo="stop" data-id="${safe(store.id)}" aria-pressed="${pinned}">${icon(pinned ? 'check' : 'pin')} ${pinned ? 'In My Visit' : 'Add to My Visit'}</button>` : ''}
        </div>
      </div>
    </article>`;
  }

  return `${featuredMarkup}
    ${remaining.length ? `<p class="offer-count">${remaining.length} ${featured ? 'more' : 'current'} ${remaining.length === 1 ? 'offer' : 'offers'}</p>
    <div class="promo-editorial-grid">${remaining.map(c => catalogueCard(c, state)).join('')}</div>` : ''}`;
}

// These are links to retailer catalogues, never active Newmarket campaigns.
const retailerPages = [
  ['food-lovers-market','groceries','All specials','https://foodloversmarket.co.za/all-specials/'],
  ['checkers-hyper','lunch','Store leaflets','https://www.checkers.co.za/store-directory-and-leaflets'],
  ['dis-chem','beauty','Promotions','https://www.dischem.co.za/specials'],
  ['builders-warehouse','decor','Deals','https://www.builders.co.za/deals/c/deals-17'],
  ['spur','dining','Specials & competitions','https://www.spursteakranches.com/za/promotions'],
];

function retailerSpecials(state) {
  const offline = globalThis.navigator?.onLine === false;
  const availability = offline ? 'Reconnect to view retailer websites.' :
    publishedPreview ? 'This preview links directly to retailer websites.' :
    mode === 'error' ? 'Mall offers are temporarily unavailable. You can still browse these retailer sites.' :
    mode === 'loading' ? 'Checking offers…' : 'There are no current mall offers. Browse retailer sites instead.';
  return `<section class="retailer-guides">
    ${heading('Retailer specials','Check the latest catalogues before you visit. Choose your branch on the retailer’s site and confirm local prices and stock.','Offers')}
    <p class="nm-disclosure" role="status">${icon('info')} ${availability}</p>
    <div class="retailer-grid">${retailerPages.map(([id,photo,label,url])=>{
      const place = findPlace(id);
      if (!place || (place.referenceName && place.referenceName!==place.name)) return '';
      const saved = state.wander?.includes(id);
      return `<article class="retailer-card">
        <img loading="lazy" src="/public/media/discover/${photo}.webp" width="640" height="300" alt="">
        <div><h2>${link(placeHref(place),safe(place.name))}</h2>
          <p>${safe(placeLocation(place))}</p>
          <div class="retailer-actions">
            ${link(url,safe(label)+' '+icon('northeast'),'nm-outbound','target="_blank" rel="noopener noreferrer"')}
            ${button('wander',icon(saved?'check':'plus'),'nm-round',`data-id="${id}" aria-pressed="${Boolean(saved)}" aria-label="${saved?'Remove':'Add'} ${safe(place.name)} ${saved?'from':'to'} My Visit"`)}
          </div>
        </div></article>`;
    }).join('')}</div>
    <p class="nm-note">Retailers set their own terms. These links open external websites and don’t guarantee a deal at Newmarket.</p>
  </section>`;
}

export function catalogue(period, group, state = {}, query = '') {
  const allLive = live();
  const selectedPeriod = ['Weekly', 'Monthly', 'EndingSoon'].includes(period) ? period : 'All';
  const labels = { all: 'All categories', dine: 'Dining', shop: 'Shopping', entertain: 'Lifestyle', services: 'Services' };
  const selectedGroup = Object.hasOwn(labels, group) ? group : 'all';

  if (!allLive.length) return retailerSpecials(state);
  const soonCount = allLive.filter(c => {
    const d = daysRemaining(c.end);
    return d >= 0 && d <= 3;
  }).length;
  const periodLabels = [
    ['All', 'All'],
    ['Weekly', 'Weekly'],
    ['Monthly', 'Monthly'],
    ...(soonCount ? [['EndingSoon', `Ending soon (${soonCount})`]] : []),
  ];

  const filterLink = (href, label, selected) => link(href, label, 'pill', selected ? 'aria-current="true"' : '');
  const periods = periodLabels.map(([value, label]) =>
    filterLink(pathFor('promotions', value, selectedGroup), label, value === selectedPeriod));
  const categories = Object.entries(labels).map(([value, label]) => {
    const count = value === 'all' ? allLive.length : allLive.filter(c => findPlace(c.store)?.group === value).length;
    const text = count ? `${label} (${count})` : label;
    return filterLink(pathFor('promotions', selectedPeriod, value), text, value === selectedGroup);
  });

  const savedOffers = (state.bookmarks || [])
    .map(id => allLive.find(c => c.id === id))
    .filter(Boolean);
  const unpinnedSavedStores = [...new Set(savedOffers.map(c => c.store).filter(s => s && !(state.wander || []).includes(s)))];
  const walletStrip = savedOffers.length ? `<section class="offers-wallet" aria-label="Your saved deals">
    <div class="offers-wallet-copy">
      <p class="eyebrow">Deal shortlist</p>
      <h2>${savedOffers.length} saved ${savedOffers.length === 1 ? 'offer' : 'offers'} ready for your trip</h2>
      <div class="offers-wallet-chips">${savedOffers.map(c => link(pathFor('promotion', c.id), `${safe(findPlace(c.store)?.name)}: ${safe(c.title)}`, 'offers-wallet-link')).join('')}</div>
    </div>
    <div class="offers-wallet-actions">
      ${unpinnedSavedStores.length
        ? `<button type="button" class="pill primary" data-action="add-saved-offers-to-visit">${icon('pin')} Pin ${unpinnedSavedStores.length} offer ${unpinnedSavedStores.length === 1 ? 'store' : 'stores'} to My Visit</button>`
        : link(pathFor('wander'), `${icon('check')} Open My Visit`, 'pill primary')}
    </div>
  </section>` : '';

  const filters = `<div class="offer-filters" data-period="${safe(selectedPeriod)}" data-group="${safe(selectedGroup)}">
    <div class="offer-filter-search">${searchInput('offer-search', 'Search deals, stores or categories', query)}</div>
    <div class="offer-filter-group"><span class="offer-filter-label">Schedule</span><nav class="chips" aria-label="Promotion period">${periods.join('')}</nav></div>
    <div class="offer-filter-group"><span class="offer-filter-label">Category</span><nav class="chips" aria-label="Store category">${categories.join('')}</nav></div>
  </div>`;

  const results = catalogueResults(selectedPeriod, selectedGroup, state, query);

  return `<section class="offers-hero">
    <img src="${photos.entrance.url}" width="1000" height="569" alt="" fetchpriority="high">
    <div>
      <p class="eyebrow">${mode === "preview" || previewDeployment ? "Preview only" : "Mall at Newmarket"} · ${allLive.length} active ${allLive.length === 1 ? 'offer' : 'offers'}${soonCount ? ` · ${soonCount} ending soon` : ''}</p>
      <h1>Offers worth a visit</h1>
      <p>Browse offers from Newmarket retailers, build your shortlist and pin deal stores straight into My Visit.</p>
      <div class="offers-hero-actions">
        ${link(pathFor('wander'), `${icon('list')} Open My Visit`, 'pill')}
        ${soonCount ? link(pathFor('promotions', 'EndingSoon', 'all'), `${icon('clock')} Ending soon (${soonCount})`, 'pill offers-hero-ghost') : ''}
      </div>
    </div>
  </section>${walletStrip}${filters}<div id="offer-catalogue-results">${results}</div>`;
}

export function detail(id, state) {
  const c = items.find(x => x.id === id);
  if (!c) return heading(mode === 'loading' ? 'Loading promotion…' : 'Promotion unavailable', '') + pill('#/promotions', 'Browse current promotions');
  const store = findPlace(c.store);
  const on = active(c);
  const source = visitSource(id);
  const point = wayfindingPoint(source?.point);
  const sharePath = source ? placementPath({ campaign: c.id, id: source.id }) : '/p/' + c.id;
  const url = new URL(mode === 'live' && !sampleOffer(c) ? sharePath : pathFor('promotion', id), location.href);
  const mapped = store && Object.hasOwn(shopPins, store.id);
  const directions = mapped ? (point ? pathFor('navigate', 'from', point.id, store.id) : mapHref(store)) : pathFor('navigate');
  const gate = store ? nearestGateForPlace(store.id) : null;
  const storeStatus = store ? tradingStatus(store) : null;
  const moreDeals = live().filter(other => other.id !== c.id).slice(0, 3);

  return `<article class="campaign-detail">
    <img src="${safe(img(c))}" alt="">
    <div>
      <small>${sampleOffer(c) ? 'Demo offer · ' : c.preview || previewDeployment ? 'Preview campaign · ' : ''}${safe(store.name)} · ${safe(c.period)}</small>
      <h1>${safe(c.title)}</h1>
      <p class="campaign-detail-window">${on ? 'Valid' : 'Offer ended'} · ${displayDate(c.start)} – ${displayDate(c.end)} · <strong>${safe(urgencyLabel(c.end))}</strong></p>
      <p class="campaign-detail-store">${safe(placeLocation(store))}${storeStatus ? ` · ${statusBadge(storeStatus)}` : ''}${gate ? ` · Entrance ${safe(gate.label)} (${safe(gate.road || gate.name)})` : ''}</p>
      <p>${safe(c.terms)}</p>
      <div class="detail-actions">
        ${on ? act(id, 'bookmark', state.bookmarks.includes(id) ? 'Remove saved offer' : 'Save offer', state.bookmarks.includes(id) ? 'pill primary' : 'pill') : ''}
        ${pill(directions, mapped ? 'Find this store' : 'View centre map')}
        ${store ? link(placeHref(store), 'Store details', 'pill') : ''}
        ${act(store.id, 'stop', state.wander.includes(store.id) ? 'Open My Visit' : 'Add store to My Visit')}
        ${pill(pathFor('support'), 'Get help with this offer')}
        ${link('https://wa.me/?text=' + encodeURIComponent(c.title + ' · ' + store.name + ' · until ' + displayDate(c.end) + ' ' + url), 'Share on WhatsApp', 'pill', 'target="_blank" rel="noopener noreferrer"')}
      </div>
    </div>
  </article>`
  + (mode === 'live' && !sampleOffer(c) ? passPanel(c, on) : '')
  + (moreDeals.length ? `<section class="section promo-related-section" aria-label="More offers at Newmarket"><div class="section-heading"><h2>More offers at Newmarket</h2>${link(pathFor('promotions'), `All ${live().length} deals ${icon('arrow')}`, 'text-link')}</div><div class="promo-editorial-grid">${moreDeals.map(deal => catalogueCard(deal, state)).join('')}</div></section>` : '');
}

export function savedOfferStores(bookmarkIds = []) {
  return [...new Set(
    bookmarkIds
      .map(id => items.find(c => c.id === id))
      .filter(c => c && active(c) && findPlace(c.store))
      .map(c => c.store),
  )];
}

export function saved(state) {
  const savedDeals = state.bookmarks.map(id => ({ id, item: items.find(c => c.id === id) }));
  const unpinnedStores = [...new Set(savedDeals.map(({ item }) => item?.store).filter(s => s && !state.wander.includes(s)))];
  return `<section class="section wander-saved-offers" aria-label="Saved offers">
    <div class="section-heading">
      <h2>Saved offers</h2>
      ${unpinnedStores.length ? `<button type="button" class="pill small" data-action="add-saved-offers-to-visit">${icon('pin')} Pin ${unpinnedStores.length} offer ${unpinnedStores.length === 1 ? 'store' : 'stores'}</button>` : link(pathFor('promotions'), `Browse deals ${icon('arrow')}`, 'text-link')}
    </div>
    ${savedDeals.length
      ? `<div class="saved-offer-chips">${savedDeals.map(({ id, item }) => item
        ? link(pathFor('promotion', id), `${safe(findPlace(item.store)?.name)}: ${safe(item.title)}${active(item) ? ` · ${urgencyLabel(item.end)}` : ' · Ended'}`, 'pill')
        : act(id, 'bookmark', 'Remove unavailable offer')).join(' ')}</div>`
      : '<p>Save an offer and it’ll be here when you’re ready to shop.</p>'}
  </section>`;
}

const searchOffers = new WeakMap();
export function matches(query) {
 if (!query.trim()) return '';
 const entries = live().map(offer => {
   let entry = searchOffers.get(offer);
   if (!entry) { entry = { id:offer.id, name:offer.title, offer }; searchOffers.set(offer, entry); }
   entry.description = findPlace(offer.store)?.name;
   return entry;
 });
 return findMatches(entries,query).map(({offer}) =>
   pill(pathFor('promotion',offer.id), safe(offer.title) + (sampleOffer(offer) ? ' · Demo offer' : ''))).join(' ');
}
export function retailerSubmission(store) {
  if (mode === 'loading' || mode === 'error') return heading('Retailer submission', mode === 'loading' ? 'Loading…' : 'Campaign service unavailable');
  if (staff.enabled && !staff.account) return studioPageHeading('Retailer submission', 'Sign in with the account issued for your store.') +
    staffLogin('retailer-login', 'Sign in');
  if (staff.enabled && (staff.account.role !== 'retailer' || staff.account.store !== store)) {
    return studioPageHeading('Retailer submission', 'This account does not have access to this store.') + pill(studioPath(), 'Open staff workspace');
  }
  return findPlace(store) ? campaignComposer(null, store) : studioPageHeading('Unknown store', 'Ask marketing for the submission link for your store.');
}

export function studio(tab, selected) {
  return studioHub({
    tab, selected, mode, admin: marketing(), previewDeployment, campaigns: inbox, week, report,
    chosenCampaign, reportSelection: tab === 'reports' && selected ? selected : undefined,
    latestPlacement, signPoint, issuedStaffKey, invitation,
  });
}

export async function lockStudio() {
  await signOutAccount();
  admin = '';
  inbox = [];
  metrics = {};
  report = week = invitation = latestPlacement = issuedStaffKey = undefined;
  chosenCampaign = signPoint = '';
}

async function api(body, login = admin, query = '?studio=1') {
  if (globalThis.navigator?.onLine === false) throw Error('Campaign actions are unavailable offline.');
  const r = await fetch(body ? '/api/campaigns' : '/api/campaigns' + query, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(login ? { Authorization: 'Bearer ' + login } : {}) },
    ...(body ? { body: JSON.stringify(body), keepalive: body.action === 'metric' } : {}),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data) throw Error(data?.error || 'Campaign request failed');
  return data;
}

const loadReport = (end = report?.ends || today(), key = admin) => api(null, key, '?report=1&end=' + encodeURIComponent(end));

export function downloadReport(selected) {
  if (!report) return;
  const rows = reportRows(inbox, report.placements, report.activity, selected || chosenCampaign);
  const url = URL.createObjectURL(new Blob(['\uFEFF', reportCsv(rows, report.starts, report.ends, reportStoreName)], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'newmarket-campaign-report-' + report.ends + '.csv';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function selectPlacement(id) {
  latestPlacement = report?.placements.find(placement => placement.id === id);
}

async function reloadStudio() {
  const data = await api();
  inbox = data.items;
  metrics = data.metrics;
}

async function mutate(b) {
  if (globalThis.navigator?.onLine === false) throw Error('Campaign actions are unavailable offline.');
  if (mode === 'live') {
    const result = await api(b);
    await refresh();
    if (marketing()) await reloadStudio();
    if (staff.account?.role === 'marketing') await loadAdmin();
    return result;
  }
  if (mode !== 'preview') throw Error('Campaign service unavailable');
  const { action, id, token, ...fields } = b;
  let campaign;
  if (action === 'submit') {
    campaign = { ...fields, id: crypto.randomUUID(), status: 'submitted', featured: false, preview: true };
    inbox.push(campaign);
  } else {
    campaign = inbox.find(c => c.id === id);
    if (!campaign) throw Error('Campaign unavailable');
    if (action === 'edit') {
      if (campaign.status !== 'submitted') throw Error('Only campaigns awaiting review can be edited.');
      Object.assign(campaign, fields);
    } else if (action === 'feature') {
      inbox.forEach(c => c.featured = false);
      campaign.featured = true;
    } else campaign.status = action === 'approve' ? 'approved' : 'withdrawn';
  }
  localStorage.setItem(draftKey, JSON.stringify(inbox));
  await refresh();
  return { id: campaign.id };
}

async function coverPhoto(file) {
  if (!file?.size) return '';
  if (file.size > 8000000) throw Error('Choose an image below 8 MB.');
  let image;
  try { image = await createImageBitmap(file); }
  catch { throw Error('Choose a JPG, PNG or WebP image that your browser can open.'); }
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 800 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [.72, .58, .42]) {
      const jpeg = canvas.toDataURL('image/jpeg', quality);
      if (jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length <= 300000) return jpeg;
    }
    throw Error('Choose a smaller image for this promotion.');
  } finally {
    image.close();
  }
}

export async function handleForm(form, route) {
  const b = Object.fromEntries(new FormData(form));
  const name = form.dataset.studioForm || form.getAttribute('id');
  if (name === 'listing-proposal') {
    await studioRequest({...b,action:'propose'});
    await loadRetailer();
    return 'Listing sent for review';
  }
  if (name === 'close-review') {
    await studioRequest({...b,action:'reviewed'});
    await loadAdmin();
    return 'Review closed';
  }
  if (name === 'directory-select') return { message: 'Listing opened', to: studioPath('directory', b.id) };
  if (name === 'directory-update') {
    const { record } = await studioRequest({ ...b, action: 'directory' });
    await Promise.all([refreshDirectory(), loadAdmin()]);
    return record ? 'Directory update published' : '';
  }
  if (name === 'staff-issue' || name === 'staff-disable') {
    const issue = name === 'staff-issue';
    const data = await studioRequest({ ...b, id: b.id.trim().toLowerCase(), action: issue ? 'issue' : 'disable' });
    staff.issued = issue ? data : null;
    await loadAdmin();
    return issue ? 'Personal access code issued' : 'Account disabled';
  }
  if (name === 'retailer-login' || (name === 'studio-login' && staff.enabled)) {
    await signInStaff(b.id, b.code);
    if (staff.account.role === 'marketing') {
      await restoreMarketing();
      return name === 'retailer-login' ? { message: 'Signed in', to: studioPath() } : 'Signed in';
    }
    return 'Signed in';
  }
  if (name === 'studio-login') {
    const [data, activity] = await Promise.all([api(null, b.key), loadReport(today(), b.key)]);
    inbox = data.items; metrics = data.metrics; admin = b.key; report = week = activity;
    return 'Promotion Hub opened';
  }
  if (name === 'pass-settings') {
    await passRequest({ action: 'settings', campaign: b.campaign, limit: Number(b.limit) }, admin);
    await reloadStudio();
    await refresh();
    if (staff.enabled) await loadAdmin();
    return 'Voucher limit saved';
  }
  if (name === 'pass-staff-key') {
    const { staffKey } = await passRequest({ action: 'staff-key', store: b.store }, admin);
    issuedStaffKey = { store: b.store, key: staffKey };
    return 'New staff key issued';
  }
  if (name === 'studio-placement') {
    const { campaign, ...fields } = b;
    const { placement } = await api({ ...fields, id: campaign, action: 'placement' });
    latestPlacement = placement;
    if (report) report.placements.push(placement);
    if (week && week !== report) week.placements.push(placement);
    const message = 'Tracked link and QR code created';
    return route[2] && route[2] !== campaign ? { message, to: studioPath('links', campaign) } : message;
  }
  if (name === 'studio-report') {
    report = await loadReport(b.end);
    chosenCampaign = b.campaign;
    if (report.ends === today()) week = report;
    const message = 'Report updated';
    if (route[2] && route[2] !== b.campaign) return { message, to: b.campaign ? studioPath('reports', b.campaign) : studioPath('reports') };
    return message;
  }
  if (name === 'studio-sign') {
    signPoint = wayfindingPoint(b.point)?.id || '';
    return 'Wayfinding QR code ready';
  }
  if (name === 'invite') {
    const token = mode === 'live' ? (await api({ action: 'invite', store: b.store })).token : 'preview';
    invitation = { store: b.store, url: new URL(pathFor('submit-promotion', b.store, token), location.href).href };
    return 'Retailer link created';
  }
  if (b.end < b.start) throw Error('End date must be on or after start date');
  const photo = await coverPhoto(b.photo);
  const retailer = route[0] === 'submit-promotion';
  const editing = route[0] === 'studio' && route[1] === 'edit';
  const { photo: file, clearPhoto, ...fields } = b;
  const result = await mutate({
    ...fields, store: retailer ? route[1] : b.store, token: retailer ? route[2] : undefined,
    ...(photo || clearPhoto || !editing ? { photo } : {}), action: editing ? 'edit' : 'submit', ...(editing ? { id: route[2] } : {}),
  });
  const message = editing ? 'Campaign changes saved' : 'Campaign submitted for review';
  if (retailer) { form.reset(); return message; }
  return { message, to: studioPath('campaigns', result.id) };
}

export async function moderate(id, action) {
  if (action === 'demo') {
    const result = await mutate({ action });
    return { message: 'Demo campaign ready', to: studioPath('campaigns', result.id) };
  }
  await mutate({ id, action });
  const messages = mode === 'preview' ? { approve:'Approved on this device only', withdraw:'Withdrawn on this device only', feature:'Featured on this device only' } : { approve: 'Campaign approved', withdraw: 'Campaign withdrawn', feature: 'Campaign featured' };
  return { message: messages[action] || 'Campaign updated' };
}

export async function refreshStudio() {
  await initialisePromotions();
  if (mode === 'live' && marketing()) {
    const [, activity] = await Promise.all([reloadStudio(), loadReport(today())]);
    week = activity;
    if (report?.ends === activity.ends) report = activity;
  }
}

export const claimWeekendPass = id => claimFromPage(id, visitSource(id)?.id);
