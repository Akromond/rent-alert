/**
 * Rent Alert PWA service worker — only present in the exported web build
 * (`pnpm web:build` copies it to the site root). In dev Metro serves no /sw.js
 * and the app's registration attempt is swallowed.
 *
 * Strategy:
 *  - Navigations: network first with the cached shell as the offline fallback,
 *    so the app still opens without a connection.
 *  - Bundled static files (hashed JS/CSS under /_expo, images, fonts): cache
 *    first — they are immutable per build, and a new export installs a new
 *    worker that drops the old caches.
 *  - Everything cross-origin (Supabase REST/Auth/Realtime/Storage) is never
 *    touched: data must stay fresh, and the app keeps its own offline cache
 *    (the react-query persister) for saved results.
 */
const CACHE = 'rent-alert-v1';
const SHELL = ['/', '/index.html', '/manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.all(SHELL.map((url) => cache.add(url).catch(() => undefined))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached ?? caches.match('/index.html'))),
    );
    return;
  }

  const isBundled =
    url.pathname.startsWith('/_expo/') ||
    /\.(?:js|css|png|jpe?g|svg|webp|gif|woff2?|ttf|otf|eot|mp3|wav|json|webmanifest)$/i.test(url.pathname);
  if (!isBundled) return;

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ??
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
          }
          return response;
        }),
    ),
  );
});