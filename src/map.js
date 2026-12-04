import { amenities, findMatches, findPlace, mall, placeLocation, places } from './data.js';
import { button, empty, icon, iconButton, link, pathFor, placeHref, safe, searchInput } from './ui.js';
import { mallImage } from './media.js';
import { modelPath, updateMapModel } from './map-model.js';
import { entrancePins, featuredPins, planPoint, shopPins } from './map-layout.js';
import { drawMapCamera, focusMapPoint, resetMapCamera } from './map-camera.js';
import { wayfindingPoint } from './wayfinding-points.js';
import { mapOverview } from './map-arrival.js';
import { googleDirections } from './mall-location.js';

export function initialMap(mode,id,view = '3d',target = '') {
  const amenity = mode === 'amenity' && amenities.some(item => item.id === id) ? id : '';
  const start = mode === 'from' ? wayfindingPoint(id)?.id || '' : '';
  const selected = findPlace(mode === 'place' ? id : start ? target : '')?.id ?? '';
  const entrance = selected ? '' : start;
  const state = {mode:view,layer:amenity === 'parking' || entrance ? 'access' : 'shops',amenity,selected,entrance,start,query:''};
  resetMapCamera(state);
  if (entrance) focusMapPoint(state,wayfindingPoint(entrance).point);
  if (!start && Object.hasOwn(shopPins,selected)) focusMapPoint(state,shopPins[selected]);
  return state;
}
export const listedMarkers = state => findMatches(places,state.query);
const external = (path,content,className) => link(path,content,className,'target="_blank" rel="noopener noreferrer"');
const layoutLink = (className = 'pill primary') => external(mall.map,`Open current mall PDF ${icon('arrow')}`,className);

