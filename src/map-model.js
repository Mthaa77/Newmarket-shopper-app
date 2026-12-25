import { findPlace, places } from './data.js';
import { DECALS, MAKRO } from '../public/maps/g1-landmarks.js';
import { siteUnit } from './site-units.js';
import { gateRoute, routeBetween, WALK_NODES } from '../public/maps/g1-walks.js';
import { entrancePins, nearestEntranceForStops, shopPins } from './map-layout.js';
import { reduceMotion, preferences } from './settings.js';

export const modelPath = '/public/maps/mall-newmarket-3d.html';
const normalizeName = name => name.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'')
  .replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const unitKey = value => (value === 'Bay Wash' ? 'BW' : value).replaceAll('–','-').toUpperCase();

// The supplied G1 model was built from the unit footprints on the 2026
// site plan. Use that crosswalk (including co-located shops), never a fuzzy
// name match or scaled coordinates from the older 2D image.
export function matchesStore(entry, place) {
  if (!place || place.mapUnitChanged) return false;
  if (entry.kind==='dining') return normalizeName(entry.name)===normalizeName(place.referenceName || place.name);
  if (entry.kind==='site') return place.id==='makro' && entry.name.toLowerCase()==='makro';
  const unit = siteUnit(place);
  return entry.kind==='store' && Boolean(unit?.[0]) && unitKey(unit[0])===unitKey(entry.unit);
}

export function modelPoint(place) {
  const unit = siteUnit(place);
  if (unit) return [(unit[1]-936.5)*1.4+750, (unit[2]-270)*1.4+500];
  if (!place || place.mapUnitChanged) return null;
  if (place.id==='makro') {
    return [0,1].map(axis=>MAKRO.shape.reduce((sum,p)=>sum+p[axis],0)/MAKRO.shape.length);
  }
  return DECALS.find(d=>matchesStore({kind:'dining',name:d.name},place))?.at ?? null;
}

export function canLocate(place) {
  if (!place) return false;
  return Boolean(shopPins[place.id]) ||
    (preferences.mapMode==='3d' && globalThis.navigator?.onLine!==false && Boolean(modelPoint(place)));
}

export function modelRoute(startId,targetId) {
  const place = findPlace(targetId);
  return siteUnit(place) ? gateRoute(startId?.toUpperCase(),modelPoint(place)) : null;
}

export function modelEntrance(place) {
  const target = modelPoint(place);
  if (!siteUnit(place)) return null;
  return entrancePins.map(gate=>({gate,route:gateRoute(gate.label,target)}))
    .filter(item=>item.route).sort((a,b)=>a.route.meters-b.route.meters)[0]?.gate;
}

// Keep a saved 2D preference. Otherwise favour G1 unless the original
// artwork can show more stops. Never join coordinates from the two plans.
export function visitView(ids, preferred = preferences.mapMode) {
  if (preferred === '2d' || globalThis.navigator?.onLine === false || !ids.length) return '2d';
  const onPlan = ids.filter(id=>shopPins[id]).length;
  const inModel = ids.filter(id=>modelPoint(findPlace(id))).length;
  return inModel && inModel >= onPlan ? '3d' : '2d';
}

export function visitEntrance(ids, mode) {
  if (!ids.length) return '';
  if (mode==='3d') {
    return ids.every(id=>siteUnit(findPlace(id))) ? modelEntrance(findPlace(ids[0]))?.id || '' : '';
  }
  return ids.every(id=>shopPins[id]) ? nearestEntranceForStops(ids)?.entrance.id || '' : '';
}

export function modelVisit(start, stops) {
  const pins = stops.flatMap((id,i)=>{
    const place=findPlace(id), point=modelPoint(place);
    return point ? [{id,number:i+1,name:place.name,point}] : [];
  });
  if (!pins.length) return null;
  const gate=entrancePins.find(pin=>pin.id===start)?.label || '';
  const points=[];
  // The supplied paths do not establish crossings to outlying properties.
  if (stops.length===pins.length && stops.every(id=>siteUnit(findPlace(id)))) {
    const nodes=pins.map(pin=>pin.point);
    if (gate) nodes.unshift(WALK_NODES['e'+gate]);
    for(let i=1;i<nodes.length;i++) {
      const segment=routeBetween(nodes[i-1],nodes[i]);
      if (!segment.length) { points.length=0; break; }
      points.push(...segment.slice(points.length?1:0));
    }
  }
  return {pins, points, gate};
}

let activeModel;

