import { arrivalGates, gateById, googleMapLink, heidelbergStreetView } from './mall-location.js';
import { insidePortalHref, renderHeidelbergStreetView, syncArrivalDeckDOM } from './map-arrival.js';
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
      libraries: 'maps,streetView,marker,places,geometry,core',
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

async function resolveMallCenter(Place) {
  const request = {
    textQuery: 'Mall at Newmarket, Newmarket Park, Alberton, South Africa',
    fields: ['displayName', 'location', 'viewport', 'formattedAddress'],
    region: 'za',
    language: 'en',
    maxResultCount: 1,
    internalUsageAttributionIds: [ATTRIBUTION_ID],
  };
  const { places } = await Place.searchByText(request);
  const match = places?.[0];
  if (!match?.location) return null;
  const location = toLatLngLiteral(match.location);
  let viewport = null;
  if (match.viewport) {
    const sw = toLatLngLiteral(match.viewport.getSouthWest?.() || match.viewport.southWest);
    const ne = toLatLngLiteral(match.viewport.getNorthEast?.() || match.viewport.northEast);
    if (sw && ne) viewport = { south: sw.lat, west: sw.lng, north: ne.lat, east: ne.lng };
  }
  if (!viewport && location) {
    const pad = 0.0045;
    viewport = { south: location.lat - pad, west: location.lng - pad, north: location.lat + pad, east: location.lng + pad };
  }
  return {
    name: match.displayName || 'Mall at Newmarket',
    address: match.formattedAddress || 'Newmarket Park, Alberton',
    location,
    viewport,
  };
}

function expandedBounds(LatLngBounds, viewport, center) {
  const pad = 0.0035;
  if (viewport) {
    return new LatLngBounds(
      { lat: viewport.south - pad, lng: viewport.west - pad },
      { lat: viewport.north + pad, lng: viewport.east + pad },
    );
  }
  return new LatLngBounds(
    { lat: center.lat - 0.007, lng: center.lng - 0.007 },
    { lat: center.lat + 0.007, lng: center.lng + 0.007 },
  );
}

