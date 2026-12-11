/* Dienstplan-Wächter Service Worker
   HTML wird IMMER frisch aus dem Netz geladen (nie veraltet); ohne Netz kommt der
   zuletzt geladene Stand der jeweiligen Seite. Bilder/Manifest werden gecacht (schnell + offline). */
const CACHE = 'dw-2026-12-11-V4-1b';
const CORE = ['./manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all([
    c.addAll(CORE).catch(() => {}),
    // App-Seite gleich beim ersten Besuch für den Offline-Start merken
    fetch(new Request('./index.html', { cache: 'reload' }))
      .then(res => res.ok ? c.put(pageKey(self.registration.scope), res) : null).catch(() => {})
  ])));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Cache-Schlüssel einer Seite: ohne Query/Hash; Ordner-Adresse (…/) zählt als index.html
function pageKey(url) {
  const u = new URL(url);
  u.search = ''; u.hash = '';
  if (u.pathname.endsWith('/')) u.pathname += 'index.html';
  return u.href;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== location.origin) return;
  const isHTML = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isHTML) {
    // Seite immer frisch holen (umgeht den Browser-Cache); offline -> letzter Stand DIESER Seite.
    // Jede Seite bekommt ihren eigenen Cache-Eintrag, damit z. B. werbung.html nie die App überschreibt.
    const key = pageKey(req.url);
    e.respondWith(
      fetch(new Request(req.url, { cache: 'reload' }))
        .then(res => {
          // Nur erfolgreiche Antworten merken (keine 404-/Fehlerseiten).
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {}); }
          return res;
        })
        .catch(() => caches.match(key).then(c => c || caches.match(pageKey(self.registration.scope))))
    );
  } else {
    // Bilder/Manifest: aus Cache (schnell), sonst Netz
    e.respondWith(
      caches.match(req).then(c => c || fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(cc => cc.put(req, copy)).catch(() => {}); return res; }))
    );
  }
});
