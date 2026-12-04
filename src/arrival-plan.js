import { findPlace, mall } from './data.js';
import { arrivalGates, googleDirections, smartDirectionsTarget } from './mall-location.js';
import { button, icon, iconButton, link, placeHref, safe } from './ui.js';

// Marker centres on the map portion of the supplied Moolman Group layout.
// These are artwork pixels, independent of Google Maps and GPS coordinates.
const plan = {
  image: '/public/media/newmarket-entrance-plan.webp',
  width: 1900,
  height: 660,
  entrances: {
    a: [1566, 304], b: [394, 313], c: [625, 202], d: [1756, 328], e: [1234, 56],
  },
  landmarks: {
    'checkers-hyper': [815, 234],
    'food-lovers-market': [1017, 207],
    'builders-warehouse': [1254, 219],
    'virgin-active': [1456, 256],
  },
};

function pointStyle([x, y]) {
  return `left:${(x / plan.width * 100).toFixed(3)}%;top:${(y / plan.height * 100).toFixed(3)}%`;
}

export function renderArrivalPlan(gate, travelMode) {
  const entranceMarkers = arrivalGates.map(item => button(
    'arrival-gate', item.label, 'arrival-plan-pin',
    `data-id="${safe(item.id)}" style="${pointStyle(plan.entrances[item.id])}" aria-label="Pin Entrance ${safe(item.label)} · ${safe(item.road)}" aria-pressed="${item.id === gate.id}" title="Entrance ${safe(item.label)} · ${safe(item.road)}"`,
  )).join('');
  const landmarks = Object.entries(plan.landmarks).flatMap(([id, position]) => {
    const place = findPlace(id);
    return place && !place.mapUnitChanged ? [{ place, position }] : [];
  });
  const landmarkMarkers = landmarks.map(({ place, position }) => link(
    placeHref(place), icon('pin'), 'arrival-plan-landmark',
    `style="${pointStyle(position)}" aria-label="Store details for ${safe(place.name)}" title="${safe(place.name)}"`,
  )).join('');

  return `<section class="arrival-plan" aria-label="Interactive Newmarket entrance map">
    <div class="arrival-plan-toolbar">
      <div>
        <h2>Entrance map</h2>
        <p>Tap a pin to centre it and see directions.</p>
      </div>
      <div class="arrival-plan-tools" role="group" aria-label="Entrance map controls">
        ${button('arrival-plan-control', `${icon('layers')} Landmarks`, 'arrival-plan-control', 'data-plan-action="landmarks" aria-pressed="false" aria-controls="arrival-map-landmarks arrival-map-landmark-links"')}
        ${iconButton('arrival-plan-control', 'minus', 'Zoom out of entrance map', 'data-plan-action="out" title="Zoom out" disabled')}
        ${iconButton('arrival-plan-control', 'plus', 'Zoom in on entrance map', 'data-plan-action="in" title="Zoom in"')}
        ${iconButton('arrival-plan-control', 'target', 'Fit all entrance pins', 'data-plan-action="fit" title="Fit all entrances" disabled')}
      </div>
    </div>
    <div class="arrival-plan-viewport" tabindex="0" role="region" aria-label="Entrance plan. Use arrow keys to pan after zooming.">
      <div class="arrival-plan-board">
        <img src="${plan.image}" width="${plan.width}" height="${plan.height}" alt="Published Newmarket site plan showing the roads, retail buildings and surface parking" decoding="async">
        <div id="arrival-map-landmarks" hidden>${landmarkMarkers}</div>
        ${entranceMarkers}
      </div>
    </div>
    <nav id="arrival-map-landmark-links" class="arrival-landmark-links" aria-label="Landmark stores" hidden>
      ${landmarks.map(({ place }) => link(placeHref(place), safe(place.name), 'arrival-landmark-link')).join('')}
    </nav>
    <div class="arrival-plan-caption">
      <div class="arrival-plan-current">
        <span class="arrival-plan-selected-letter" aria-hidden="true">${safe(gate.label)}</span>
        <div>
          <strong id="arrival-plan-selection">Entrance ${safe(gate.label)} · ${safe(gate.road)}</strong>
          <small>Approach shown on the mall’s published plan</small>
        </div>
      </div>
      <div class="arrival-plan-links">
        ${link(safe(mall.map), 'Published layout ' + icon('arrow'), 'arrival-plan-source text-link', 'target="_blank" rel="noopener noreferrer"')}
        ${link(safe(googleDirections(travelMode, smartDirectionsTarget(gate.id))), `${icon('route')} Directions`, 'pill arrival-plan-directions',
            `id="arrival-plan-directions" aria-label="Directions to Entrance ${safe(gate.label)}" target="_blank" rel="noopener noreferrer"`)}
      </div>
    </div>
  </section>`;
}

export function connectArrivalPlan(root) {
  const map = root.querySelector('.arrival-plan');
  const viewport = map.querySelector('.arrival-plan-viewport');
  const board = map.querySelector('.arrival-plan-board');
  const landmarks = map.querySelector('#arrival-map-landmarks');
  const landmarkLinks = map.querySelector('#arrival-map-landmark-links');
  const controls = new Map([...map.querySelectorAll('[data-plan-action]')].map(control => [control.dataset.planAction, control]));
  const maxZoom = 3;
  let zoom = 1;

  function setZoom(value) {
    zoom = Math.max(1, Math.min(value, maxZoom));
    board.style.setProperty('--arrival-plan-zoom', String(zoom));
    controls.get('out').disabled = zoom === 1;
    controls.get('in').disabled = zoom === maxZoom;
    controls.get('fit').disabled = zoom === 1;
  }

  function centre(x, y) {
    const box = board.getBoundingClientRect();
    const view = viewport.getBoundingClientRect();
    viewport.scrollTo({
      left: viewport.scrollLeft + box.left + box.width * x - view.left - viewport.clientWidth / 2,
      top: viewport.scrollTop + box.top + box.height * y - view.top - viewport.clientHeight / 2,
      behavior: 'instant',
    });
  }

  function useControl(action) {
    if (action === 'landmarks') {
      landmarks.hidden = !landmarks.hidden;
      landmarkLinks.hidden = landmarks.hidden;
      controls.get(action).setAttribute('aria-pressed', String(!landmarks.hidden));
      return;
    }
    if (action === 'fit') {
      setZoom(1);
      viewport.scrollTo({ left: 0, top: 0, behavior: 'instant' });
      return;
    }
    const box = board.getBoundingClientRect();
    const view = viewport.getBoundingClientRect();
    const x = (view.left + viewport.clientWidth / 2 - box.left) / box.width;
    const y = (view.top + viewport.clientHeight / 2 - box.top) / box.height;
    setZoom(zoom + (action === 'in' ? .5 : -.5));
    centre(x, y);
  }

  for (const [action, control] of controls) control.addEventListener('click', () => useControl(action));

  return {
    focusGate(id, { reveal = false } = {}) {
      const point = plan.entrances[id];
      if (!point) return;
      setZoom(Math.max(zoom, viewport.clientWidth < 480 ? 2 : 1.5));
      if (reveal) {
        const { top, bottom } = map.getBoundingClientRect();
        if (top < 80 || bottom > window.innerHeight) map.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
      centre(point[0] / plan.width, point[1] / plan.height);
    },
  };
}
