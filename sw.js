// Service Worker: App startet offline. Version immer zusammen mit js/version.js hochzählen.
const VERSION = 19;
const CACHE = `steuerzentrale-v${VERSION}`;
const DATEIEN = [
  './', 'index.html', 'manifest.json', 'css/app.css', 'fonts/inter.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['ablaeufe', 'ablauffenster', 'akt', 'anziehen', 'app', 'aufraeumen', 'blatt', 'einstellungen', 'eintraege', 'entwurf', 'farben', 'feder', 'figur', 'gehirn', 'geste', 'gesundheit', 'gesundheitsfenster', 'github', 'gymdaten', 'gymplan', 'mikro', 'hausaufgaben', 'hausaufgabentext', 'hilfe', 'hoehe', 'info', 'klausur', 'koerper', 'koerper-pfade', 'leiste', 'lernen', 'lernplantext', 'mischen', 'hoerwahl', 'netz', 'netz3d', 'planbefehl', 'planer', 'planwunsch', 'protokoll', 'schieben', 'pool', 'rand', 'routinen', 'speicher', 'sprache', 'sync', 'tastatur', 'tresor', 'uebungsnamen', 'version', 'verteilen', 'vorlage', 'wetterdaten', 'wischen', 'woche', 'zeit'].map(n => `js/${n}.js`),
  ...['arbeiter.js', 'hoeren.js', 'merkmale.js', 'mitschnitt.js', 'modell.js', 'text.js', 'wortliste.js', 'woerter.txt', 'ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs'].map(n => `hoeren/${n}`),   // die große .wasm und das Modell liegen in IndexedDB, siehe hoeren/modell.js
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
  if (e.request.method !== 'GET' || u.origin !== location.origin || /\/kurzbefehl\.html$|\.wasm$|\/hoeren\/modell\//.test(u.pathname)) return;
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
