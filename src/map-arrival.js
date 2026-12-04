import { mall, parking } from './data.js';
import {
  arrivalGates, gateById, googleDirections, googleMapEmbed,
  googleMapLink, heidelbergStreetView, smartDirectionsTarget, travelModes,
} from './mall-location.js';
import { gateWalkPreview, rideshareNote } from './mall-experience.js';
import { nearestEntranceForStops, parkingForEntrance } from './map-layout.js';
import { button, icon, link, pathFor, safe } from './ui.js';

const external = (url, caption, className, attrs = '') =>
  link(safe(url), caption, className, `target="_blank" rel="noopener noreferrer" ${attrs}`);

const travelIcons = { driving: 'car', walking: 'route', transit: 'compass' };

export function renderHeidelbergStreetView() {
  return `<iframe class="gmp-pano-canvas" title="360-degree Street View from Heidelberg Road near Mall at Newmarket"
    src="${safe(heidelbergStreetView.embed)}" width="700" height="440" loading="lazy" allowfullscreen
    referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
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
  if (stage) stage.dataset.selectedGate = gate.id;

  const titleEl = root.querySelector('#map-arrival-title');
  if (titleEl) titleEl.textContent = `Entrance ${gate.label} · ${gate.road}`;

  const routeTitle = root.querySelector('#arrival-route-title');
  if (routeTitle) routeTitle.textContent = `Navigate to Entrance ${gate.label}`;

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

  const dirLink = root.querySelector('#map-direction-link');
  if (dirLink) {
    dirLink.setAttribute('href', googleDirections(travelMode, smartDirectionsTarget(gate.id, spotLocation)));
    dirLink.innerHTML = `${icon('route')} Get directions to Entrance ${safe(gate.label)}`;
  }

  const insideBtn = root.querySelector('#arrival-step-inside');
  if (insideBtn) {
    insideBtn.setAttribute('href', insideHref);
    insideBtn.innerHTML = `${icon('map')} Step onto Mall Map at Entrance ${safe(gate.label)}`;
  }

  const portalLink = root.querySelector('#gmp-portal-link');
  if (portalLink) portalLink.setAttribute('href', insideHref);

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
  return `<header class="map-hero${arrival ? ' map-hero-arrival' : ''}">
    <div class="map-hero-content">
      ${arrival ? `<p class="map-hero-kicker">Mall at Newmarket · Alberton</p>` : ''}
      <h1>${arrival ? 'Explore the arrival in 360°' : 'Find your way'}</h1>
      <p>${arrival
        ? 'Look around before you leave, choose an entrance, and plan your walk to the shops.'
        : 'Find a shop, preview your entrance in 360°, or plan your route to Newmarket.'}</p>
      <div class="map-hero-actions">
        ${arrival
          ? `${link(pathFor('navigate'), `${icon('map')} Indoor 3D &amp; 2D Mall Map`, 'pill map-primary')}`
          : `${link(pathFor('navigate', 'arrival'), `${icon('route')} 360° Entrances &amp; Directions`, 'pill map-primary')}
             <button type="button" class="pill map-secondary" data-action="map-find">${icon('search')} Find a store</button>`}
      </div>
    </div>
  </header>
  <nav class="map-destinations" aria-label="Map sections">
    ${link(pathFor('navigate'), `${icon('map')} <span>Inside the mall</span>`, 'map-destination', arrival ? '' : 'aria-current="page"')}
    ${link(pathFor('navigate', 'arrival'), `${icon('route')} <span>360° Entrances &amp; arrival</span>`, 'map-destination', arrival ? 'aria-current="page"' : '')}
  </nav>`;
}

export function mapArrivalView(mode = 'driving', { gate = '', visitStops = [], carNote = null } = {}) {
  const smartSuggestion = visitStops.length ? nearestEntranceForStops(visitStops) : null;
  const activeGate = gateById(gate || smartSuggestion?.entrance?.id || 'a');
  const insideHref = insidePortalHref(activeGate.id, visitStops);
  const pickup = rideshareNote(activeGate.id);
  const parkedArea = carNote ? parking.find(item => item.id === carNote.garage)?.name : '';
  const parkedGateId = carNote ? (carNote.entrance || parkingForEntrance(carNote.garage)) : '';

  return mapOverview(true) + `
  <div class="arrival-experience">
    <section class="arrival-theater" aria-labelledby="arrival-view-title">
      <div class="arrival-theater-head">
        <div>
          <h2 id="arrival-view-title">Explore outside the mall</h2>
          <p>Drag the image to look around, or use the map to orient yourself.</p>
        </div>
        <div id="arrival-stage-switcher" class="arrival-view-switch" role="group" aria-label="Map and Street View layout">
          ${button('arrival-stage-mode', 'Street View', 'arrival-switch-btn is-active', 'data-mode="streetview" aria-pressed="true" aria-controls="gmp-arrival-stage"')}
          ${button('arrival-stage-mode', 'Map', 'arrival-switch-btn', 'data-mode="map" aria-pressed="false" aria-controls="gmp-arrival-stage"')}
          ${button('arrival-stage-mode', 'Both', 'arrival-switch-btn', 'data-mode="split" aria-pressed="false" aria-controls="gmp-arrival-stage"')}
        </div>
      </div>

      <div id="gmp-arrival-stage" class="gmp-arrival-stage" data-selected-gate="${safe(activeGate.id)}" data-view-mode="streetview">
        <div id="gmp-public-views" class="gmp-split">
          <div class="gmp-pane gmp-map-pane">
            <iframe class="gmp-map-canvas" title="Google Maps location of Mall at Newmarket in Alberton"
              src="${safe(googleMapEmbed)}" width="700" height="440" loading="lazy" allowfullscreen
              referrerpolicy="strict-origin-when-cross-origin"></iframe>
            <div class="gmp-pane-bar">
              <span>Mall at Newmarket · Alberton</span>
              ${external(googleMapLink, `Open Google Maps ${icon('expand')}`, 'text-link')}
            </div>
          </div>
          <div class="gmp-pane gmp-pano-pane">
            ${renderHeidelbergStreetView()}
            <div class="gmp-pane-bar">
              <span>Heidelberg Road approach · shared preview for all entrances</span>
              ${external(heidelbergStreetView.link, `Open Street View ${icon('expand')}`, 'text-link')}
            </div>
          </div>
        </div>
        <div id="gmp-live-views" hidden></div>
      </div>
      <div class="arrival-gate-dock">
        <div class="arrival-dock-head">
          <div>
            <p class="eyebrow">Choose an entrance</p>
            <h2 id="map-arrival-title">Entrance ${safe(activeGate.label)} · ${safe(activeGate.road)}</h2>
            <p id="gmp-subtitle-gate" class="arrival-dock-subtitle">${safe(activeGate.wing)}</p>
          </div>
          ${smartSuggestion ? `<a class="arrival-smart-pick" href="${pathFor('navigate', 'arrival', smartSuggestion.entrance.id)}">
            <span class="arrival-smart-label">Smart-Gate Pick · ${visitStops.length} ${visitStops.length === 1 ? 'stop' : 'stops'}</span>
            <strong>Entrance ${safe(smartSuggestion.entrance.label)} · ${safe(smartSuggestion.entrance.name)}</strong>
          </a>` : `<p class="arrival-dock-address">${icon('pin')}<span>${safe(mall.address)}</span></p>`}
        </div>

        <div class="arrival-gate-strip" role="group" aria-label="Choose an entrance for directions and the indoor route">
          ${arrivalGates.map(item => {
            const isMatch = smartSuggestion?.entrance?.id === item.id;
            const isActive = item.id === activeGate.id;
            return button(
              'arrival-gate',
              `<span class="arrival-gate-letter">${safe(item.label)}</span>
               <span class="arrival-gate-copy">
                 <strong>${safe(item.road)}</strong>
                 <small>${safe(item.curbsideTag)}${isMatch ? ' · Best' : ''}</small>
               </span>`,
              `arrival-gate-pill${isActive ? ' is-active' : ''}${isMatch ? ' is-smart-match' : ''}`,
              `data-id="${safe(item.id)}" aria-pressed="${isActive}"`,
            );
          }).join('')}
        </div>
      </div>
    </section>

    <div class="arrival-command-deck">
      <section class="arrival-deck-card" aria-label="Directions and inside walk preview">
        <div class="arrival-deck-header">
          <p class="eyebrow">Route &amp; indoor walk</p>
          <h3 id="arrival-route-title">Navigate to Entrance ${safe(activeGate.label)}</h3>
        </div>
        <fieldset class="map-transport">
          <legend>Travel mode</legend>
          <div class="arrival-mode-segmented">${Object.entries(travelModes).map(([id, label]) => `<label>
            <input class="visually-hidden" type="radio" name="map-travel" value="${id}"${mode === id ? ' checked' : ''}>
            ${icon(travelIcons[id] || 'route')}
            <span>${label}</span>
          </label>`).join('')}</div>
        </fieldset>
        <div class="arrival-primary-actions">
          ${external(googleDirections(mode, smartDirectionsTarget(activeGate.id)), `${icon('route')} Get directions to Entrance ${safe(activeGate.label)}`, 'pill primary', 'id="map-direction-link"')}
          ${link(insideHref, `${icon('map')} Step onto Mall Map at Entrance ${safe(activeGate.label)}`, 'pill', 'id="arrival-step-inside"')}
        </div>
        <p class="map-arrival-note">Directions use the selected approach road. Follow the mall’s entrance signs on arrival.</p>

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
            ${parkedGateId && ['a', 'b', 'c', 'd', 'e'].includes(parkedGateId) ? link(pathFor('navigate', 'arrival', parkedGateId), `Preview Gate ${parkedGateId.toUpperCase()}`, 'text-link') : ''}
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
