import { siteHref } from './site-units.js';
import { walkthroughHref, issues } from './concourse.js';
import { amenities, findMatches, findPlace, mall, parking, placeLocation, places, tradingStatus } from './data.js';
import { button, empty, icon, iconButton, link, pathFor, placeHref, safe, searchInput, statusBadge } from './ui.js';
import { mallImage } from './media.js';
import { modelPath, modelPoint, modelRoute, modelVisit, modelEntrance, visitView, visitEntrance, updateMapModel } from './map-model.js';
import { artwork, entrancePins, featuredPins, planPoint, shopPins, walkingRoute, nearestEntranceForStops } from './map-layout.js';
import { drawMapCamera, focusMapPoint, resetMapCamera, frameVisit } from './map-camera.js';
import { wayfindingPoint } from './wayfinding-points.js';
import { mapOverview } from './map-arrival.js';
import { googleDirections } from './mall-location.js';

export function initialMap(mode,id,view = '3d',target = '',visitStops = []) {
  const amenity = mode === 'amenity' && amenities.some(item => item.id === id) ? id : '';
  const start = mode === 'from' ? wayfindingPoint(id)?.id || '' : '';
  const visitMode = mode === 'visit';
  const selected = findPlace(mode === 'place' ? id : start ? target : '')?.id ?? '';
  const entrance = selected ? '' : start;
  const state = {mode:visitMode ? visitView(visitStops,view) : view,layer:amenity === 'parking' || entrance ? 'access' : 'shops',amenity,selected,entrance,start,visitMode,query:''};
  resetMapCamera(state);
  if (visitMode && visitStops.length) {
    state.start = visitEntrance(visitStops,state.mode);
    frameVisit(state, visitStops);
  }
  if (entrance) focusMapPoint(state,wayfindingPoint(entrance).point);
  if (!start && Object.hasOwn(shopPins,selected)) focusMapPoint(state,shopPins[selected]);
  return state;
}
export const listedMarkers = state => findMatches(places,state.query);
const external = (path,content,className) => link(path,content,className,'target="_blank" rel="noopener noreferrer"');
const layoutLink = (className = 'pill primary') => external(mall.map,`Mall plan PDF ${icon('arrow')}`,className);

function routePolylinePoints(state, visitStops = []) {
  const startPoint = wayfindingPoint(state.start)?.point;
  if (state.start && state.selected && Object.hasOwn(shopPins, state.selected)) {
    return walkingRoute(startPoint, shopPins[state.selected])?.points || [];
  }
  if (state.visitMode && visitStops.length) {
    if (visitStops.some(id=>!shopPins[id])) return [];
    const stops = visitStops.map(id => shopPins[id]).filter(Boolean);
    const waypoints = startPoint ? [startPoint, ...stops] : stops;
    if (waypoints.length < 2) return [];
    const merged = [];
    for (let i = 1; i < waypoints.length; i++) {
      const seg = walkingRoute(waypoints[i - 1], waypoints[i])?.points || [];
      merged.push(...(i === 1 ? seg : seg.slice(1)));
    }
    return merged;
  }
  return [];
}

// Each mode uses its own drawing and route geometry. A numbered pin may still be
// shown when another stop has no location, but the line must be omitted.
export function visitModel(state, visitStops = []) {
  if (!state.visitMode || state.amenity || state.selected || state.entrance) return null;
  if (state.mode==='3d') return modelVisit(state.start,visitStops);
  const unit = ([x,y]) => [x/artwork.width,y/artwork.height];
  const pins = visitStops.flatMap((id,index) => shopPins[id] ? [{
    id, number:index+1, name:findPlace(id).name, point:unit(shopPins[id]),
  }] : []);
  if (!pins.length) return null;
  return {
    pins,
    points:routePolylinePoints(state, visitStops).map(unit),
    gate:entrancePins.find(item=>item.id===state.start)?.label || '',
  };
}

function routeSvgContent(state, visitStops = []) {
  const points = routePolylinePoints(state, visitStops);
  if (points.length < 2) return '';
  const coords = points.map(([x, y]) => `${x},${y}`).join(' ');
  const [sx, sy] = points[0];
  const [ex, ey] = points.at(-1);
  return `<polyline class="map-route-halo" points="${coords}" /><polyline class="map-route-line" points="${coords}" /><circle class="map-route-dot is-start" cx="${sx}" cy="${sy}" r="14" /><circle class="map-route-dot is-end" cx="${ex}" cy="${ey}" r="14" />`;
}

