// CareerFlow service worker: fast, offline-capable app shell. Adapted from the Mintmind strategy.
//  - /assets/* (hashed, immutable): cache-first
//  - navigations: network-first with a short timeout, then the cached app shell, then the offline page
//  - other same-origin GET files (icons, manifest): stale-while-revalidate
//  - API calls (another origin) and non-GET requests are never intercepted, so no user data is cached here
const VERSION = '__BUILD_ID__'; // replaced at build time (see vite.config.ts); old versions' caches are deleted on activate
const STATIC_CACHE = `careerflow-static-${VERSION}`;
const RUNTIME_CACHE = `careerflow-runtime-${VERSION}`;
const NETWORK_TIMEOUT_MS = 3500;
const PRECACHE = ['/', '/offline.html', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  // no automatic skipWaiting: the page asks for it once the user accepts the update prompt
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => Promise.all(PRECACHE.map((u) => cache.add(u).catch(() => {})))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== STATIC_CACHE && k !== RUNTIME_CACHE && k.startsWith('careerflow-')).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const isNavigation = (request) => request.mode === 'navigate' || (request.method === 'GET' && (request.headers.get('accept') || '').includes('text/html'));

function fetchWithTimeout(request, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(request).then((res) => { clearTimeout(timer); resolve(res); }, (err) => { clearTimeout(timer); reject(err); });
  });
}

async function put(cacheName, request, response) {
  if (!response || !response.ok || response.redirected) return response;
  const cache = await caches.open(cacheName);
  await cache.put(request, response.clone());
  return response;
}

// Single-page app: every route is served by the same shell document.
async function networkFirstNavigation(event) {
  try {
    const response = await fetchWithTimeout(event.request, NETWORK_TIMEOUT_MS);
    if (response.ok && !response.redirected) event.waitUntil(put(RUNTIME_CACHE, '/index.shell', response.clone()).catch(() => {}));
    return response;
  } catch {
    const runtime = await caches.open(RUNTIME_CACHE);
    return (await runtime.match('/index.shell')) || (await caches.match('/')) || (await caches.match('/offline.html')) || Response.error();
  }
}

async function staleWhileRevalidate(event) {
  const cached = await caches.match(event.request);
  const refresh = fetch(event.request).then((res) => put(RUNTIME_CACHE, event.request, res)).catch(() => cached || Response.error());
  if (cached) { event.waitUntil(refresh); return cached; }
  return refresh;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname === '/sw.js') return;

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.open(STATIC_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    }));
    return;
  }
  if (isNavigation(request)) { event.respondWith(networkFirstNavigation(event)); return; }
  event.respondWith(staleWhileRevalidate(event));
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') self.skipWaiting();
  else if (data.type === 'CLEAR_CACHES') event.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('careerflow-')).map((k) => caches.delete(k)))));
});