async function resolveEntranceSpot(gateId, mallData, libs) {
  const gate = gateById(gateId);
  const { Place, LatLngBounds, StreetViewService, StreetViewSource, StreetViewPreference, spherical } = libs;
  const bounds = expandedBounds(LatLngBounds, mallData.viewport, mallData.location);

  const searchWithinPerimeter = async (textQuery) => {
    try {
      const { places } = await Place.searchByText({
        textQuery,
        fields: ['displayName', 'location'],
        locationRestriction: bounds,
        region: 'za',
        language: 'en',
        maxResultCount: 1,
        internalUsageAttributionIds: [ATTRIBUTION_ID],
      });
      const first = places?.[0];
      const loc = first?.location ? toLatLngLiteral(first.location) : null;
      if (!loc) return null;
      if (spherical?.computeDistanceBetween) {
        const dist = spherical.computeDistanceBetween(loc, mallData.location);
        if (dist > 850) return null;
      }
      return { location: loc, displayName: first.displayName || '' };
    } catch (error) {
      if (isQuotaError(error)) throw error;
      return null;
    }
  };

  const [roadMatch, placeMatch] = await Promise.all([
    searchWithinPerimeter(gate.roadQuery),
    searchWithinPerimeter(gate.placeQuery),
  ]);

  const anchorPos = roadMatch?.location || placeMatch?.location || mallData.location;
  const targetLookPos = placeMatch?.location || mallData.location;
  const anchorTitle = placeMatch?.displayName
    ? `${placeMatch.displayName} · ${gate.road}`
    : `${gate.road} (${gate.wing})`;

  let panoId = '';
  let panoPos = anchorPos;
  let panoDescription = gate.road;
  const sv = new StreetViewService();

  const tryGoogleRoadPano = async (location, radius) => {
    if (!location) return null;
    try {
      const response = await sv.getPanorama({
        location,
        radius,
        sources: [StreetViewSource.GOOGLE, StreetViewSource.OUTDOOR],
        preference: StreetViewPreference.NEAREST,
      });
      return response?.data || null;
    } catch (error) {
      if (isQuotaError(error)) throw error;
      return null;
    }
  };

  // Search official Google Street View road-car captures along the perimeter road first,
  // avoiding user-contributed indoor photospheres inside stores.
  let svData = await tryGoogleRoadPano(roadMatch?.location, 140);
  if (!svData) svData = await tryGoogleRoadPano(placeMatch?.location, 220);
  if (!svData) svData = await tryGoogleRoadPano(roadMatch?.location, 320);
  if (!svData) svData = await tryGoogleRoadPano(mallData.location, 360);

  if (svData?.location?.pano) {
    panoId = svData.location.pano;
    panoPos = toLatLngLiteral(svData.location.latLng) || anchorPos;
    panoDescription = svData.location.description || gate.road;
  }

  let heading = 0;
  let distanceMeters = null;
  if (spherical?.computeHeading && (panoPos.lat !== targetLookPos.lat || panoPos.lng !== targetLookPos.lng)) {
    heading = Math.round((spherical.computeHeading(panoPos, targetLookPos) + 360) % 360);
  } else if (spherical?.computeHeading && (panoPos.lat !== mallData.location.lat || panoPos.lng !== mallData.location.lng)) {
    heading = Math.round((spherical.computeHeading(panoPos, mallData.location) + 360) % 360);
  }
  if (spherical?.computeDistanceBetween) {
    distanceMeters = Math.round(spherical.computeDistanceBetween(panoPos, mallData.location));
  }

  return {
    gateId: gate.id,
    location: anchorPos,
    panoPos,
    panoId,
    description: panoDescription,
    heading,
    distanceMeters,
    title: anchorTitle,
  };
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
    const [maps, streetView, marker, places, geometry, core] = await withMapsTimeout(Promise.all([
      google.maps.importLibrary('maps'),
      google.maps.importLibrary('streetView'),
      google.maps.importLibrary('marker'),
      google.maps.importLibrary('places'),
      google.maps.importLibrary('geometry'),
      google.maps.importLibrary('core'),
    ]));
    if (failed || !isCurrent()) return;

    const libs = { ...maps, ...streetView, ...marker, ...places, ...geometry, ...core };
    const mallData = await withMapsTimeout(resolveMallCenter(libs.Place));
    if (!mallData?.location || failed || !isCurrent()) return;

    activeGateId = stage.dataset.selectedGate;
    activeMode = root.querySelector('input[name="map-travel"]:checked')?.value || travelMode;
    liveViews.innerHTML = `
      <div class="gmp-split">
        <div class="gmp-pane gmp-map-pane">
          <div id="gmp-mall-map" class="gmp-map-canvas" role="region" aria-label="Interactive Google Map for Mall at Newmarket"></div>
          <div class="gmp-pane-bar">
            <span>Choose an entrance pin or tap a nearby road to look around.</span>
            <a class="text-link" href="${safe(googleMapLink)}" target="_blank" rel="noopener noreferrer">Open Google Maps ${icon('expand')}</a>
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
          <div id="gmp-pano-empty" class="gmp-pano-empty" hidden>${renderHeidelbergStreetView()}</div>
          <div class="gmp-pane-bar gmp-pano-bar">
            <div class="gmp-sv-controls" role="group" aria-label="Street View camera controls">
              <button type="button" class="gmp-sv-btn" data-action="sv-look" data-sv="left" aria-label="Look 55 degrees left">${icon('left')} Left</button>
              <button type="button" class="gmp-sv-btn is-focus" data-action="sv-look" data-sv="reset">${icon('target')} Face mall</button>
              <button type="button" class="gmp-sv-btn" data-action="sv-look" data-sv="right" aria-label="Look 55 degrees right">Right ${icon('right')}</button>
            </div>
            <div class="gmp-pano-meta">
              <span id="gmp-pano-caption" class="gmp-pano-caption-text">Loading 360° approach…</span>
              <a id="gmp-shared-pano-link" class="text-link" href="${safe(heidelbergStreetView.link)}" target="_blank" rel="noopener noreferrer" hidden>Open Street View ${icon('expand')}</a>
              <a id="gmp-portal-link" class="text-link" href="${safe(insidePortalHref(activeGateId, visitStops))}">Mall Map ${icon('arrow')}</a>
            </div>
          </div>
        </div>
      </div>`;

    const isDark = document.documentElement.dataset.appearance === 'dark';
    const mapOptions = {
      center: mallData.location,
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
      position: mallData.location,
      content: centerPin.element,
      title: mallData.name,
    });
    listeners.push(centerMarker.addListener('click', () => {
      infoWindow.setHeaderContent(mallData.name);
      infoWindow.setContent(mallData.address);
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
    const resolvedSpots = new Map();
    const svService = new libs.StreetViewService();

    const updateTelemetry = () => {
      const bearingEl = stage.querySelector('#gmp-sv-bearing');
      const distEl = stage.querySelector('#gmp-sv-distance');
      const pov = panorama.getPov?.();
      if (bearingEl && pov) bearingEl.textContent = compassLabel(pov.heading);
      const pos = toLatLngLiteral(panorama.getPosition?.());
      if (distEl && pos && libs.spherical?.computeDistanceBetween) {
        const metres = Math.round(libs.spherical.computeDistanceBetween(pos, mallData.location));
        distEl.textContent = `${metres} m`;
      }
    };

    listeners.push(
      panorama.addListener('pov_changed', updateTelemetry),
      panorama.addListener('position_changed', updateTelemetry),
    );
    let gateRequest = 0;
    let roadRequest = 0;
    let resolvingGate = false;
    const canUpdate = () => !failed && isCurrent();
    const emptyOverlay = stage.querySelector('#gmp-pano-empty');
    const cameraControls = stage.querySelector('.gmp-sv-controls');
    const sharedLink = stage.querySelector('#gmp-shared-pano-link');
    const panoCaption = stage.querySelector('#gmp-pano-caption');
    const setPanoramaAvailable = (available) => {
      emptyOverlay.hidden = available;
      sharedLink.hidden = available;
      cameraControls.hidden = !available;
      panorama.setVisible(available);
      if (!available) panoCaption.textContent = 'Heidelberg Road approach · shared preview';
    };

    listeners.push(panorama.addListener('status_changed', () => {
      if (!canUpdate() || panorama.getStatus() === libs.StreetViewStatus.OK) return;
      setPanoramaAvailable(false);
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
      if (gateMarkers.has(gate.id)) {
        syncGateMarkers();
        return;
      }
      const marker = new libs.AdvancedMarkerElement({
        map,
        position: spot.location,
        content: createGatePin(gate, gate.id === activeGateId).element,
        title: `Entrance ${gate.label} · ${gate.road}`,
        zIndex: gate.id === activeGateId ? 20 : 10,
      });
      listeners.push(marker.addListener('click', () => {
        void applyGate(gate.id);
        infoWindow.setHeaderContent(`Entrance ${gate.label} · ${gate.road}`);
        infoWindow.setContent(gate.wing);
        infoWindow.open({ map, anchor: marker, shouldFocus: false });
      }));
      gateMarkers.set(gate.id, marker);
    };

    listeners.push(map.addListener('click', async (event) => {
      const clicked = toLatLngLiteral(event?.latLng);
      if (!clicked || resolvingGate || !canUpdate()) return;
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
          heading = Math.round((libs.spherical.computeHeading(pos, mallData.location) + 360) % 360);
        }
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

    const applyGate = async (nextGateId) => {
      const request = ++gateRequest;
      roadRequest++;
      resolvingGate = true;
      activeGateId = gateById(nextGateId).id;
      const gate = gateById(activeGateId);
      const captionEl = stage.querySelector('#gmp-pano-caption');
      const panoPane = liveViews.querySelector('.gmp-pano-pane');

      syncArrivalDeckDOM(root, gate.id, {
        travelMode: activeMode,
        visitStops,
        spotLocation: resolvedSpots.get(gate.id)?.location || null,
      });
      onGateChanged?.(gate.id);
      if (panoPane) panoPane.classList.add('is-resolving');
      if (captionEl) captionEl.textContent = `Loading ${gate.road}…`;

      let spot = resolvedSpots.get(gate.id);
      try {
        if (!spot) {
          spot = await withMapsTimeout(resolveEntranceSpot(gate.id, mallData, libs));
          if (!canUpdate()) return;
          resolvedSpots.set(gate.id, spot);
        }
      } catch {
        if (request === gateRequest && canUpdate()) showPublicViews();
        return;
      }
      if (request !== gateRequest || !canUpdate()) return;
      resolvingGate = false;
      if (panoPane) panoPane.classList.remove('is-resolving');

      syncArrivalDeckDOM(root, gate.id, {
        travelMode: activeMode,
        visitStops,
        spotLocation: spot.location,
      });

      ensureGateMarker(gate, spot);
      syncGateMarkers();

      map.panTo(spot.panoPos || spot.location);
      if (map.getZoom() < 16) map.setZoom(16);

      if (spot.panoId) {
        panorama.setPano(spot.panoId);
        panorama.setPov({ heading: spot.heading || 0, pitch: 2 });
        panorama.setZoom?.(0.8);
        setPanoramaAvailable(true);
        if (captionEl) {
          captionEl.textContent = `${spot.description} · Nearby roadside view`;
        }
      } else {
        setPanoramaAvailable(false);
      }
      updateTelemetry();
      if (liveViews.hidden) {
        publicViews.hidden = true;
        liveViews.hidden = false;
        stage.__setStageView(stage.dataset.viewMode);
      }
    };

    stage.__applyArrivalGate = applyGate;
    stage.__setArrivalMode = (mode) => {
      activeMode = mode;
      const spot = resolvedSpots.get(activeGateId);
      syncArrivalDeckDOM(root, activeGateId, {
        travelMode: activeMode,
        visitStops,
        spotLocation: spot?.location || null,
      });
    };
    stage.__setStageView = (viewMode) => {
      const normalized = ['split', 'streetview', 'map'].includes(viewMode) ? viewMode : 'split';
      stage.dataset.viewMode = normalized;
      requestAnimationFrame(() => {
        if (!canUpdate()) return;
        if (globalThis.google?.maps?.event?.trigger) {
          globalThis.google.maps.event.trigger(map, 'resize');
          globalThis.google.maps.event.trigger(panorama, 'resize');
        }
        if (normalized === 'map' && resolvedSpots.size > 1 && libs.LatLngBounds) {
          const bounds = new libs.LatLngBounds();
          bounds.extend(mallData.location);
          for (const item of resolvedSpots.values()) {
            if (item?.location) bounds.extend(item.location);
          }
          map.fitBounds(bounds, { top: 44, right: 44, bottom: 44, left: 44 });
          return;
        }
        const spot = resolvedSpots.get(activeGateId);
        if (spot) {
          map.panTo(spot.panoPos || spot.location);
          if (map.getZoom() < 16) map.setZoom(16);
        }
      });
    };
    stage.__lookStreetView = (action) => {
      if (!['left', 'right', 'reset'].includes(action) || cameraControls.hidden) return;
      const spot = resolvedSpots.get(activeGateId);
      if (action === 'reset' && spot) {
        if (spot.panoId) panorama.setPano(spot.panoId);
        panorama.setPov({ heading: spot.heading || 0, pitch: 2 });
        panorama.setZoom?.(0.8);
        return;
      }
      const currentPov = panorama.getPov?.() || { heading: spot?.heading || 0, pitch: 2 };
      const delta = action === 'left' ? -55 : 55;
      panorama.setPov({
        heading: ((currentPov.heading + delta) % 360 + 360) % 360,
        pitch: currentPov.pitch ?? 2,
      });
    };

    // Keep the shared preview on screen while the first entrance resolves.
    await applyGate(activeGateId);
    if (!canUpdate()) return;

    // Pre-populate remaining perimeter gate markers sequentially without disrupting active selection.
    for (const item of arrivalGates) {
      if (!canUpdate()) return;
      if (resolvedSpots.has(item.id)) continue;
      try {
        const spot = await resolveEntranceSpot(item.id, mallData, libs);
        if (!canUpdate()) return;
        if (resolvedSpots.has(item.id)) continue;
        resolvedSpots.set(item.id, spot);
        ensureGateMarker(item, spot);
      } catch (error) {
        if (isQuotaError(error)) {
          showPublicViews();
          break;
        }
      }
    }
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
  const normalized = ['split', 'streetview', 'map'].includes(viewMode) ? viewMode : 'split';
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
