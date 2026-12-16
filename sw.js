/* Service Worker (v1, 16.12.2026) – Offline-Fähigkeit und automatische Updates der Web-App.
   WARUM: Die App soll ohne Internet laufen und trotzdem bei allen Testern von selbst aktuell werden.
   SO: Jede neue Version (build_web.py setzt VERSION) legt einen neuen Cache an, lädt alle Dateien frisch
   (am Browser-Cache vorbei), übernimmt sofort (skipWaiting/claim) und löscht alte Caches. Offene Seiten laufen mit
   der alten Version weiter; web.js bietet in einem ruhigen Moment „Neue Version – jetzt laden“ an.
   Spielstände liegen NICHT im Cache, sondern im Browser-Speicher (localStorage) – ein Update ändert sie nicht. */
const VERSION = '2026-12-16-1a68ab', CACHE = 'zeitreise-' + VERSION;
const FILES = ["./", "index.html", "zeitreise.html", "blockzeit.html", "web.js", "manifest.webmanifest", "datenschutz.html", "icon-180.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('zeitreise-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(r, {ignoreSearch: true}).then(hit => hit || fetch(r).then(res => {
    if (res && res.ok && res.type === 'basic') c.put(r, res.clone());
    return res;
  }).catch(() => r.mode === 'navigate' ? c.match('index.html') : Response.error()))));
});
