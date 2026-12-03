import { findPlace, places } from './data.js';
import { entrancePins, shopPins } from './map-layout.js';
import { reduceMotion } from './settings.js';

export const modelPath = '/public/maps/mall-newmarket-3d.html';
const normalizeName = name => name.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'')
  .replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const normalizeUnit = value => String(value ?? '').toUpperCase().replace(/^0+(?=\d)/,'');
const aliases = {
  'virgin-active':['virgin active gym'],
  'dis-chem':['dis chem pharmacy'],
};

function matchesStore(entry, place) {
  if (!place || place.mapUnitChanged) return false;
  if (!['store','dining'].includes(entry.kind)) return false;
  const name = normalizeName(entry.name);
  if (entry.kind === 'dining') return name === normalizeName(place.referenceName || place.name);
  if (normalizeUnit(entry.unit) !== normalizeUnit(place.unit)) return false;
  return [normalizeName(place.referenceName || place.name), ...(aliases[place.id] ?? [])].includes(name) ||
    /^store \d+[a-z]?$/.test(name);
}

let activeModel;

export function connectMapModel(state, onSelection, onUnavailable) {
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
    const target = state.entrance
      ? entries.find(entry => entry.entrance.toLowerCase() === state.entrance)
      : state.selected && entries.find(entry => matchesStore(entry,findPlace(state.selected)));
    const routeStart = state.selected ? entrancePins.find(pin => pin.id === state.start)?.label : undefined;
    const key = JSON.stringify([target || null,routeStart]);
    if (key === sent) return;
    sent = key;
    host.dataset.match = String(Boolean(target));
    frame?.contentWindow?.postMessage(target
      ? {type:'newmarket-map-focus',...target,routeStart}
      : {type:'newmarket-map-clear'},location.origin);
    const place = findPlace(state.selected);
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
    if (data?.type === 'newmarket-map-unavailable') {
      fail();
    } else if (data?.type === 'newmarket-map-ready' && Array.isArray(data.entries)) {
      entries = data.entries.filter(entry => ['name','unit','kind','entrance'].every(field => typeof entry?.[field] === 'string'));
      clearTimeout(timeout);
      frame.classList.add('is-ready');
      sendSelection();
    } else if (data?.type === 'newmarket-map-selection') {
      const entry = entries.find(item => item.name === data.entry?.name && item.kind === data.entry?.kind &&
        item.unit === data.entry?.unit && item.entrance === data.entry?.entrance);
      if (!entry) return;
      const entrance = entrancePins.find(pin => pin.label === entry.entrance);
      const stores = places.filter(place => matchesStore(entry,place));
      const place = stores.length === 1 ? stores[0] : null;
      if (!entrance && !place) return;
      sent = state.start && place ? undefined : JSON.stringify([entry,undefined]);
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
        message.textContent = 'Loading the interactive 3D model…';
        message.hidden = false;
        frame = document.createElement('iframe');
        frame.title = 'Interactive 3D model of Mall at Newmarket';
        frame.src = reduceMotion() ? modelPath + '?motion=reduced' : modelPath;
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
