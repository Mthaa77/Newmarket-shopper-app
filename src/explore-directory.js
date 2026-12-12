import {
  events, findMatches, findPlace, groups, isOpenNow, mall, placeLocation, places,
  serviceGroups, services, tradingHours, tradingStatus,
} from './data.js';
import { categoryImage, tenantImage } from './image-assets.js';
import { shopPins } from './map-layout.js';
import { groupPromotionHighlight } from './promotions.js';
import {
  accessibilityHighlights, bulkyLoadingZones, mallTrails, nearestGateForPlace, trustMetadata,
} from './mall-experience.js';
import { arrivalGates } from './mall-location.js';
import {
  button, empty, heading, icon, iconLink, image, link, mapHref, pathFor, placeCard,
  placeHref, placeRow, row, safe, searchInput, section, statusBadge,
} from './ui.js';

const browse = group => pathFor('explore', group);
const directory = (group, category = '') => pathFor('directory', ...[group, category].filter(Boolean));
const external = (path, content, cls = 'pill', attrs = '') => link(path, content, cls, `target="_blank" rel="noopener noreferrer" ${attrs}`);

export const exploreGroupThemes = {
  shop: 'gold',
  dine: 'red',
  entertain: 'blue',
  services: 'royal',
  precinct: 'slate',
};

const groupSummaries = {
  shop: 'Anchors, fresh groceries, fashion, hardware and everyday retail across the open-air concourse.',
  dine: 'Morning espresso bars, relaxed family terraces and fast takeaway stops from early until late.',
  entertain: 'Fitness training at Virgin Active and leisure destinations built into your weekly routine.',
  services: 'Major banks, ATMs, pharmacies, optometrists, automotive care and guest reception.',
};

const categoryIcons = {
  'Groceries': 'bag',
  'Fashion & footwear': 'tag',
  'Home & hardware': 'layers',
  'Tech & mobile': 'target',
  'Jewellery & accessories': 'spark',
  'Books & stationery': 'list',
  'Sports & outdoors': 'heart',
  'Speciality': 'compass',
  'Liquor': 'gift',
  'Restaurants': 'dine',
  'Cafés': 'clock',
  'Quick bites': 'spark',
  'Desserts': 'heart',
  'Fitness': 'heart',
  'Entertainment': 'spark',
  'Banking & ATMs': 'gift',
  'Health & personal care': 'access',
  'Automotive': 'car',
  'Property & other': 'info',
};

const featuredByGroup = {
  shop: ['checkers-hyper', 'food-lovers-market', 'woolworths', 'builders-warehouse'],
  dine: ['mugg-and-bean', 'rocomamas', 'spur', 'seattle-coffee-company'],
};

const precinctHighlights = [
  {
    eyebrow: 'Heritage & Expansion',
    title: 'Opened 2015 · Expanded 2023',
    detail: 'Owned by Moolman Group at the corner of Heidelberg and Voortrekker Roads in Newmarket Park, serving greater Alberton with 72 stores and anchors.',
    actionLabel: 'About & governance',
    href: pathFor('reference'),
  },
  {
    eyebrow: 'Newmarket Park Surroundings',
    title: 'Steps from Racecourse & Arterial Routes',
    detail: 'Positioned beside the Newmarket Racecourse precinct with five colour-coded vehicle and pedestrian gates off Voortrekker, Heidelberg, Ascot and Ring Roads.',
    actionLabel: 'Open 360° Approaches',
    href: pathFor('navigate', 'arrival', 'a', 'streetview'),
  },
  {
    eyebrow: 'Everyday Resilience',
    title: 'Backup Power & Step-Free Bays',
    detail: 'Essential groceries, ATMs, pharmacies and dining keep trading during grid outages on a flat, ground-level open-air concourse.',
    actionLabel: 'Accessibility & bays',
    href: pathFor('service', 'accessibility'),
  },
  {
    eyebrow: 'Curated Stops',
    title: 'Ready-Made 3-Stop Trails',
    detail: 'Turn quick errands into a morning coffee market loop, home hardware run or relaxed family lunch without backtracking.',
    actionLabel: 'Explore 3-stop trails',
    href: pathFor('events'),
  },
];

