let registration;
let updateRequested = false;

function safeToUpdate() {
  return !/^#\/(?:studio|redeem-pass|submit-promotion|promotion)(?:\/|$)/.test(location.hash) && !document.querySelector('#app form, dialog[open]');
}

export async function registerPwa() {
  if (!('serviceWorker' in navigator)) return;
  try {
    registration = await navigator.serviceWorker.register('/sw.js', {scope:'/',updateViaCache:'none'});
    navigator.serviceWorker.addEventListener('message', event => {
      if (event.data?.type === 'UPDATE_BLOCKED') { updateRequested = false; window.alert(event.data.reason); }
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (updateRequested && safeToUpdate()) location.reload();
    });
  } catch { /* The app remains usable online if installation is unavailable. */ }
}

export function updatePwa() {
  if (!registration?.waiting) return 'No update is ready yet.';
  if (!safeToUpdate()) return 'Finish your current form or pass before updating.';
  updateRequested = true;
  registration.waiting.postMessage({type:'ACTIVATE_UPDATE'});
  return 'Preparing the update. The app will reload when it is ready.';
}