export function connectMapModel(state, onSelection, onUnavailable, onGateChanged, getVisit) {
  const host = document.querySelector('#map-model');
  let entries = [];
  let frame;
  let sent;
  let timeout;
  const message = host.querySelector('.map-model-message');

  function disposeFrame() {
    clearTimeout(timeout);
    frame?.remove();
    frame = undefined;
    entries = [];
    sent = undefined;
    host.dataset.match = 'false';
  }

  function fail() {
    if (!frame || state.mode !== '3d') return;
    onUnavailable();
  }

  function sendSelection() {
    if (!entries.length) return;
    const visit = getVisit();
    if (visit) {
      const key = JSON.stringify(visit);
      if (key === sent) return;
      sent = key;
      host.dataset.match = 'true';
      message.hidden = true;
      frame.contentWindow.postMessage({type:'newmarket-map-visit',visit},location.origin);
      return;
    }
    const target = state.entrance
      ? entries.find(entry => entry.entrance.toLowerCase() === state.entrance)
      : state.selected && entries.find(entry => matchesStore(entry,findPlace(state.selected)));
    const route = state.selected && modelRoute(state.start,state.selected);
    const routeStart = route ? state.start.toUpperCase() : undefined;
    const place = findPlace(state.selected);
    // Shared units (for example Checkers and Medirite) use one footprint
    // but the shopper must see the particular listing they searched for.
    const key = JSON.stringify([target || null,routeStart,state.selected]);
    if (key === sent) return;
    sent = key;
    host.dataset.match = String(Boolean(target));
    frame?.contentWindow?.postMessage(target
      ? {type:'newmarket-map-focus',...target,displayName:place?.name,routeStart,route}
      : {type:'newmarket-map-clear'},location.origin);
    message.hidden = Boolean(target) || !place;
    if (place && !target) {
      message.textContent = Object.hasOwn(shopPins,place.id)
        ? 'This store has a marker on the Original 2D plan.'
        : 'Use the store’s listed unit, the published mall plan or mall reception for this location.';
    }
  }

  const listen = new AbortController();
  window.addEventListener('message',event => {
    if (!frame || event.source !== frame.contentWindow || event.origin !== location.origin) return;
    const data = event.data;
    if (data?.type==='newmarket-map-expand') {
      document.querySelector('[data-action="map-expand"]')?.click();
    } else if (data?.type === 'newmarket-map-unavailable') {
      fail();
    } else if (data?.type === 'newmarket-map-ready' && Array.isArray(data.entries)) {
      // Moving the viewer into a dialog reloads the frame on older browsers.
      sent = undefined;
      entries = data.entries.filter(entry => ['name','unit','kind','entrance'].every(field => typeof entry?.[field] === 'string'));
      clearTimeout(timeout);
      frame.classList.add('is-ready');
      sendSelection();
    } else if (data?.type === 'newmarket-map-start' && data.entry && state.selected) {
      // Only accept entrance changes for the store we are currently displaying.
      const store = findPlace(state.selected);
      if (!entries.some(item => item.name === data.entry.name && item.kind === data.entry.kind &&
          item.unit === data.entry.unit && matchesStore(item,store))) return;
      const gate = entrancePins.find(pin => pin.label === data.gate);
      if (!gate && data.gate !== '') return;
      onGateChanged(gate?.id || '');
    } else if (data?.type === 'newmarket-map-visit-stop') {
      const pin = getVisit()?.pins.find(pin=>pin.id===data.id);
      if (pin) onSelection(null,findPlace(pin.id));
    } else if (data?.type === 'newmarket-map-dismiss') {
      if (state.selected || state.entrance) onSelection(null,null);
    } else if (data?.type === 'newmarket-map-selection') {
      const entry = entries.find(item => item.name === data.entry?.name && item.kind === data.entry?.kind &&
        item.unit === data.entry?.unit && item.entrance === data.entry?.entrance);
      if (!entry) return;
      const entrance = entrancePins.find(pin => pin.label === entry.entrance);
      const stores = places.filter(place => matchesStore(entry,place));
      const place = stores.length===1 ? stores[0] :
        stores.find(p=>normalizeName(p.referenceName || p.name)===normalizeName(entry.name));
      if (!entrance && !place) {
        // A landmark can have its own G1 card without a directory listing.
        // Clear a previous shop in the parent without closing that card.
        if (state.selected || state.entrance) {
          sent = JSON.stringify(getVisit() || [null,null,'']);
          host.dataset.match = 'false';
          message.hidden = true;
          onSelection(null,null);
        }
        return;
      }
      sent = place && (state.start || place.name!==entry.name) ? undefined :
        JSON.stringify([entry,undefined,place?.id || '']);
      host.dataset.match = 'true';
      message.hidden = true;
      onSelection(entrance,place);
    }
  },{signal:listen.signal});

  activeModel = {
    sync() {
      const is3D = state.mode === '3d';
      host.hidden = !is3D;
      if (!is3D) {
        disposeFrame();
        return;
      }
      if (!frame) {
        message.textContent = 'Loading the 3D map…';
        message.hidden = false;
        frame = document.createElement('iframe');
        frame.title = 'Interactive 3D model of Mall at Newmarket';
        const src = new URL(modelPath,location.href);
        src.searchParams.set('motion',reduceMotion() ? 'reduced' : 'full');
        src.searchParams.set('theme',document.documentElement.dataset.appearance || preferences.appearance);
        frame.src = src.href;
        host.prepend(frame);
        timeout = setTimeout(fail,20000);
      }
      if (entries.length) sendSelection();
    },
    close() {
      listen.abort();
      disposeFrame();
      activeModel = undefined;
    },
  };
  activeModel.sync();
  return activeModel.close;
}

export function updateMapModel() {
  activeModel?.sync();
}