export function exploreTabsMarkup(active) {
  return `<nav class="explore-tabs" aria-label="Explore sections">${
    Object.entries(groups).map(([key, group]) => link(
      pathFor('explore', key),
      `${icon(group.icon)}<span>${safe(group.name)}</span>`,
      `${key === active ? 'selected ' : ''}explore-tab--${exploreGroupThemes[key] || 'slate'}`,
      key === active ? 'aria-current="page"' : '',
    )).join('')
  }${link(
    pathFor('explore', 'precinct'),
    `${icon('compass')}<span>Precinct</span>`,
    `${active === 'precinct' ? 'selected ' : ''}explore-tab--slate`,
    active === 'precinct' ? 'aria-current="page"' : '',
  )}</nav>`;
}

export function sortDirectoryPlaces(items, sortMode = 'az', date = new Date()) {
  const list = [...items];
  if (sortMode === 'unit') {
    const unitRank = place => {
      const match = String(place.unit || '').match(/^(\d+)/);
      return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
    };
    return list.sort((a, b) => {
      const diff = unitRank(a) - unitRank(b);
      if (diff !== 0) return diff;
      return a.name.localeCompare(b.name, 'en-ZA', { sensitivity: 'base' });
    });
  }
  if (sortMode === 'open') {
    const stateRank = place => {
      const state = tradingStatus(place, date).state;
      return state === 'open' ? 0 : state === 'closing' ? 1 : 2;
    };
    return list.sort((a, b) => {
      const diff = stateRank(a) - stateRank(b);
      if (diff !== 0) return diff;
      return a.name.localeCompare(b.name, 'en-ZA', { sensitivity: 'base' });
    });
  }
  return list.sort((a, b) => a.name.localeCompare(b.name, 'en-ZA', { sensitivity: 'base' }));
}

export function groupPlacesByLetter(items) {
  const buckets = new Map();
  for (const place of items) {
    const first = (place.name || '').trim().charAt(0).toUpperCase();
    const letter = /^[A-Z]$/.test(first) ? first : '#';
    if (!buckets.has(letter)) buckets.set(letter, []);
    buckets.get(letter).push(place);
  }
  return [...buckets.entries()].map(([letter, groupItems]) => ({ letter, items: groupItems }));
}

function renderPrecinctView() {
  return `<div class="explore-top"><span>Explore Newmarket</span>${iconLink(pathFor('search'), 'search', 'Search the mall')}</div>
    ${exploreTabsMarkup('precinct')}
    <section class="explore-hero-grid explore-theme--slate" aria-label="Newmarket Precinct overview">
      <div class="explore-cover explore-cover--precinct">
        ${image('services', '', 'fetchpriority="high"')}
        <div class="explore-cover-copy">
          <p class="explore-hero-kicker">Alberton · Newmarket Park Precinct</p>
          <h1>More around Mall at Newmarket</h1>
          <p class="explore-hero-summary">Easy arterial access, five colour-coded entrances, backup power continuity and step-free walkways across 72 verified stores.</p>
          <div class="explore-hero-actions">
            ${link(pathFor('navigate', 'arrival', 'a', 'streetview'), `${icon('route')} Open 360° Entrance Guide`, 'explore-directory')}
            ${link(pathFor('navigate'), `${icon('map')} Interactive mall map`, 'explore-hero-ghost')}
          </div>
        </div>
      </div>
      <aside class="explore-side-card" aria-label="Quick precinct directory links">
        <p class="eyebrow">Instant access</p>
        <h2>Plan before you park</h2>
        <p class="muted">Match your visit stops to the closest parking gate or load a 3-stop trail.</p>
        <div class="explore-side-links">
          ${link(directory('shop'), `<span>Browse all ${places.length} listings</span>${icon('arrow')}`, 'explore-side-link')}
          ${link(pathFor('commute'), `<span>Rideshare & bulky bays</span>${icon('arrow')}`, 'explore-side-link')}
          ${link(pathFor('hours'), `<span>Live trading & public holidays</span>${icon('arrow')}`, 'explore-side-link')}
        </div>
      </aside>
    </section>
    ${section('Neighbourhood & centre companion', `<div class="precinct-grid">${precinctHighlights.map(card => `
      <article class="precinct-card">
        <p class="eyebrow">${safe(card.eyebrow)}</p>
        <h3>${safe(card.title)}</h3>
        <p class="muted">${safe(card.detail)}</p>
        <div class="detail-actions">${link(card.href, `${safe(card.actionLabel)} ${icon('arrow')}`, 'pill small')}</div>
      </article>`).join('')}</div>`)}
    ${section('Five entrance gates at a glance', `<div class="precinct-gates-grid">${arrivalGates.map(gate => link(
      pathFor('navigate', 'arrival', gate.id, 'streetview'),
      `<span class="precinct-gate-badge">Gate ${safe(gate.label)}</span>
      <strong>${safe(gate.road)}</strong>
      <small>${safe(gate.curbsideTag)}</small>
      <span class="precinct-gate-go">View 360° approach ${icon('arrow')}</span>`,
      'precinct-gate-card',
    )).join('')}</div>`)}`;
}

