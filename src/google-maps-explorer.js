import { arrivalGates, gateById, googleEntrancePin, mallLocation, streetViewForGate } from './mall-location.js';
import { renderGateStreetView, syncArrivalDeckDOM } from './map-arrival.js';
import { icon, safe } from './ui.js';

const ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const MAPS_TIMEOUT_MS = 10000;

let configPromise;
let mapsScriptPromise;
let mapsAuthFailed = false;

function isQuotaError(error) {
  const status = String(error?.status || error?.code || '');
  const message = String(error?.message || error || '');
  return (
    status === '429' ||
    status === 'OVER_QUERY_LIMIT' ||
    status === 'RESOURCE_EXHAUSTED' ||
    /OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED|QuotaExceeded|OverQuota/i.test(message)
  );
}

function fetchMapsConfig() {
  if (!configPromise) {
    configPromise = fetch('/api/maps-config', {
      cache: 'no-store',
      signal: AbortSignal.timeout(MAPS_TIMEOUT_MS),
    })
      .then(async response => {
        if (!response.ok) throw new Error('Google Maps configuration unavailable.');
        const { apiKey } = await response.json();
        return typeof apiKey === 'string' ? apiKey : '';
      })
      .catch(() => {
        configPromise = undefined;
        return '';
      });
  }
  return configPromise;
}

function loadGoogleMaps(apiKey) {
  if (globalThis.google?.maps?.importLibrary) return Promise.resolve();
  if (mapsScriptPromise) return mapsScriptPromise;

  const previousAuthFailure = window.gm_authFailure;
  window.gm_authFailure = () => {
    mapsAuthFailed = true;
    window.dispatchEvent(new Event('newmarket-maps-auth-failure'));
    previousAuthFailure?.();
  };

  mapsScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const params = new URLSearchParams({
      key: apiKey,
      v: 'weekly',
      language: 'en',
      region: 'ZA',
      loading: 'async',
      libraries: 'maps,streetView,marker,geometry,core',
      callback: 'newmarketGoogleMapsReady',
    });
    window.newmarketGoogleMapsReady = () => {
      delete window.newmarketGoogleMapsReady;
      resolve();
    };
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.nonce = document.querySelector('script[nonce]')?.nonce || '';
    script.onerror = () => {
      window.gm_authFailure = previousAuthFailure;
      delete window.newmarketGoogleMapsReady;
      mapsScriptPromise = undefined;
      script.remove();
      reject(new Error('Google Maps could not load.'));
    };
    document.head.append(script);
  });
  return mapsScriptPromise;
}

function withMapsTimeout(operation) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Google Maps took too long to respond.')), MAPS_TIMEOUT_MS);
  });
  return Promise.race([operation, timeout]).finally(() => clearTimeout(timer));
}

