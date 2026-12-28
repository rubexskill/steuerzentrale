// Echtes WebKit (dieselbe Engine wie Safari auf iPad und iPhone) über WebDriver steuern. Kein Paket nötig, nur:
//   apt-get install -y webkit2gtk-driver xvfb
// Nachgestellt sind: iPad-Größe, Start vom Home-Bildschirm (navigator.standalone), Finger, iOS-Tastatur, Uhrzeit, Mikrofon, GitHub.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { server, BILDSCHIRMTASTATUR } from './hilfen.mjs';

export const daDriver = () => fs.existsSync('/usr/bin/WebKitWebDriver');
const warte = ms => new Promise(r => setTimeout(r, ms));
let schirme = 100 + process.pid % 500 * 60;      // eigener Bereich je Prozess, sonst nehmen sich parallele Läufe gegenseitig den Bildschirm weg

/** Läuft vor der App. Alles, was hier fehlt, ist echt. */
function vorspann({ zeit, daten, token, tastatur, github, standalone = true, tasten, extra }) {
  const F = globalThis.wk = { fehler: [], netz: [] };
  addEventListener('error', e => F.fehler.push(`${e.message} ${e.filename?.split('/').pop() ?? ''}:${e.lineno ?? ''}`));
  addEventListener('unhandledrejection', e => F.fehler.push('Promise: ' + (e.reason?.stack ?? e.reason)));
  for (const n of ['error']) { const alt = console[n]; console[n] = (...a) => { F.fehler.push('console: ' + a.map(String).join(' ')); alt.apply(console, a); }; }
  addEventListener('securitypolicyviolation', e => F.fehler.push(`CSP: ${e.violatedDirective} ${e.blockedURI}`));
  if (zeit) {
    const Echt = Date, ab = Number(sessionStorage.wkZeit ?? new Echt(zeit).getTime()), start = Echt.now();
    F.vor = 0;
    const jetzt = () => ab + F.vor + Echt.now() - start;
    addEventListener('pagehide', () => { sessionStorage.wkZeit = jetzt(); });
    globalThis.Date = class extends Echt { constructor(...a) { super(...(a.length ? a : [jetzt()])); } static now() { return jetzt(); } };
  }
  const mm = matchMedia.bind(window);
  window.matchMedia = q => (/display-mode/.test(q) ? Object.assign(new EventTarget(), { matches: standalone && /standalone/.test(q), media: q, addListener() {} }) : /any-pointer:\s*coarse/.test(q) ? { matches: true, media: q, addEventListener() {} } : mm(q));
  if (standalone) Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true, configurable: true });
  if (!localStorage.getItem('sz.test')) {
    localStorage.setItem('sz.test', '1');
    for (const [n, d] of Object.entries(daten ?? {})) localStorage.setItem('sz.daten.' + n, JSON.stringify(d));
    if (token) localStorage.setItem('sz.geraet.token', JSON.stringify(token));
    if (tasten) localStorage.setItem('sz.geraet.tasten', JSON.stringify(tasten));
  }
  // Nach außen geht nie etwas (außer extra.netz)
  const holen = window.fetch.bind(window);
  window.fetch = (u, o) => { const url = new URL(u?.url ?? u, location.href); F.netz.push(url.href.slice(0, 200)); if (url.origin !== location.origin && !(extra?.netz ?? []).some(h => url.host.endsWith(h))) return Promise.reject(new TypeError('Load failed')); return holen(u, o); };
}

/**
 * Öffnet die App in WebKit. groesse = [Breite, Höhe] in CSS-Pixeln.
 * Rückgabe: { js(f, ...args), tippe(x, y | Selektor), doppelt, ziehe, taste(text), bild(datei), dreh(b, h), neu(), fehler(), zu() }
 */
