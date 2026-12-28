// Tests in echtem WebKit, der Engine von Safari und allen Apps vom Home-Bildschirm. node tests/webkit.test.mjs [Muster] [Teil/Teile]
// Braucht: apt-get install -y webkit2gtk-driver xvfb. Fehlt es, wird das laut gesagt und nicht stillschweigend übersprungen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { webkitSeite, daDriver } from './webkit.mjs';
import { daten, ZEIT, HEUTE, routinen, gymplan, gymstand } from './platzhalter.mjs';

if (!daDriver()) { console.error('WebKit fehlt: apt-get install -y webkit2gtk-driver xvfb'); process.exit(2); }
const tests = [], test = (n, f) => tests.push([n, f]), warte = ms => new Promise(r => setTimeout(r, ms));
const QUER = [1180, 820], HOCH = [820, 1180], HANDY = [450, 880] /* schmaler lässt sich das Fenster hier nicht ziehen */, TASTEN = { quer: 420, hoch: 336 };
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

// ── 2. Alles antippbar ───────────────────────────────────
/** Punkt, an dem das Element wirklich obenauf liegt */
const punktAuf = (s, sel, i) => s.js((sel, i) => {
  const e = document.querySelectorAll(sel)[i]; if (!e) return null; e.scrollIntoView({ block: 'center', inline: 'center' });
  const r = [e, ...e.querySelectorAll('*')].map(x => x.getBoundingClientRect()).filter(r => r.width > 1);
  for (const q of r) for (const fy of [.5, .25, .75, .1, .9]) for (const fx of [.5, .2, .8, .05, .95]) { const x = q.left + q.width * fx, y = q.top + q.height * fy; if (x > 1 && y > 1 && x < innerWidth - 1 && y < innerHeight - 1 && [[0, 0], [-2, 0], [2, 0]].every(([d, f]) => document.elementFromPoint(x + d, y + f)?.closest(sel) === e)) return [x, y]; }
  return null;
}, sel, i);
const oben = s => s.js(() => { const b = [...document.querySelectorAll('.schleier:not(.geht) .blatt')].at(-1); return b && { titel: b.querySelector('h2').textContent, text: b.innerText.replace(/\s+/g, ' ') }; });
const weg = async (s, sel = '[data-zu]') => { await s.js(() => { for (const b of [...document.querySelectorAll('.schleier:not(.geht)')].reverse()) b.querySelector('[data-zu]').click(); }); await bis(s, () => !document.querySelector('.schleier'), 'Fenster ist zu', 5000); };
const planSeite = (groesse, o) => seite({ groesse, daten: routinen(), zeit: ZEIT, ...o });
for (const [name, groesse] of [['iPad quer', QUER], ['iPad hochkant', HOCH], ['iPhone', HANDY]]) {
  test(`Antippen (${name}): Jeder Eintrag im Tagesplan öffnet sein eigenes Info-Fenster`, async () => {
    const s = await planSeite(groesse), fehlt = [];
    for (const tag of name === 'iPhone' ? ['0', '1'] : ['0']) {
      await s.js(n => { document.querySelector(`[data-akt=planTag][data-n="${n}"]`).click(); }, tag);
      const sel = '#plan [data-block],#plan [data-flaeche]', namen = await s.js(sel => [...document.querySelectorAll(sel)].map(e => (e.classList.contains('freizeit') ? 'Freizeit' : e.getAttribute('aria-label').replace(/, \d+:\d\d–\d+:\d\d$/, ''))), sel);
      assert.ok(namen.length > 10);
      for (const [i, n] of namen.entries()) {
        const p = await punktAuf(s, sel, i);
        if (!p) { if (n !== 'Freizeit') fehlt.push(`${n}: ganz verdeckt`); continue; }      // unter dem Schild eines Eintrags gilt der Tipp dem Eintrag
        await s.tippe(...p); const b = await oben(s);
        if (b?.titel !== n) fehlt.push(`${n}: ${b ? 'öffnet ' + b.titel : 'nichts passiert'}`); else if (!/\d+:\d\d–\d+:\d\d|\d+:\d\d Uhr/.test(b.text)) fehlt.push(n + ': ohne Uhrzeit');
        await weg(s);
      }
      if (tag === '0') for (const n of ['Morgenroutine', 'Schulweg', 'Schule', 'Puffer', 'Hockeytraining', 'Anfahrt', 'Heimweg', 'Sporttasche packen', 'Bettfertig', 'Schlafen', 'Freizeit', 'Testtermin am Abend', 'Block Eins']) assert.ok(namen.includes(n), n + ' fehlt im Plan');
    }
    assert.deepEqual(fehlt, []); return s;
  });
  test(`Antippen (${name}): Kein Tipp in den Plan geht ins Leere`, async () => {
    const s = await planSeite(groesse), leer = [];
    const stellen = await s.js(() => [...document.querySelectorAll('.pspur')].flatMap((e, i) => { const r = e.getBoundingClientRect(), hoch = r.height > r.width; return Array.from({ length: hoch ? 18 : 12 }, (_, n) => [i, hoch ? .4 : (n + .37) / 12, hoch ? (n + .37) / 18 : [.2, .5, .8][n % 3]]); }));
    for (const [i, fx, fy] of stellen) {
      const p = await s.js((i, fx, fy) => { const e = document.querySelectorAll('.pspur')[i], rolle = document.querySelector('.prollen'); let r = e.getBoundingClientRect(); if (rolle) rolle.scrollLeft += r.left + r.width * fx - innerWidth / 2; const box = document.querySelector('#raster'); r = e.getBoundingClientRect(); box.scrollTop += r.top + r.height * fy - innerHeight / 2; r = e.getBoundingClientRect(); const x = Math.round(r.left + r.width * fx), y = Math.round(r.top + r.height * fy); return [x, y, !!document.elementFromPoint(x, y).closest('[data-block],[data-flaeche]')]; }, i, fx, fy);
      await s.tippe(p[0], p[1]); const b = await oben(s);
      if (!b) leer.push([i, fx, fy]); else if (p[2] === (b.titel === 'Neuer Block')) leer.push(['Neuer Block', i, fx, fy]);
      await weg(s);
    }
    assert.deepEqual(leer, []); return s;
  });
}
test('Antippen: Freie Zeit → Block anlegen, Bearbeiten, Verschieben, Löschen und Haken an Schritten gehen', async () => {
  const s = await planSeite(QUER), plan = () => s.js(() => JSON.parse(localStorage.getItem('sz.daten.plan') ?? '{}'));
  const auf = async sel => { const p = await punktAuf(s, sel, 0); assert.ok(p, sel); await s.tippe(...p); };
  await auf('[data-block=b4]'); let b = await oben(s); assert.equal(b.titel, 'Block Vier'); assert.match(b.text, /14:00–15:30 Heute · 1 Std 30 Min/); assert.match(b.text, /Eigener Block/);
  await s.tippe('.blatt [data-form]'); await s.ruhe(500); assert.equal((await oben(s)).titel, 'Block'); await weg(s);
  await auf('[data-block=b2]'); await s.tippe('.blatt [data-schritt="1"]'); assert.deepEqual((await plan()).bloecke.find(x => x.id === 'b2').schritte.map(x => !!x.erledigt), [false, true]); await weg(s);
  await auf('[data-block=b4]'); await s.tippe('.blatt [data-schieb]'); await bis(s, () => !document.querySelector('.schleier'), 'zu'); assert.equal(await s.js(() => document.querySelector('.gewaehlt')?.dataset.block), 'b4');
  await auf('[data-flaeche][aria-label^="Morgenroutine"]'); await s.ruhe(200); assert.match((await oben(s)).text, /6:30 Handgriff Eins.*6:33 Handgriff Zwei.*6:35 Handgriff Drei/); assert.equal(await s.js(() => document.querySelector('.gewaehlt')), null);
  await s.tippe('.blatt [data-schritt="0"]'); assert.deepEqual(Object.keys((await plan()).tage.find(t => t.id === HEUTE).haken.morgenroutine), ['handgriff eins']); await weg(s);
  await auf('[data-flaeche][aria-label^="Puffer"]'); await s.tippe('.blatt [data-weg]'); await bis(s, () => !document.querySelector('.pspur').querySelector('[aria-label^="Puffer"]') && !document.querySelector('.schleier'), 'Puffer heute weg'); assert.ok(await s.js(() => !!document.querySelectorAll('.pspur')[1].querySelector('[aria-label^="Puffer"]')), 'morgen bleibt er');
  await s.tippe('#meldung button'); await bis(s, () => !!document.querySelector('.pspur').querySelector('[aria-label^="Puffer"]'), 'Rückgängig'); assert.ok((await plan()).tage[0].haken.morgenroutine, 'Haken bleiben beim Rückgängig');
  await auf('[data-flaeche][aria-label^="Schlafen"]'); await s.tippe('.blatt [data-form]'); await s.ruhe(500); await s.js(() => { const f = document.querySelectorAll('.blatt form'); const x = f[f.length - 1]; x.elements.start.value = '22:30'; }); await s.tippe('.blatt [data-fertig]'); await bis(s, () => !!document.querySelector('.pspur [aria-label^="Schlafen, 22:30"]'), 'neue Zeit nur an diesem Tag');
  await weg(s).catch(() => {}); await auf('.freizeit'); await s.tippe('.blatt [data-neu]'); await s.ruhe(500); assert.equal((await oben(s)).titel, 'Neuer Block'); await weg(s);
  await auf('[data-block=b4]'); await s.tippe('.blatt [data-weg]'); await bis(s, () => !document.querySelector('[data-block=b4]'), 'gelöscht'); return s;
});
test('Halten und ziehen verschiebt direkt, nur halten öffnet das Menü, Doppeltipp schließt nichts', async () => {
  const s = await planSeite(QUER), start = () => s.js(() => { const b = JSON.parse(localStorage.getItem('sz.daten.plan')).bloecke.find(x => x.id === 'b4'); return [b.start, b.ende]; });
  let [x, y] = await punktAuf(s, '[data-block=b4]', 0); const std = await s.js(() => document.querySelector('.pspur').getBoundingClientRect().width / 17);
  await s.ziehe([x, y], [x + std, y], { halten: 620, schritte: 12 }); await s.ruhe(300); assert.deepEqual(await start(), ['15:00', '16:30']); assert.equal(await s.js(() => document.querySelectorAll('.menue,.schleier').length), 0);
  await s.tippe('#wetter .titel'); await s.ruhe(200); await weg(s).catch(() => {});
  [x, y] = await punktAuf(s, '[data-block=b4]', 0); await s.tippe(x, y, { halten: 700 }); assert.match(await s.js(() => document.querySelector('.menue')?.innerText ?? ''), /Bearbeiten[^]*Löschen/); await s.ruhe(300); await s.js(() => { document.querySelector('.menuefang').click(); });
  await s.tippe(x, y, { mal: 2 }); await s.ruhe(400); assert.equal((await oben(s))?.titel, 'Block Vier', 'nach einem Doppeltipp steht das Fenster noch'); return s;
});
for (const [name, groesse] of [['iPad quer', QUER], ['iPad hochkant', HOCH], ['iPhone', HANDY]]) test(`Antippen (${name}): Kalender, jeder Eintrag öffnet sein Info-Fenster`, async () => {
  const s = await planSeite(groesse); await s.js(() => { document.querySelector('#termine [data-akt=woche]').click(); }); await s.ruhe(200); await bis(s, () => !document.querySelector('.faehrt'), 'Kalender steht');
  const sel = '.woche [data-wb],.woche [data-wt],.woche [data-wv]', namen = await s.js(sel => [...document.querySelectorAll(sel)].map(e => e.getAttribute('aria-label').replace(/, \d+:\d\d$/, '')), sel), fehlt = [];
  assert.ok(namen.includes('Schulweg') && namen.includes('Morgenroutine'));
  const erste = namen.map((n, i) => [n, i]).filter(([n, i]) => namen.indexOf(n) === i || i % 5 === 0);
  for (const [n, i] of erste) { const p = await punktAuf(s, sel, i); if (!p) { fehlt.push(n + ' verdeckt'); continue; } await s.tippe(...p); const b = await oben(s); if (b?.titel !== n) fehlt.push(`${n}: ${b?.titel}`); if (b?.titel !== 'Kalender') { await s.js(() => { [...document.querySelectorAll('.schleier:not(.geht)')].at(-1).querySelector('[data-zu]').click(); }); await bis(s, () => document.querySelectorAll('.schleier').length === 1, 'zu', 5000); } }
  assert.deepEqual(fehlt, []); return s;
});

