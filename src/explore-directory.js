import { groupedHours, hasBranchHours } from './branch-hours.js';
import { siteHref } from './site-units.js';
import {
  findMatches, findPlace, groups, isOpenNow, mall, placeLocation, places,
  serviceGroups, tradingHours, tradingStatus,
} from './data.js';
import { editorialImage, tenantImage } from './image-assets.js';
import { planLink, splitErrands } from './errands.js';
import { shopPins } from './map-layout.js';
import { groupPromotionHighlight } from './promotions.js';
import {
  nearestGateForPlace, trustMetadata,
} from './mall-experience.js';
import { arrivalGates } from './mall-location.js';
import {
  button, empty, heading, icon, iconLink, image, link, mapHref, pathFor, placeCard,
  placeHref, placeRow, row, safe, searchInput, section, statusBadge,
} from './ui.js';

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
  shop: 'Find groceries, fashion and everything for home.',
  dine: 'From a quick coffee to lunch with the family.',
  entertain: 'Make time for a workout or a little fun.',
  services: 'Find a bank, pharmacy or optometrist.',
};

const categoryIcons = {
  'Groceries': 'bag',
  'Fashion & footwear': 'shirt',
  'Home & hardware': 'layers',
  'Tech & mobile': 'target',
  'Jewellery & accessories': 'spark',
  'Books & stationery': 'list',
  'Sports & outdoors': 'heart',
  'Speciality': 'compass',
  'Liquor': 'gift',
  'Restaurants': 'dine',
  'Cafés': 'coffee',
  'Quick bites': 'spark',
  'Desserts': 'heart',
  'Fitness': 'heart',
  'Entertainment': 'spark',
  'Banking & ATMs': 'bank',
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
    detail: 'Ask the centre team about step-free access, parking and services during power outages.',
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
          <p class="explore-hero-summary">Explore five entrances, check access information and plan a few stops around the centre.</p>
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
          ${link(directory('all'), `<span>Browse all ${places.length} listings</span>${icon('arrow')}`, 'explore-side-link')}
          ${link(pathFor('commute'), `<span>Rideshare & bulky bays</span>${icon('arrow')}`, 'explore-side-link')}
          ${link(pathFor('hours'), `<span>Trading hours & public holidays</span>${icon('arrow')}`, 'explore-side-link')}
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
    <img class="media" src="${editorialImage({group})}" alt="" fetchpriority="high">
    <div class="explore-cover-copy">
      <p class="explore-hero-kicker">Mall at Newmarket · ${listings.length} places${hoursKnown ? ' · ' + openCount + ' open now' : ''}</p>
      <h1>${safe({shop:"Shopping",dine:"Eat & drink",entertain:"Lifestyle",services:"Services"}[group])}</h1>
      <p class="explore-hero-summary">${safe(groupSummaries[group] || '')}</p>
      <div class="explore-hero-actions">
        ${link(directory(group), `See all ${listings.length} places ${icon('arrow')}`, 'explore-directory')}
        ${link(pathFor('navigate'), `${icon('map')} Find on map`, 'explore-hero-ghost')}
      </div>
    </div>
  </div>`;

  const highlight = groupPromotionHighlight(group);
  const promoCard = highlight ? link(
    pathFor('promotion', highlight.offer.id),
    `<span class="explore-promo-top">${icon('tag')} ${safe(config.name)} offers${highlight?.count ? ` · ${highlight.count} active` : ''}</span>
    <span class="explore-promo-preview">
      <img class="explore-promo-thumb" src="${safe(highlight.photo)}" alt="" loading="lazy">
      <span class="explore-promo-main">
        <small class="explore-promo-store">${safe(highlight.store?.name || config.name)} · ${safe(highlight.tag)}</small>
        <strong class="explore-promo-title">${safe(highlight.offer.title)}</strong>
        <small class="explore-promo-desc">${safe(highlight.urgency)}</small>
      </span>
    </span>
    <span class="explore-promo-cta">View offer ${icon('arrow')}</span>`,
    'explore-promotion',
  ) : link(
    pathFor('plan-trip'),
    `<span class="explore-plan-icon">${icon('route')}</span>
    <span class="explore-plan-copy"><strong>Make a day of it</strong><small>Pick a few stops and get a suggested gate for mapped shops.</small></span>
    <span class="explore-promo-cta">Plan my visit ${icon('arrow')}</span>`,
    'explore-promotion explore-plan',
  );

  const categories = Object.keys(config.categories).map(category => {
    const catPlaces = listings.filter(place => place.category === category);
    const catOpen = catPlaces.filter(place => isOpenNow(place)).length;
    const hasPhoto = editorialImage({group,category}) !== editorialImage({group}) || ['Fashion & footwear','Banking & ATMs','Fitness'].includes(category);
    const glyph = categoryIcons[category] || config.icon;
    return link(
      directory(group, category),
      `${hasPhoto
        ? `<span class="explore-cat-media"><img src="${editorialImage({group,category})}" alt="" loading="lazy"></span>`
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
          ${status.state !== 'unknown' ? statusBadge(status) : ''}
        </div>
        <p class="directory-card-meta">${safe(placeLocation(place))}${gate ? ` · Gate ${safe(gate.label)}` : ''}</p>
        <p class="directory-card-category">${safe(place.category)}</p>
      </div>
    </div>
    <details class="directory-more">
      <summary><span>Hours, phone & access</span>${icon('down')}</summary>
      <div class="directory-more-body">
        <p>${safe(place.description)}.</p>
        ${primaryPhone ? `<p><strong>Phone:</strong> <a class="text-link" href="tel:${safe(primaryPhone.replace(/[^0-9+]/g, ''))}">${safe(primaryPhone)}</a></p>` : '<p><strong>Enquiries:</strong> Assisted via mall reception (' + safe(mall.phone) + ')</p>'}
        ${gate ? `<p><strong>Best entrance:</strong> ${link(pathFor('navigate', 'arrival', gate.id, 'streetview'), `Gate ${safe(gate.label)} · ${safe(gate.road)} (360°)`, 'text-link')}</p>` : ''}
        <p><strong>Trading:</strong> ${hasBranchHours(place) ? groupedHours(place,true).map(row=>safe(row.days+' '+row.hours)).join(' · ') : `Weekdays ${safe(tradingHours[0].hours)} at the centre. Confirm individual hours.`}</p>
      </div>
    </details>
    <div class="directory-card-actions">
      ${button('wander', `${icon(saved ? 'check' : 'pin')} ${saved ? 'In My Visit' : 'Pin stop'}`, `pill small directory-pin-btn${saved ? ' is-pinned' : ''}`, `data-id="${place.id}" aria-pressed="${saved}"`)}
      ${link(Object.hasOwn(shopPins, place.id) ? mapHref(place) : siteHref(place) || pathFor('navigate'), `${icon('map')} ${Object.hasOwn(shopPins, place.id) ? 'Map' : siteHref(place) ? 'Store plan' : 'Centre map'}`, 'pill small')}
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
      ${placeRow(place, status.state !== 'unknown' ? status : null)}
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
  if (splitErrands(query).length > 1) return planLink(query);
  const matched = findMatches(
    places.filter(item => (group === 'all' || item.group === group) && (!category || item.category === category)),
    query,
  );
  const filtered = openOnly ? matched.filter(item => isOpenNow(item)) : matched;
  // Retain exact name and shop number ranking while typing.
  const ranked = sort === 'az' && query.trim();
  const items = ranked ? filtered : sortDirectoryPlaces(filtered, sort);
  const elsewhere = query.trim() && group !== 'all' && !openOnly
    ? findMatches(places,query).filter(place => !matched.includes(place)).length : 0;
  const seeAll = elsewhere ? link(directory('all'), `See ${elsewhere} more ${elsewhere === 1 ? 'match' : 'matches'} across the mall ${icon('arrow')}`,'nm-outbound') : '';

  if (!items.length) {
    return empty(
      'No matching places',
      openOnly
        ? 'No matching places have confirmed open hours right now. Try turning off the Open now filter.'
        : 'Try another search or category.',
      openOnly ? button('toggle-open-now', 'Show all places', 'pill primary') : seeAll || link(pathFor('search',query),'Search the whole mall','pill primary'),
    );
  }

  const sortLabel = ranked ? 'Best matches' : sort === 'unit' ? 'Sorted by shop number' : sort === 'open' ? 'Open stores first' : 'Sorted A–Z';
  const grouped = !ranked && sort === 'az' && items.length > 6 ? groupPlacesByLetter(items) : null;
  const jumpBar = grouped ? `<nav class="directory-az-bar" aria-label="Jump by first letter">${
    grouped.map(bucket => `<button type="button" class="directory-az-chip" data-action="directory-jump" data-letter="${safe(bucket.letter)}">${safe(bucket.letter)}</button>`).join('')
  }</nav>` : '';

  const firstLetters = new Map(grouped?.map(({letter,items}) => [items[0], letter]));
  const cards = layout === 'cards';
  const listMarkup = `<div class="${cards ? 'directory-card-grid' : 'rows directory-compact-rows'}">${items.map(item => {
    const letter = firstLetters.get(item);
    const attrs = letter ? ` data-letter-section="${safe(letter)}"` : '';
    const content = cards ? renderDirectoryCard(item, savedSet, exploreGroupThemes[item.group]) : renderDirectoryCompactItem(item, savedSet);
    return `<div class="directory-cell"${attrs}>${content}</div>`;
  }).join('')}</div>`;

  const backToTop = items.length > 8
    ? `<div class="directory-bottom-bar">${button('directory-top', `${icon('left')} Back to top of directory`, 'pill directory-top-btn')}</div>`
    : '';

  return `<div class="directory-results-meta">
      <p class="result-count">${items.length} ${items.length === 1 ? 'place' : 'places'}${openOnly ? ' · Open now' : ''} <span aria-hidden="true">·</span> ${sortLabel}</p>
    </div>
    ${seeAll}
    ${jumpBar}
    ${listMarkup}
    ${backToTop}`;
}

export function renderDirectoryView(group, category, openOnly = false, options = {}) {
  if (group !== 'all' && !Object.hasOwn(groups,group)) return null;
  if (category && (group === 'all' || !Object.hasOwn(groups[group].categories, category))) return null;
  const { sort = 'az', layout = 'cards', savedIds = [], query = '' } = options;
  const hasHours = tradingStatus().state !== 'unknown' && places.some(p => tradingStatus(p).state !== 'unknown');
  const sections = {all:'All', shop:'Shopping', dine:'Dining', services:'Services', entertain:'Lifestyle'};
  const title = {all:'Mall directory', shop:'Store directory', dine:'Dining directory', services:'Services directory', entertain:'Lifestyle directory'}[group];
  const sortOptions = [['az','A–Z'], ['unit','Shop #']];
  if (hasHours) sortOptions.push(['open','Open first']);
  const scope = Object.entries(sections).map(([id,label]) => link(
    directory(id), label, 'directory-scope', id === group ? 'aria-current="page"' : '',
  )).join('');
  const categories = Object.entries(groups).filter(([key]) => group === 'all' || key === group);
  const categorySelect = `<label class="directory-category">
    ${icon('layers')}
    <select id="directory-category" aria-label="Filter by category">
      <option value="${directory(group)}">All categories</option>
      ${categories.map(([key,config]) => `<optgroup label="${safe(sections[key])}">${
        Object.keys(config.categories).map(name=>`<option value="${directory(key,name)}"${name === category ? ' selected' : ''}>${safe(name)} (${places.filter(p=>p.group===key && p.category===name).length})</option>`).join('')
      }</optgroup>`).join('')}
    </select>${icon('down')}
  </label>`;
  return `<div class="directory-header">
      ${heading(title)}
      <nav class="directory-scopes" aria-label="Directory sections">${scope}</nav>
    </div>
    <div class="directory-toolbar">
      ${searchInput('directory-search', 'Name, item or shop number',query)}
      ${categorySelect}
      <div class="directory-controls-row">
        ${hasHours ? button('toggle-open-now',`${icon('clock')} Open now`,`chip open-filter-chip${openOnly ? ' active' : ''}`,`aria-pressed="${openOnly}"`) : ''}
        <div class="directory-segmented" role="group" aria-label="Sort directory">
          ${sortOptions.map(([mode, label]) => button('directory-sort',label,`directory-seg-btn${sort === mode ? ' is-active' : ''}`,`data-sort="${mode}" aria-pressed="${sort === mode}"`)).join('')}
        </div>
        <div class="directory-segmented" role="group" aria-label="Directory layout">
          ${[['cards','grid'],['list','list']].map(([key,glyph]) => button('directory-layout',icon(glyph),`directory-seg-btn${layout === key ? ' is-active' : ''}`,`data-layout="${key}" aria-label="Show ${key}" title="Show ${key}" aria-pressed="${layout === key}"`)).join('')}
        </div>
      </div>
    </div>
    <div id="directory-results" aria-live="polite">${renderDirectoryResults(group,category,query,openOnly,{sort,layout,savedIds})}</div>
    <p class="directory-audit-line">${places.length} verified centre listings · Audited ${safe(trustMetadata.auditDate)} · ${link(pathFor('support'), 'Report a correction', 'text-link')} · ${external(mall.directory, 'Official mall directory', 'text-link')}</p>`;
}
