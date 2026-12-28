// Gemeinsames für die Browser-Tests: kleiner Webserver, nachgebautes GitHub und Wetter, feste Uhrzeit.
// Es geht nie eine echte Anfrage raus und es sind nie echte Daten im Spiel.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const lade = () => { try { return require('playwright'); } catch { return require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); } };
export const { chromium, webkit } = lade();
export const WURZEL = path.resolve(import.meta.dirname, '..');
const ART = { mjs: 'text/javascript', wasm: 'application/wasm', html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', woff2: 'font/woff2' };

/** ersatz(pfad, text) kann Dateien verändern, z. B. um eine neue Version vorzutäuschen */
/** netz(pfad, antwort, inhalt) = true: hat selbst geantwortet, z. B. langsam oder mit Abriss */
export function server(ersatz, dazu = {}, netz) {
  return new Promise(ok => {
    const s = http.createServer((q, a) => {
      const neu = dazu[new URL(q.url, 'http://x').pathname.slice(1)];
      if (neu != null) return a.writeHead(200, { 'Content-Type': 'text/javascript;charset=utf-8' }).end(neu);
      const p = path.join(WURZEL, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
      if (!p.startsWith(WURZEL) || !fs.existsSync(p)) return a.writeHead(404).end();
      const r = path.relative(WURZEL, p), kopf = { 'Content-Type': (ART[path.extname(p).slice(1)] ?? 'text/plain') + ';charset=utf-8' }, inhalt = ersatz?.(r, p) ?? fs.readFileSync(p);
      if (netz?.(r, a, inhalt, kopf)) return;
      a.writeHead(200, kopf).end(inhalt);
    }).listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, zu: () => s.close() }));
  });
}

/** GitHub im Speicher: dateien = { 'pfad': 'inhalt' } */
export class FalschesGitHub {
  constructor(dateien = {}, { token = 'github_pat_test', commits = [] } = {}) { this.dateien = { ...dateien }; this.token = token; this.commits = commits; this.schreiben = []; this.vorSchreiben = null; this.repos = {}; }
  sha(t) { return createHash('sha1').update(t).digest('hex'); }
  antwort(status, daten) { return { status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: typeof daten === 'string' ? daten : JSON.stringify(daten) }; }
  async route(r) {
    const q = r.request(), u = new URL(q.url()), kopf = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: kopf });
    return r.fulfill(this.bearbeite(q.method(), decodeURIComponent(u.pathname), q.postDataJSON?.(), (await q.allHeaders()).authorization));
  }
  bearbeite(m, p, daten, auth) {
    const fremd = /^\/repos\/([^/]+\/[^/]+)$/.exec(p)?.[1];
    if (fremd && this.repos[fremd]) return this.antwort(200, { private: false, pushed_at: this.repos[fremd] });
    if (auth !== 'Bearer ' + this.token) return this.antwort(401, { message: 'Bad credentials' });
    const rest = p.replace(/^\/repos\/[^/]+\/[^/]+/, '');
    if (rest === '') return this.antwort(200, { private: true, permissions: { push: true }, pushed_at: '2027-03-10T08:00:00Z' });
    if (rest === '/commits') return this.antwort(200, this.commits.map(([t, d], i) => ({ sha: 'c' + i, commit: { message: t, committer: { date: d } } })));
    if (rest.startsWith('/commits/')) return this.antwort(200, { files: (this.commits[+rest.slice(10)]?.[2] ?? []).map(filename => ({ filename, status: 'modified' })) });
    if (rest.startsWith('/git/trees/')) return this.antwort(200, { tree: Object.entries(this.dateien).map(([path, t]) => ({ path, type: 'blob', sha: this.sha(t) })) });
    if (rest.startsWith('/git/blobs/')) { const t = Object.values(this.dateien).find(x => this.sha(x) === rest.split('/').pop()); return t == null ? this.antwort(404, {}) : { ...this.antwort(200, t), contentType: 'text/plain;charset=utf-8' }; }
    const datei = rest.replace('/contents/', '');
    if (m === 'GET') {
      if (this.dateien[datei] != null) return this.antwort(200, { sha: this.sha(this.dateien[datei]), content: Buffer.from(this.dateien[datei]).toString('base64').replace(/.{60}/g, '$&\n') });
      const l = Object.entries(this.dateien).filter(([k]) => k.startsWith(datei + '/')).map(([k, t]) => ({ type: 'file', name: k.slice(datei.length + 1), sha: this.sha(t) }));
      return l.length ? this.antwort(200, l) : this.antwort(404, { message: 'Not Found' });
    }
    this.vorSchreiben?.(datei);
    const da = this.dateien[datei];
    if (da != null && daten.sha !== this.sha(da)) return this.antwort(409, { message: 'sha passt nicht' });
    if (da == null && daten.sha) return this.antwort(409, { message: 'gibt es nicht' });
    const text = Buffer.from(daten.content, 'base64').toString('utf8');
    this.dateien[datei] = text;
    this.schreiben.push([datei, daten.message]);
    return this.antwort(200, { content: { sha: this.sha(text) } });
  }
  json(name) { return JSON.parse(this.dateien[`dashboard-daten/${name}.json`]); }
}