export function renderExploreView(group) {
  if (group === 'precinct') return renderPrecinctView();
  if (!Object.hasOwn(groups, group)) return null;

  const config = groups[group];
  const theme = exploreGroupThemes[group] || 'slate';
  const listings = places.filter(place => place.group === group);
  const openCount = listings.filter(place => isOpenNow(place)).length;
  const hoursKnown = listings.some(p=>tradingStatus(p).state !== "unknown");

  const hero = `<div class="explore-cover">
    ${image(config.image, '', 'fetchpriority="high"')}
    <div class="explore-cover-copy">
      <p class="explore-hero-kicker">${safe(config.name)} · ${listings.length} verified ${listings.length === 1 ? 'listing' : 'listings'} · ${hoursKnown ? openCount + ' open now' : 'Hours unavailable'}</p>
      <h1>${safe(config.title)}</h1>
      <p class="explore-hero-summary">${safe(groupSummaries[group] || '')}</p>
      <div class="explore-hero-actions">
        ${link(directory(group), `See all ${listings.length} listings ${icon('arrow')}`, 'explore-directory')}
        ${link(pathFor('navigate'), `${icon('map')} Find on map`, 'explore-hero-ghost')}
      </div>
    </div>
  </div>`;

  const highlight = groupPromotionHighlight(group);
  const promoCard = link(
    highlight ? pathFor('promotion', highlight.offer.id) : pathFor('promotions', 'All', group),
    `<span class="explore-promo-top">${icon('tag')} ${safe(config.name)} offers${highlight?.count ? ` · ${highlight.count} active` : ''}</span>
    ${highlight ? `<span class="explore-promo-preview">
      <img class="explore-promo-thumb" src="${safe(highlight.photo)}" alt="" loading="lazy">
      <span class="explore-promo-main">
        <small class="explore-promo-store">${safe(highlight.store?.name || config.name)} · ${safe(highlight.tag)}</small>
        <strong class="explore-promo-title">${safe(highlight.offer.title)}</strong>
        <small class="explore-promo-desc">${safe(highlight.urgency)}</small>
      </span>
    </span>` : `<span class="explore-promo-main">
      <strong class="explore-promo-title">Current promotions & Weekend Passes</strong>
      <small class="explore-promo-desc">Browse live store deals & seasonal bundles.</small>
    </span>`}
    <span class="explore-promo-cta"><span>${highlight ? `View ${safe(highlight.store?.name || config.name)} deal` : `View ${safe(config.name.toLowerCase())} offers`}</span>${icon('arrow')}</span>`,
    'explore-promotion',
  );

  const categories = Object.entries(config.categories).map(([category, photo]) => {
    const catPlaces = listings.filter(place => place.category === category);
    const catOpen = catPlaces.filter(place => isOpenNow(place)).length;
    const hasPhoto = ['Groceries', 'Restaurants', 'Cafés'].includes(category);
    const glyph = categoryIcons[category] || config.icon;
    return link(
      directory(group, category),
      `${hasPhoto
        ? `<span class="explore-cat-media">${image(photo)}</span>`
        : `<span class="explore-cat-icon" aria-hidden="true">${icon(glyph)}</span>`
      }<span class="explore-category-copy">
        <strong>${safe(category)}</strong>
        <small>${catPlaces.length} ${catPlaces.length === 1 ? 'place' : 'places'}${catOpen ? ` · ${catOpen} open` : ''}</small>
      </span>
      <span class="explore-cat-arrow" aria-hidden="true">${icon('right')}</span>`,
      `explore-category explore-category--${theme}`,
    );
  }).join('');

  const picks = (featuredByGroup[group] || []).map(findPlace).filter(Boolean);
  let highlights = '';
  if (group === 'services') {
    highlights = section(
      'Visitor assistance & quick services',
      row(pathFor('service', 'guest-services'), 'info', 'Mall reception & security desk', `Direct line ${mall.phone} · Lost property, accessibility & enquiries`) +
      `<div class="accordions">${serviceGroups.map(item => `<details><summary>${icon(item.icon)}<strong>${safe(item.name)}</strong>${icon('down')}</summary><div>${item.items.map(([id, name]) => row(pathFor('service', id), item.icon, name)).join('')}</div></details>`).join('')}</div>`,
      directory('services'),
    );
  } else if (group === 'entertain') {
    highlights = section('Things to do', `<div class="attraction-grid">${listings.map(place => placeCard(place)).join('')}</div>`);
  } else {
    highlights = section(
      group === 'shop' ? 'Store spotlight' : 'Dining spotlight',
      `<div class="tile-rail">${picks.map(place => placeCard(place)).join('')}</div>`,
      directory(group),
    );
  }

  return `<div class="explore-top"><span>Explore Newmarket</span>${iconLink(pathFor('search'), 'search', 'Search the mall')}</div>
    ${exploreTabsMarkup(group)}
    <div class="explore-feature explore-theme--${theme}">
      ${hero}
      ${promoCard}
    </div>
    ${section('Browse by category', `<div class="explore-categories">${categories}</div>`, directory(group))}
    ${highlights}`;
}