for (const [name, groesse] of [['iPad quer', QUER], ['iPad hochkant', HOCH], ['iPhone', HANDY]]) test(`Antippen (${name}): Kein Text auf dem Dashboard ist tot, jede Kachel öffnet das Richtige`, async () => {
  const s = await planSeite(groesse), fehlt = [];
  assert.deepEqual(await s.js(() => { const w = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT), l = []; for (let n; (n = w.nextNode());) { const e = n.parentElement; if (!n.data.trim() || !e.getBoundingClientRect().width || e.closest('button,a,[data-akt],[role=button],input,label,.pspur,.neuzeile,[data-sonst]')) continue; l.push(n.data.trim()); } return l; }), [], 'Texte ohne Wirkung');
  for (const [sel, titel] of [['#schritt .uhr', /./], ['#termine .titel', /^Kalender$/], ['#plan .titel', /^Kalender$/], ['#projekte .wann', /^Projekt$/], ['#schule .bis', /^Hausaufgabe$/], ['#schule .ueber.k span', /^Schule$/], ['#gewohnheiten .gname b', /^Gewohnheit$/], ['#gewohnheiten .gtage .heute', /^Gewohnheiten$/], ['#wetter .leer', /^Wetter/], ['#gym .wn', /^Gym/], ['#zentrale .titel', /Einstellungen|Zentrale|Ideen-Inbox/]]) {
    const p = await punktAuf(s, sel, 0); if (!p) { fehlt.push(sel + ' nicht da'); continue; }
    await s.tippe(...p); await s.ruhe(120); const b = await oben(s); if (!titel.test(b?.titel ?? '')) fehlt.push(`${sel}: ${b?.titel ?? 'nichts'}`); await weg(s);
  }
  assert.deepEqual(fehlt, []); return s;
});

