// Charca Brava · service worker para jugar sin conexión.
// Red primero (así cada versión nueva llega en cuanto hay conexión) y,
// si falla, la copia guardada. Solo archivos del propio juego.
const CACHE = 'charca-brava-v6';
const FILES = [
  './', './index.html', './style.css?v=adventure-6', './game.mjs?v=adventure-6',
  './core.mjs?v=adventure-6', './frog-animation.mjs', './combat-visuals.mjs', './profile.mjs',
  './fx.mjs', './ambient.mjs', './music.mjs', './manifest.webmanifest',
  './assets/frogs-guard.png', './assets/frog-actions-v2.png', './assets/enemies-v3.png', './assets/pond.webp',
  './assets/hero.webp', './assets/frogs-clang.png', './assets/frogs-surprise.png', './assets/frogs-wink.png',
  './assets/icons/apple-touch-icon.png', './assets/icons/icon-192.png', './assets/icons/favicon-64.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('charca-brava-') && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(request).then(response => {
    if (response.ok && response.type === 'basic') {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)));
    }
    return response;
  }).catch(async () => (await caches.match(request))
    || (request.mode === 'navigate' && await caches.match('./index.html'))
    || Response.error()));
});