function mapPin(action,id,label,accessibleName,point,featured = true,visitOrder = 0) {
  const [x,y] = planPoint(point);
  const orderAttr = visitOrder ? ` data-visit-order="${visitOrder}"` : '';
  const attrs = `data-id="${id}" aria-label="${safe(accessibleName)}" title="${safe(accessibleName)}" aria-pressed="false"${orderAttr}`;
  return `<div class="map-pin-position${featured ? '' : ' map-pin-detail'}" style="left:${x};top:${y};--pin-depth:${point[2]}px">${button(action,label,'map-pin',attrs)}</div>`;
}
function mapGraphic(state, visitStops = []) {
  const retail = Object.entries(shopPins).map(([id,point]) => {
    const place = findPlace(id);
    const order = state.visitMode ? visitStops.indexOf(id) + 1 : 0;
    return mapPin('map-shop-pin',id,safe(place.unit || '•'),`${place.name}, ${placeLocation(place)}`,point,featuredPins.has(id),order);
  }).join('');
  const access = entrancePins.map(pin => mapPin('map-entrance-pin',pin.id,pin.label,`Entrance ${pin.label}, ${pin.name}`,pin.point)).join('');
  return `<div class="map-board">
    ${mallImage('layout',{eager:true})}
    <svg class="map-route-svg" id="map-route-svg" viewBox="0 0 ${artwork.width} ${artwork.height}" aria-hidden="true">${routeSvgContent(state, visitStops)}</svg>
    <div class="map-pins map-shop-pins" aria-label="Shop markers">${retail}</div>
    <div class="map-pins map-access-pins" aria-label="Entrance markers">${access}</div>
  </div>`;
}
function amenityResult(amenity, carNote = null) {
  const actions = {
    contact:link(pathFor('service','guest-services'),'Contact reception','pill primary'),
    layout:layoutLink(),
    commute:link(pathFor('commute'),'View arrival guide','pill primary'),
    banking:link(pathFor('directory','services','Banking & ATMs'),'View banks & ATMs','pill primary'),
  };
  let extra = '';
  if (amenity.id === 'banking') {
    const banks = places.filter(p => p.category === 'Banking & ATMs' && Object.hasOwn(shopPins, p.id));
    extra = `<div class="map-amenity-quick-list">${banks.map(bank =>
      button('marker',`${safe(bank.name)} <small>${safe(placeLocation(bank))}</small>`,'locator-row',`data-id="${bank.id}"`)
    ).join('')}</div>`;
  } else if (amenity.id === 'parking') {
    const areaName = carNote ? parking.find(p => p.id === carNote.garage)?.name : '';
    const saved = carNote ? `<p class="map-car-note"><strong>Saved parking:</strong> ${safe(areaName || 'Surface parking')} · ${safe(carNote.bay)}</p>` : '';
    extra = `${saved}<div class="entrance-options">${entrancePins.map(pin =>
      button('map-entrance-pin',`<b>${pin.label}</b> ${pin.name}`,'entrance-option',`data-id="${pin.id}"`)
    ).join('')}</div>`;
  }
  return `<div class="locator-selected"><h2>${amenity.name}</h2><p>${amenity.description}</p>${extra}<div class="detail-actions">${actions[amenity.action]}</div></div>`;
}
export function mapResults(state, { visitStops = [], carNote = null } = {}) {
  const entrance = entrancePins.find(item => item.id === state.entrance);
  if (entrance && !state.query) return `<div class="locator-selected"><p class="eyebrow">${state.start === entrance.id ? 'Starting point · ' : ''}Entrance ${entrance.label}</p><h2>${entrance.name}</h2><p>${entrance.detail}</p><div class="detail-actions">${button('map-find',`${icon('search')} Find a shop from here`,'pill primary')}${link(pathFor('navigate','arrival',entrance.id),`${icon('route')} Arrival map &amp; directions`,'pill')}${state.start ? button('map-start-pin','Clear start','pill','data-id=""') : ''}</div></div>`;
  const amenity = amenities.find(item => item.id === state.amenity);
  if (amenity) return amenityResult(amenity, carNote);
  const selected = findPlace(state.selected);
  if (selected) {
    const start = wayfindingPoint(state.start);
    const inModel = state.mode==='3d' && Boolean(modelPoint(selected));
    const pinned = state.mode==='3d' ? inModel : Object.hasOwn(shopPins,selected.id);
    const status = tradingStatus(selected);
    const gate = pinned && !start && (inModel ? modelEntrance(selected) : nearestEntranceForStops([selected.id])?.entrance);
    const route = start && pinned ? (inModel ? modelRoute(state.start,selected.id) : walkingRoute(start.point, shopPins[selected.id])) : null;
    if (selected.destination) {
      return `<div class="locator-selected"><h2>${safe(selected.name)}</h2><p>${safe(placeLocation(selected))} · ${statusBadge(status)}</p>
        <div class="detail-actions">${external(googleDirections('driving', selected.destination), 'Get directions', 'pill primary')}${link(placeHref(selected),'Store details','pill')}</div>
        ${button('reset-map-filter','Search another store','text-link')}</div>`;
    }
    const routeCard = route
      ? `<p class="nm-map-distance">${icon('walk')} Gate ${safe(start.label)} · ${safe(start.name)} · ~${route.minutes} min walk · ${route.meters} m</p>`
      : gate ? button('map-start-pin',`${icon('route')} Preview from Gate ${safe(gate.label)}`,'pill primary nm-map-start',`data-id="${gate.id}"`) : '';
    const note = Object.hasOwn(issues,selected.id) && !selected.mapUnitChanged ? issues[selected.id] : '';
    return `<div class="locator-selected nm-located">
      <div class="nm-locator-title">
        <div><h2>${link(placeHref(selected),safe(selected.name))}</h2>
        <p>${safe(placeLocation(selected))}${status.state !== 'unknown' ? ' · '+statusBadge(status) : ''}</p></div>
        <div class="map-selection-actions">
          ${pinned ? iconButton('share-map','share',route ? 'Share route from Gate '+start.label+' to '+selected.name : 'Share map location for '+selected.name,`data-id="${safe(selected.id)}" data-gate="${route ? safe(start.id) : ''}"`) : ''}
          ${iconButton('reset-map-filter','close','Clear shop selection')}
        </div>
      </div>
      ${!pinned ? (siteHref(selected) ? '<p class="muted">Map pin pending on this plan. See the unit on the 2026 store plan.</p>' : '<p class="muted">Map pin pending. Check the mall plan or ask reception.</p>') : ''}
      <div class="detail-actions">
        ${routeCard}
        ${siteHref(selected) ? link(siteHref(selected),icon('layers')+' Store plan','pill') : ''}
        ${!pinned ? layoutLink() : ''}
        ${link(placeHref(selected),'Store details '+icon('right'),'text-link')}
      </div>
      ${note ? `<p class="nm-map-warning">${safe(note)} Confirm on site.</p>` : ''}
      ${shopPins[selected.id] && state.mode === '3d' ? button('map-mode',`Locate on 2D plan ${icon('arrow')}`,'text-link nm-use-plan','data-mode-choice="2d"') : ''}
    </div>`;
  }
  if (state.visitMode && visitStops.length && !state.query.trim()) {
    const stops = visitStops.map(findPlace).filter(Boolean);
    const hasPin = p => state.mode==='3d' ? modelPoint(p) : shopPins[p.id];
    const count = stops.filter(hasPin).length;
    return `<p class="result-count">My Visit · ${stops.length} ${stops.length === 1 ? 'stop' : 'stops'}${count < stops.length ? ' · '+count+' mapped' : ''}</p>
      <div class="map-list">${stops.map((item, idx) => !hasPin(item) ? link(siteHref(item) || placeHref(item),safe(item.name)+(siteHref(item)?' · Store plan only':' · Location pending'),'locator-row') : button('marker',`<span class="visit-order-badge">${idx + 1}</span><span>${safe(item.name)}<small>${safe(placeLocation(item))}</small></span>${icon('right')}`,'locator-row',`data-id="${item.id}"`)).join('')}</div>`;
  }
  const items = listedMarkers(state);
  const shown = state.query.trim() ? items : items.filter(place => featuredPins.has(place.id)).slice(0,5);
  if (!shown.length) return empty('No matching shops','Try another name or shop number.');
  return `${state.query ? `<p class="result-count">${items.length} matching ${items.length === 1 ? 'listing' : 'listings'}</p>` : '<p class="result-count">Popular stores</p>'}
    <div class="map-list">${shown.map(item => button('marker',`<span class="row-icon">${icon('pin')}</span><span>${safe(item.name)}<small>${safe(placeLocation(item))}</small></span>${icon('right')}`,'locator-row',`data-id="${item.id}"`)).join('')}</div>`;
}
function onMapDetail(state) {
  const entrance = state.layer === 'access' && entrancePins.find(item => item.id === state.entrance);
  if (entrance) return `<div class="map-active-pin"><span>${icon('pin')}</span><div><strong>${entrance.name}</strong><small>Entrance ${entrance.label}</small></div>${link(pathFor('navigate','arrival',entrance.id),icon('right'),'map-hud-link','aria-label="Arrival map and directions"')}</div>`;
  const place = state.layer === 'shops' && findPlace(state.selected);
  if (!place || !Object.hasOwn(shopPins,place.id)) return '';
  return `<div class="map-active-pin"><span>${icon('pin')}</span><div><strong>${safe(place.name)}</strong><small>${safe(placeLocation(place))}</small></div>${link(placeHref(place),icon('right'),'map-hud-link','aria-label="Store details"')}</div>`;
}
function modeButtons() {
  return `<div class="map-modes" role="group" aria-label="Map view">${button('map-mode',`${icon('layers')} 3D view`,'map-toggle','data-mode-choice="3d"')}${button('map-mode',`${icon('map')} 2D plan`,'map-toggle','data-mode-choice="2d"')}</div>`;
}
function filterButtons(state, visitStops = []) {
  const visitToggle = visitStops.length ? button('map-visit-layer',`My Visit (${visitStops.length})`,'map-layer',`aria-pressed="${Boolean(state.visitMode)}"`) : '';
  return `<div class="map-layers" role="group" aria-label="Map markers">${[['shops','Shops'],['access','Entrances'],['none','Hide markers']].map(([key,label]) => button('map-layer',label,'map-layer',`data-layer-choice="${key}"`)).join('')}${visitToggle}</div>`;
}
function startEntranceBar(state) {
  return `<div class="entrance-start-bar" role="group" aria-label="Starting entrance">
    <span class="entrance-start-label">Start at gate</span>
    <div class="entrance-start-pills">${entrancePins.map(pin =>
      button('map-start-pin',`${pin.label}`,'entrance-start-pill',`data-id="${pin.id}" aria-pressed="${state.start === pin.id}" aria-label="Start at Entrance ${pin.label}, ${safe(pin.name)}" title="Entrance ${pin.label} · ${safe(pin.name)}"`)
    ).join('')}${button('map-start-pin','Clear','entrance-start-clear',`data-id="" aria-label="Clear starting entrance"${state.start ? '' : ' hidden'}`)}</div>
  </div>`;
}
function mapWalkthrough(state) {
  const store = findPlace(state.selected);
  const href = store ? walkthroughHref(store) : '/public/navigate/';
  if (!href || globalThis.navigator?.onLine === false || state.visitMode) return '';
  return link(href,`${icon('walk')}<span><strong>${store ? `Preview the walk to ${safe(store.name)}` : '3D court walkthrough'}</strong>
    <small>Illustration only · ${store ? 'Choose a starting court' : 'Three courts and five destinations'}</small></span>${icon('right')}`,'nm-walkthrough');
}

