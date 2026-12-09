// Charca Brava · service worker para jugar sin conexión.
// Red primero (así cada versión nueva llega en cuanto hay conexión) y,
// si falla, la copia guardada. Solo archivos del propio juego.
const CACHE = 'charca-brava-parte2-1';
const FILES = [
  './', './index.html', './style.css?v=parte2-1', './game.mjs?v=duelo-13',
  './core.mjs?v=duelo-2', './frog-animation.mjs?v=vivo-1', './combat-visuals.mjs?v=duelo-3', './profile.mjs',
  './pond-depth.mjs', './pond-painter.mjs?v=vivo-1', './menu-scene.mjs?v=vivo-2', './victory-card.mjs?v=duelo-11',
  './fx.mjs?v=blade-1', './sword-timing.mjs', './ambient.mjs?v=vivo-2', './music.mjs?v=banda-1', './soundtrack.mjs', './phone-audio.mjs?v=banda-1', './buffered-phone-fx.mjs', './phone-clips.mjs', './assets/audio/combat-buffer.wav', './manifest.webmanifest',
  './eclipse.mjs', './duel-actors.mjs?v=duelo-11', './duel-rig.mjs?v=duelo-11', './assets/solar-poses-up.webp?v=poses-6', './assets/lunar-poses-up.webp?v=poses-6', './assets/frog-fallen.webp', './assets/frog-kneel.webp', './assets/frog-ascend.webp', './assets/diving-beetle.webp', './eclipse-shots.mjs', './eclipse-scene.mjs?v=duelo-11', './boss-fx.mjs?v=duelo-11', './duel-fx.mjs?v=duelo-11', './assets/royal-beetle.webp', './assets/eclipse-beetle.webp', './assets/eclipse-crown.webp', './assets/solar.webp', './assets/lunar.webp',
  './assets/menu-moon.webp?v=amb-1', './assets/cosmos-sun.webp?v=amb-1', './assets/cosmos-moon.webp?v=amb-1', './assets/front-left.webp?v=amb-1', './assets/front-right.webp?v=amb-1',
  './assets/lotus-closed.webp?v=amb-1', './assets/lotus-half.webp?v=amb-1', './assets/lotus-open.webp?v=amb-1',
  './film.mjs?v=cine-2', './assets/cine-3-fiesta.webp?v=cine-1', './assets/cine-4-zumbon-se-va.webp?v=cine-1',
  './assets/eclipse-hurt.webp?v=zumbon-1', './assets/eclipse-defeated.webp?v=zumbon-1', './assets/eclipse-rebirth.webp?v=zumbon-1',
  './assets/frogs-guard.png', './assets/frog-actions-v2.png', './assets/enemies-v3.png', './assets/pond.webp',
  './assets/hero.webp', './assets/frogs-clang.png', './assets/frogs-surprise.png', './assets/frogs-wink.png',
  './assets/icons/apple-touch-icon.png', './assets/icons/icon-192.png', './assets/icons/favicon-64.png'
];

const AUDIO = [
  // Banda sonora (tools/componer_musica.py): las mismas pistas que lista soundtrack.mjs.
  'menu','oleadas-1','oleadas-2','oleadas-3','jefe-entrada','jefe','jefe-furia',
  'eclipse-renace','eclipse','victoria','epilogo','derrota',
  'fx-ready','fx-silent','fx-swing','fx-cut','fx-plate','fx-hit','fx-armor','fx-perfect','fx-damage',
  'fx-shield','fx-croak','fx-thunder','fx-boss','fx-power','fx-win'
].map(name=>'./assets/audio/'+name+'.m4a');

/** Safari asks for small byte ranges when probing the native media files. */
async function audioRange(request,range) {
  const match=/^bytes=(\d*)-(\d*)$/i.exec(range);
  if(!match || (!match[1]&&!match[2]))return fetch(request);
  const local=await caches.open(CACHE);
  const cached=await local.match(request.url);
  if(!cached)return fetch(request);
  const buffer=await cached.arrayBuffer(), size=buffer.byteLength;
  const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||start>end) {
    return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  }
  return new Response(buffer.slice(start,end+1),{status:206,headers:{
    'Content-Type':'audio/mp4','Content-Range':`bytes ${start}-${end}/${size}`,
    'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'
  }});
}

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([...FILES,...AUDIO])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('charca-brava-') && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  // La Parte 2 (aventura/) va por su cuenta, sin esta caché: así cada versión suya llega entera.
  if (new URL(request.url).pathname.includes('/aventura/')) return;
  const range=request.headers.get('Range');
  if(range && new URL(request.url).pathname.endsWith('.m4a')){
    event.respondWith(audioRange(request,range).catch(()=>fetch(request)));
    return;
  }
  if (new URL(request.url).pathname.includes('/assets/audio/')) {
    event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(request)) || fetch(request)));
    return;
  }
  event.respondWith(fetch(request).then(response => {
    if (response.status === 200 && response.type === 'basic') {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)));
    }
    return response;
  }).catch(async () => (await caches.match(request))
    || (request.mode === 'navigate' && await caches.match('./index.html'))
    || Response.error()));
});