const FRUEH = ZEIT.replace(/T\d\d:\d\d/, 'T06:33');
for (const [name, groesse] of [['iPad quer', QUER], ['iPad hochkant', HOCH], ['iPhone', HANDY]]) test(`Nächster Schritt (${name}): minutengenau, früher abhaken zieht nach vorne, Antippen zeigt alles`, async () => {
  const s = await seite({ groesse, daten: routinen(), zeit: FRUEH }), t = () => s.js(() => document.querySelector('#schritt').innerText.replace(/\s+/g, ' '));
  assert.match(await t(), /Morgenroutine.*Handgriff Zwei.*danach 6:35 Handgriff Drei · Schritt 2 von 3.*noch [12] Min/i);
  await s.tippe('#schritt [data-akt=schrittFertig]'); await bis(s, () => /Handgriff Drei/.test(document.querySelector('#schritt h2').innerText), 'nächster Schritt'); assert.match(await t(), /Schritt 3 von 3.*noch [34] Min/i);
  await s.tippe('#schritt h2'); assert.match((await oben(s)).text, /6:30–7:15.*6:30 Handgriff Eins.*6:3[34] Handgriff Drei/); await weg(s);
  await s.tippe('#meldung button').catch(() => {}); return s;
});
test('Inbox „Alle ansehen“: Die Labels unter den Einträgen leuchten wie die oben', async () => {
  const d = daten(), auf = '2027-03-10T03:00:00Z', f = { status: 'einsortiert', aufgeraeumt: auf, erstellt: auf, geaendert: auf, schritte: [] };
  d.inbox = { eintraege: [...d.inbox.eintraege, { id: 'x1', text: 'Heft kaufen', art: 'todo', ziel: 'todo', ergebnis: 'To-dos · Irgendwann', ...f }, { id: 'x2', text: 'Beispieltermin', art: 'todo', ziel: 'termin', ergebnis: 'Termin · Fr 14:00', ...f }, { id: 'x3', text: 'Alter Eintrag', art: 'idee', ergebnis: 'So 14:00 eingetragen', status: 'geplant', erstellt: auf, geaendert: auf }] };
  const s = await seite({ groesse: QUER, daten: d, zeit: ZEIT }); await s.js(() => { document.querySelector('#inbox [data-akt=inboxListe]').click(); }); await s.ruhe(900);
  const stil = sel => s.js(sel => { const e = document.querySelector(sel), g = getComputedStyle(e); return [g.color, g.backgroundColor, g.borderRadius, g.fontSize]; }, sel);
  for (const art of ['todo', 'termin', 'idee']) assert.deepEqual(await stil(`.blatt .wohin .e-${art}`), await stil(`.blatt button.etikett.e-${art}`));
  assert.match((await oben(s)).text, /Heft kaufen ?TO-DO ?Irgendwann.*Beispieltermin ?TERMIN ?Fr 14:00/s);
  await s.tippe('.blatt [data-akt=inboxSchritt][data-id=x3]'); assert.match(await s.js(() => document.querySelector('.menue').innerText), /Löschen/); await s.ruhe(300); await s.js(() => { document.querySelector('.menuefang').click(); }); return s;
});