export function mapView(state, { visitStops = [], carNote = null } = {}) {
  const hasChoice = Boolean(state.selected || state.amenity || state.entrance || state.query.trim());
  return mapOverview() + `<div class="map-layout"${hasChoice?' data-locating':''}>
    <section class="map-sheet" aria-label="Store locator">
      <h2>Find a shop or facility</h2>
      ${searchInput('map-search','Search stores or shop number',state.query)}
      ${startEntranceBar(state)}
      <div id="map-results" aria-live="polite">${mapResults(state, { visitStops, carNote })}</div>
      <div class="nm-map-extra">
        <div class="amenity-grid">${amenities.map(item => button('amenity',`${icon(item.icon)}<span>${item.name}</span>`,'amenity',`data-id="${item.id}" aria-pressed="${item.id === state.amenity}"`)).join('')}</div>
        <details class="entrance-picker"><summary>Entrance guide</summary><div class="entrance-options">${entrancePins.map(pin => button('map-entrance-pin',`<b>${pin.label}</b> ${pin.name}`,'entrance-option',`data-id="${pin.id}"`)).join('')}</div></details>
        ${visitStops.length && !state.visitMode ? link(pathFor('navigate','visit'),icon('list')+' Show My Visit on the map '+icon('arrow'),'nm-outbound') : ''}
        ${globalThis.navigator?.onLine === false ? '' : external(modelPath,icon('layers')+' Standalone 3D map '+icon('northeast'),'nm-outbound')}
        ${link(pathFor('transport','find-my-car'),icon('car')+(carNote?' Find my car ':' Save parking ')+icon('arrow'),'nm-outbound')}
      </div>
    </section>
    <section class="map-column" aria-label="Interactive mall layout">
    <div class="map-viewer"${state.visitMode && visitStops.length ? ' data-visit-pins' : ''}>
      <div class="map-toolbar">
        ${modeButtons()}<div class="map-toolbar-actions">
          ${iconButton('map-expand','expand','Expand map','aria-expanded="false"')}
        </div>
      </div>
      <div id="map-model" class="map-model" hidden><p class="map-model-message" role="status"></p></div>
      <p id="map-help" class="visually-hidden">Drag or use the arrow keys to pan the original plan. Pinch or use the zoom buttons to zoom. Press zero to reset.</p>
      <div class="map-frame">
        <div id="map-canvas" class="map-canvas" tabindex="0" role="region" aria-label="Mall layout viewer" aria-describedby="map-help">${mapGraphic(state, visitStops)}</div>
        <div class="map-hud" id="map-hud">${onMapDetail(state)}</div>
        <div class="map-camera-controls" role="group" aria-label="Map camera">
          ${iconButton('map-rotate','rotate-left','Rotate map left','data-amount="-18" data-3d-control')}
          ${iconButton('map-rotate','rotate-right','Rotate map right','data-amount="18" data-3d-control')}
          ${iconButton('map-tilt','layers','Change map tilt','data-3d-control')}
          ${iconButton('zoom-in','plus','Zoom in')}
          ${iconButton('zoom-out','minus','Zoom out')}
          ${iconButton('zoom-reset','target','Reset map view')}
        </div>
        <output class="map-zoom-value" aria-label="Zoom level">100%</output>
      </div>
      <div class="map-tools">${filterButtons(state, visitStops)}${button('map-retail',`${icon('target')} Zoom to shops`,'map-layer')}</div>
      <div class="map-reference"><p class="map-credit"><span class="g1-note">2026 model · Drag to orbit, pinch or scroll to zoom. </span>Illustrative routes. Follow signs on site.<span class="nm-map-zoom-note"> Zoom in for more pins.</span></p>${layoutLink('text-link')}</div>
    </div>
    <div id="map-walkthrough">${mapWalkthrough(state)}</div>
    <dialog class="map-dialog" id="map-dialog" aria-label="Expanded mall map"></dialog>
  </section>
</div>`;
}
export function updateMap(state, {results = true, visitStops = [], carNote = null} = {}) {
  if (results) {
    document.querySelector('.map-layout').toggleAttribute('data-locating',Boolean(state.selected || state.amenity || state.entrance || state.query.trim()));
    document.querySelector('#map-walkthrough').innerHTML = mapWalkthrough(state);
    document.querySelector('#map-results').innerHTML = mapResults(state, { visitStops, carNote });
    for (const control of document.querySelectorAll('.amenity[data-id]')) {
      control.setAttribute('aria-pressed',String(control.dataset.id === state.amenity));
    }
  }
  document.querySelector('#map-hud').innerHTML = onMapDetail(state);
  const routeSvg = document.querySelector('#map-route-svg');
  if (routeSvg) routeSvg.innerHTML = routeSvgContent(state, visitStops);
  for (const pin of document.querySelectorAll('.map-pin[data-id]')) {
    const access = pin.dataset.action === 'map-entrance-pin';
    const id = access ? state.entrance : state.selected;
    pin.toggleAttribute('data-start-pin',access && pin.dataset.id === state.start);
    pin.setAttribute('aria-pressed',String(pin.dataset.id === id));
    if (!access) {
      const order = state.visitMode ? visitStops.indexOf(pin.dataset.id) + 1 : 0;
      if (order) pin.dataset.visitOrder = String(order);
      else delete pin.dataset.visitOrder;
    }
  }
  for (const button of document.querySelectorAll('[data-action="map-start-pin"]')) {
    if (button.dataset.id) button.setAttribute('aria-pressed', String(button.dataset.id === state.start));
    else button.hidden = !state.start;
  }
  for (const button of document.querySelectorAll('.entrance-option[data-action="map-entrance-pin"]')) {
    button.setAttribute('aria-pressed', String(button.dataset.id === state.entrance));
  }
  const visitButton = document.querySelector('[data-action="map-visit-layer"]');
  if (visitButton) visitButton.setAttribute('aria-pressed', String(Boolean(state.visitMode)));
  const viewer = document.querySelector('.map-viewer');
  viewer.dataset.view = state.mode;
  viewer.toggleAttribute('data-route-pins',Boolean(state.start && (state.selected || state.visitMode)));
  viewer.toggleAttribute('data-visit-pins',Boolean(state.visitMode && visitStops.length));
  drawMapCamera(state);
  updateMapModel();
}
