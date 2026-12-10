const RAW_CACHE_VERSION = '__SOFA_CRAFT_CACHE_VERSION__';
const CACHE_NAME = RAW_CACHE_VERSION.startsWith('__')
  ? 'sofa-craft-v7'
  : RAW_CACHE_VERSION;
const FONT_CACHE_NAME = 'sofa-craft-fonts-v1';

const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-192.png?v=5',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/favicon.svg?v=5',
];

const BUILT_ASSETS = /* __PRECACHE_ASSETS__ */ [];
const PRECACHE_ASSETS = Array.from(new Set([...SHELL_ASSETS, ...BUILT_ASSETS]));

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .catch(() => undefined)
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k !== FONT_CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

const FONT_ORIGINS = new Set([
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com',
]);

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const reqUrl = new URL(event.request.url);

  // Cache Google Fonts stylesheets & woff2 font files for offline Gujarati rendering
  if (FONT_ORIGINS.has(reqUrl.origin)) {
    event.respondWith(
      caches.open(FONT_CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cached) => {
          const networkFetch = fetch(event.request)
            .then((response) => {
              if (response && (response.ok || response.type === 'opaque')) {
                cache.put(event.request, response.clone()).catch(() => undefined);
              }
              return response;
            })
            .catch(() => cached || Response.error());
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  if (reqUrl.origin !== self.location.origin) return;

  // Never intercept or cache Vite dev server HMR/module endpoints
  if (
    reqUrl.pathname.startsWith('/src/') ||
    reqUrl.pathname.startsWith('/@') ||
    reqUrl.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // Cache-first for Vite content-hashed static bundles under /assets/
  if (reqUrl.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const clone = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(event.request, clone))
              .catch(() => undefined);
          }
          return response;
        });
      })
    );
    return;
  }

  // Network-first for HTML/navigation and root shell so updates arrive immediately
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const clone = response.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(event.request, clone))
            .catch(() => undefined);
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => {
          if (cached) return cached;
          if (event.request.mode === 'navigate') {
            return caches.match('/index.html');
          }
          return Response.error();
        })
      )
  );
});
