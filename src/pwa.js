let registration;
let updateRequested = false;

function safeToUpdate() {
  return !/^#\/(?:studio|redeem-pass|submit-promotion|promotion)(?:\/|$)/.test(location.hash) && !document.querySelector('#app form, dialog[open]');
}

function connectPreviewManifest() {
  const link = document.querySelector('link[rel="manifest"][data-preview-href]');
  if (!link || !navigator.serviceWorker.controller) return;
  link.href = link.dataset.previewHref;
  link.removeAttribute('data-preview-href');
}

export async function registerPwa() {
  // Source development must not install a previous build's service worker.
  const version = document.querySelector('meta[name="newmarket-build"]')?.content;
  if (!('serviceWorker' in navigator) || !/^[a-f0-9]{20}$/.test(version)) return;
  try {
    navigator.serviceWorker.addEventListener('message', event => {
      if (event.data?.type === 'UPDATE_BLOCKED') { updateRequested = false; window.alert(event.data.reason); }
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      connectPreviewManifest();
      if (updateRequested && safeToUpdate()) location.reload();
    });
    // A controlled offline tab can use the cache even if registration rejects.
    connectPreviewManifest();
    registration = await navigator.serviceWorker.register('/sw.js', {scope:'/',updateViaCache:'none'});
  } catch { /* The app remains usable online if installation is unavailable. */ }
}

export function updatePwa() {
  if (!registration?.waiting) return 'No update is ready yet.';
  if (!safeToUpdate()) return 'Finish your current form or pass before updating.';
  updateRequested = true;
  registration.waiting.postMessage({type:'ACTIVATE_UPDATE'});
  return 'Preparing the update. The app will reload when it is ready.';
}