export async function webkitSeite({ url, groesse = [1180, 820], zeit, daten, token, tastatur, tasten, standalone, extra, ersatz, netz, proxy = false } = {}) {
  const schirm = ':' + schirme++, port = 5000 + schirme;
  const X = spawn('Xvfb', [schirm, '-screen', '0', '1600x1600x24', '-nolisten', 'tcp'], { stdio: 'ignore' });
  const opt = { zeit, daten, token, standalone, tasten, extra };
  const skript = `(${vorspann})(${JSON.stringify(opt)});\n${tastatur ? `(${BILDSCHIRMTASTATUR})(${JSON.stringify(tastatur)});` : ''}\n${extra?.skript ?? ''}`;
  const S = url ? null : await server((p, voll) => {
    const eigen = ersatz?.(p, voll);
    if (p === 'index.html') return String(eigen ?? fs.readFileSync(voll)).replace(/<meta charset[^>]*>/i, '$&<script src="wk-vor.js"></script>');
    return eigen;
  }, { 'wk-vor.js': skript }, netz);
  const umwelt = { ...process.env, DISPLAY: schirm, GDK_BACKEND: 'x11', LIBGL_ALWAYS_SOFTWARE: '1', GTK_A11Y: 'none', NO_AT_BRIDGE: '1' };
  if (!proxy) for (const k of Object.keys(umwelt)) if (/_proxy$/i.test(k)) delete umwelt[k];
  await warte(250);
  const D = spawn('/usr/bin/WebKitWebDriver', ['--port=' + port], { env: { ...umwelt, TZ: 'Europe/Berlin' }, stdio: 'ignore' });
  const ruf = async (m, p, k) => {
    const a = await fetch(`http://127.0.0.1:${port}${p}`, { method: m, ...(k && { body: JSON.stringify(k) }), signal: AbortSignal.timeout(90e3) }), d = await a.json();
    if (d.value?.error) throw new Error(`${d.value.error}: ${d.value.message}`);
    return d.value;
  };
  for (let i = 0; i < 60; i++) { try { await ruf('GET', '/status'); break; } catch { await warte(100); } }
  const sitz = await ruf('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'MiniBrowser', 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation', '--autoplay-policy=allow'] } } } });
  const P = '/session/' + sitz.sessionId, r = (m, p, k) => ruf(m, P + p, k);
  await r('POST', '/timeouts', { script: 80000, pageLoad: 60000 });
  const s = {
    version: sitz.capabilities.browserVersion, url: S?.url ?? url,
    /** f läuft in der Seite, darf ein Promise liefern */
    async js(f, ...args) {
      const a = await r('POST', '/execute/async', { script: `const fertig=arguments[arguments.length-1],a=[...arguments].slice(0,-1);Promise.resolve().then(()=>(${f})(...a)).then(w=>fertig({w}),e=>fertig({f:String(e?.stack??e)}))`, args });
      if (a.f) throw new Error(a.f);
      return a.w;
    },
    async groesse(b, h) {
      let g;
      for (let i = 0; i < 25; i++) {
        g = await s.js(() => [innerWidth, innerHeight]);
        if (g[0] === b && g[1] === h) return g;
        const w = await r('GET', '/window/rect');
        await r('POST', '/window/rect', { x: 0, y: 0, width: w.width + b - g[0], height: w.height + h - g[1] });
        await warte(150);
      }
      throw new Error(`Fenster bleibt bei ${g}`);
    },
    async neu() { await r('POST', '/refresh', {}); await s.ruhe(); },
    async ruhe(ms = 350) { await s.js(() => document.fonts.ready.then(() => 1)); await warte(ms); },
    async stelle(x, y) {
      if (typeof x === 'number') return [Math.round(x), Math.round(y)];
      // Wie ein Mensch: erst tippen, wenn nichts mehr fährt und das Ziel zu sehen ist
      let p = null;
      for (let i = 0, vor; i < 50; i++) {
        p = await s.js(sel => { const e = [...document.querySelectorAll(sel)].findLast(e => e.getBoundingClientRect().width); if (!e) return null; let q = e.getBoundingClientRect(); if (q.top < 0 || q.bottom > innerHeight) { e.scrollIntoView({ block: 'center' }); q = e.getBoundingClientRect(); } return [q.left + q.width / 2, q.top + q.height / 2, document.querySelector('.faehrt') ? 1 : 0]; }, x);
        if (p && vor && !p[2] && Math.hypot(p[0] - vor[0], p[1] - vor[1]) < .5) break;
        vor = p; await warte(60);
      }
      if (!p) throw new Error('Nicht da: ' + x);
      return p.slice(0, 2).map(Math.round);
    },
    /** Echter Fingertipp */
    async tippe(x, y, { halten = 40, mal = 1 } = {}) {
      const [a, b] = await s.stelle(x, y), l = [];
      for (let i = 0; i < mal; i++) l.push({ type: 'pointerMove', duration: 0, x: a, y: b }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: halten }, { type: 'pointerUp', button: 0 }, { type: 'pause', duration: 60 });
      await r('POST', '/actions', { actions: [{ type: 'pointer', id: 'finger', parameters: { pointerType: 'touch' }, actions: l }] });
      await warte(30);
    },
    async ziehe([x1, y1], [x2, y2], { halten = 30, schritte = 8 } = {}) {
      const l = [{ type: 'pointerMove', duration: 0, x: x1, y: y1 }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: halten }];
      for (let i = 1; i <= schritte; i++) l.push({ type: 'pointerMove', duration: 20, x: Math.round(x1 + (x2 - x1) * i / schritte), y: Math.round(y1 + (y2 - y1) * i / schritte) });
      await r('POST', '/actions', { actions: [{ type: 'pointer', id: 'finger', parameters: { pointerType: 'touch' }, actions: [...l, { type: 'pause', duration: 120 }, { type: 'pointerUp', button: 0 }] }] });
      await warte(30);
    },
    async taste(text) { await r('POST', '/actions', { actions: [{ type: 'key', id: 'tasten', actions: [...text].flatMap(t => [{ type: 'keyDown', value: t }, { type: 'keyUp', value: t }]) }] }); },
    async bild(datei) { const b = Buffer.from(await r('GET', '/screenshot'), 'base64'); if (datei) fs.writeFileSync(datei, b); return b; },
    fehler: () => s.js(() => globalThis.wk?.fehler ?? []),
    async zu() { await ruf('DELETE', P).catch(() => {}); D.kill(); X.kill(); S?.zu(); },
  };
  try { await s.groesse(...groesse); await r('POST', '/url', { url: s.url }); await s.groesse(...groesse); await s.ruhe(600); } catch (e) { await s.zu(); throw e; }
  return s;
}
