/* The build replaces this marker with the public shell's version and hashes. */
const SHELL = __PUBLIC_SHELL__;
const PREFIX = 'newmarket-shell-';
const CACHE = PREFIX + SHELL.version;
const files = new Map(SHELL.assets.map(asset => [asset.url, asset.sha256]));
let refreshHome;
let firstPreviewInstall = false;

function isHome(client) {
  const url = new URL(client.url);
  return (url.pathname === '/' || url.pathname === '/index.html') &&
    ['', '#/', '#/home'].includes(url.hash);
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // A small pool avoids paying one round trip per file on mobile networks.
    const entries = files.entries();
    async function installBatch() {
      for (const [url, expected] of entries) {
        const preview = Boolean(SHELL.previewHtml);
        // Preview assets behind deployment protection require same-origin
        // access. Limit this to the build's allowlist, and reject redirects.
        const response = preview && url === '/index.html'
          ? new Response(SHELL.previewHtml, {headers:{'Content-Type':'text/html;charset=utf-8'}})
          : await fetch(url, {cache:'no-cache', credentials:preview ? 'same-origin' : 'omit',redirect:'error'});
        if (!response.ok) throw Error('Public shell asset unavailable');
        const data = await response.clone().arrayBuffer();
        const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(x => x.toString(16).padStart(2,'0')).join('');
        if (digest !== expected) throw Error('Public shell changed during installation');
        // No personalised headers or content in the cache.
        await cache.put(url, preview
          ? new Response(data, {headers:{...SHELL.securityHeaders,'Content-Type':response.headers.get('Content-Type') || 'application/octet-stream'}})
          : response);
      }
    }
    await Promise.all(Array.from({length:4},installBatch));
    firstPreviewInstall = Boolean(SHELL.previewHtml) && !self.registration.active;
    // A browser restoring an old home tab should get the update without opening Settings.
    // Keep the manual update path for all other pages and for multiple tabs.
    if (self.registration.active) {
      const clients = await self.clients.matchAll({type:'window',includeUncontrolled:true});
      if (clients.length === 1 && isHome(clients[0])) {
        refreshHome = clients[0].id;
        await self.skipWaiting();
      }
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    }
    // Let the initial preview page use the cached manifest without reloading.
    // Updates still follow the existing tab and form safeguards.
    if (firstPreviewInstall) await self.clients.claim();
    if (refreshHome) {
      const client = await self.clients.get(refreshHome);
      // Start navigation without making worker activation wait for the navigation response.
      if (client && isHome(client)) void client.navigate(client.url).catch(() => {});
    }
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE_UPDATE') event.waitUntil((async () => {
    // A different open tab may contain an unsaved form or active pass.
    const clients = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    if (clients.length === 1 && clients[0].id === event.source?.id) await self.skipWaiting();
    else event.source?.postMessage({type:'UPDATE_BLOCKED',reason:'Close other Newmarket tabs before updating.'});
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || /^\/(?:api|p|map)(?:\/|$)/.test(url.pathname)) return;
  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const fresh = await fetch(request);
        if (SHELL.previewHtml && (fresh.redirected || fresh.status === 401 || fresh.status === 403)) return fresh;
        if (fresh.ok && (await fresh.clone().text()).includes(`name="newmarket-build" content="${SHELL.version}"`)) return fresh;
      } catch {}
      return (await cache.match('/index.html')) || Response.error();
    })());
    return;
  }
  if (!files.has(url.pathname) || url.search) return;
  event.respondWith((async () => (await (await caches.open(CACHE)).match(url.pathname)) || Response.error())());
});
