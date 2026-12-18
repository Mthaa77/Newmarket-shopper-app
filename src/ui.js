import { siteHref } from './site-units.js';
import { categoryImage, tenantImage } from './image-assets.js';
import { groups, placeLocation } from './data.js';
import { shopPins } from './map-layout.js';

const icons = {
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  bookmark:'<path d="M5 20.5v-16a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.6z"/>',
  northeast:'<path d="M5.5 18.5 18 6M6 6h12v12"/>',
  basket:'<path d="M3 10h18l-2 10H5L3 10Zm-1 0h20M6 10l4-7m8 7-4-7M9 14v2.5m6-2.5v2.5"/>',
  coffee:'<path d="M4 9h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM17 10h2a2.5 2.5 0 0 1 0 5h-2M6 3v2M10 3v2M14 3v2"/>',
  shirt:'<path d="M8 3a4 4 0 0 0 8 0l6 3-2 5-3-1v11H7V10l-3 1-2-5z"/>',
  storefront:'<path d="M4 12v9h16v-9M4 3h16l2 6a3.3 3.3 0 0 1-6.67 0 3.33 3.33 0 0 1-6.66 0A3.3 3.3 0 0 1 2 9l2-6ZM9 3l-.33 6M15 3l.33 6M9 21v-6h6v6"/>',
  location:'<path d="m3 11.5 18-8.4-8.5 18-1.7-7.8z"/>',
  medical:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  bank:'<path d="m2 9 10-6 10 6H2Zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20"/>',
  up:'<path d="m5 15 7-7 7 7"/>',
  swap:'<path d="M3 7h17l-4-4m5 14H4l4 4"/>',
  walk:'<circle cx="13" cy="4" r="1.8"/><path d="m5 12 2-3 5-1 3 4 4 1m-7-5-2 7 4 2 1 5m-5-7-2 4-3 2"/>',
  home:'<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6-12v15"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6z"/>',
  car:'<path d="m5 8 2-4h10l2 4 2 3v7H3v-7zm-2 3h18M5 18v2m14-2v2M7 14h1m8 0h1"/>',
  settings:'<path d="M4 7h16M4 12h16M4 17h16M9 5v4m6 1v4m-5 1v4"/>',
  play:'<path d="m9 5 11 7-11 7z"/>',
  pause:'<path d="M9 5v14m6-14v14"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  bell:'<path d="M6 8a6 6 0 1 1 12 0c0 5 2 6 2 8H4c0-2 2-3 2-8m3 11a3 3 0 0 0 6 0"/>',
  bag:'<path d="M4 8h16l1 12H3zm4 0V6a4 4 0 0 1 8 0v2"/>',
  dine:'<path d="M4 3v6a3 3 0 1 0 6 0V3M7 3v18m12 0V3c-3 2-5 5-5 9h5"/>',
  spark:'<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
  wifi:'<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0m-4 4v.1"/>',
  access:'<circle cx="11" cy="4" r="1.5"/><path d="M11 7v6h5l3 5m-8-8h5m-8 2a5 5 0 1 0 6 7"/>',
  heart:'<path d="M20 5a5 5 0 0 0-8 2 5 5 0 0 0-8-2c-5 4 2 11 8 15 6-4 13-11 8-15z"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  wash:'<circle cx="12" cy="4" r="2"/><path d="M8 12V8h8v4m-4-4v6m-3 7 3-7 3 7"/>',
  pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  route:'<circle cx="5" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 6h10a3 3 0 1 1 0 6H7a3 3 0 1 0 0 6h10"/>',
  gift:'<path d="M3 9h18v4H3zm2 4v8h14v-8m-7-4v12m0-12c-6 0-7-1-7-3 0-4 5-4 7 3Zm0 0c6 0 7-1 7-3 0-4-5-4-7 3Z"/>',
  tag:'<path d="M3 3h9l9 9-9 9-9-9z"/><circle cx="8" cy="8" r="1"/>',
  user:'<circle cx="12" cy="7" r="3.5"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  list:'<path d="M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1"/>',
  chat:'<path d="M20 11a8 8 0 0 1-8 8H4l1.5-4A8 8 0 1 1 20 11Z"/><path d="M8 10h8m-8 3h5"/>',
  whatsapp:'<path d="M20.5 11.7a8.6 8.6 0 0 1-12.7 7.6L3 20.5l1.3-4.7a8.6 8.6 0 1 1 16.2-4.1Z"/><path d="m9.2 7.8 1.2 2-1 1a6.7 6.7 0 0 0 3.5 3.4l1-1 2.1 1.1-.3 1a1.8 1.8 0 0 1-2 .9 9.1 9.1 0 0 1-6.2-6.2 1.8 1.8 0 0 1 .9-2Z"/>',
  arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  back:'<path d="M20 12H4m6-6-6 6 6 6"/>',
  right:'<path d="m9 5 7 7-7 7"/>',
  left:'<path d="m15 5-7 7 7 7"/>',
  down:'<path d="m5 9 7 7 7-7"/>',
  share:'<path d="M12 15V3m-4 4 4-4 4 4m3 6v8H5v-8"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  minus:'<path d="M5 12h14"/>',
  target:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  phone:'<path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4c0 1-1 2-2 2A16 16 0 0 1 3 5c0-1 1-2 2-2Z"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  expand:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  'rotate-left':'<path d="M3 11a9 9 0 1 1 3 7M3 5v6h6"/>',
  'rotate-right':'<path d="M21 11a9 9 0 1 0-3 7m3-13v6h-6"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4"/>',
  camera:'<path d="M4 7h3l2-2h6l2 2h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3.5"/>',
};
export const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${icons[name] ?? icons.info}</svg>`;
export const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
export const pathFor = (...segments) => '#/' + segments.map(encodeURIComponent).join('/');
export const link = (path, content, cls = '', attrs = '') => `<a class="${cls}" href="${path}" ${attrs}>${content}</a>`;
export const image = (file, alt = '', attr = 'loading="lazy"') => `<img class="media" src="${categoryImage(file)}" alt="${safe(alt)}" ${attr}>`;
export const button = (action, content, cls = '', attrs = '') => `<button type="button" class="${cls}" data-action="${action}" ${attrs}>${content}</button>`;
export const iconLink = (path, glyph, label, cls = 'icon-button') => link(path, icon(glyph), cls, `aria-label="${safe(label)}"`);
export const iconButton = (action, glyph, label, attrs = '') => button(action, icon(glyph), 'icon-button', `aria-label="${safe(label)}" ${attrs}`);
export const heading = (title, description = '', kicker = '') => `<div class="page-heading">${kicker ? `<p class="eyebrow">${kicker}</p>` : ''}<h1>${title}</h1>${description ? `<p class="muted">${description}</p>` : ''}</div>`;
export const section = (title, contents, more = '', cls = '') => `<section class="section ${cls}"><div class="section-heading"><h2>${title}</h2>${more ? link(more, `View all ${icon('arrow')}`, 'text-link', `aria-label="View all ${title.toLowerCase()}"`) : ''}</div>${contents}</section>`;
export const empty = (title, copy, action = '') => `<div class="empty"><div class="empty-icon">${icon('compass')}</div><h2>${title}</h2><p>${copy}</p>${action}</div>`;
export const searchInput = (id, placeholder, value = '') => `<div class="search-field">${icon('search')}<input type="search" id="${id}" aria-label="${placeholder}" placeholder="${placeholder}" value="${safe(value)}" autocomplete="off"></div>`;
export const row = (path, glyph, title, sub = '') => link(path, `<span class="row-icon">${icon(glyph)}</span><span class="row-text"><strong>${safe(title)}</strong>${sub ? `<small>${safe(sub)}</small>` : ''}</span>${icon('right')}`, 'row-link');
export const statusBadge = (status, extra = '') => `<span class="status-badge" data-status="${safe(status.state)}">${safe(status.label)}${extra ? ' · ' + safe(extra) : ''}</span>`;
export const placeHref = place => pathFor('place',place.id);
export const mapHref = place => pathFor('navigate','place',place.id);
export const directions = place => Object.hasOwn(shopPins,place.id)
  ? iconLink(mapHref(place),'map',`View location for ${place.name}`,'icon-button directions')
  : siteHref(place) ? iconLink(siteHref(place),'map',`View ${place.name} on the store plan`,'icon-button directions')
  : iconLink(pathFor('navigate'),'map','View centre map','icon-button directions');
export function placeCard(place, eager = false) {
  const photo = tenantImage(place.id);
  const monogram = safe(place.name.split(/\s+/).filter(w => w !== '&').slice(0, 2).map(w => w[0]).join('').toUpperCase());
  const visual = photo
    ? link(placeHref(place), `<img class="media" src="${photo.url}" alt="" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>`, `card-image has-photo${photo.isBrand ? ' is-brand' : ''}`, 'aria-hidden="true" tabindex="-1"')
    : link(placeHref(place), `<span class="card-monogram-mark">${monogram}</span><span class="card-monogram-cat">${safe(place.category)}</span>`, 'card-image is-monogram', 'aria-hidden="true" tabindex="-1"');
  return `<article class="place-card">${visual}<div class="card-body"><div>${link(placeHref(place),safe(place.name),'card-title')}<p class="meta">${safe(place.category)} <span aria-hidden="true">·</span> ${safe(placeLocation(place))}</p></div>${directions(place)}</div></article>`;
}
export function placeRow(place, status = null, { showDirections = true } = {}) {
  const badge = status ? ` ${statusBadge(status)}` : '';
  return `<article class="directory-row">${link(placeHref(place),`<span class="initials" aria-hidden="true">${safe(place.name.split(/\s+/).filter(word => word !== '&').slice(0,2).map(word => word[0]).join(''))}</span><span><strong>${safe(place.name)}</strong><small>${safe(placeLocation(place))}${badge}</small></span>`,'directory-name')}${showDirections ? directions(place) : ''}</article>`;
}
export const exploreTabs = (active, home = false) => `<nav class="explore-tabs" aria-label="${home ? 'Quick explore' : 'Explore sections'}">${Object.entries(groups).filter(([key]) => !home || key !== 'services').map(([key,group]) => link(pathFor('explore',key),`${icon(group.icon)}${group.name}`, key === active ? 'selected' : '',key === active ? 'aria-current="page"' : '')).join('')}${home ? '' : link(pathFor('explore','precinct'),`${icon('compass')}Precinct`, active === 'precinct' ? 'selected' : '', active === 'precinct' ? 'aria-current="page"' : '')}</nav>`;
