import { mall, parking } from './data.js';
import {
  arrivalGates, gateById, googleEntranceDirections, googleEntranceEmbed, streetViewForGate, travelModes,
} from './mall-location.js';
import { gateWalkPreview, rideshareNote } from './mall-experience.js';
import { nearestEntranceForStops, parkingForEntrance, shopPins } from './map-layout.js';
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

function renderPublicPane({ mode, title, hint, embed, pickup }) {
  const name = mode === 'map' ? 'map' : 'Street View';
  const gateLabel = pickup.entrance.label;
  return `<section class="gmp-pane gmp-${mode === 'map' ? 'map' : 'pano'}-pane" data-arrival-pane="${mode}" aria-label="${safe(title)}">
    <template>${embed}</template>
    <div class="arrival-embed-slot" aria-busy="true"></div>
    <p class="arrival-embed-status" role="status" data-loading-text="Opening ${name}…">Opening ${name}…</p>
    <div class="arrival-viewer-bar">
      <div class="arrival-viewer-caption"><strong>${safe(title)}</strong><small>${safe(hint)}</small></div>
      <div class="arrival-viewer-actions">
        <button class="arrival-viewer-control arrival-viewer-icon" type="button" data-arrival-reload aria-label="Reset ${name}" title="Reset ${name}">${icon('rotate-left')}</button>
        <button class="arrival-viewer-control" type="button" data-arrival-expand aria-label="Expand ${name}">${icon('expand')}<span>Expand</span></button>
        ${external(pickup.pin, `${icon('pin')} <span>Google Maps</span>`, 'arrival-viewer-control arrival-googling', `data-arrival-pin aria-label="Open Entrance ${gateLabel} pin in Google Maps"`)}
        ${mode === 'streetview' ? external(pickup.whatsapp, icon('whatsapp'), 'arrival-viewer-control arrival-viewer-icon arrival-share-location',
          `data-arrival-share aria-label="Share Entrance ${gateLabel} on WhatsApp" title="Share on WhatsApp"`) : ''}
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
  const suggestion = visitStops.length && visitStops.every(id=>shopPins[id]) ? nearestEntranceForStops(visitStops) : null;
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

export function syncArrivalDeckDOM(root, gateId, { travelMode = 'driving', visitStops = [] } = {}) {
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
  const titleEl = root.querySelector('#map-arrival-title');
  if (titleEl) titleEl.textContent = `Entrance ${gate.label} · ${gate.road}`;

  const routeTitle = root.querySelector('#arrival-route-title');
  if (routeTitle) routeTitle.textContent = `Walk from Entrance ${gate.label}`;

  const hudGate = root.querySelector('#gmp-sv-gate');
  if (hudGate) hudGate.textContent = `Gate ${gate.label}`;

  const subtitleEl = root.querySelector('#gmp-subtitle-gate');
  if (subtitleEl) subtitleEl.textContent = gate.wing;

  const noteBox = root.querySelector('#arrival-gate-note');
  if (noteBox) {
    noteBox.textContent = gate.note;
  }

  const parkingBox = root.querySelector('#arrival-parking-note');
  if (parkingBox) parkingBox.textContent = gate.parkingBay;

  const dirLink = root.querySelector('#map-direction-link');
  if (dirLink) {
    dirLink.href = googleEntranceDirections(gate.id, travelMode);
    dirLink.innerHTML = `${icon('route')} Get directions to Entrance ${safe(gate.label)}`;
  }
  const insideBtn = root.querySelector('#arrival-step-inside');
  if (insideBtn) {
    insideBtn.setAttribute('href', insideHref);
    insideBtn.setAttribute('aria-label', `Open indoor map from Entrance ${gate.label}`);
  }

  const walkHeading = root.querySelector('#arrival-walk-title');
  if (walkHeading) {
    const hasVisit = visitStops.length > 0;
    walkHeading.textContent = hasVisit
      ? `Inside walk from Entrance ${gate.label} to My Visit`
      : 'Nearby stores';
  }

  const walkList = root.querySelector('#arrival-walk-list');
  if (walkList) walkList.innerHTML = renderWalkPreviewList(gate.id, visitStops);

  const rideshareMsg = root.querySelector('#arrival-rideshare-msg');
  if (rideshareMsg) rideshareMsg.textContent = pickup.message;

  const copyBtn = root.querySelector('[data-action="copy-arrival-rideshare"]');
  if (copyBtn) copyBtn.dataset.id = gate.id;

  for (const pin of root.querySelectorAll('[data-arrival-pin]')) {
    pin.href = pickup.pin;
    pin.setAttribute('aria-label', `Open Entrance ${gate.label} pin in Google Maps`);
  }
  for (const share of root.querySelectorAll('[data-arrival-share]')) {
    share.href = pickup.whatsapp;
    share.setAttribute('aria-label', `Share Entrance ${gate.label} on WhatsApp`);
  }
}

export function mapOverview(arrival = false, stores = false) {
  if (!arrival) return `<div class="nm-map-heading">
    <h1>${stores?'Store plan':'Mall map'}</h1>
    <nav aria-label="Map sections">
      ${link(pathFor('navigate'), icon('map') + 'Mall map', '', stores ? '' : 'aria-current="page"')}
      ${link(pathFor('site-plan','stores'), icon('layers') + 'Store plan','',stores?'aria-current="page"':'')}
      ${link(pathFor('navigate','arrival'), icon('route') + '360° gates')}
    </nav>
  </div>`;
  return `  <nav class="map-destinations" aria-label="Map sections">
    ${link(pathFor('navigate'), `${icon('map')} <span>Inside the mall</span>`, 'map-destination', arrival ? '' : 'aria-current="page"')}
    ${link(pathFor('navigate', 'arrival'), `${icon('route')} <span>360° Entrances &amp; arrival</span>`, 'map-destination', arrival ? 'aria-current="page"' : '')}
    ${arrival ? link(pathFor('commute'), `${icon('compass')} <span>Rideshare &amp; bays</span>`, 'map-destination') : ''}
    ${arrival ? link(pathFor('transport', 'find-my-car'), `${icon('car')} <span>Find my car</span>`, 'map-destination') : ''}
    ${link(pathFor('site-plan', arrival ? 'approaches' : 'courts'), `${icon('layers')} <span>2026 site plan</span>`, 'map-destination')}
  </nav>`;
}

export function mapArrivalView(mode = 'driving', { gate = '', visitStops = [], carNote = null, view = 'streetview' } = {}) {
  const activeView = ['entrances', 'streetview', 'map', 'split'].includes(view) ? view : 'streetview';
  const smartSuggestion = visitStops.length && visitStops.every(id=>shopPins[id]) ? nearestEntranceForStops(visitStops) : null;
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
        </div>
        <div id="arrival-stage-switcher" class="arrival-view-switch" role="group" aria-label="Arrival views">
          ${[['streetview', 'Street View', '360°', 'compass'], ['entrances', 'Mall plan', 'Mall plan', 'pin'], ['map', 'Road map', 'Road map', 'map'], ['split', 'Road + 360°', 'Both', 'layers']].map(([id, label, caption, glyph]) => {
            const active = id === activeView;
            return button('arrival-stage-mode', `${icon(glyph)} ${caption}`, 'arrival-switch-btn',
              `data-mode="${id}" aria-label="${label}" aria-pressed="${active}" aria-controls="gmp-arrival-stage"`);
          }).join('')}
        </div>
      </header>

      <div class="arrival-entrance-picker">
        <div class="arrival-gate-strip" role="group" aria-label="Choose a Street View entrance">
          ${arrivalGates.map(item => {
            const isActive = item.id === activeGate.id;
            return button('arrival-gate',
              `<span class="arrival-gate-letter">${safe(item.label)}</span>
               <span class="arrival-gate-copy"><strong>${safe(item.road)}</strong></span>`,
              `arrival-gate-pill${isActive ? ' is-active' : ''}`,
              `data-id="${safe(item.id)}" aria-label="Entrance ${safe(item.label)} · ${safe(item.road)}" aria-pressed="${isActive}" aria-controls="gmp-arrival-stage"`);
          }).join('')}
        </div>
      </div>

      <div id="gmp-arrival-stage" class="gmp-arrival-stage" tabindex="-1" data-selected-gate="${safe(activeGate.id)}" data-view-mode="${activeView}">
          ${renderArrivalPlan(activeGate)}
          <div id="gmp-public-views" class="gmp-split">
            ${renderPublicPane({
              mode: 'map',
              title: 'Mall at Newmarket',
              hint: 'The pin marks the selected entrance approach.',
              pickup,
              embed: `<iframe class="gmp-map-canvas" title="Google Maps entrance approach at Mall at Newmarket in Alberton"
                src="${safe(googleEntranceEmbed(activeGate.id))}" width="700" height="440" allowfullscreen
                referrerpolicy="strict-origin-when-cross-origin"></iframe>`,
            })}
            ${renderPublicPane({
              mode: 'streetview',
              title: camera.title,
              hint: `Drag to look around · Captured ${camera.captured}`,
              pickup,
              embed: renderGateStreetView(camera),
            })}
          </div>
          <div id="gmp-live-views" hidden></div>
      </div>
      <p class="muted" aria-label="Map content and privacy">Road maps and 360° imagery are provided by Google. ${link(pathFor('terms'), 'Maps terms', 'text-link')} · ${link(pathFor('privacy'), 'Privacy notice', 'text-link')}</p>
      <dialog class="arrival-viewer-dialog" aria-labelledby="arrival-dialog-title">
        <div class="arrival-dialog-head">
          <h2 id="arrival-dialog-title"></h2>
          <form method="dialog"><button type="submit" class="arrival-viewer-control" aria-label="Close expanded viewer">${icon('close')} Close</button></form>
        </div>
        <div class="arrival-dialog-body"></div>
      </dialog>
    </section>

    <div class="arrival-command-deck">
      <section id="arrival-gate-planner" class="arrival-deck-card arrival-gate-dock" aria-labelledby="arrival-directions-title">
        <div class="arrival-deck-header">
          <p class="eyebrow">Getting here</p>
          <h2 id="arrival-directions-title">Directions</h2>
        </div>
        <div id="arrival-route-selection" class="arrival-dock-head" aria-live="polite" aria-atomic="true">
          <strong id="map-arrival-title">Entrance ${safe(activeGate.label)} · ${safe(activeGate.road)}</strong>
          <p id="gmp-subtitle-gate" class="arrival-dock-subtitle">${safe(activeGate.wing)}</p>
        </div>
        ${smartSuggestion ? `<p class="arrival-suggestion">My Visit suggests Entrance ${safe(smartSuggestion.entrance.label)}</p>` : ''}
        ${renderTravelOptions(mode)}
        ${external(googleEntranceDirections(activeGate.id, mode), `${icon('route')} Get directions to Entrance ${safe(activeGate.label)}`, 'pill primary arrival-direction', 'id="map-direction-link"')}
        ${external(pickup.pin, `${icon('pin')} View location pin`, 'text-link', `data-arrival-pin aria-label="Open Entrance ${safe(activeGate.label)} pin in Google Maps"`)}
      </section>

      <section class="arrival-deck-card" aria-labelledby="arrival-route-title">
        <div class="arrival-deck-header">
          <p class="eyebrow">Inside the mall</p>
          <h2 id="arrival-route-title">Walk from Entrance ${safe(activeGate.label)}</h2>
        </div>
        ${link(insideHref, `${icon('map')} Open indoor map`, 'pill arrival-indoor-link', `id="arrival-step-inside" aria-label="Open indoor map from Entrance ${safe(activeGate.label)}"`)}
        <div class="arrival-deck-divider">
          <h3 id="arrival-walk-title">${visitStops.length ? `Inside walk from Entrance ${safe(activeGate.label)} to My Visit` : 'Nearby stores'}</h3>
          <div id="arrival-walk-list" class="arrival-walk-list">
            ${renderWalkPreviewList(activeGate.id, visitStops)}
          </div>
        </div>
      </section>
    </div>

    <details class="arrival-deck-card arrival-curbside">
      <summary>${icon('car')} <span>Parking &amp; pickup</span> ${icon('down')}</summary>
      <div class="arrival-curbside-content">
        <p id="arrival-gate-note" class="arrival-gate-note">${safe(activeGate.note)}</p>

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
            ${external(pickup.whatsapp, `${icon('whatsapp')} Share on WhatsApp`, 'pill small', `data-arrival-share aria-label="Share Entrance ${safe(activeGate.label)} on WhatsApp"`)}
          </div>
        </div>

        <div class="map-arrival-quick">
          ${link(pathFor('commute'), `${icon('car')} All loading bays &amp; Find My Car`, 'map-quick')}
          ${link(pathFor('service', 'accessibility'), `${icon('access')} Step-free &amp; family access`, 'map-quick')}
          ${link('tel:' + mall.tel, `${icon('phone')} Call reception (${safe(mall.phone)})`, 'map-quick')}
        </div>
      </div>
    </details>
  </div>`;
}
