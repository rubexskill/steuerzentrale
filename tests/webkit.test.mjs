// Tests in echtem WebKit, der Engine von Safari und allen Apps vom Home-Bildschirm. node tests/webkit.test.mjs [Muster] [Teil/Teile]
// Braucht: apt-get install -y webkit2gtk-driver xvfb. Fehlt es, wird das laut gesagt und nicht stillschweigend übersprungen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { webkitSeite, daDriver } from './webkit.mjs';
import { daten, ZEIT } from './platzhalter.mjs';

if (!daDriver()) { console.error('WebKit fehlt: apt-get install -y webkit2gtk-driver xvfb'); process.exit(2); }
const tests = [], test = (n, f) => tests.push([n, f]), warte = ms => new Promise(r => setTimeout(r, ms));
const QUER = [1180, 820], HOCH = [820, 1180], HANDY = [393, 852], TASTEN = { quer: 420, hoch: 336 };
const bis = async (s, f, was, ms = 30e3, ...a) => { for (const t = Date.now(); Date.now() - t < ms; await warte(150)) { const w = await s.js(f, ...a); if (w) return w; } throw new Error('Nicht eingetreten: ' + was); };

// ── 1. Spracherkennung laden ─────────────────────────────
const MODELL = /^hoeren\/(?:modell\/|ort-wasm-simd-threaded\.wasm)/;
const offen = new Set(), seite = async o => { const s = await webkitSeite(o); offen.add(s); return s; };
const hoerSeite = o => seite({ groesse: QUER, daten: daten(), ...o });
const oeffneSprechen = s => s.js(async () => { document.querySelector('[data-akt=einstellungen]').click(); await new Promise(r => setTimeout(r, 500)); });
const zeile = s => s.js(() => document.querySelector('[data-hoergruppe]')?.innerText ?? '');
const tippeHoer = (s, w) => s.tippe(`[data-hoer=${w}]`);
/** langsames Netz: Byte pro Sekunde je Verbindung */
const langsam = (a, inhalt, kopf, rate) => { a.writeHead(200, { ...kopf, 'Content-Length': inhalt.length }); let n = 0; const u = setInterval(() => { const st = Math.round(rate / 20); a.write(inhalt.subarray(n, n + st)); n += st; if (n >= inhalt.length) { clearInterval(u); a.end(); } }, 50); a.on('close', () => clearInterval(u)); return true; };

