// Makes the app open without a connection. The build fills in the two values below.
const CACHE = 'habit-tracker-__BUILD_ID__';
const FILES = self.__FILES__ ?? [];
// Many servers send "Vary: Origin". Without this, saved scripts and styles are never matched offline.
const MATCH = { ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((name) => name.startsWith('habit-tracker-') && name !== CACHE).map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(request.mode === 'navigate' ? openPage(request) : cachedFirst(request));
});

// Newest page when online, saved page when offline or when the network is too slow.
async function openPage(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match('./', MATCH);
  const network = fetch(request);
  if (!saved) return network;
  const timeout = new Promise((resolve) => setTimeout(() => resolve(saved), 3000));
  return Promise.race([network.catch(() => saved), timeout]);
}

// Other files have their contents in the name, so a saved copy is never out of date.
async function cachedFirst(request) {
  const cache = await caches.open(CACHE);
  return (await cache.match(request, MATCH)) ?? fetch(request);
}