function toLatLngLiteral(pos) {
  if (!pos) return null;
  const lat = typeof pos.lat === 'function' ? pos.lat() : Number(pos.lat);
  const lng = typeof pos.lng === 'function' ? pos.lng() : Number(pos.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

function compassLabel(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const normalized = ((Math.round(Number(deg) || 0) % 360) + 360) % 360;
  return `${normalized}° ${dirs[Math.round(normalized / 45) % 8]}`;
}

export async function mountArrivalExplorer(root, { travelMode = 'driving', visitStops = [], onGateChanged, signal } = {}) {
  const stage = root?.querySelector('#gmp-arrival-stage');
  if (!stage) return;

  const publicViews = stage.querySelector('#gmp-public-views');
  const liveViews = stage.querySelector('#gmp-live-views');
  const isCurrent = () => stage.isConnected && !signal?.aborted;
  const listeners = [];
  let releaseMap;
  let activeGateId = stage.dataset.selectedGate;
  let activeMode = travelMode;
  let failed = false;

  const clearLiveViews = () => {
    for (const listener of listeners) listener.remove();
    listeners.length = 0;
    releaseMap?.();
    releaseMap = undefined;
    delete stage.__applyArrivalGate;
    delete stage.__setArrivalMode;
    delete stage.__setStageView;
    delete stage.__lookStreetView;
    liveViews.hidden = true;
    liveViews.replaceChildren();
    publicViews.hidden = false;
  };

  const showPublicViews = () => {
    failed = true;
    if (!isCurrent()) return;
    clearLiveViews();
    syncArrivalDeckDOM(root, stage.dataset.selectedGate, { travelMode: activeMode, visitStops });
  };

  try {
    const apiKey = await fetchMapsConfig();
    if (!apiKey || mapsAuthFailed || !isCurrent()) return;
    signal?.addEventListener('abort', clearLiveViews, { once: true });
    window.addEventListener('newmarket-maps-auth-failure', showPublicViews, { signal });
    await withMapsTimeout(loadGoogleMaps(apiKey));
    if (failed || !isCurrent()) return;
    const [maps, streetView, marker, geometry, core] = await withMapsTimeout(Promise.all([
      google.maps.importLibrary('maps'),
      google.maps.importLibrary('streetView'),
      google.maps.importLibrary('marker'),
      google.maps.importLibrary('geometry'),
      google.maps.importLibrary('core'),
    ]));
    if (failed || !isCurrent()) return;

    const libs = { ...maps, ...streetView, ...marker, ...geometry, ...core };

    activeGateId = stage.dataset.selectedGate;
    activeMode = root.querySelector('input[name="map-travel"]:checked')?.value || travelMode;
    liveViews.innerHTML = `
      <div class="gmp-split">
        <div class="gmp-pane gmp-map-pane">
          <div id="gmp-mall-map" class="gmp-map-canvas" role="region" aria-label="Interactive Google Map for Mall at Newmarket"></div>
          <div class="gmp-pane-bar">
            <span>Choose an entrance pin or tap a nearby road to look around.</span>
            <a class="text-link" data-arrival-pin href="${safe(googleEntrancePin(activeGateId))}" aria-label="Open Entrance ${safe(gateById(activeGateId).label)} pin in Google Maps" target="_blank" rel="noopener noreferrer">Open location pin ${icon('pin')}</a>
          </div>
        </div>
        <div class="gmp-pane gmp-pano-pane is-resolving">
          <div class="gmp-pano-hud" aria-live="polite">
            <span id="gmp-sv-gate" class="gmp-hud-gate">Gate ${safe(gateById(activeGateId).label)}</span>
            <span aria-hidden="true">·</span>
            <span id="gmp-sv-bearing" class="gmp-hud-stat">0° N</span>
            <span aria-hidden="true">·</span>
            <span id="gmp-sv-distance" class="gmp-hud-stat">Perimeter</span>
          </div>
          <div id="gmp-street-view" class="gmp-pano-canvas" role="region" aria-label="360-degree Street View of mall entrance"></div>
          <div id="gmp-pano-empty" class="gmp-pano-empty" hidden></div>
          <div class="gmp-pane-bar gmp-pano-bar">
            <div class="gmp-sv-controls" role="group" aria-label="Street View camera controls">
              <button type="button" class="gmp-sv-btn" data-action="sv-look" data-sv="left" aria-label="Look 55 degrees left">${icon('left')} Left</button>
              <button type="button" class="gmp-sv-btn is-focus" data-action="sv-look" data-sv="reset">${icon('target')} Reset angle</button>
              <button type="button" class="gmp-sv-btn" data-action="sv-look" data-sv="right" aria-label="Look 55 degrees right">Right ${icon('right')}</button>
            </div>
            <div class="gmp-pano-meta">
              <span id="gmp-pano-caption" class="gmp-pano-caption-text">Loading 360° approach…</span>
              <a id="gmp-shared-pano-link" class="text-link" target="_blank" rel="noopener noreferrer" hidden>Open Street View ${icon('expand')}</a>
            </div>
          </div>
        </div>
      </div>`;

    const isDark = document.documentElement.dataset.appearance === 'dark';
    const mapOptions = {
      center: mallLocation.center,
      zoom: 16,
      mapId: 'DEMO_MAP_ID',
      streetViewControl: true,
      mapTypeControl: false,
      fullscreenControl: true,
      gestureHandling: 'cooperative',
      internalUsageAttributionIds: [ATTRIBUTION_ID],
    };
    if (isDark && libs.ColorScheme?.DARK) mapOptions.colorScheme = libs.ColorScheme.DARK;
    else if (libs.ColorScheme?.LIGHT) mapOptions.colorScheme = libs.ColorScheme.LIGHT;

    const map = new libs.Map(liveViews.querySelector('#gmp-mall-map'), mapOptions);
    const panorama = new libs.StreetViewPanorama(liveViews.querySelector('#gmp-street-view'), {
      pov: { heading: 0, pitch: 2 },
      visible: false,
      addressControl: false,
      linksControl: true,
      panControl: true,
      zoomControl: true,
      fullscreenControl: true,
      enableCloseButton: false,
      motionTracking: false,
      motionTrackingControl: true,
    });
    map.setStreetView(panorama);

    const infoWindow = new libs.InfoWindow();
    const centerPin = new libs.PinElement({
      background: '#1c4057',
      borderColor: '#ffffff',
      glyphColor: '#a8e4e3',
    });
    const centerMarker = new libs.AdvancedMarkerElement({
      map,
      position: mallLocation.center,
      content: centerPin.element,
      title: mallLocation.name,
    });
    listeners.push(centerMarker.addListener('click', () => {
      infoWindow.setHeaderContent(mallLocation.name);
      infoWindow.setContent(mallLocation.address);
      infoWindow.open({ map, anchor: centerMarker, shouldFocus: false });
    }));

    const gateMarkers = new Map();
    releaseMap = () => {
      infoWindow.close();
      panorama.setVisible(false);
      map.setStreetView(null);
      centerMarker.map = null;
      for (const marker of gateMarkers.values()) marker.map = null;
    };
    const cameras = new Map(arrivalGates.map(gate => [gate.id, streetViewForGate(gate.id)]));
    const svService = new libs.StreetViewService();

    const updateTelemetry = () => {
      const bearingEl = stage.querySelector('#gmp-sv-bearing');
      const distEl = stage.querySelector('#gmp-sv-distance');
      const pov = panorama.getPov?.();
      if (bearingEl && pov) bearingEl.textContent = compassLabel(pov.heading);
      const pos = toLatLngLiteral(panorama.getPosition?.());
      if (distEl && pos && libs.spherical?.computeDistanceBetween) {
        const metres = Math.round(libs.spherical.computeDistanceBetween(pos, mallLocation.center));
        distEl.textContent = `${metres} m`;
      }
    };

    listeners.push(
      panorama.addListener('pov_changed', updateTelemetry),
      panorama.addListener('position_changed', updateTelemetry),
    );
    let roadRequest = 0;
    const canUpdate = () => !failed && isCurrent();
    const emptyOverlay = stage.querySelector('#gmp-pano-empty');
    const cameraControls = stage.querySelector('.gmp-sv-controls');
    const sharedLink = stage.querySelector('#gmp-shared-pano-link');
    const panoCaption = stage.querySelector('#gmp-pano-caption');
    const setPanoramaAvailable = (available) => {
      const camera = cameras.get(activeGateId);
      emptyOverlay.hidden = available;
      sharedLink.hidden = available;
      cameraControls.hidden = !available;
      panorama.setVisible(available);
      if (available) {
        emptyOverlay.replaceChildren();
      } else {
        emptyOverlay.innerHTML = renderGateStreetView(camera);
        sharedLink.href = camera.link;
        panoCaption.textContent = camera.title;
      }
    };

    listeners.push(panorama.addListener('status_changed', () => {
      if (!canUpdate() || stage.dataset.viewMode !== 'split') return;
      if (panorama.getStatus() !== libs.StreetViewStatus.OK) setPanoramaAvailable(false);
    }));

    const createGatePin = (gate, selected) => new libs.PinElement({
      glyphText: gate.label,
      scale: selected ? 1.16 : 0.96,
      background: selected ? '#c96a4a' : '#243641',
      borderColor: '#ffffff',
      glyphColor: '#ffffff',
    });

    const syncGateMarkers = () => {
      for (const [id, marker] of gateMarkers.entries()) {
        const gate = gateById(id);
        const isSelected = id === activeGateId;
        marker.content = createGatePin(gate, isSelected).element;
        marker.zIndex = isSelected ? 20 : 10;
      }
    };

    const ensureGateMarker = (gate, spot) => {
      if (!spot?.location) return;
      const marker = new libs.AdvancedMarkerElement({
        map,
        position: spot.location,
        content: createGatePin(gate, gate.id === activeGateId).element,
        title: `Street View for Entrance ${gate.label} · ${gate.road}`,
        zIndex: gate.id === activeGateId ? 20 : 10,
      });
      listeners.push(marker.addListener('click', () => {
        setArrivalStageView(root, 'split');
        applyGate(gate.id);
        infoWindow.setHeaderContent(`Entrance ${gate.label} · ${gate.road}`);
        infoWindow.setContent('Google Street View camera on the approach road');
        infoWindow.open({ map, anchor: marker, shouldFocus: false });
      }));
      gateMarkers.set(gate.id, marker);
    };

    listeners.push(map.addListener('click', async (event) => {
      const clicked = toLatLngLiteral(event?.latLng);
      if (!clicked || !canUpdate()) return;
      const request = ++roadRequest;
      try {
        const response = await withMapsTimeout(svService.getPanorama({
          location: clicked,
          radius: 90,
          sources: [libs.StreetViewSource.GOOGLE, libs.StreetViewSource.OUTDOOR],
          preference: libs.StreetViewPreference.NEAREST,
        }));
        const data = response?.data;
        if (!data?.location?.pano || request !== roadRequest || !canUpdate()) return;
        const pos = toLatLngLiteral(data.location.latLng) || clicked;
        let heading = 0;
        if (libs.spherical?.computeHeading) {
          heading = Math.round((libs.spherical.computeHeading(pos, mallLocation.center) + 360) % 360);
        }
        setArrivalStageView(root, 'split');
        onGateChanged?.(activeGateId);
        panorama.setPano(data.location.pano);
        panorama.setPov({ heading, pitch: 2 });
        setPanoramaAvailable(true);
        const captionEl = stage.querySelector('#gmp-pano-caption');
        if (captionEl) {
          captionEl.textContent = `${data.location.description || 'Perimeter road'} · Facing centre (${heading}°)`;
        }
        updateTelemetry();
      } catch (error) {
        if (request !== roadRequest || !canUpdate()) return;
        if (isQuotaError(error)) showPublicViews();
        else if (error?.code === 'ZERO_RESULTS') {
          const caption = stage.querySelector('#gmp-pano-caption');
          if (caption) caption.textContent = 'No roadside imagery near that point. Try another spot.';
        }
      }
    }));

    const resetCamera = () => {
      const camera = cameras.get(activeGateId);
      panorama.setPano(camera.pano);
      panorama.setPov({ heading: camera.heading, pitch: 0 });
      panorama.setZoom?.(0.8);
      panoCaption.textContent = `${camera.title} · Captured ${camera.captured}`;
      setPanoramaAvailable(true);
      updateTelemetry();
    };

    const applyGate = (nextGateId) => {
      roadRequest++;
      activeGateId = gateById(nextGateId).id;
      syncArrivalDeckDOM(root, activeGateId, { travelMode: activeMode, visitStops });
      onGateChanged?.(activeGateId);
      syncGateMarkers();
      if (stage.dataset.viewMode === 'split') {
        map.panTo(cameras.get(activeGateId).location);
        resetCamera();
      }
    };

    stage.__applyArrivalGate = applyGate;
    stage.__setArrivalMode = (mode) => {
      activeMode = mode;
      syncArrivalDeckDOM(root, activeGateId, { travelMode: activeMode, visitStops });
    };
    stage.__setStageView = (viewMode) => {
      const showLive = viewMode === 'map' || viewMode === 'split';
      publicViews.hidden = showLive;
      liveViews.hidden = !showLive;
      if (!showLive) {
        panorama.setVisible(false);
        return;
      }
      requestAnimationFrame(() => {
        if (!canUpdate() || stage.dataset.viewMode !== viewMode) return;
        globalThis.google?.maps?.event?.trigger(map, 'resize');
        if (viewMode === 'map') {
          panorama.setVisible(false);
          const bounds = new libs.LatLngBounds();
          bounds.extend(mallLocation.center);
          for (const camera of cameras.values()) bounds.extend(camera.location);
          map.fitBounds(bounds, 42);
          return;
        }
        globalThis.google?.maps?.event?.trigger(panorama, 'resize');
        map.panTo(cameras.get(activeGateId).location);
        if (map.getZoom() < 16) map.setZoom(16);
        if (!panorama.getVisible()) resetCamera();
      });
    };
    stage.__lookStreetView = (action) => {
      if (cameraControls.hidden) return;
      if (action === 'reset') {
        resetCamera();
        return;
      }
      if (!['left', 'right'].includes(action)) return;
      const pov = panorama.getPov();
      const delta = action === 'left' ? -55 : 55;
      panorama.setPov({ heading: (pov.heading + delta + 360) % 360, pitch: pov.pitch });
    };

    for (const gate of arrivalGates) ensureGateMarker(gate, cameras.get(gate.id));
    liveViews.querySelector('.gmp-pano-pane').classList.remove('is-resolving');
    stage.__setStageView(stage.dataset.viewMode);
  } catch {
    showPublicViews();
  }
}

export function switchArrivalGate(root, gateId) {
  const stage = root?.querySelector('#gmp-arrival-stage');
  if (stage?.__applyArrivalGate) {
    void stage.__applyArrivalGate(gateId);
    return true;
  }
  return false;
}

export function setArrivalStageView(root, viewMode) {
  const normalized = ['entrances', 'split', 'streetview', 'map'].includes(viewMode) ? viewMode : 'entrances';
  for (const btn of root?.querySelectorAll('[data-action="arrival-stage-mode"]') || []) {
    const active = btn.dataset.mode === normalized;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  const stage = root?.querySelector('#gmp-arrival-stage');
  if (stage) {
    stage.dataset.viewMode = normalized;
    stage.__setStageView?.(normalized);
  }
}

export function controlStreetView(root, command) {
  const stage = root?.querySelector('#gmp-arrival-stage');
  stage?.__lookStreetView?.(command);
}

export function updateArrivalTravelMode(root, mode) {
  const stage = root?.querySelector('#gmp-arrival-stage');
  if (!stage?.__setArrivalMode) return false;
  stage.__setArrivalMode(mode);
  return true;
}
