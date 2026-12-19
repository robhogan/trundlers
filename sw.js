// Makes the game playable offline. The network is preferred, so that a deploy
// is picked up on the next load, with the cache as a fallback.

// Caches are shared by every site on this origin, so only ever touch this one.
const CACHE = 'trundlers';
const NETWORK_TIMEOUT_MS = 3000;
const FILES = [
  './',
  'style.css',
  'manifest.webmanifest',
  'icon.svg',
  'icon.png',
  'icon-maskable.png',
  'apple-touch-icon.png',
  'src/main.js',
  'src/progress-code.js',
  'src/audio/audio.js',
  'src/audio/songs.js',
  'src/engine/constants.js',
  'src/engine/game.js',
  'src/engine/level-build.js',
  'src/engine/materials.js',
  'src/engine/rng.js',
  'src/engine/terrain.js',
  'src/levels/breezy.js',
  'src/levels/gnarly.js',
  'src/levels/havoc.js',
  'src/levels/quest.js',
  'src/levels/index.js',
  'src/levels/knotty.js',
  'src/render/font.js',
  'src/render/renderer.js',
  'src/render/sprites.js',
  'src/ui/screens.js',
  'src/ui/title-scene.js',
  'src/ui/widgets.js',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(cache => cache.addAll(FILES.map(file => new Request(file, {cache: 'no-cache'}))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) {
    return;
  }
  const network = (async () => {
    // Revalidate, because GitHub Pages lets browsers reuse files for ten minutes.
    const response = await fetch(request.url, {cache: 'no-cache'});
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  })();
  event.waitUntil(network.catch(() => {}));
  event.respondWith(
    (async () => {
      const timeout = new Promise(resolve => setTimeout(resolve, NETWORK_TIMEOUT_MS));
      const response = await Promise.race([network, timeout]).catch(() => undefined);
      if (response) {
        return response;
      }
      const cache = await caches.open(CACHE);
      return (await cache.match(request, {ignoreSearch: true})) ?? network;
    })(),
  );
});