function directoryInitials(name) {
  return safe(name.split(/\s+/).filter(w => w !== '&').slice(0, 2).map(w => w[0]).join('').toUpperCase());
}

function renderDirectoryCard(place, stateSavedSet, theme) {
  const status = tradingStatus(place);
  const gate = nearestGateForPlace(place.id);
  const saved = stateSavedSet.has(place.id);
  const phones = place.phone ? place.phone.split(/\s*\/\s*/).filter(Boolean) : [];
  const primaryPhone = phones[0] || '';
  const photo = tenantImage(place.id);

  return `<article class="directory-card directory-card--${theme}">
    <div class="directory-card-head">
      ${link(
        placeHref(place),
        photo
          ? `<span class="directory-card-thumb${photo.isBrand ? ' is-brand' : ''}"><img src="${safe(photo.url)}" alt="" loading="lazy"></span>`
          : `<span class="initials directory-initials" aria-hidden="true">${directoryInitials(place.name)}</span>`,
        'directory-card-media-link',
        'aria-hidden="true" tabindex="-1"',
      )}
      <div class="directory-card-title-wrap">
        <div class="directory-card-title-row">
          <h3>${link(placeHref(place), safe(place.name), 'directory-card-title')}</h3>
          ${statusBadge(status)}
        </div>
        <p class="directory-card-meta">${safe(place.category)} <span aria-hidden="true">·</span> ${safe(placeLocation(place))}${gate ? ` <span aria-hidden="true">·</span> Gate ${safe(gate.label)}` : ''}</p>
      </div>
    </div>
    <p class="directory-card-desc">${safe(place.description)}.</p>
    <details class="directory-more">
      <summary><span>Hours, phone & access</span>${icon('down')}</summary>
      <div class="directory-more-body">
        ${primaryPhone ? `<p><strong>Phone:</strong> <a class="text-link" href="tel:${safe(primaryPhone.replace(/[^0-9+]/g, ''))}">${safe(primaryPhone)}</a></p>` : '<p><strong>Enquiries:</strong> Assisted via mall reception (' + safe(mall.phone) + ')</p>'}
        ${gate ? `<p><strong>Best entrance:</strong> ${link(pathFor('navigate', 'arrival', gate.id, 'streetview'), `Gate ${safe(gate.label)} · ${safe(gate.road)} (360°)`, 'text-link')}</p>` : ''}
        <p><strong>Trading:</strong> ${place.hours?.length ? `Mon–Fri ${safe(place.hours[0])} · Sat ${safe(place.hours[1] || place.hours[0])} · Sun ${safe(place.hours[2] || 'Check store')}` : `Centre hours (${safe(tradingHours[0].hours)} weekdays); retailer may differ`}</p>
      </div>
    </details>
    <div class="directory-card-actions">
      ${button('wander', `${icon(saved ? 'check' : 'pin')} ${saved ? 'In My Visit' : 'Pin stop'}`, `pill small directory-pin-btn${saved ? ' is-pinned' : ''}`, `data-id="${place.id}" aria-pressed="${saved}"`)}
      ${link(Object.hasOwn(shopPins, place.id) ? mapHref(place) : pathFor('navigate'), `${icon('map')} ${Object.hasOwn(shopPins, place.id) ? 'Map' : 'Centre map'}`, 'pill small')}
      ${link(placeHref(place), `Details ${icon('right')}`, 'text-link directory-card-details')}
    </div>
  </article>`;
}

