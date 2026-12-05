import { googleEntranceEmbed, streetViewForGate } from './mall-location.js';
import { renderGateStreetView } from './map-arrival.js';

const frameWait = 8000;

function loadFrame(pane, frame, signal) {
  const slot = pane.querySelector('.arrival-embed-slot');
  const status = pane.querySelector('.arrival-embed-status');
  const attempt = new AbortController();
  const stop = () => attempt.abort();

  pane.dataset.ready = 'false';
  slot.setAttribute('aria-busy', 'true');
  status.textContent = status.dataset.loadingText;
  frame.removeAttribute('loading');

  const finishLoading = (loaded) => {
    pane.dataset.ready = String(loaded);
    slot.setAttribute('aria-busy', 'false');
    status.textContent = loaded ? '' : 'Taking longer than expected. Try Reset or open Google Maps.';
  };
  const timer = setTimeout(() => finishLoading(false), frameWait);
  attempt.signal.addEventListener('abort', () => {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }, { once: true });
  signal.addEventListener('abort', stop, { once: true });
  frame.addEventListener('load', () => {
    finishLoading(true);
    stop();
  }, { once: true, signal: attempt.signal });
  frame.addEventListener('error', () => {
    finishLoading(false);
    stop();
  }, { once: true, signal: attempt.signal });
  slot.replaceChildren(frame);
  return stop;
}

export function connectPublicArrivalViewer(root, signal) {
  const stage = root.querySelector('#gmp-arrival-stage');
  const publicViews = stage.querySelector('#gmp-public-views');
  const dialog = root.querySelector('.arrival-viewer-dialog');
  const dialogBody = dialog.querySelector('.arrival-dialog-body');
  const dialogTitle = dialog.querySelector('#arrival-dialog-title');
  const panes = [...publicViews.querySelectorAll('[data-arrival-pane]')];
  const streetPane = panes.find(pane => pane.dataset.arrivalPane === 'streetview');
  const roadPane = panes.find(pane => pane.dataset.arrivalPane === 'map');
  const loads = new Map();
  let stopExpanded;
  let expandButton;
  let selectedGate = stage.dataset.selectedGate;

  const frameFor = (pane) => pane.querySelector('template').content.firstElementChild.cloneNode();

  const reload = (pane) => {
    loads.get(pane)?.();
    loads.set(pane, loadFrame(pane, frameFor(pane), signal));
  };

  const syncVisibleViews = () => {
    if (stage.dataset.selectedGate !== selectedGate) {
      selectedGate = stage.dataset.selectedGate;
      const camera = streetViewForGate(selectedGate);
      for (const pane of panes) {
        loads.get(pane)?.();
        loads.delete(pane);
        pane.querySelector('.arrival-embed-slot').replaceChildren();
      }
      streetPane.querySelector('template').innerHTML = renderGateStreetView(camera);
      streetPane.setAttribute('aria-label', camera.title);
      streetPane.querySelector('.arrival-viewer-caption strong').textContent = camera.title;
      streetPane.querySelector('.arrival-viewer-caption small').textContent = `Drag to look around · Captured ${camera.captured}`;
      roadPane.querySelector('template').content.firstElementChild.src = googleEntranceEmbed(selectedGate);
    }
    if (publicViews.hidden) return;
    for (const pane of panes) {
      const mode = stage.dataset.viewMode;
      if (!loads.has(pane) && (mode === 'split' || mode === pane.dataset.arrivalPane)) reload(pane);
    }
  };

  const observer = new MutationObserver(syncVisibleViews);
  observer.observe(stage, { attributes: true, attributeFilter: ['data-view-mode', 'data-selected-gate'] });
  observer.observe(publicViews, { attributes: true, attributeFilter: ['hidden'] });
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });

  for (const pane of panes) {
    const reset = pane.querySelector('[data-arrival-reload]');
    const launch = pane.querySelector('[data-arrival-expand]');
    reset.addEventListener('click', () => reload(pane), { signal });
    if (typeof dialog.showModal !== 'function') {
      launch.remove();
      continue;
    }
    launch.addEventListener('click', () => {
      const expanded = pane.cloneNode(true);
      expanded.querySelector('.arrival-embed-slot').replaceChildren();
      expanded.querySelector('[data-arrival-expand]').remove();
      expanded.querySelector('[data-arrival-reload]').addEventListener('click', () => {
        stopExpanded?.();
        stopExpanded = loadFrame(expanded, frameFor(pane), signal);
      }, { signal });
      expandButton = launch;
      dialogTitle.textContent = pane.getAttribute('aria-label');
      dialogBody.replaceChildren(expanded);
      dialog.showModal();
      stopExpanded = loadFrame(expanded, frameFor(pane), signal);
    }, { signal });
  }

  dialog.addEventListener('close', () => {
    stopExpanded?.();
    dialogBody.replaceChildren();
    expandButton?.focus({ preventScroll: true });
  }, { signal });

  syncVisibleViews();
}