function mapPin(action,id,label,accessibleName,point,featured = true) {
  const [x,y] = planPoint(point);
  const attrs = `data-id="${id}" aria-label="${safe(accessibleName)}" title="${safe(accessibleName)}" aria-pressed="false"`;
  return `<div class="map-pin-position${featured ? '' : ' map-pin-detail'}" style="left:${x};top:${y};--pin-depth:${point[2]}px">${button(action,label,'map-pin',attrs)}</div>`;
}
function mapGraphic() {
  const retail = Object.entries(shopPins).map(([id,point]) => {
    const place = findPlace(id);
    return mapPin('map-shop-pin',id,safe(place.unit || '•'),`${place.name}, ${placeLocation(place)}`,point,featuredPins.has(id));
  }).join('');
  const access = entrancePins.map(pin => mapPin('map-entrance-pin',pin.id,pin.label,`Entrance ${pin.label}, ${pin.name}`,pin.point)).join('');
  return `<div class="map-board">
    ${mallImage('layout',{eager:true})}
    <div class="map-pins map-shop-pins" aria-label="Shop markers">${retail}</div>
    <div class="map-pins map-access-pins" aria-label="Entrance markers">${access}</div>
  </div>`;
}
function amenityResult(amenity) {
  const actions = {
    contact:link(pathFor('service','guest-services'),'Contact reception','pill primary'),
    layout:layoutLink(),
    commute:link(pathFor('commute'),'View arrival guide','pill primary'),
    banking:link(pathFor('directory','services','Banking & ATMs'),'View banks & ATMs','pill primary'),
  };
  return `<div class="locator-selected"><h2>${amenity.name}</h2><p>${amenity.description}</p>${actions[amenity.action]}</div>`;
}
export function mapResults(state) {
  const entrance = entrancePins.find(item => item.id === state.entrance);
  if (entrance) return `<div class="locator-selected"><p class="eyebrow">${state.start === entrance.id ? 'Starting point · ' : ''}Entrance ${entrance.label}</p><h2>${entrance.name}</h2><p>${entrance.detail}</p>${link(pathFor('commute'),'Directions & parking','pill primary')}</div>`;
  const amenity = amenities.find(item => item.id === state.amenity);
  if (amenity) return amenityResult(amenity);
  const selected = findPlace(state.selected);
  if (selected) {
    const start = wayfindingPoint(state.start);
    const pinned = Object.hasOwn(shopPins,selected.id);
    if (selected.destination) {
      return `<div class="locator-selected"><h2>${safe(selected.name)}</h2><p>${safe(placeLocation(selected))}</p>
        <div class="detail-actions">${external(googleDirections('driving', selected.destination), 'Get directions', 'pill primary')}${link(placeHref(selected),'Store details','pill')}</div>
        ${button('reset-map-filter','Search another store','text-link')}</div>`;
    }
    return `<div class="locator-selected">${start ? `<p class="eyebrow">From ${safe(start.title)}</p>` : ''}<h2>${safe(selected.name)}</h2><p>${safe(placeLocation(selected))}</p>
      <p class="muted">${pinned ? 'A matching unit is marked on the Original 2D plan.' : 'Check the current mall PDF or ask reception for the shop location.'}</p>
      <div class="detail-actions">${state.mode === '3d' ? button('map-model-jump',`See on 3D map ${icon('target')}`,'pill primary map-model-jump') : pinned ? button('marker',`Centre on map ${icon('target')}`,'pill primary',`data-id="${selected.id}"`) : layoutLink()}${link(placeHref(selected),'Store details','pill')}</div>
      ${button('reset-map-filter','Search another store','text-link')}</div>`;
  }
  const items = listedMarkers(state);
  const shown = state.query.trim() ? items : items.filter(place => featuredPins.has(place.id)).slice(0,5);
  if (!shown.length) return empty('No matching shops','Try another name or shop number.');
  return `${state.query ? `<p class="result-count">${items.length} matching ${items.length === 1 ? 'listing' : 'listings'}</p>` : '<p class="result-count">Popular stores</p>'}
    <div class="map-list">${shown.map(item => button('marker',`<span class="row-icon">${icon('pin')}</span><span>${safe(item.name)}<small>${safe(placeLocation(item))}</small></span>${icon('right')}`,'locator-row',`data-id="${item.id}"`)).join('')}</div>`;
}
function onMapDetail(state) {
  const entrance = state.layer === 'access' && entrancePins.find(item => item.id === state.entrance);
  if (entrance) return `<div class="map-active-pin"><span>${icon('pin')}</span><div><strong>${entrance.name}</strong><small>Entrance ${entrance.label}</small></div>${link(pathFor('commute'),icon('right'),'map-hud-link','aria-label="Directions & parking"')}</div>`;
  const place = state.layer === 'shops' && findPlace(state.selected);
  if (!place || !Object.hasOwn(shopPins,place.id)) return '';
  return `<div class="map-active-pin"><span>${icon('pin')}</span><div><strong>${safe(place.name)}</strong><small>${safe(placeLocation(place))}</small></div>${link(placeHref(place),icon('right'),'map-hud-link','aria-label="Store details"')}</div>`;
}
function modeButtons() {
  return `<div class="map-modes" role="group" aria-label="Map view">${button('map-mode',`${icon('layers')} 3D view`,'map-toggle','data-mode-choice="3d"')}${button('map-mode',`${icon('map')} Original 2D`,'map-toggle','data-mode-choice="2d"')}</div>`;
}
function filterButtons() {
  return `<div class="map-layers" role="group" aria-label="Map markers">${[['shops','Shops'],['access','Entrances'],['none','Hide markers']].map(([key,label]) => button('map-layer',label,'map-layer',`data-layer-choice="${key}"`)).join('')}</div>`;
}
export function mapView(state) {
  return mapOverview() + `<div class="map-layout">
    <section class="map-sheet" aria-label="Store locator"><h2>Find a shop or facility</h2>
      ${searchInput('map-search','Search by store or shop number',state.query)}
      <details class="entrance-picker"><summary>Find an entrance</summary><div class="entrance-options">${entrancePins.map(pin => button('map-entrance-pin',`<b>${pin.label}</b> ${pin.name}`,'entrance-option',`data-id="${pin.id}"`)).join('')}</div></details>
      <div class="amenity-grid">${amenities.map(item => button('amenity',`${icon(item.icon)}<span>${item.name}</span>`,'amenity',`data-id="${item.id}" aria-pressed="${item.id === state.amenity}"`)).join('')}</div>
      <div id="map-results" aria-live="polite">${mapResults(state)}</div>
    </section>
    <section class="map-column" aria-label="Interactive mall layout">
      <header class="map-interior-heading"><h2>Mall layout</h2><p>Explore the 3D model or switch to the published 2D plan.</p></header>
    <div class="map-viewer">
      <div class="map-toolbar">
        ${modeButtons()}<div class="map-toolbar-actions">
          ${external(modelPath,'Open 3D in a new tab '+icon('expand'),'map-model-external pill')}
          ${iconButton('map-expand','expand','Expand map','aria-expanded="false"')}
        </div>
      </div>
      <div id="map-model" class="map-model" hidden><p class="map-model-message" role="status"></p></div>
      <p id="map-help" class="visually-hidden">Drag or use the arrow keys to pan the original plan. Pinch or use the zoom buttons to zoom. Press zero to reset.</p>
      <div class="map-frame">
        <div id="map-canvas" class="map-canvas" tabindex="0" role="region" aria-label="Mall layout viewer" aria-describedby="map-help">${mapGraphic()}</div>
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
      <div class="map-tools">${filterButtons()}${button('map-retail',`${icon('target')} Zoom to shops`,'map-layer')}</div>
      <div class="map-reference"><p class="map-credit">Reference artwork includes historic labels. 3D heights and walking routes are approximate. Confirm current access and units with the published layout or reception.</p>${layoutLink('text-link')}</div>
    </div>
    <dialog class="map-dialog" id="map-dialog" aria-label="Expanded mall map"></dialog>
  </section>
</div>`;
}
export function updateMap(state, {results = true} = {}) {
  if (results) {
    document.querySelector('#map-results').innerHTML = mapResults(state);
    for (const control of document.querySelectorAll('.amenity[data-id]')) {
      control.setAttribute('aria-pressed',String(control.dataset.id === state.amenity));
    }
  }
  document.querySelector('#map-hud').innerHTML = onMapDetail(state);
  for (const pin of document.querySelectorAll('.map-pin[data-id]')) {
    const access = pin.dataset.action === 'map-entrance-pin';
    const id = access ? state.entrance : state.selected;
    pin.toggleAttribute('data-start-pin',access && pin.dataset.id === state.start);
    pin.setAttribute('aria-pressed',String(pin.dataset.id === id));
  }
  const viewer = document.querySelector('.map-viewer');
  viewer.dataset.view = state.mode;
  viewer.toggleAttribute('data-route-pins',Boolean(state.start && state.selected));
  drawMapCamera(state);
  updateMapModel();
}