/** regenAb: volle Stunde, ab der es 4 Stunden regnet. Wie beim echten Dienst steht der Regen einer Stunde beim nächsten Eintrag. */
export function falschesWetter({ tag, temp = 6, gefuehlt = 3, regenAb = null, code = 0, wind = 10 }) {
  const time = [], t = [], g = [], p = [], mm = [], c = [], w = [];
  for (let i = 0; i < 72; i++) {
    const d = new Date(`${tag}T00:00`); d.setHours(i);
    time.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:00`);
    const nass = regenAb != null && i > regenAb && i <= regenAb + 4;
    t.push(temp); g.push(gefuehlt); p.push(nass ? 80 : 5); mm.push(nass ? 1 : 0); c.push(nass ? 61 : code); w.push(wind);
  }
  return { hourly: { time, temperature_2m: t, apparent_temperature: g, precipitation_probability: p, precipitation: mm, weather_code: c, wind_speed_10m: w } };
}

/** Bildschirmtastatur wie auf iOS nachgestellt, läuft in der Seite */
export const BILDSCHIRMTASTATUR = ({ quer, hoch, verzug = 130 }) => {
  let zu = 0, uhr;
  const v = new EventTarget(), breite = () => document.documentElement.clientWidth, ganz = () => innerHeight;
  Object.defineProperties(v, { height: { get: () => ganz() - zu }, width: { get: breite }, offsetTop: { get: () => 0 }, offsetLeft: { get: () => 0 }, scale: { get: () => 1 } });
  Object.defineProperty(window, 'visualViewport', { value: v });
  window.tastatur = { an: true, hoehe: () => zu, setze(h) { if (h !== zu) { zu = h; v.dispatchEvent(new Event('resize')); } } };
  const feld = () => document.activeElement?.matches('textarea,input:not([type=checkbox],[type=file],[type=date],[type=time])');
  const los = () => { clearTimeout(uhr); uhr = setTimeout(() => window.tastatur.setze(feld() && window.tastatur.an ? (breite() > ganz() ? quer : hoch) : 0), verzug); };
  addEventListener('focusin', los); addEventListener('focusout', los); addEventListener('resize', los);
};

/**
 * Seite mit fester Uhrzeit und vorbereiteten Daten.
 * daten = { plan: {...}, … }, wetter = Antwort von Open-Meteo, messung = { radar, station } von Bright Sky, github = FalschesGitHub
 */
export async function seite(browser, url, { groesse = [1366, 1024], dichte = 1, zeit, daten = {}, wetter, messung, github, touch = false, token, sw = false, vorher, tastatur, blur = true, rand } = {}) {
  const k = await browser.newContext({ viewport: { width: groesse[0], height: groesse[1] }, deviceScaleFactor: dichte, hasTouch: touch, isMobile: touch, locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: sw ? 'allow' : 'block' });
  const s = await k.newPage();
  s.fehler = []; s.setDefaultTimeout(8000);
  s.on('pageerror', e => s.fehler.push(String(e)));
  s.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) s.fehler.push(m.text()); });
  await k.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const u = r.request().url();
    if (u.startsWith('https://api.github.com')) return github && !github.aus ? github.route(r) : r.abort();
    if (u.startsWith('https://api.open-meteo.com') && wetter) return r.fulfill({ json: wetter, headers: { 'access-control-allow-origin': '*' } });
    if (u.startsWith('https://api.brightsky.dev') && messung) { const d = messung[u.includes('/radar') ? 'radar' : 'station']; return d ? r.fulfill({ json: d, headers: { 'access-control-allow-origin': '*' } }) : r.abort(); }
    return r.abort();
  });
  if (zeit) await s.clock.install({ time: new Date(zeit) });
  await s.addInitScript(({ daten, token }) => {
    if (localStorage.getItem('sz.test')) return;
    localStorage.setItem('sz.test', '1');
    for (const [n, d] of Object.entries(daten)) localStorage.setItem('sz.daten.' + n, JSON.stringify(d));
    if (token) localStorage.setItem('sz.geraet.token', JSON.stringify(token));
  }, { daten, token });
  // Bildschirmtastatur wie auf iOS: Sie kommt erst nach dem Antippen und meldet sich nur über visualViewport
  if (tastatur) await s.addInitScript(BILDSCHIRMTASTATUR, tastatur);
  if (vorher) await vorher(s);
  // Notch und Home-Balken wie in der App vom Home-Bildschirm
  if (rand) await (await k.newCDPSession(s)).send('Emulation.setSafeAreaInsetsOverride', { insets: rand });
  await s.goto(url);
  // Ohne Grafikchip kostet Weichzeichnen bis zu 1 s pro Bild und verfälscht alle Gesten
  if (!blur) await s.addStyleTag({ content: '*{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}' });
  await s.evaluate(() => document.fonts.ready);
  if (zeit) await s.clock.runFor(600);
  await s.waitForTimeout(250);
  return s;
}