function renderDirectoryCompactItem(place, stateSavedSet) {
  const status = tradingStatus(place);
  const gate = nearestGateForPlace(place.id);
  const saved = stateSavedSet.has(place.id);
  const primaryPhone = place.phone ? place.phone.split(/\s*\/\s*/).find(Boolean) : '';
  return `<div class="directory-compact-item">
    <div class="directory-compact-row">
      ${placeRow(place, status)}
      ${button('wander', icon(saved ? 'check' : 'pin'), `icon-button directory-pin-icon${saved ? ' is-pinned' : ''}`, `data-id="${place.id}" aria-pressed="${saved}" aria-label="${saved ? `Remove ${safe(place.name)} from My Visit` : `Pin ${safe(place.name)} to My Visit`}"`)}
    </div>
    <details class="directory-more directory-more--inline">
      <summary><span>${safe(place.category)}${gate ? ` · Gate ${safe(gate.label)}` : ''} · More details</span>${icon('down')}</summary>
      <div class="directory-more-body">
        <p>${safe(place.description)}.</p>
        <div class="directory-more-links">
          ${primaryPhone ? `<a class="text-link" href="tel:${safe(primaryPhone.replace(/[^0-9+]/g, ''))}">${icon('phone')} ${safe(primaryPhone)}</a>` : ''}
          ${gate ? link(pathFor('navigate', 'arrival', gate.id, 'streetview'), `${icon('route')} Gate ${safe(gate.label)} in 360°`, 'text-link') : ''}
          ${link(placeHref(place), `Open store page ${icon('arrow')}`, 'text-link')}
        </div>
      </div>
    </details>
  </div>`;
}

export function renderDirectoryResults(group, category, query = '', openOnly = false, options = {}) {
  if (openOnly && tradingStatus().state === 'unknown') return empty('Open now unavailable','Reconnect to check trading hours.');
  const { sort = 'az', layout = 'cards', savedIds = [] } = options;
  const savedSet = new Set(savedIds);
  const theme = exploreGroupThemes[group] || 'slate';
  const matched = findMatches(
    places.filter(item => item.group === group && (!category || item.category === category)),
    query,
  );
  const filtered = openOnly ? matched.filter(item => isOpenNow(item)) : matched;
  const items = sortDirectoryPlaces(filtered, sort);

  if (!items.length) {
    return empty(
      'No matching places',
      openOnly
        ? 'No matching places have confirmed open hours right now. Try turning off the Open now filter.'
        : 'Try another search or category.',
      openOnly ? button('toggle-open-now', 'Show all places', 'pill primary') : '',
    );
  }

  const sortLabel = sort === 'unit' ? 'Sorted by shop number' : sort === 'open' ? 'Open stores first' : 'Sorted A–Z';
  const grouped = sort === 'az' && items.length > 6 ? groupPlacesByLetter(items) : null;
  const jumpBar = grouped ? `<nav class="directory-az-bar" aria-label="Jump by first letter">${
    grouped.map(bucket => `<button type="button" class="directory-az-chip" data-action="directory-jump" data-letter="${safe(bucket.letter)}">${safe(bucket.letter)}</button>`).join('')
  }</nav>` : '';

  const renderGroupItems = groupItems => (
    layout === 'list'
      ? `<div class="rows directory-compact-rows">${groupItems.map(item => renderDirectoryCompactItem(item, savedSet)).join('')}</div>`
      : `<div class="directory-card-grid">${groupItems.map(item => renderDirectoryCard(item, savedSet, theme)).join('')}</div>`
  );

  const listMarkup = grouped
    ? grouped.map(bucket => `<section class="directory-letter-section" data-letter-section="${safe(bucket.letter)}" aria-label="Listings starting with ${safe(bucket.letter)}">
        <div class="directory-letter-head">
          <h2>${safe(bucket.letter)}</h2>
          <span>${bucket.items.length} ${bucket.items.length === 1 ? 'place' : 'places'}</span>
        </div>
        ${renderGroupItems(bucket.items)}
      </section>`).join('')
    : renderGroupItems(items);

  const backToTop = items.length > 8
    ? `<div class="directory-bottom-bar">${button('directory-top', `${icon('left')} Back to top of directory`, 'pill directory-top-btn')}</div>`
    : '';

  return `<div class="directory-results-meta">
      <p class="result-count">${items.length} ${items.length === 1 ? 'place' : 'places'}${openOnly ? ' · Open now' : ''} <span aria-hidden="true">·</span> ${sortLabel}</p>
    </div>
    ${jumpBar}
    ${listMarkup}
    ${backToTop}`;
}