test('iPhone-Plan: Namen und Uhrzeiten liegen nie übereinander, auch beim Rollen', async () => {
  const s = await planSeite(HANDY), fehlt = await s.js(async () => {
    const a = document.querySelector('#app'), l = new Set(), lies = () => { const T = [...document.querySelectorAll('.pspur :is(b,small)')].map(e => { const g = document.createRange(); g.selectNodeContents(e); return [e.textContent, g.getBoundingClientRect(), e.parentElement]; }).filter(([, r]) => r.width && r.bottom > 0 && r.top < innerHeight); T.forEach(([n, r], i) => T.slice(i + 1).forEach(([m, q]) => { if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 2 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 5) l.add(n + ' × ' + m); })); };
    const roll = [...document.querySelectorAll('#app,#raster')].find(e => e.scrollHeight > e.clientHeight + 50 && getComputedStyle(e).overflowY !== 'visible') ?? a;
    for (let y = 0; y < roll.scrollHeight; y += 23) { roll.scrollTop = y; await new Promise(r => requestAnimationFrame(r)); lies(); } return [...l]; });
  assert.deepEqual(fehlt, []); return s;
});

// ── 3. Tastatur nur auf Antippen ─────────────────────────
/** Oberkante des obersten Fensters Bild für Bild, während f läuft */
const fahrtVon = async (s, sel) => s.js(async sel => {
  const e = [...document.querySelectorAll(sel)].findLast(e => e.getBoundingClientRect().width), l = [], t = performance.now();
  return new Promise(ok => { let geklickt = false; const n = () => { const b = [...document.querySelectorAll('.schleier:not(.geht) .blatt')].at(-1); if (b) l.push(Math.round(b.getBoundingClientRect().top)); if (!geklickt) { geklickt = true; e.click(); } if (performance.now() - t < 1500) requestAnimationFrame(n); else ok(l); }; requestAnimationFrame(n); });
}, sel);
const zuck = l => l.slice(1).reduce((n, y, i) => n + (y > l[i] + 1 ? y - l[i] : 0), 0);   // wie weit es zwischendurch wieder herunterfährt
for (const [name, groesse] of [['iPad quer', QUER], ['iPad hochkant', HOCH], ['iPhone', HANDY]]) test(`Tastatur (${name}): Kein Fenster holt sie von selbst, beim Antippen bleibt das Feld frei`, async () => {
  const s = await planSeite(groesse, { tastatur: TASTEN }), fehlt = [], gesehen = new Set();
  const wege = await s.js(() => [...new Set([...document.querySelectorAll('#app [data-akt]')].map(e => e.dataset.akt))]);
  for (const akt of wege) {
    if (!await s.js(a => !![...document.querySelectorAll(`#app [data-akt="${a}"]`)].find(e => e.getBoundingClientRect().width), akt)) continue;
    const l = await fahrtVon(s, `#app [data-akt="${akt}"]`), z = await s.js(() => ({ titel: [...document.querySelectorAll('.schleier:not(.geht) .blatt h2')].at(-1)?.textContent, tasten: tastatur.hoehe(), feld: document.activeElement?.matches('.blatt input,.blatt textarea') ?? false, felder: document.querySelectorAll('.blatt input:not([type=checkbox]):not([type=file]):not([type=range]):not([type=time]):not([type=date]),.blatt textarea').length }));
    if (z.titel) {
      gesehen.add(z.titel);
      if (z.tasten || z.feld) fehlt.push(`${akt} (${z.titel}): Tastatur geht von selbst auf`);
      if (zuck(l) > 2) fehlt.push(`${akt} (${z.titel}): wackelt um ${zuck(l)} px beim Öffnen`);
      if (z.felder) {
        await s.tippe('.blatt input:not([type=checkbox]):not([type=file]):not([type=range]):not([type=time]):not([type=date]),.blatt textarea'); await bis(s, () => tastatur.hoehe() > 0, akt + ': Tastatur nach dem Antippen', 3000); await s.ruhe(900);
        const f = await s.js(() => { const r = document.activeElement.getBoundingClientRect(), k = [...document.querySelectorAll('.schleier:not(.geht) .blattkopf')].at(-1).getBoundingClientRect(); return [r.top - k.bottom, innerHeight - tastatur.hoehe() - r.bottom, k.top]; });
        if (f[0] < 0 || f[1] < 0 || f[2] < 0) fehlt.push(`${akt} (${z.titel}): Feld oder Kopf verdeckt ${f.map(Math.round)}`);
      }
    }
    await s.js(() => { document.activeElement?.blur(); document.querySelector('.menuefang')?.click(); }); await s.ruhe(320);
    await weg(s); await s.js(() => { for (const m of document.querySelectorAll('.menuefang')) m.click(); });
    await s.js(() => { document.querySelector('.aufnahme [data-mikro=weg],.aufnahme [data-mikro=zu]')?.click(); });
  }
  console.log('      Fenster:', [...gesehen].join(', '));
  assert.ok(gesehen.size >= 8, [...gesehen].join()); assert.deepEqual(fehlt, []); return s;
});