test('Sprache laden: gedrosseltes Netz, läuft von 0 bis 100 % durch, nichts im Service-Worker-Cache', async () => {
  const s = await hoerSeite({ netz: (p, a, i, k) => MODELL.test(p) && langsam(a, i, k, 9e6) });
  await oeffneSprechen(s); await tippeHoer(s, 'lade');
  const stufen = new Set();
  for (const t = Date.now(); Date.now() - t < 60e3; await warte(250)) { const z = await zeile(s); const m = /Lädt: (\d+) %/.exec(z); if (m) stufen.add(+m[1]); else if (/Ausprobieren/.test(z)) break; else assert.doesNotMatch(z, /Tippen macht/); }
  assert.match(await zeile(s), /Ausprobieren/); assert.ok(stufen.size > 12, 'Fortschritt läuft laufend mit: ' + [...stufen]);
  assert.equal(await s.js(async () => { let n = 0; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) if (/modell\/|\.wasm$/.test(r.url)) n++; return n; }), 0);
  return s;
});
test('Sprache laden: Abrisse, Serverfehler und kaputte Teile holt sie selbst nach', async () => {
  const mal = {}, s = await hoerSeite({ ersatz: (p, v) => (p === 'hoeren/modell.js' ? fs.readFileSync(v, 'utf8').replace('[1000, 3000, 8000, 15000]', '[50, 100, 200, 400]').replace('STILLE = 20e3', 'STILLE = 900') : null),
    netz: (p, a, i, k) => {
      if (!MODELL.test(p)) return false;
      const n = mal[p] = (mal[p] ?? 0) + 1;
      if (/03\.bin/.test(p) && n < 3) { a.writeHead(200, { ...k, 'Content-Length': i.length }); a.write(i.subarray(0, 1e6)); setTimeout(() => a.destroy(), 60); return true; }
      if (/07\.bin/.test(p) && n < 2) { a.writeHead(503, k).end('weg'); return true; }
      if (/11\.bin/.test(p) && n < 2) { const j = Buffer.from(i); j[5000] ^= 1; a.writeHead(200, k).end(j); return true; }
      if (/15\.bin/.test(p) && n < 2) { a.writeHead(200, { ...k, 'Content-Length': i.length }); a.write(i.subarray(0, 5e5)); return true; }   // hängt
      return false;
    } });
  await oeffneSprechen(s); await tippeHoer(s, 'lade');
  await bis(s, () => /Ausprobieren/.test(document.querySelector('[data-hoergruppe]')?.innerText), 'geladen');
  assert.deepEqual([3, 7, 11, 15].map(n => mal[`hoeren/modell/${String(n).padStart(2, '0')}.bin`]), [3, 2, 2, 2]);
  return s;
});
test('Sprache laden: Bei Fehlern steht der echte Grund da, Tippen und Neustart machen dort weiter', async () => {
  let art = 'ok', geholt = 0;
  const s = await hoerSeite({ ersatz: (p, v) => (p === 'hoeren/modell.js' ? fs.readFileSync(v, 'utf8').replace('[1000, 3000, 8000, 15000]', '[20, 20]').replace('STILLE = 20e3', 'STILLE = 700') : null),
    netz: (p, a, i, k) => {
      if (!MODELL.test(p)) return false;
      geholt++;
      const spaet = Number(/(\d+)\.bin/.exec(p)?.[1] ?? 0) >= 12;
      if (!spaet || art === 'ok2') return false;
      if (art === 'weg') { a.destroy(); return true; }
      if (art === 'haengt') { a.writeHead(200, k); a.write(i.subarray(0, 1000)); return true; }
      a.writeHead(404, k).end(); return true;
    } });
  const warteFehler = () => bis(s, () => { const t = document.querySelector('[data-hoergruppe]')?.innerText ?? ''; return /Tippen macht/.test(t) && t; }, 'Fehler steht da');
  await oeffneSprechen(s); await tippeHoer(s, 'lade');
  assert.match(await warteFehler(), /Der Server antwortet mit Fehler 404\. Tippen macht bei \d\d % weiter/);
  art = 'weg'; await tippeHoer(s, 'lade'); await warte(200); assert.match(await warteFehler(), /Der Server ist gerade nicht erreichbar/);
  art = 'haengt'; await tippeHoer(s, 'lade'); await warte(200); assert.match(await warteFehler(), /zu langsam oder hängt/);
  await s.js(() => { Object.defineProperty(Navigator.prototype, 'onLine', { configurable: true, get: () => false }); }); art = 'weg';
  await tippeHoer(s, 'lade'); await warte(200); assert.match(await warteFehler(), /Keine Internetverbindung/);
  assert.match(await s.js(() => localStorage.getItem('sz.geraet.protokoll')), /Spracherkennung laden: Der Server antwortet mit Fehler 404 \(server: 12\.bin\)/);
  art = 'ok2'; geholt = 0; await s.neu(); await oeffneSprechen(s); await tippeHoer(s, 'lade');
  await bis(s, () => /Ausprobieren/.test(document.querySelector('[data-hoergruppe]')?.innerText), 'geladen');
  assert.ok(geholt <= 21, 'lädt nur den Rest: ' + geholt);
  return s;
});
test('Sprache laden: kein Platz auf dem Gerät wird so gesagt, sofort und ohne Endlosschleife', async () => {
  const s = await hoerSeite({ extra: { skript: `const alt=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(w,k){if(/\\/(?:[4-9]|\\d\\d)$/.test(k))throw new DOMException('Encountered full disk','QuotaExceededError');return alt.call(this,w,k)};` } });
  await oeffneSprechen(s); await tippeHoer(s, 'lade');
  assert.match(await bis(s, () => { const t = document.querySelector('[data-hoergruppe]')?.innerText ?? ''; return /Tippen macht/.test(t) && t; }, 'Fehler'), /Kein Platz/);
  return s;
});

// ── Ablauf ───────────────────────────────────────────────
const filter = process.argv[2], [teil, teile] = (process.argv[3] ?? '1/1').split('/').map(Number);
const reihe = tests.filter(([n]) => !filter || new RegExp(filter).test(n)).filter((_, i) => i % teile === teil - 1);
let schlecht = 0;
const e2 = process.env.WK_BILD;      // Datei für ein Bild vom letzten Zustand
for (const [name, f] of reihe) {
  const t = Date.now();
  try { const s = await f(); if (s) { const f = await s.fehler(); assert.deepEqual(f.filter(x => !/^console: .*Failed to load resource/.test(x)), [], 'Fehler in der Konsole'); } console.log('ok   ', name, `(${((Date.now() - t) / 1000).toFixed(1)} s)`); }
  catch (e) { schlecht++; console.log('FEHLT', name, '\n     ', String(e.stack ?? e).split('\n').slice(0, 14).join('\n      ')); }
  finally { for (const s of offen) { if (e2) await s.bild(e2).catch(() => {}); await s.zu(); offen.delete(s); } }
}
console.log(schlecht ? `${schlecht} fehlgeschlagen` : 'Alles bestanden');
process.exit(schlecht ? 1 : 0);