export function renderDirectoryView(group, category, openOnly = false, options = {}) {
  const config = groups[group];
  if (!Object.hasOwn(groups, group) || (category && !Object.hasOwn(config.categories, category))) return null;

  if (openOnly && tradingStatus().state === 'unknown') return empty('Open now unavailable','Reconnect to check trading hours.');
  const { sort = 'az', layout = 'cards', savedIds = [] } = options;
  const theme = exploreGroupThemes[group] || 'slate';
  const groupPlaces = places.filter(item => item.group === group);
  const title = safe(category || (
    group === 'shop' ? 'Store directory'
      : group === 'dine' ? 'Dining directory'
        : group === 'services' ? 'Services directory'
          : 'Lifestyle directory'
  ));

  const openChip = button(
    'toggle-open-now',
    `${icon('clock')} Open now`,
    `chip open-filter-chip${openOnly ? ' active' : ''}`,
    `aria-pressed="${Boolean(openOnly)}"`,
  );

  const sortOptions = [
    ['az', 'A–Z'],
    ['unit', 'Shop #'],
    ['open', 'Open first'],
  ];

  const categoryLinks = [['', 'All places', groupPlaces.length], ...Object.keys(config.categories).map(key => [
    key,
    key,
    groupPlaces.filter(item => item.category === key).length,
  ])];

  return `<div class="directory-header directory-theme--${theme}">
      ${link(browse(group), `${icon('back')} Back to ${safe(config.name)} overview`, 'text-link directory-back-link')}
      ${heading(title, '', `Explore · ${config.name}`)}
      <p class="directory-audit-line">${places.length} verified centre listings <span aria-hidden="true">·</span> Audited ${safe(trustMetadata.auditDate)} <span aria-hidden="true">·</span> ${link(pathFor('support'), 'Report a correction', 'text-link')} <span aria-hidden="true">·</span> ${external(mall.directory, 'Official mall directory', 'text-link')}</p>
    </div>
    <div class="directory-toolbar directory-theme--${theme}">
      <div class="directory-toolbar-top">
        ${searchInput('directory-search', `Search ${config.name.toLowerCase()} directory`)}
        <div class="directory-controls-row">
          ${openChip}
          <div class="directory-segmented" role="group" aria-label="Sort directory">
            ${sortOptions.map(([mode, label]) => button(
              'directory-sort',
              label,
              `directory-seg-btn${sort === mode ? ' is-active' : ''}`,
              `data-sort="${mode}" aria-pressed="${sort === mode}"`,
            )).join('')}
          </div>
          <div class="directory-segmented" role="group" aria-label="Directory layout">
            ${button('directory-layout', `${icon('layers')} Cards`, `directory-seg-btn${layout === 'cards' ? ' is-active' : ''}`, `data-layout="cards" aria-pressed="${layout === 'cards'}"`)}
            ${button('directory-layout', `${icon('list')} List`, `directory-seg-btn${layout === 'list' ? ' is-active' : ''}`, `data-layout="list" aria-pressed="${layout === 'list'}"`)}
          </div>
        </div>
      </div>
      <nav class="chips directory-chips-rail" aria-label="Categories">${categoryLinks.map(([key, name, count]) => link(
        directory(group, key),
        `${safe(name)} <span class="chip-count">${count}</span>`,
        `chip ${key === (category || '') ? 'active' : ''}`,
        key === (category || '') ? 'aria-current="page"' : '',
      )).join('')}</nav>
    </div>
    <div id="directory-results" aria-live="polite">${renderDirectoryResults(group, category, '', openOnly, { sort, layout, savedIds })}</div>`;
}