// ── 6. Selbst gesucht: Mikro, App-Wechsel, Drehen, offline ──
/** Mikrofon, das eine Stimme nachmacht. window.nein = true lehnt ab */
const MIKRO = `Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { window.gefragt = (window.gefragt ?? 0) + 1; if (window.nein) throw new DOMException('nein', 'NotAllowedError');
  const c = new AudioContext(), z = c.createMediaStreamDestination(), g = c.createGain(), l = c.createOscillator(), w = c.createOscillator(), t = c.createGain(); g.gain.value = .4; w.frequency.value = 3; t.gain.value = .3; w.connect(t).connect(g.gain); l.type = 'sawtooth'; l.frequency.value = 180; l.connect(g).connect(z); l.start(); w.start(); c.resume(); return z.stream; } } });
if (!localStorage.getItem('hoeren.da')) localStorage.setItem('hoeren.da', '"fastconformer-de-1"');`;
const ARBEITER = satz => p => (p === 'hoeren/arbeiter.js' ? `onmessage = ({ data: d }) => { if (d.art === 'bereit') return postMessage({ art: 'bereit', ms: 900 }); const s = d.ton.length / d.rate; setTimeout(() => postMessage({ art: 'text', nr: d.nr, text: s > .5 ? ${JSON.stringify(satz)} : '', ms: 300, sekunden: s }), 30); }` : null);
const karte = s => s.js(() => document.querySelector('.aufnahme')?.innerText ?? '');
for (const [name, groesse] of [['iPad quer', QUER], ['iPhone', HANDY]]) test(`Sprechen (${name}): zuhören, mitschreiben, Fenster ohne Tastatur; ablehnen und nochmal`, async () => {
  const s = await seite({ groesse, daten: daten(), tastatur: TASTEN, extra: { skript: MIKRO }, ersatz: ARBEITER('Heute um 23 Uhr ins Bett') });
  await s.tippe('#mikro'); await bis(s, () => /23 Uhr/.test(document.querySelector('.aufnahme')?.innerText), 'schreibt mit', 9000);
  await s.tippe('.aufnahme .welle'); await bis(s, () => /Ins Bett um 23:00/.test(document.querySelector('.pverstanden')?.innerText), 'Vorschau', 9000); assert.equal(await s.js(() => tastatur.hoehe()), 0, 'keine Tastatur'); await weg(s);
  await s.js(() => { window.nein = true; }); await s.tippe('#mikro'); await bis(s, () => /nicht erlaubt/.test(document.querySelector('.aufnahme')?.innerText), 'sagt, dass das Mikrofon fehlt', 9000);
  await s.js(() => { window.nein = false; [...document.querySelectorAll('.aufnahme button')].find(b => /Nochmal/.test(b.innerText)).click(); }); await bis(s, () => /23 Uhr/.test(document.querySelector('.aufnahme')?.innerText), 'nach dem Erlauben geht es', 9000);
  // Mitten im Satz in eine andere App: Das Gesagte darf nicht weg sein
  await s.js(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await s.ruhe(600);
  await s.js(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await bis(s, () => !document.querySelector('.aufnahme') && /23 Uhr|23:00/.test(document.querySelector('.blatt')?.innerText + (localStorage.getItem('sz.daten.inbox') ?? '')), 'Gesagtes ist noch da', 6000); return s;
});
for (const [name, a, b] of [['quer → hoch', QUER, HOCH], ['hoch → quer', HOCH, QUER]]) test(`Drehen (${name}) mit offenem Fenster und Tastatur: alles bleibt im Bild`, async () => {
  const s = await planSeite(a, { tastatur: TASTEN }), fehlt = [];
  const lage = wo => s.js(wo => { const l = [], b = [...document.querySelectorAll('.schleier:not(.geht) .blatt')].at(-1), r = b.getBoundingClientRect(), k = b.querySelector('.blattkopf').getBoundingClientRect(), f = document.activeElement?.matches('.blatt input,.blatt textarea') && document.activeElement.getBoundingClientRect(); if (k.top < 0 || r.left < -1 || r.right > innerWidth + 1) l.push('Fenster draußen'); if (r.bottom < innerHeight - tastatur.hoehe() - 1) l.push('Lücke unten'); if (f && (f.top < k.bottom || f.bottom > innerHeight - tastatur.hoehe())) l.push('Feld verdeckt'); if (document.querySelector('#app').scrollWidth > innerWidth) l.push('Seite zu breit'); return l.map(x => wo + ': ' + x); }, wo);
  const steht = async () => { await s.ruhe(350); await bis(s, () => !document.querySelector('.faehrt'), 'Fenster steht', 6000); await s.ruhe(60); };
  for (const akt of ['termin', 'projekt', 'gewohnheitListe', 'woche', 'planAendern']) {
    await s.js(a => { document.querySelector(`#app [data-akt="${a}"]`).click(); }, akt); await s.ruhe(500);
    const feld = await s.js(() => { const f = [...document.querySelectorAll('.blatt textarea,.blatt input[type=text]')].at(-1); f?.focus(); return !!f; });
    await s.groesse(...b); await steht(); fehlt.push(...await lage(akt + (feld ? ' mit Tastatur' : ''))); await s.js(() => { document.activeElement?.blur(); }); await steht(); fehlt.push(...await lage(akt + ' danach'));
    await weg(s); await s.groesse(...a); await s.ruhe(200);
  }
  assert.deepEqual(fehlt, []); return s;
});
test('App-Wechsel: Was im Feld stand, ist nach dem Neuladen wieder da', async () => {
  const s = await planSeite(QUER);
  for (const [akt, feld] of [['termin', 'titel'], ['aufgabe', 'aufgabe'], ['projekt', 'name'], ['planAendern', 'text']]) {
    await s.js(a => { document.querySelector(`#app [data-akt="${a}"]`).click(); }, akt); await s.ruhe(600);
    const n = await s.js(() => { const f = document.querySelector('.blatt input[type=text],.blatt textarea'); f.value = 'Angefangener Text'; f.dispatchEvent(new Event('input', { bubbles: true })); return f.name; });
    await s.neu(); await s.ruhe(700); assert.equal(await s.js(n => document.querySelector(`.blatt [name="${n}"]`)?.value, n), 'Angefangener Text', `${akt}, ${feld}`);
    await s.js(() => { document.querySelector('.blatt [data-zu]').click(); }); await s.ruhe(500); await s.js(() => { [...document.querySelectorAll('.menue button')].at(-1)?.click(); }); await bis(s, () => !document.querySelector('.schleier'), 'zu', 5000);
  }
  return s;
});
test('Offline: Die App startet, zeigt alles und nimmt Eingaben an', async () => {
  let aus = false; const s = await planSeite(QUER, { netz: (p, a) => (aus ? (a.destroy(), true) : false) });
  await s.js(() => navigator.serviceWorker.ready.then(() => 1)); await s.neu(); await s.ruhe(500); aus = true; await s.neu(); await s.ruhe(700);
  assert.match(await s.js(() => document.querySelector('#schritt').innerText), /Beispielschritt/); await s.tippe('.pspur [aria-label^="Morgenroutine"]'); assert.equal((await oben(s)).titel, 'Morgenroutine'); await weg(s); return s;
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
