/* Offline helper for the China Trip app.
   Keeps a copy of the app on the phone so it opens with no internet.
   When internet is available, it quietly fetches the newest version
   in the background; that version shows the next time the app opens. */

const CACHE = 'china-trip-v2';
const FILES = ['./', './index.html'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  // Try to get a fresh copy in the background and save it for next time.
  // 'no-cache' = always check with the website for a newer version
  // instead of reusing the browser's own short-term copy.
  // (A page request can't be re-used with options, so we ask again by its address.)
  const fresh = fetch(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }))
    .then(async res => {
      if (res && res.ok) {
        const cache = await caches.open(CACHE);
        await cache.put(req, res.clone());
      }
      return res;
    })
    .catch(() => null);
  event.waitUntil(fresh);

  // Answer straight away from the saved copy if there is one.
  event.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return cached;
    const res = await fresh;
    if (res) return res;
    if (req.mode === 'navigate') {
      const page = await caches.match('./index.html');
      if (page) return page;
    }
    return Response.error();
  })());
});
