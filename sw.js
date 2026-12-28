// Service Worker: App startet offline. Version immer zusammen mit js/version.js hochzählen.
const VERSION = 17;
const CACHE = `steuerzentrale-v${VERSION}`;
const DATEIEN = [
  './', 'index.html', 'manifest.json', 'css/app.css', 'fonts/inter.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['akt', 'anziehen', 'app', 'aufraeumen', 'blatt', 'einstellungen', 'eintraege', 'entwurf', 'farben', 'feder', 'figur', 'gehirn', 'geste', 'gesundheit', 'gesundheitsfenster', 'github', 'gymdaten', 'gymplan', 'mikro', 'hausaufgaben', 'hausaufgabentext', 'hilfe', 'hoehe', 'klausur', 'koerper', 'koerper-pfade', 'leiste', 'lernen', 'lernplantext', 'mischen', 'netz', 'netz3d', 'planbefehl', 'planer', 'planwunsch', 'protokoll', 'schieben', 'pool', 'rand', 'speicher', 'sprache', 'sync', 'tastatur', 'tresor', 'version', 'verteilen', 'vorlage', 'wetterdaten', 'wischen', 'woche', 'zeit'].map(n => `js/${n}.js`),
  ...['gewohnheiten', 'gym', 'inbox', 'kopf', 'plan', 'projekte', 'schritt', 'schule', 'termine', 'todos', 'wetter', 'zentrale'].map(n => `js/kacheln/${n}.js`),
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('steuerzentrale-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Nur die eigenen Dateien. GitHub und Wetter gehen immer direkt ins Netz und werden hier nie gespeichert.
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('/kurzbefehl.html')) return;
  const schluessel = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), da = await c.match(schluessel, { ignoreSearch: true });
    if (da) return da;
    // Kommt vor, wenn eine andere App auf derselben Adresse den Cache geleert hat.
    const a = await fetch(e.request);
    if (a.ok) c.put(schluessel, a.clone()).catch(() => {});
    return a;
  })());
});
