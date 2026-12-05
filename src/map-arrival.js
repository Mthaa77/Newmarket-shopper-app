import { mall, parking } from './data.js';
import {
  arrivalGates, gateById, googleDirections, googleMapEmbed,
  googleMapLink, streetViewForGate, smartDirectionsTarget, travelModes,
} from './mall-location.js';
import { gateWalkPreview, rideshareNote } from './mall-experience.js';
import { nearestEntranceForStops, parkingForEntrance } from './map-layout.js';
import { renderArrivalPlan } from './arrival-plan.js';
import { button, icon, link, pathFor, safe } from './ui.js';

const external = (url, caption, className, attrs = '') =>
  link(safe(url), caption, className, `target="_blank" rel="noopener noreferrer" ${attrs}`);

const travelIcons = { driving: 'car', walking: 'route', transit: 'compass' };

export function renderGateStreetView(camera) {
  return `<iframe class="gmp-pano-canvas" title="Street View · ${safe(camera.title)}"
    src="${safe(camera.embed)}" width="700" height="440" allowfullscreen
    referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
}

function renderPublicPane({ mode, title, hint, embed, url, linkLabel }) {
  const name = mode === 'map' ? 'map' : 'Street View';
  return `<section class="gmp-pane gmp-${mode === 'map' ? 'map' : 'pano'}-pane" data-arrival-pane="${mode}" aria-label="${safe(title)}">
    <template>${embed}</template>
    <div class="arrival-embed-slot" aria-busy="true"></div>
    <p class="arrival-embed-status" role="status" data-loading-text="Opening ${name}…">Opening ${name}…</p>
    <div class="arrival-viewer-bar">
      <div class="arrival-viewer-caption"><strong>${safe(title)}</strong><small>${safe(hint)}</small></div>
      <div class="arrival-viewer-actions">
        <button class="arrival-viewer-control" type="button" data-arrival-reload aria-label="Reset ${name}">${icon('rotate-left')}<span>Reset</span></button>
        <button class="arrival-viewer-control" type="button" data-arrival-expand aria-label="Expand ${name}">${icon('expand')}<span>Expand</span></button>
        ${external(url, `${icon('arrow')} <span>Google Maps</span>`, 'arrival-viewer-control arrival-googling', `aria-label="${linkLabel}"`)}
      </div>
    </div>
  </section>`;
}

function renderTravelOptions(mode) {
  return `<fieldset class="map-transport">
    <legend>Travel mode</legend>
    <div class="arrival-mode-segmented">${Object.entries(travelModes).map(([id, label]) => `<label>
      <input class="visually-hidden" type="radio" name="map-travel" value="${id}"${mode === id ? ' checked' : ''}>
      ${icon(travelIcons[id])}<span>${label}</span>
    </label>`).join('')}</div>
  </fieldset>`;
}

export function insidePortalHref(gateId, visitStops = []) {
  const gate = gateById(gateId);
  const suggestion = visitStops.length ? nearestEntranceForStops(visitStops) : null;
  const preview = gateWalkPreview(gate.id, visitStops, 1);
  const firstStop = suggestion?.entrance?.id === gate.id && visitStops[0]
    ? visitStops[0]
    : preview[0]?.id || '';
  return firstStop ? pathFor('navigate', 'from', gate.id, firstStop) : pathFor('navigate', 'from', gate.id);
}

export function renderWalkPreviewList(gateId, visitStops = []) {
  const items = gateWalkPreview(gateId, visitStops, 3);
  if (!items.length) {
    return '<p class="arrival-walk-empty muted">Open the indoor layout to inspect ground-level walkways from this entrance.</p>';
  }
  return items.map(item => `
    <a class="arrival-walk-row" href="${pathFor('navigate', 'from', gateId, item.id)}">
      <span class="arrival-walk-copy">
        <strong>${safe(item.name)}</strong>
        <small>${safe(item.unitLabel)}${item.isVisitStop ? ' · In My Visit' : ''}</small>
      </span>
      <span class="arrival-walk-metric">
        <strong>~${item.minutes} min</strong>
        <small>${item.meters} m ${safe(item.direction)}</small>
      </span>
      ${icon('right')}
    </a>`).join('');
}

export function syncArrivalDeckDOM(root, gateId, { travelMode = 'driving', visitStops = [], spotLocation = null } = {}) {
  if (!root) return;
  const gate = gateById(gateId);
  const pickup = rideshareNote(gate.id);
  const insideHref = insidePortalHref(gate.id, visitStops);

  for (const pill of root.querySelectorAll('[data-action="arrival-gate"]')) {
    const match = pill.dataset.id === gate.id;
    pill.setAttribute('aria-pressed', String(match));
    pill.classList.toggle('is-active', match);
  }

  const stage = root.querySelector('#gmp-arrival-stage');
  if (stage && stage.dataset.selectedGate !== gate.id) stage.dataset.selectedGate = gate.id;
  const pickerSelection = root.querySelector('#arrival-picker-selection');
  if (pickerSelection) pickerSelection.textContent = `Entrance ${gate.label} · ${gate.road}`;

  const titleEl = root.querySelector('#map-arrival-title');
  if (titleEl) titleEl.textContent = `Entrance ${gate.label} · ${gate.road}`;

  const routeTitle = root.querySelector('#arrival-route-title');
  if (routeTitle) routeTitle.textContent = `Walk from Entrance ${gate.label}`;

  const planSelection = root.querySelector('#arrival-plan-selection');
  if (planSelection) planSelection.textContent = `Entrance ${gate.label} · ${gate.road}`;
  const planLetter = root.querySelector('.arrival-plan-selected-letter');
  if (planLetter) planLetter.textContent = gate.label;

  const hudGate = root.querySelector('#gmp-sv-gate');
  if (hudGate) hudGate.textContent = `Gate ${gate.label}`;

  const subtitleEl = root.querySelector('#gmp-subtitle-gate');
  if (subtitleEl) subtitleEl.textContent = gate.wing;

  const noteBox = root.querySelector('#arrival-gate-note');
  if (noteBox) {
    noteBox.innerHTML = `<strong>Entrance ${safe(gate.label)} · ${safe(gate.road)}</strong><span>${safe(gate.note)}</span>`;
  }

  const parkingBox = root.querySelector('#arrival-parking-note');
  if (parkingBox) parkingBox.textContent = gate.parkingBay;

  const directions = googleDirections(travelMode, smartDirectionsTarget(gate.id, spotLocation));
  const dirLink = root.querySelector('#map-direction-link');
  if (dirLink) {
    dirLink.setAttribute('href', directions);
    dirLink.innerHTML = `${icon('route')} Get directions to Entrance ${safe(gate.label)}`;
  }
  const planDirections = root.querySelector('#arrival-plan-directions');
  if (planDirections) {
    planDirections.setAttribute('href', directions);
    planDirections.setAttribute('aria-label', `Directions to Entrance ${gate.label}`);
  }

  const insideBtn = root.querySelector('#arrival-step-inside');
  if (insideBtn) {
    insideBtn.setAttribute('href', insideHref);
    insideBtn.innerHTML = `${icon('map')} Step onto Mall Map at Entrance ${safe(gate.label)}`;
  }

  const walkHeading = root.querySelector('#arrival-walk-title');
  if (walkHeading) {
    const hasVisit = visitStops.length > 0;
    walkHeading.textContent = hasVisit
      ? `Inside walk from Entrance ${gate.label} to My Visit`
      : `Closest anchors from Entrance ${gate.label}`;
  }

  const walkList = root.querySelector('#arrival-walk-list');
  if (walkList) walkList.innerHTML = renderWalkPreviewList(gate.id, visitStops);

  const rideshareMsg = root.querySelector('#arrival-rideshare-msg');
  if (rideshareMsg) rideshareMsg.textContent = pickup.message;

  const copyBtn = root.querySelector('[data-action="copy-arrival-rideshare"]');
  if (copyBtn) copyBtn.dataset.id = gate.id;

  const waBtn = root.querySelector('#arrival-rideshare-wa');
  if (waBtn) waBtn.setAttribute('href', 'https://wa.me/?text=' + encodeURIComponent(pickup.message));
}

export function mapOverview(arrival = false) {
  return `${arrival ? '' : `<header class="map-hero">
    <div class="map-hero-content">
      <h1>Find your way</h1>
      <p>Find a shop, preview the mall approach in 360°, or plan your route to Newmarket.</p>
      <div class="map-hero-actions">
        ${link(pathFor('navigate', 'arrival'), `${icon('route')} 360° Entrances &amp; Directions`, 'pill map-primary')}
        <button type="button" class="pill map-secondary" data-action="map-find">${icon('search')} Find a store</button>
      </div>
    </div>
  </header>`}
  <nav class="map-destinations" aria-label="Map sections">
    ${link(pathFor('navigate'), `${icon('map')} <span>Inside the mall</span>`, 'map-destination', arrival ? '' : 'aria-current="page"')}
    ${link(pathFor('navigate', 'arrival'), `${icon('route')} <span>360° Entrances &amp; arrival</span>`, 'map-destination', arrival ? 'aria-current="page"' : '')}
  </nav>`;
}

export function mapArrivalView(mode = 'driving', { gate = '', visitStops = [], carNote = null, view = 'entrances' } = {}) {
  const activeView = ['entrances', 'streetview', 'map', 'split'].includes(view) ? view : 'entrances';
  const smartSuggestion = visitStops.length ? nearestEntranceForStops(visitStops) : null;
  const activeGate = gateById(gate || smartSuggestion?.entrance?.id || 'a');
  const camera = streetViewForGate(activeGate.id);
  const insideHref = insidePortalHref(activeGate.id, visitStops);
  const pickup = rideshareNote(activeGate.id);
  const parkedArea = carNote ? parking.find(item => item.id === carNote.garage)?.name : '';
  const parkedGateId = carNote ? (carNote.entrance || parkingForEntrance(carNote.garage)) : '';

  return mapOverview(true) + `
  <div class="arrival-experience">
    <section class="arrival-theater" aria-labelledby="arrival-view-title">
      <header class="arrival-theater-head">
        <div>
          <p class="arrival-location">${icon('pin')} Mall at Newmarket · Alberton</p>
          <h1 id="arrival-view-title">Arrive at Newmarket</h1>
          <p>Preview all five entrances in Google Street View, then plan the walk to your first stop.</p>
        </div>
        <div class="arrival-header-actions">
          <div id="arrival-stage-switcher" class="arrival-view-switch" role="group" aria-label="Arrival map and Street View">
            ${[['entrances', 'Mall plan', 'pin'], ['streetview', 'Street View', 'compass'], ['map', 'Road map', 'map'], ['split', 'Road + 360°', 'layers']].map(([id, label, glyph]) => {
              const active = id === activeView;
              return button('arrival-stage-mode', `${icon(glyph)} ${label}`, `arrival-switch-btn${active ? ' is-active' : ''}`,
                `data-mode="${id}" aria-pressed="${active}" aria-controls="gmp-arrival-stage"`);
            }).join('')}
          </div>
        </div>
      </header>

      <section class="arrival-entrance-picker" aria-label="Entrance picker">
        <div class="arrival-picker-head">
          <h2>Choose an entrance</h2>
          <p id="arrival-picker-selection">Entrance ${safe(activeGate.label)} · ${safe(activeGate.road)}</p>
        </div>
        <div class="arrival-gate-strip" role="group" aria-label="Choose a Street View entrance">
          ${arrivalGates.map(item => {
            const isActive = item.id === activeGate.id;
            return button('arrival-gate',
              `<span class="arrival-gate-letter">${safe(item.label)}</span>
               <span class="arrival-gate-copy"><strong>${safe(item.road)}</strong><small>${safe(item.curbsideTag)}</small></span>`,
              `arrival-gate-pill${isActive ? ' is-active' : ''}`,
              `data-id="${safe(item.id)}" aria-label="Entrance ${safe(item.label)} · ${safe(item.road)}" aria-pressed="${isActive}" aria-controls="gmp-arrival-stage"`);
          }).join('')}
        </div>
      </section>

      <div class="arrival-theater-grid">
        <div id="gmp-arrival-stage" class="gmp-arrival-stage" tabindex="-1" data-selected-gate="${safe(activeGate.id)}" data-view-mode="${activeView}">
          ${renderArrivalPlan(activeGate, mode)}
          <div id="gmp-public-views" class="gmp-split">
            ${renderPublicPane({
              mode: 'map',
              title: 'Mall at Newmarket',
              hint: 'Pan and zoom to see roads around the mall.',
              url: googleMapLink,
              linkLabel: 'Open the mall location in Google Maps',
              embed: `<iframe class="gmp-map-canvas" title="Google Maps location of Mall at Newmarket in Alberton"
                src="${safe(googleMapEmbed)}" width="700" height="440" allowfullscreen
                referrerpolicy="strict-origin-when-cross-origin"></iframe>`,
            })}
            ${renderPublicPane({
              mode: 'streetview',
              title: camera.title,
              hint: `Drag to look around · Captured ${camera.captured}`,
              url: camera.link,
              linkLabel: 'Open Street View in Google Maps',
              embed: renderGateStreetView(camera),
            })}
          </div>
          <div id="gmp-live-views" hidden></div>
        </div>
        <section id="arrival-gate-planner" class="arrival-gate-dock" aria-label="Entrance directions">
          <h2 class="arrival-planner-title">Plan your arrival</h2>
          ${smartSuggestion ? `<p class="arrival-suggestion">My Visit suggests Entrance ${safe(smartSuggestion.entrance.label)}</p>` : ''}
          <div id="arrival-route-selection" class="arrival-dock-head" aria-live="polite" aria-atomic="true">
            <h3 id="map-arrival-title">Entrance ${safe(activeGate.label)} · ${safe(activeGate.road)}</h3>
            <p id="gmp-subtitle-gate" class="arrival-dock-subtitle">${safe(activeGate.wing)}</p>
          </div>
          ${renderTravelOptions(mode)}
          ${external(googleDirections(mode, smartDirectionsTarget(activeGate.id)), `${icon('route')} Get directions to Entrance ${safe(activeGate.label)}`, 'pill primary arrival-direction', 'id="map-direction-link"')}
          <p class="map-arrival-note">Follow the mall’s entrance signs on arrival.</p>
        </section>
      </div>
      <dialog class="arrival-viewer-dialog" aria-labelledby="arrival-dialog-title">
        <div class="arrival-dialog-head">
          <h2 id="arrival-dialog-title"></h2>
          <form method="dialog"><button type="submit" class="arrival-viewer-control" aria-label="Close expanded viewer">${icon('close')} Close</button></form>
        </div>
        <div class="arrival-dialog-body"></div>
      </dialog>
    </section>

    <div class="arrival-command-deck">
      <section class="arrival-deck-card" aria-label="Indoor map and walk preview">
        <div class="arrival-deck-header">
          <p class="eyebrow">Inside the mall</p>
          <h3 id="arrival-route-title">Walk from Entrance ${safe(activeGate.label)}</h3>
        </div>
        ${link(insideHref, `${icon('map')} Step onto Mall Map at Entrance ${safe(activeGate.label)}`, 'pill arrival-indoor-link', 'id="arrival-step-inside"')}
        <div class="arrival-deck-divider">
          <h4 id="arrival-walk-title">${visitStops.length ? `Inside walk from Entrance ${safe(activeGate.label)} to My Visit` : `Closest anchors from Entrance ${safe(activeGate.label)}`}</h4>
          <div id="arrival-walk-list" class="arrival-walk-list">
            ${renderWalkPreviewList(activeGate.id, visitStops)}
          </div>
        </div>
      </section>

      <section class="arrival-deck-card" aria-label="Curbside drop-off, parking and e-hailing">
        <div class="arrival-deck-header">
          <p class="eyebrow">Drop-off, parking &amp; pickup</p>
          <h3>Curbside &amp; bay guide</h3>
        </div>
        <div id="arrival-gate-note" class="arrival-gate-note">
          <strong>Entrance ${safe(activeGate.label)} · ${safe(activeGate.road)}</strong>
          <span>${safe(activeGate.note)}</span>
        </div>

        <div class="arrival-deck-divider arrival-info-block">
          <strong>Surface parking &amp; bays</strong>
          <p id="arrival-parking-note" class="muted">${safe(activeGate.parkingBay)}</p>
          ${carNote ? `<p class="arrival-saved-car">
            <strong>Your saved bay:</strong> ${safe(parkedArea || 'Surface parking')} · ${safe(carNote.bay)}
            ${parkedGateId && ['a', 'b', 'c', 'd', 'e'].includes(parkedGateId) ? link(pathFor('navigate', 'arrival', parkedGateId, 'streetview'), `Preview Gate ${parkedGateId.toUpperCase()}`, 'text-link') : ''}
          </p>` : ''}
        </div>

        <div class="arrival-deck-divider arrival-info-block">
          <strong>Uber, Bolt &amp; lift pickup</strong>
          <p id="arrival-rideshare-msg" class="muted">${safe(pickup.message)}</p>
          <div class="arrival-rideshare-actions">
            ${button('copy-arrival-rideshare', `${icon('check')} Copy pickup point`, 'pill small', `data-id="${safe(activeGate.id)}"`)}
            ${external('https://wa.me/?text=' + encodeURIComponent(pickup.message), 'Send on WhatsApp', 'pill small', 'id="arrival-rideshare-wa"')}
          </div>
        </div>

        <div class="map-arrival-quick">
          ${link(pathFor('commute'), `${icon('car')} All loading bays &amp; Find My Car`, 'map-quick')}
          ${link(pathFor('service', 'accessibility'), `${icon('access')} Step-free &amp; family access`, 'map-quick')}
          ${link('tel:' + mall.tel, `${icon('phone')} Call reception (${safe(mall.phone)})`, 'map-quick')}
        </div>
      </section>
    </div>
  </div>`;
}
