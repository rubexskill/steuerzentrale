// Bedienung und Aussehen im echten Browser. Start: node tests/browser.test.mjs [Filter]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium, server, seite, FalschesGitHub, falschesWetter } from './hilfen.mjs';
import { daten, notizen, COMMITS, ZEIT, HEUTE, MORGEN, stress, gymplan, gymstand, gymziele } from './platzhalter.mjs';

const s = await server(), b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--enable-unsafe-swiftshader'] });
const wetter = falschesWetter({ tag: HEUTE, temp: 3, gefuehlt: 0, regenAb: 16 });
const morgenRegen = falschesWetter({ tag: HEUTE, temp: 3, gefuehlt: 0, regenAb: 34, code: 3 });   // „morgen ab 10 Uhr Regen“
const tests = [];
const test = (name, f) => tests.push([name, f]);
const oeffne = (o = {}) => seite(b, s.url, { zeit: ZEIT, daten: daten(), wetter, blur: false, ...o });
const datei = (p, n) => p.evaluate(n => JSON.parse(localStorage.getItem('sz.daten.' + n)), n);
const block = async (p, id) => (await datei(p, 'plan')).bloecke.find(x => x.id === id);
const mitte = async (p, sel) => { const r = await p.locator(sel).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2, r]; };

/** Echte Touch-/Stift-Ereignisse über das DevTools-Protokoll */
async function finger(p) {
  const c = await p.context().newCDPSession(p);
  const t = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  return { ab: (x, y) => t('touchStart', x, y), zu: async (x, y, von, n = 8) => { for (let i = 1; i <= n; i++) await t('touchMove', von[0] + (x - von[0]) * i / n, von[1] + (y - von[1]) * i / n); }, auf: () => t('touchEnd') };
}
async function stift(p) {
  const c = await p.context().newCDPSession(p);
  const t = (type, x, y) => c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen' });
  return { ab: (x, y) => t('mousePressed', x, y), zu: async (x, y, von, n = 8) => { for (let i = 1; i <= n; i++) await t('mouseMoved', von[0] + (x - von[0]) * i / n, von[1] + (y - von[1]) * i / n); }, auf: (x, y) => t('mouseReleased', x, y) };
}

// Ränder in der App vom Home-Bildschirm: Statusleiste/Notch oben, Home-Balken unten
const IPAD = { top: 24, bottom: 20 }, IPAD26 = { top: 32, bottom: 20 }, IPHONE = { top: 59, bottom: 34 };

// ── Aussehen ─────────────────────────────────────────────
for (const [w, h, touch, rand] of [[1366, 1024], [1180, 820], [1366, 940], [1194, 834], [1024, 1366, true], [820, 1180, true], [393, 852, true], [393, 793, true], [852, 393, true],
  [1366, 1024, true, IPAD], [1366, 1024, true, IPAD26], [1376, 1032, true, IPAD26], [1210, 834, true, IPAD26], [1210, 834, true, IPAD], [1180, 820, true, IPAD], [1133, 744, true, IPAD], [820, 1180, true, IPAD], [1024, 1366, true, IPAD], [393, 852, true, IPHONE], [430, 932, true, IPHONE], [375, 812, true, IPHONE]]) {
  for (const [art, inhalt] of [['voll', daten()], ['leer', {}]]) {
    test(`Layout ${w}×${h}${rand ? ` Home-Bildschirm (oben ${rand.top})` : ''} ${art}: nichts ragt raus`, async () => {
      const g = new FalschesGitHub(notizen(), { commits: COMMITS });
      const p = await oeffne({ groesse: [w, h], touch, rand, daten: inhalt, wetter: rand ? morgenRegen : wetter, github: g, token: art === 'voll' ? 'github_pat_test' : undefined });
      await p.clock.runFor(2000); await p.waitForTimeout(300);
      const m = await p.evaluate(({ oben, unten }) => {
        const aus = [];
        for (const e of document.querySelectorAll('html,body,#app,#raster')) if (e.scrollWidth > e.clientWidth) aus.push(`${e.id || e.tagName} zu breit`);
        if (document.documentElement.scrollHeight > innerHeight) aus.push('Die Seite selbst rollt');
        // Figur und Körper ragen nie aus ihrem Feld (sonst lassen sie sich auf dem iPad verschieben)
        for (const e of document.querySelectorAll('.figur svg,.koerper svg')) if (e.getBoundingClientRect().bottom > e.closest('.karte').getBoundingClientRect().bottom - 8) aus.push('Bild ragt unten raus');
        for (const k of document.querySelectorAll('.karte')) {
          const r = k.getBoundingClientRect(), st = getComputedStyle(k);
          if (k.scrollHeight > k.clientHeight + 1) aus.push(`${k.id} zu hoch: ${k.scrollHeight - k.clientHeight}`);
          for (const e of k.querySelectorAll('*')) {
            if (!e.offsetParent || e.closest('.pfeld,svg,[hidden]')) continue;
            const q = e.getBoundingClientRect();
            if (!q.width) continue;
            if (q.right > r.right - 6 || q.left < r.left + 6 || q.bottom > r.bottom - 6 || q.top < r.top + 6) if (!e.matches('.prollen,.phoch,.lauf,.lauf i')) aus.push(`${k.id}: ${e.className || e.tagName} zu nah am Rand (${[q.left - r.left, r.right - q.right, q.top - r.top, r.bottom - q.bottom].map(Math.round)})`);
            if (e.childNodes.length && !e.children.length && e.textContent.trim()) {
              const bereich = document.createRange(); bereich.selectNodeContents(e); const tx = bereich.getBoundingClientRect(), cs = getComputedStyle(e);
              if (cs.display !== 'inline' && cs.textOverflow !== 'ellipsis' && (tx.right > q.right + 1.5 || (cs.overflowY === 'hidden' && !cs.webkitLineClamp.match(/\d/) && tx.bottom > q.bottom + 3))) aus.push(`${k.id}: Text abgeschnitten „${e.textContent}“`);
            }
          }
        }
        // Blöcke im Tagesplan überlappen nie
        for (const sp of document.querySelectorAll('.pspur')) { const l = [...sp.querySelectorAll('.block')].map(e => e.getBoundingClientRect()); l.forEach((x, i) => l.slice(i + 1).forEach(y => { if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) aus.push('Blöcke überlappen'); })); }
        // Kopfzeile überlappt nicht
        const g = document.querySelector('#gruss h1').getBoundingClientRect(), pi = document.querySelector('#pille').getBoundingClientRect();
        const range = document.createRange(); range.selectNodeContents(document.querySelector('#gruss h1'));
        if (range.getBoundingClientRect().right > pi.left && g.bottom > pi.top && pi.left > g.left + 5) aus.push('Kopf überlappt');
        if (document.querySelector('#pille').scrollWidth > document.querySelector('#pille').clientWidth + 1) aus.push('Pille zu voll');
        // Alle Gewohnheiten zu sehen, Regen ganz lesbar
        for (const z of document.querySelectorAll('#gewohnheiten .gzeile')) { const q = z.getBoundingClientRect(), l = z.parentElement.getBoundingClientRect(); if (!q.height || q.bottom > l.bottom + 1 || q.top < l.top - 1) aus.push('Gewohnheit nicht zu sehen: ' + z.textContent); }
        for (const e of document.querySelectorAll('.wregen span,.wregen small,.klausur .eine')) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') aus.push('Abgekürzt: ' + e.textContent);
        const app = document.querySelector('#app'), quer = innerWidth > innerHeight && innerHeight >= 700, kopf = document.querySelector('#gruss p').getBoundingClientRect(), r = document.querySelector('#raster').getBoundingClientRect(), fu = document.querySelector('#fuss button').getBoundingClientRect();
        if (kopf.top < oben + 6) aus.push(`Datum zu nah an der Statusleiste: ${kopf.top}`);
        if (quer) { const streifen = innerHeight - r.bottom; if (streifen > Math.max(25, unten + 6) || streifen < unten) aus.push('Streifen unten: ' + streifen); if (fu.top < r.bottom - 1 || fu.bottom > innerHeight + 1) aus.push('Fußzeile sitzt falsch'); }
        return { aus, scrollt: app.scrollHeight - app.clientHeight };
      }, { oben: rand?.top ?? 0, unten: rand?.bottom ?? 0 });
      assert.deepEqual(m.aus, []);
      if (w > h && h >= 700) assert.ok(m.scrollt <= 0, 'muss ohne Scrollen passen, zu viel: ' + m.scrollt);
      return p;
    });
  }
}

// ── Tagesplan ────────────────────────────────────────────
/** Block antippen → Info-Fenster → „Verschieben“: Der Block leuchtet und lässt sich ziehen. */
const info = async (p, f, x, y) => { await f.ab(x, y); await f.auf(x, y); await p.clock.runFor(450); };
const waehle = async (p, f, x, y) => { await info(p, f, x, y); await p.locator('.blatt [data-schieb]').click(); await p.clock.runFor(700); };
/** Block antippen → „Bearbeiten“ */
const formularVon = async (p, f, x, y) => { await info(p, f, x, y); await p.locator('.blatt [data-form]').click(); await p.clock.runFor(700); };
const proStunde = async p => (await p.locator('.pspur').first().boundingBox()).width / 15;
for (const [art, mach] of [['Finger', finger], ['Apple Pencil', stift]]) {
  test(`Plan (${art}): antippen und ziehen verschiebt, 15-Min-Raster, andere Zeile`, async () => {
    const p = await oeffne({ touch: art === 'Finger' }), f = await mach(p), std = await proStunde(p);
    const [x, y] = await mitte(p, '[data-block=b4]');
    await f.ab(x, y); await f.zu(x + std, y, [x, y]); await f.auf(x + std, y);
    assert.equal((await block(p, 'b4')).start, '14:00', 'nicht ausgewählt: bewegt sich nicht'); assert.equal(await p.locator('.gewaehlt').count(), 0);
    await waehle(p, f, x, y); assert.ok(await p.locator('[data-block=b4].gewaehlt').count(), 'leuchtet'); assert.equal(await p.locator('.schleier').count(), 0);
    await f.ab(x, y); await f.zu(x + std * 1.3, y, [x, y]); await p.clock.runFor(40);
    assert.ok(await p.locator('[data-block=b4].zieht').count());
    assert.equal(await p.locator('.pblase').textContent(), '15:15–16:45');
    await f.auf(x + std * 1.3, y); await p.clock.runFor(300);
    let e = await block(p, 'b4');
    assert.deepEqual([e.datum, e.start, e.ende], [HEUTE, '15:15', '16:45']);
    assert.equal(await p.locator('.schleier').count(), 0, 'öffnet dabei keine Details');
    // in die Zeile "Morgen"
    const [x2, y2] = await mitte(p, '[data-block=b4]'), [, ym] = await mitte(p, '.pspur >> nth=1');
    await f.ab(x2, y2); await f.zu(x2 - std * 2, ym, [x2, y2]); await f.auf(x2 - std * 2, ym);
    e = await block(p, 'b4');
    assert.deepEqual([e.datum, e.start, e.ende], [MORGEN, '13:15', '14:45']);
    assert.equal(await p.locator('.pspur >> nth=1 >> [data-block=b4]').count(), 1);
    return p;
  });
  test(`Plan (${art}): Länge an beiden Rändern ändern`, async () => {
    const p = await oeffne({ touch: art === 'Finger' }), f = await mach(p), std = await proStunde(p);
    let [m, y, r] = await mitte(p, '[data-block=b5]');
    let x = r.x + r.width - 5;
    await f.ab(x, y); await f.zu(x + std * .5, y, [x, y]); await f.auf(x + std * .5, y);
    assert.deepEqual(await block(p, 'b5').then(e => [e.start, e.ende]), ['17:30', '19:00'], 'erst auswählen');
    await waehle(p, f, m, y);
    await f.ab(x, y); await f.zu(x + std * .5, y, [x, y]); await f.auf(x + std * .5, y); await p.clock.runFor(300);
    assert.deepEqual(await block(p, 'b5').then(e => [e.start, e.ende]), ['17:30', '19:30']);
    [, y, r] = await mitte(p, '[data-block=b5]'); x = r.x + 5;
    await f.ab(x, y); await f.zu(x + std, y, [x, y]); await f.auf(x + std, y); await p.clock.runFor(300);
    assert.deepEqual(await block(p, 'b5').then(e => [e.start, e.ende]), ['18:30', '19:30']);
    // nie kürzer als 15 Minuten
    [, y, r] = await mitte(p, '[data-block=b5]'); x = r.x + r.width + 4;
    await f.ab(x, y); await f.zu(x - std * 4, y, [x, y]); await f.auf(x - std * 4, y); await p.clock.runFor(300);
    assert.deepEqual(await block(p, 'b5').then(e => [e.start, e.ende]), ['18:30', '18:45']);
    return p;
  });
}
test('Plan: „Verschieben“ leuchtet, daneben tippen hebt auf und legt nichts an', async () => {
  const p = await oeffne({ touch: true }), f = await finger(p), [x, y] = await mitte(p, '[data-block=b4]'), an = () => p.locator('.gewaehlt').count(), s = await p.locator('.pspur').first().boundingBox();
  await waehle(p, f, x, y); assert.equal(await an(), 1); assert.match(await p.locator('.gewaehlt').evaluate(e => getComputedStyle(e).boxShadow), /px/); assert.ok(await p.locator('.gewaehlt .griff').first().isVisible());
  await waehle(p, f, x, y); assert.equal(await an(), 1); assert.equal(await p.locator('.schleier').count(), 0);
  await p.touchscreen.tap(s.x + s.width * .57, s.y + s.height / 2); await p.clock.runFor(400);
  assert.equal(await an(), 0); assert.equal(await p.locator('.schleier').count(), 0, 'legt dabei keinen Block an');
  await waehle(p, f, x, y); await p.locator('#wetter .titel').tap(); assert.equal(await an(), 0, 'auch außerhalb');
  await p.locator('.schleier').count() && await p.keyboard.press('Escape');
  return p;
});
test('Flüssig: Ziehen, Länge und Wischen setzen das Layout nie neu', async () => {
  const p = await oeffne({ touch: true, daten: daten() }), f = await finger(p), c = await p.context().newCDPSession(p), std = await proStunde(p);
  await c.send('Performance.enable');
  const zahl = async () => Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value])).LayoutCount;
  // Zehn Bewegungen mit je einem Bild. Der Text der Blase darf sich ändern, sonst nichts.
  const miss = async (von, bis, was) => {
    await f.ab(...von); await f.zu(von[0] + (bis[0] - von[0]) * .2, von[1] + (bis[1] - von[1]) * .2, von, 3); await p.clock.runFor(40);
    const n0 = await zahl(), start = [von[0] + (bis[0] - von[0]) * .2, von[1] + (bis[1] - von[1]) * .2];
    let blasen = 0, text = '';
    for (let i = 1; i <= 10; i++) { await f.zu(start[0] + (bis[0] - start[0]) * i / 10, start[1] + (bis[1] - start[1]) * i / 10, start, 1); await p.clock.runFor(17); const n = await p.locator('.pblase').count() ? await p.locator('.pblase').textContent() : ''; if (n !== text) { text = n; blasen++; } }
    const n = await zahl() - n0;
    assert.ok(n <= blasen + 1, `${was}: ${n} Layouts bei 10 Bildern (${blasen} neue Uhrzeiten)`);
    // scharf: nur ganze Bildpunkte
    const v = await p.evaluate(() => [...document.querySelectorAll('.zieht,.gewischt,.pblase')].map(e => new DOMMatrix(getComputedStyle(e).transform)).flatMap(m => [m.e, m.f]));
    if (was === 'Wischen') assert.ok(v.length && v.every(x => Number.isInteger(x)), was + ' liegt auf halben Pixeln: ' + v);
    await f.auf(); await p.clock.runFor(600);
  };
  let [x, y, r] = await mitte(p, '[data-block=b4]');
  await waehle(p, f, x, y); await miss([x, y], [x + std * .4, y], 'Ziehen');
  [x, y, r] = await mitte(p, '[data-block=b4]'); await miss([r.x + r.width + 4, y], [r.x + r.width + 4 + std * .4, y], 'Länge');
  [x, y] = await mitte(p, '#schule .klausur'); await miss([x, y], [x - 60.7, y], 'Wischen');
  return p;
});
test('Plan: kurzes Wischen verschiebt nichts, Ränder des Tages halten', async () => {
  const p = await oeffne({ touch: true }), f = await finger(p), std = await proStunde(p);
  const [x, y] = await mitte(p, '[data-block=b4]');
  await f.ab(x, y); await p.clock.runFor(80); await f.zu(x + std * 2, y, [x, y]); await f.auf();
  assert.equal((await block(p, 'b4')).start, '14:00');
  await waehle(p, f, x, y); await f.ab(x, y); await f.zu(20, y, [x, y]); await f.auf(); await p.clock.runFor(300);
  assert.equal((await block(p, 'b4')).start, '08:00');
  const [x2, y2] = await mitte(p, '[data-block=b6]');
  await waehle(p, f, x2, y2); await f.ab(x2, y2); await f.zu(1360, y2, [x2, y2]); await f.auf();
  assert.deepEqual(await block(p, 'b6').then(e => [e.start, e.ende]), ['21:00', '23:00']);
  return p;
});
test('Plan: Antippen zeigt Infos, Bearbeiten, löschen, rückgängig', async () => {
  const p = await oeffne({ touch: true }), f = await finger(p), zwei = async () => { const [x, y] = await mitte(p, '[data-block=b4]'); await formularVon(p, f, x, y); };
  await zwei();
  assert.equal(await p.locator('.blatt [name=titel]').inputValue(), 'Block Vier');
  await p.locator('.blatt [name=titel]').fill('Neu benannt'); await p.locator('.blatt [name=ende]').fill('16:00');
  await p.locator('.blatt [data-farbe=rot]').tap(); await p.locator('.blatt [data-fertig]').tap(); await p.clock.runFor(400);
  assert.deepEqual(await block(p, 'b4').then(e => [e.titel, e.ende, e.farbe]), ['Neu benannt', '16:00', 'rot']);
  await zwei();
  await p.locator('.blatt [data-weg]').tap(); await p.clock.runFor(400);
  assert.equal(await block(p, 'b4'), undefined);
  await p.locator('#meldung button').tap();
  assert.equal((await datei(p, 'plan')).bloecke[3].titel, 'Neu benannt', 'an alter Stelle wieder da');
  return p;
});
test('Plan: freie Stelle antippen legt neuen Block an (bis zum nächsten Block)', async () => {
  const p = await oeffne({ touch: true }), std = await proStunde(p), r = await p.locator('.pspur').first().boundingBox();
  await p.touchscreen.tap(r.x + std * 8.6, r.y + r.height / 2); await p.clock.runFor(400);
  assert.match(await p.locator('.blatt').innerText(), /Freizeit[^]*16:30–17:30[^]*Davor\s+Beispiel Essen, bis 16:30/); await p.locator('.blatt [data-neu]').tap(); await p.clock.runFor(700);
  assert.deepEqual([await p.locator('.blatt [name=start]').inputValue(), await p.locator('.blatt [name=ende]').inputValue()], ['16:30', '17:30']);
  await p.locator('.blatt [data-fertig]').tap();
  assert.match(await p.locator('.blatt [data-fehler]').textContent(), /heißt/);
  await p.locator('.blatt [name=titel]').fill('Neuer Block'); await p.locator('.blatt [data-fertig]').tap(); await p.clock.runFor(400);
  assert.equal(await p.locator('.pspur >> nth=0 >> text=Neuer Block').count(), 1);
  return p;
});
test('Plan auf dem iPad hochkant: ziehen ohne dass die Seite scrollt', async () => {
  const p = await oeffne({ groesse: [820, 1180], touch: true }), f = await finger(p);
  await p.locator('#plan').scrollIntoViewIfNeeded();
  const [x, y] = await mitte(p, '[data-block=b2]'), planY = () => p.evaluate(() => Math.round(document.querySelector('#plan').getBoundingClientRect().top)), y0 = await planY(), roll = () => p.evaluate(() => document.querySelector('.prollen').scrollLeft), r0 = await roll();
  await waehle(p, f, x, y); await f.ab(x, y); await f.zu(x + 40, y + 60, [x, y]); await f.auf(); await p.clock.runFor(300);
  assert.equal(await planY(), y0, 'Tagesplan bleibt unter dem Finger stehen');
  const e = await block(p, 'b2');
  assert.deepEqual([e.datum, e.start], [MORGEN, '11:30']);
  assert.equal(await roll(), r0);
  return p;
});
test('Plan: Woche und Morgen', async () => {
  const p = await oeffne();
  await p.click('[data-akt=planTag][data-n="1"]');
  assert.deepEqual(await p.locator('.pzeile>b').allTextContents(), ['Morgen', 'Fr']);
  await p.click('#plan [data-akt=woche]'); await p.clock.runFor(500);
  assert.equal(await p.locator('.wtag').count(), 7);
  assert.equal(await p.locator('.wtag.heute [data-wb]').count(), 6);
  await p.keyboard.press('Escape'); await p.clock.runFor(400);
  assert.equal(await p.locator('.schleier').count(), 0);
  return p;
});
test('Plan: überschneidende Blöcke teilen sich die Höhe', async () => {
  const d = daten(); d.plan.bloecke.push({ id: 'z', datum: HEUTE, start: '14:30', ende: '16:00', titel: 'Doppelt', farbe: 'rot' });
  const p = await oeffne({ daten: d }), [a, z] = [await p.locator('[data-block=b4]').boundingBox(), await p.locator('[data-block=z]').boundingBox()];
  assert.ok(a.y + a.height <= z.y + 1);
  return p;
});

// ── Nächster Schritt ─────────────────────────────────────
test('Schritt: läuft laut Plan, Restzeit live, fertig, nächster, kein Start-Knopf', async () => {
  const p = await oeffne(), h = () => p.locator('#schritt h2').textContent(), T = q => p.locator('#schritt ' + q).textContent();
  assert.match(await T('.titel'), /^Läuft gerade · Block Zwei/); assert.equal(await h(), 'Erster Beispielschritt'); assert.ok(!/Los geht/.test(await T('')));
  assert.match(await T('.unter'), /^bis 13:00 · Schritt 1 von 2 · danach Block Drei$/);
  assert.equal(await T('.uhr'), 'noch 1 Std 10 Min');
  const w = () => p.locator('#schritt .lauf i').evaluate(e => Number(e.style.transform.match(/[\d.]+/)[0])), w0 = await w(); assert.ok(Math.abs(w0 - 50 / 120) < .01, 'Balken ' + w0);
  await p.clock.runFor(125e3); assert.equal(await T('.uhr'), 'noch 1 Std 8 Min'); assert.ok(await w() > w0);
  await p.click('[data-akt=schrittFertig]'); assert.equal(await h(), 'Zweiter Beispielschritt');
  await p.click('[data-akt=schrittFertig]'); assert.equal(await h(), 'Block Drei'); assert.equal(await T('.titel'), 'Nächster Schritt'); assert.match(await T('.uhr'), /^in 1 Std \d+ Min$/); assert.equal(await p.locator('#schritt .lauf').isVisible(), false);
  assert.ok(await p.locator('[data-block=b2].erledigt').count());
  return p;
});
test('Schritt: Was Kleineres aus Plan und To-dos', async () => {
  const p = await oeffne();
  await p.click('[data-akt=kleiner]'); assert.equal(await p.locator('#schritt h2').textContent(), 'Kleiner Ersatz');
  await p.click('[data-akt=kleiner]'); assert.equal(await p.locator('#schritt h2').textContent(), 'Beispielaufgabe 1');
  await p.click('[data-akt=kleinFertig]');
  assert.ok((await datei(p, 'todos')).todos.find(t => t.id === 'd1').erledigt);
  assert.equal(await p.locator('#schritt h2').textContent(), 'Erster Beispielschritt');
  return p;
});

// ── To-dos, Gewohnheiten, Schule, Gym ────────────────────
test('To-dos: abhaken, verschieben, anlegen, löschen', async () => {
  const p = await oeffne({ touch: true }), f = await finger(p);
  await p.locator('#todos .todo', { hasText: 'Beispielaufgabe 1' }).tap();
  assert.ok((await datei(p, 'todos')).todos.find(t => t.id === 'd1').erledigt);
  const [x, y] = await mitte(p, '#todos .todo[data-id=d2]');
  await f.ab(x, y); await p.clock.runFor(520); await f.auf(); await p.clock.runFor(300);
  assert.ok(!(await datei(p, 'todos')).todos.find(t => t.id === 'd2').erledigt, 'langes Drücken hakt nicht ab');
  await p.locator('.menue button', { hasText: 'Irgendwann' }).tap();
  assert.equal((await datei(p, 'todos')).todos.find(t => t.id === 'd2').wann, 'irgendwann');
  assert.match(await p.locator('#todos .reiter').textContent(), /Irgendwann · 5/);
  await p.locator('[data-akt=todoListe]').first().tap(); await p.clock.runFor(400);
  await p.locator('.blatt [data-wann=heute] input').fill('Ganz neu'); await p.locator('.blatt [data-wann=heute] input').press('Enter');
  await p.locator('.blatt [data-wann=heute] input').pressSequentially('Zweites'); await p.keyboard.press('Enter');
  assert.deepEqual((await datei(p, 'todos')).todos.slice(-2).map(t => t.titel), ['Ganz neu', 'Zweites']);
  return p;
});
test('To-dos: neue Zeile direkt in der Kachel, ohne Fenster', async () => {
  for (const [groesse, rand] of [[[1180, 820], IPAD], [[393, 852], IPHONE]]) {
    const p = await oeffne({ touch: true, groesse, rand }), n = p.locator('#todos .neuzeile input'), namen = async () => (await datei(p, 'todos')).todos.slice(-3).map(t => [t.titel, t.wann]);
    await n.scrollIntoViewIfNeeded(); await n.tap();
    for (const t of ['Eins', 'Zwei']) { await p.keyboard.type(t); await p.keyboard.press('Enter'); assert.ok(await n.evaluate(e => e === document.activeElement), 'Tastatur bleibt offen'); assert.ok(await p.locator('#todos .todo', { hasText: t }).isVisible(), t + ' ist zu sehen'); }
    await p.keyboard.type('Drei'); await p.locator('#todos .titel').evaluate(() => document.activeElement.blur());
    assert.deepEqual(await namen(), [['Eins', 'heute'], ['Zwei', 'heute'], ['Drei', 'heute']], 'daneben tippen sichert auch'); assert.equal(await p.locator('.schleier').count(), 0);
    await p.locator('[data-r=irgendwann]').tap(); await n.tap(); await p.keyboard.type('Vier'); await p.keyboard.press('Enter'); await p.keyboard.press('Enter');
    assert.deepEqual((await namen()).at(-1), ['Vier', 'irgendwann']); assert.ok(!(await n.evaluate(e => e === document.activeElement)), 'leeres Enter beendet');
    await p.context().close();
  }
});
test('Fenster wie in iOS: von unten, Fertig und Abbrechen, Herunterziehen, Nachfrage, Tastatur', async () => {
  for (const [groesse, rand] of [[[1180, 820], IPAD], [[820, 1180], IPAD], [[393, 852], IPHONE]]) {
    const p = await oeffne({ touch: true, groesse, rand }), f = await finger(p), da = () => p.locator('.schleier').count(), kopf = async () => { await steht(p); const r = await p.locator('.blattkopf').last().boundingBox(); return [r.x + r.width / 2, r.y + 20]; };
    const auf = async () => { await p.locator('#gewohnheiten .titel').tap(); await p.clock.runFor(400); await steht(p); };
    await auf();
    const r = await p.locator('.blatt').boundingBox(); assert.ok(Math.abs(r.y + r.height - groesse[1]) < 2, 'sitzt unten'); assert.deepEqual(await p.locator('.blattkopf button').allTextContents(), ['', 'Fertig']);
    let [x, y] = await kopf(); await f.ab(x, y); await f.zu(x, y + 60, [x, y], 6); await p.clock.runFor(200); await f.zu(x, y + 61, [x, y + 60], 1); await p.clock.runFor(200); await p.waitForTimeout(150); await f.auf(); await p.clock.runFor(400); assert.equal(await da(), 1, 'kurz gezogen: federt zurück');
    [x, y] = await kopf(); await f.ab(x, y); await f.zu(x, y + r.height * .6, [x, y], 8); await f.auf(); await p.clock.runFor(400); assert.equal(await da(), 0, 'weit gezogen: zu');
    // neue Gewohnheit: Liste bleibt darunter, Tastatur erst beim Antippen, Angefangenes geht nicht verloren
    await auf(); await p.locator('.blattkopf [data-neu]').tap(); await p.clock.runFor(400); assert.equal(await da(), 2);
    assert.equal(await p.evaluate(() => !!document.activeElement.name), false, 'keine Tastatur von selbst'); await p.locator('.blatt [name=name]').last().tap(); assert.deepEqual(await p.locator('.blatt').last().locator('.blattkopf button').allTextContents(), ['Abbrechen', 'Fertig']);
    await p.keyboard.type('Neu'); [x, y] = await kopf(); const h = (await p.locator('.blatt').last().boundingBox()).height;
    await f.ab(x, y); await f.zu(x, y + h * .6, [x, y], 8); await f.auf(); await p.clock.runFor(400);
    assert.equal(await da(), 2); assert.deepEqual(await p.locator('.menue button').allTextContents(), ['Weiter bearbeiten', 'Verwerfen']); await p.locator('.menue button').first().tap(); await p.clock.runFor(400); await steht(p);
    await p.locator('.blatt [data-fertig]').tap(); await p.clock.runFor(400); assert.equal(await da(), 1); assert.match(await p.locator('.blatt').textContent(), /Neu/);
    await p.locator('.blatt [data-zu]').tap(); await p.clock.runFor(400); assert.equal(await da(), 0);
    await p.context().close();
  }
});
test('Gewohnheiten: Haken, Serie, Punkte', async () => {
  const p = await oeffne();
  assert.match(await p.locator('.gzeile').first().textContent(), /3 Tage/);
  await p.click('.gkreis[data-id=lesen]');
  assert.match(await p.locator('#gewohnheiten .kopfzeile').textContent(), /heute 2\/3/);
  assert.match(await p.locator('.gzeile[data-id=lesen]').textContent(), /2 Tage/);
  await p.click('.gkreis[data-id=lesen]');
  assert.match(await p.locator('.gzeile[data-id=lesen]').textContent(), /10 Seiten offen/);
  return p;
});
test('Schule: abhaken, Links, Klausur-Chip', async () => {
  const p = await oeffne();
  assert.equal(await p.locator('.lehrer').getAttribute('href'), 'https://example.com/lehrer');
  assert.deepEqual(await p.locator('.chip').allTextContents(), ['in 7 T. · 40 %', 'in 19 T. · 0 %']);
  assert.ok(await p.locator('.chip.bald').count() === 1);
  await p.click('[data-akt=aufgabeFertig][data-id=h1]');
  assert.ok((await datei(p, 'schule')).hausaufgaben[0].erledigt);
  return p;
});
test('Gym: nichts zum Eintragen, leere Kachel sagt woher die Werte kommen', async () => {
  let p = await oeffne();
  assert.match(await p.locator('.fehlt').textContent(), /Rücken, Bizeps \+1/);
  await p.click('.gyminnen'); await p.clock.runFor(400);
  assert.equal(await p.locator('.blatt [data-art], .blatt [data-werte], .blatt input').count(), 0);
  await p.context().close();
  p = await oeffne({ daten: {} });
  assert.match(await p.locator('#gym').textContent(), /Kommt aus Apple Health/);
  assert.doesNotMatch(await p.locator('#gym').textContent(), /eintragen/);
  return p;
});
test('Gesundheit: Passwort, Kurzbefehl verschlüsselt, Kachel zeigt an, zweites Gerät', async () => {
  const g = new FalschesGitHub({ 'dashboard-daten/gym.json': JSON.stringify({ werte: {}, trainings: [{ id: 'g1', datum: HEUTE, art: 'Push' }] }) });
  const o = { daten: {}, github: g, token: 'github_pat_test' }, alt = g.dateien['dashboard-daten/gym.json'];
  const mitPasswort = async (p, w) => { await p.evaluate(() => { const k = document.createElement('button'); k.dataset.akt = 'gesundheit'; k.id = 'auf'; document.body.append(k); k.click(); k.remove(); }); await p.clock.runFor(500); await p.fill('.blatt [name=passwort]', w); await p.click('.blatt .knopf.blau'); await p.waitForTimeout(700); await p.clock.runFor(300); };
  const p = await oeffne(o); await ruhe(p);
  assert.equal(g.dateien['dashboard-daten/gym.json'], alt, 'ohne Passwort bleibt gym.json unberührt');
  await mitPasswort(p, 'kurz'); assert.match(await p.locator('[data-fehler]').textContent(), /10 Zeichen/);
  await p.fill('.blatt [name=passwort]', 'Testpasswort 1'); await p.click('.blatt .knopf.blau'); await p.locator('.blatt [name=nochmal]').waitFor();
  await p.fill('.blatt [name=nochmal]', 'Testpasswort 2'); await p.click('.blatt .knopf.blau'); assert.match(await p.locator('[data-fehler]').textContent(), /verschieden/);
  await p.fill('.blatt [name=nochmal]', 'Testpasswort 1'); await p.click('.blatt .knopf.blau'); await p.locator('.blatt [data-adresse]').waitFor(); await ruhe(p, 1500);
  assert.equal(g.json('gym').verschluesselt, 1); assert.doesNotMatch(g.dateien['dashboard-daten/gym.json'], /Push|trainings/);
  // Adresse kopieren und den Kurzbefehl nachspielen
  await p.evaluate(() => { navigator.clipboard.writeText = async t => { window.kopiert = t; }; });
  await p.click('.blatt [data-adresse]'); const adresse = await p.evaluate(() => window.kopiert);
  assert.match(adresse, /kurzbefehl\.html#[\w-]+~$/);
  const k = await p.context().newPage(), melden = [];
  k.on('console', m => m.type() === 'error' && melden.push(m.text())); k.on('request', r => melden.push(r.url()));
  if (ZEIT) await k.clock.install({ time: new Date(ZEIT) });
  const text = `Schritte: 8.432\nEnergie: 640 kcal\nAthlytic: ${JSON.stringify({ days: [{ date: HEUTE, recovery: { score: 71 }, exertion: { score: 5.2 }, sleep: { durationMinutes: 440 }, workouts: [{ type: 'Hockey', durationMinutes: 80 }] }] })}`;
  await k.goto(adresse + encodeURIComponent(text));
  assert.match(await k.locator('body').innerText(), /✓ Verschlüsselt angekommen[\s\S]*Schlaf: 7 h 20 min[\s\S]*Erholung: 71 %/);
  assert.ok(!k.url().includes('#'), 'Schlüssel steht nicht mehr in der Adresse');
  await k.goto('about:blank'); await k.goto(adresse + encodeURIComponent('Schritte: 9.001')); assert.match(await k.locator('body').innerText(), /✓/);
  await k.goto('about:blank'); await k.goto(adresse + encodeURIComponent('Schritte: ')); assert.match(await k.locator('body').innerText(), /✗ Keine Werte/);
  await k.goto('about:blank'); await k.goto(adresse.replace(/#.*/, '#quatsch~x')); assert.match(await k.locator('body').innerText(), /✗ Die Adresse/);
  assert.ok(!melden.some(u => /8\.?432|640/.test(u) && !u.startsWith('http://127')), 'keine Werte im Klartext nach draußen');
  await k.close();
  assert.doesNotMatch(g.dateien['dashboard-daten/gesundheit.json'], /schritte|Hockey|8432/); assert.ok(!g.schreiben.some(([, m]) => /\d{3}/.test(m)));
  await p.click('.blatt [data-zu]'); await p.clock.runFor(400); await p.click('#fuss button'); await p.clock.runFor(400); await p.click('.blatt [data-jetzt]'); await ruhe(p, 1500);
  assert.match(await p.locator('#gym .werte').textContent(), /71%Bereit.*7 h 20 min.*5,2\/10Im Ziel.*640\s*9\.001 Schr\./s);
  // Zweites Gerät: falsches Passwort wird erkannt, richtiges zeigt alles
  const q = await oeffne(o); await ruhe(q); assert.match(await q.locator('#gym').textContent(), /Kommt aus Apple Health/);
  await mitPasswort(q, 'falsches Passwort'); assert.match(await q.locator('[data-fehler]').textContent(), /nicht das Passwort/);
  await q.fill('.blatt [name=passwort]', 'Testpasswort 1'); await q.click('.blatt .knopf.blau'); await q.locator('.blatt [data-adresse]').waitFor(); await ruhe(q, 1500);
  assert.match(await q.locator('#gym .werte').textContent(), /71%/); assert.equal((await datei(q, 'gym')).trainings[0].art, 'Push');
  assert.deepEqual(q.fehler, []); await q.context().close();
  return p;
});

for (const [name, groesse, rand] of [['iPad 13', [1366, 1024], IPAD], ['iPad 11', [1180, 820], IPAD], ['iPhone', [393, 852], IPHONE]]) {
  test(`Gesundheit (${name}): Erholung noch nicht berechnet, Schlaf aus Athlytic, Erkannte Felder`, async () => {
    const namen = ['days.date', 'days.recovery.score', 'days.sleep.score', 'days.sleep.durationMinutes', 'days.exertion.score', 'days.sleep.einSehrLangerErfundenerFeldnameFuerDenUmbruch'];
    const g = { tage: { '2027-03-09': { erholung: 81, belastung: 6 }, [HEUTE]: { erholung: 0, schlaf: 77, schlafMin: 500, belastung: 1.4, energie: 300, energieGesamt: 2310, energieAktiv: 640, schritte: 2100, stand: ZEIT } }, felder: { stand: ZEIT, namen, genutzt: { erholung: 'days.recovery.score', schlaf: 'days.sleep.score', schlafMin: 'days.sleep.durationMinutes', energieGesamt: 'days.energy.totalCalories', energieAktiv: 'days.energy.activeCalories' } } };
    const p = await oeffne({ groesse, rand, touch: true, token: 'github_pat_test', github: new FalschesGitHub({}), vorher: p => p.addInitScript(g => { localStorage.setItem('sz.geraet.gesundheit', JSON.stringify(g)); localStorage.setItem('sz.geraet.tresor', JSON.stringify({ gym: 'x', gesundheit: 'x' })); }, g) });
    assert.match(await p.locator('#gym .werte').textContent(), /ERHOLUNG\s*0%noch nicht berechnet.*SCHLAF\s*77%8 h 20 min.*1,4\/10.*ENERGIE\s*2310/s);
    assert.deepEqual(await p.locator('#gym .wert').evaluateAll(l => l.filter(w => [...w.children].some(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().bottom > w.getBoundingClientRect().bottom - 2)).map(w => w.textContent)), []);
    await p.locator('#gym .titel').tap(); await p.clock.runFor(500); await steht(p);
    await p.locator('.blatt [data-akt=gesundheit]').tap(); await p.clock.runFor(500); await steht(p);
    await p.locator('.blatt [data-akt=felder]').tap(); await p.clock.runFor(500); await steht(p);
    const b = p.locator('.blatt').last(), text = await b.textContent();
    assert.match(text, /Erholungdays\.recovery\.scoreSchlafdays\.sleep\.scoreBelastungKein Feld gefunden, wird geschätztEnergie \(gesamt\)days\.energy\.totalCalories\s*Energie in der Kachel/);
    await b.locator('[data-energie=aktiv]').tap(); await p.clock.runFor(300);
    assert.match(await b.textContent(), /Energie \(aktiv\)days\.energy\.activeCalories/); assert.equal(await b.locator('[data-energie=aktiv]').getAttribute('aria-pressed'), 'true');
    assert.match(await p.locator('#gym .werte').textContent(), /ENERGIE\s*640/);
    assert.equal(await b.locator('.feldliste p').count(), namen.length);
    assert.equal(await b.evaluate(e => { const i = e.querySelector('.blattinhalt'); return i.scrollWidth - i.clientWidth; }), 0);
    await p.evaluate(() => { navigator.clipboard.writeText = async t => { window.kopiert = t; }; });
    await b.locator('[data-kopieren]').tap();
    const k = await p.evaluate(() => window.kopiert);
    assert.match(k, /Schlaf: days\.sleep\.score[\s\S]*Alle Felder:\ndays\.date\n/); assert.doesNotMatch(k, /\d/, 'keine Werte in der Kopie');
    return p;
  });
}

// ── Inbox ────────────────────────────────────────────────
/** Fenster mit Tastatur: Mikro antippen, dann „Lieber schreiben“ */
const zumSchreiben = async (p, sel = '#inbox .sprich') => { await p.locator(sel).first().tap(); await p.locator('[data-mikro=schreiben]').waitFor(); await p.locator('[data-mikro=schreiben]').tap(); };
const falscheErkennung = (text, fehler) => p => p.addInitScript(([text, fehler]) => {
  window.webkitSpeechRecognition = window.SpeechRecognition = class {
    start() { setTimeout(() => (fehler ? (this.onerror?.({ error: fehler }), this.onend?.()) : this.onresult?.({ results: [[{ transcript: text }]] })), 50); }
    stop() { setTimeout(() => this.onend?.(), 50); } abort() {}
  };
}, [text, fehler]);
test('Inbox: halten, sprechen, loslassen speichert mit Etikett', async () => {
  for (const [text, art] of [['am Sonntag mit Oma backen', 'termin'], ['ich muss noch Milch kaufen', 'todo'], ['Lampe mit Sensor bauen', 'idee'], ['bis Freitag muss ich noch lesen', 'todo']]) {
    const p = await oeffne({ touch: true, vorher: falscheErkennung(text) }), f = await finger(p), [x, y] = await mitte(p, '.sprich');
    await f.ab(x, y); await p.clock.runFor(400);
    assert.equal(await p.locator('.aufnahme p').textContent(), text);
    await f.auf(); await p.clock.runFor(300);
    const e = (await datei(p, 'inbox')).eintraege.at(-1);
    assert.deepEqual([e.text, e.art, e.status], [text, art, 'neu']);
    assert.match(await p.locator('.neuzahl').textContent(), /4 neu/);
    assert.equal(await p.locator('.schleier,.aufnahme').count(), 0);
    await p.context().close();
  }
});
test('Inbox: Spracherkennung nicht erlaubt öffnet das Textfeld mit Diktat-Hinweis und merkt es sich', async () => {
  const p = await oeffne({ touch: true, vorher: falscheErkennung('', 'service-not-allowed') });
  await p.locator('#mikro').tap(); await p.clock.runFor(700); await steht(p);
  assert.equal(await p.locator('.aufnahme').count(), 0); assert.match(await p.locator('.blatt .diktat').innerText(), /Mikrofon der Tastatur/);
  await p.fill('.blatt textarea', 'Getippte Idee'); await p.locator('.blatt .knopf.blau').tap();
  assert.equal((await datei(p, 'inbox')).eintraege.at(-1).text, 'Getippte Idee');
  assert.match(await p.evaluate(() => localStorage.getItem('sz.geraet.protokoll')), /Mikro: service-not-allowed/);
  await p.locator('.blatt [data-zu]').tap(); await p.clock.runFor(700); await steht(p);
  await p.locator('#mikro').tap(); assert.equal(await p.locator('.aufnahme').count(), 0); assert.equal(await p.locator('.blatt textarea').evaluate(e => e === document.activeElement), false, 'beim nächsten Mal gleich das Textfeld, die Tastatur erst beim Antippen');
  return p;
});
test('Inbox: „Lieber schreiben“ öffnet das Textfeld, Etikett wechselt', async () => {
  const p = await oeffne({ touch: true });
  await p.locator('#inbox .etikett').first().tap();
  assert.equal((await datei(p, 'inbox')).eintraege[0].art, 'termin');
  await zumSchreiben(p, '#mikro'); await p.clock.runFor(300);
  assert.equal(await p.locator('.blatt textarea').evaluate(e => e === document.activeElement), false, 'Tastatur erst beim Antippen');
  return p;
});

// ── Kopf, Wetter ─────────────────────────────────────────
test('Kopf: Begrüßung, Limits, Status', async () => {
  const p = await oeffne();
  assert.match(await p.locator('#gruss').textContent(), /Mittwoch, 10. März · SchultagGuten Morgen, Test/);
  assert.match(await p.locator('#pille').textContent(), /Sitzungslimit 30 %neu ab 15:20.*Wochenlimit 60 %neu ab So 15:00 · Beispiel.*Claude Code baut: Projekt Eins/s);
  assert.equal(await p.locator('#pille a').getAttribute('href'), 'https://example.com/auftrag');
  await p.locator('[data-akt=limits]').first().click();
  assert.equal(await p.locator('.blatt input').count(), 0, 'Limits trägt niemand von Hand ein'); assert.match(await p.locator('.blatt').textContent(), /Sitzungslimit.*30 %.*Wochenlimit.*60 %/s);
  await p.clock.setFixedTime(new Date('2027-03-10T19:00:00+01:00')); await p.clock.runFor(31e3);
  return p;
});
test('Wetter: Anzieh-Tipp, Regen, Figur, Ort fehlt', async () => {
  let p = await oeffne();
  assert.match(await p.locator('#wetter').textContent(), /3°\s*ab\s16\sUhr\sRegen\s*Anziehen · 11–14\sUhrDaunenjacke, Mütze, Schal\+ Regenjacke einpacken\s*Stand 11:50 · neu um 12:20/);
  assert.deepEqual(await p.locator('.figur [data-ebene]').evaluateAll(l => l.map(e => e.dataset.ebene)), ['haende', 'langeHose', 'schuhe', 'hals', 'daunenjacke', 'kopf', 'schal', 'muetze']);
  await p.context().close();
  p = await oeffne({ wetter: falschesWetter({ tag: HEUTE, temp: 27, gefuehlt: 27 }) });
  assert.match(await p.locator('#wetter').textContent(), /27°.*T-Shirt, kurze Hose/s);
  await p.context().close();
  p = await oeffne({ wetter: undefined });
  assert.match(await p.locator('#wetter').textContent(), /keine Verbindung/);
  return p;
});

// ── Abgleich ─────────────────────────────────────────────
const ruhe = async (p, ms = 600) => { for (let i = 0; i < 6; i++) { await p.clock.runFor(ms); await p.waitForTimeout(60); } };
const json = (n, d) => ({ [`dashboard-daten/${n}.json`]: JSON.stringify(d, null, 2) + '\n' });
test('Abgleich: verbinden, holen, schreiben, Claude ändert, Löschen kommt an', async () => {
  const g = new FalschesGitHub({ 'start.md': '# Start', ...json('todos', { todos: [{ id: 'fern', titel: 'Aus dem Repo', wann: 'heute' }] }) }, { commits: COMMITS });
  const p = await oeffne({ daten: {}, github: g });
  await p.click('#fuss button'); await p.clock.runFor(400);
  await p.fill('[name=token]', 'quatsch'); await p.click('.blatt [data-token] .knopf.blau');
  assert.match(await p.locator('[data-fehler]').textContent(), /github_pat_/);
  await p.fill('[name=token]', 'github_pat_falsch'); await p.click('.blatt [data-token] .knopf.blau'); await ruhe(p);
  assert.match(await p.locator('[data-fehler]').textContent(), /ungültig/);
  await p.fill('[name=token]', 'github_pat_test'); await p.click('.blatt [data-token] .knopf.blau'); await ruhe(p);
  assert.match(await p.locator('#todos').textContent(), /Aus dem Repo/);
  assert.deepEqual(g.schreiben, [], 'leere Vorgaben werden nicht geschrieben');
  assert.match(await p.locator('#fuss').textContent(), /Abgeglichen/);
  // hier abhaken → landet im Repo
  await p.click('#todos .todo'); await ruhe(p, 1500);
  assert.ok(g.json('todos').todos[0].erledigt);
  assert.equal(g.schreiben.at(-1)[1], 'Dashboard-Sync: todos');
  // Claude schreibt einen Plan
  Object.assign(g.dateien, json('plan', { bloecke: [{ id: 'c1', datum: HEUTE, start: '12:00', ende: '13:00', titel: 'Von Claude', farbe: 'blau' }] }));
  await p.clock.fastForward(5 * 60e3 + 1000); await ruhe(p);
  assert.match(await p.locator('#schritt h2').textContent(), /Von Claude/);
  // Claude löscht ihn wieder
  Object.assign(g.dateien, json('plan', { bloecke: [] }));
  await p.clock.fastForward(5 * 60e3 + 1000); await ruhe(p);
  assert.equal(await p.locator('[data-block]').count(), 0);
  return p;
});
test('Abgleich: gleichzeitig geändert (409) und kaputte Datei', async () => {
  const g = new FalschesGitHub({ ...json('todos', { todos: [{ id: 'a', titel: 'A', wann: 'heute' }, { id: 'b', titel: 'B', wann: 'heute' }] }), 'dashboard-daten/schule.json': '{ kaputt' });
  const p = await oeffne({ daten: {}, github: g, token: 'github_pat_test' });
  await ruhe(p);
  assert.match(await p.locator('#fuss').textContent(), /schule.json ist kein gültiges JSON/);
  g.vorSchreiben = () => { g.vorSchreiben = null; Object.assign(g.dateien, json('todos', { todos: [{ id: 'a', titel: 'A', wann: 'heute' }, { id: 'b', titel: 'B neu', wann: 'heute' }, { id: 'c', titel: 'C', wann: 'heute' }] })); };
  await p.click('#todos .todo >> nth=0'); await ruhe(p, 1500);
  const t = g.json('todos').todos;
  assert.deepEqual(t.map(x => x.titel), ['A', 'B neu', 'C']);
  assert.ok(t[0].erledigt, 'eigener Haken bleibt');
  assert.equal(g.dateien['dashboard-daten/schule.json'], '{ kaputt', 'kaputte Datei wird nie überschrieben');
  return p;
});
test('Abgleich: offline ändern, später nachholen', async () => {
  const g = new FalschesGitHub(json('todos', { todos: [{ id: 'a', titel: 'A', wann: 'heute' }] }));
  const p = await oeffne({ daten: {}, github: g, token: 'github_pat_test' });
  await ruhe(p);
  g.aus = true;
  await p.click('#todos .todo'); await ruhe(p, 1500);
  assert.match(await p.locator('#fuss').textContent(), /Offline/);
  g.aus = false; await p.evaluate(() => dispatchEvent(new Event('online'))); await ruhe(p, 1500);
  assert.ok(g.json('todos').todos[0].erledigt);
  return p;
});
test('Schlüssel steht nirgends außer im Gerät', async () => {
  const g = new FalschesGitHub(json('todos', { todos: [] })), fremd = [];
  const p = await oeffne({ github: g, token: 'github_pat_test' });
  p.on('request', r => { if (!r.url().startsWith('https://api.github.com') && JSON.stringify(r.headers()).includes('github_pat_test')) fremd.push(r.url()); });
  await ruhe(p); await p.click('#wetter .frisch'); await ruhe(p);
  assert.deepEqual(fremd, []);
  assert.ok(!Object.values(g.dateien).join().includes('github_pat'));
  assert.ok(!(await p.content()).includes('github_pat_test'));
  return p;
});

// ── Zentrale, Projekte ───────────────────────────────────
test('Zentrale: Netz, Neues, große Ansicht mit Notiz', async () => {
  const g = new FalschesGitHub(notizen(), { commits: COMMITS });
  g.repos['wer/was'] = '2027-03-08T10:00:00Z';
  const d = daten(); d.projekte.projekte[1] = { ...d.projekte.projekte[1], repo: 'wer/was', zuletzt: null };
  const p = await oeffne({ daten: d, github: g, token: 'github_pat_test' });
  await ruhe(p); await p.locator('.neuheit').first().waitFor(); await ruhe(p);
  assert.deepEqual(await p.locator('.neuheit').allTextContents(), ['Beispielnotiz ergänztheute', 'Zweite Beispieländerunggestern']);
  assert.match(await p.locator('.projekt[data-id=p1]').textContent(), /vor 2 T\./);
  await p.click('.netz'); await p.clock.runFor(600); await p.waitForTimeout(150);
  assert.equal(await p.locator('.netzgross .netzbild.raum').count(), 1, 'in 3D');
  const [x, y] = await punktIm(p); await p.mouse.click(x, y); await p.clock.runFor(400); await p.waitForTimeout(100);
  assert.match(await p.locator('.notiz .md').textContent(), /Gehört zu/);
  assert.match(await p.locator('.notiz header small').textContent(), /^[\w/-]+\.md$/, 'Dateiname steht dabei');
  const vorher = await p.locator('.notiz header b').textContent();
  await p.click('.notiz [data-zu-notiz]'); await p.waitForTimeout(100);
  assert.notEqual(await p.locator('.notiz header b').textContent(), vorher);
  return p;
});
test('Hausaufgaben in einem Satz: Inbox → Vorschau → Schule und Tagesplan, Haken und Löschen ziehen mit', async () => {
  const p = await oeffne({ touch: true }), alt = (await datei(p, 'schule')).hausaufgaben.length;
  await zumSchreiben(p, '#mikro'); await p.clock.runFor(500);
  await p.locator('.blatt textarea').fill('Hausaufgaben: Mathe S. 84 Nr. 3 bis Montag, Englisch Vokabeln Unit 4 bis Dienstag'); await p.keyboard.press('Enter'); await p.clock.runFor(600);
  let e = (await datei(p, 'inbox')).eintraege.find(x => x.art === 'hausaufgabe'); assert.equal(e.status, 'neu', 'liegt sicher in der Inbox');
  const b = p.locator('.schleier').last().locator('.blatt'); assert.equal(await b.locator('h2').textContent(), 'Hausaufgaben');
  assert.match((await b.locator('[data-i]').allTextContents()).join('#'), /Mathe · S\. 84 Nr\. 3bis Mo, 15\. März · ca. 20 Min · .*\d+:\d\d.*#Englisch · Vokabeln Unit 4bis Di/);
  await b.locator('.knopf[data-eintragen]').tap(); await p.clock.runFor(600);
  const h = (await datei(p, 'schule')).hausaufgaben, bl = () => datei(p, 'plan').then(x => x.bloecke.filter(y => y.hausaufgabe)); assert.equal(h.length, alt + 2);
  assert.deepEqual((await bl()).map(x => [x.titel, x.art]).sort(), [['Englisch: Vokabeln Unit 4', 'lernen'], ['Mathe: S. 84 Nr. 3', 'lernen']]);
  assert.ok((await bl()).every(x => x.datum < '2027-03-16')); e = (await datei(p, 'inbox')).eintraege.find(x => x.id === e.id); assert.equal(e.status, 'erledigt');
  // Haken an der Hausaufgabe hakt den Block ab – und umgekehrt
  const m = h.find(x => x.fach === 'Mathe'), en = h.find(x => x.fach === 'Englisch'), zu = async (sel) => { for (let i = 0; i < 3 && await p.locator('.schleier').count(); i++) { await p.keyboard.press('Escape'); await p.clock.runFor(500); } await p.locator(sel).tap(); await p.clock.runFor(300); };
  await zu(`[data-akt=aufgabeFertig][data-id="${m.id}"]`); assert.ok((await bl()).find(x => x.hausaufgabe === m.id).erledigt);
  await p.clock.runFor(2000); await p.evaluate(async id => { const s = await import('./js/speicher.js'); s.aendere('plan', 'bloecke', id, { erledigt: new Date().toISOString() }); }, (await bl()).find(x => x.hausaufgabe === en.id).id);
  assert.ok((await datei(p, 'schule')).hausaufgaben.find(x => x.id === en.id).erledigt, 'Block fertig = Hausaufgabe fertig');
  return p;
});
test('Hausaufgaben: „Nichts auf“ öffnet die Eingabe für alles, Rückgängig nimmt alles zurück', async () => {
  const d = daten(); d.schule.hausaufgaben = []; const p = await oeffne({ groesse: [393, 852], rand: IPHONE, touch: true, daten: d }), vorher = (await datei(p, 'plan')).bloecke.length;
  await p.locator('#schule .leer').first().tap(); await p.clock.runFor(500);
  await p.locator('.blatt textarea').fill('Bio Buch S. 3 bis übermorgen'); assert.equal(await p.locator('.blatt [data-i]').count(), 1);
  await p.locator('.blatt [data-i]').tap(); await p.clock.runFor(500); await p.locator('[name=minuten]').fill('45'); await p.locator('[data-fertig]').tap(); await p.clock.runFor(500);
  assert.match(await p.locator('.blatt [data-i]').textContent(), /45 Min · /);
  await p.locator('.kopfrechts [data-eintragen]').tap(); await p.clock.runFor(500);
  assert.equal((await datei(p, 'plan')).bloecke.length, vorher + 1);
  await p.locator('#meldung button').tap(); await p.clock.runFor(300);
  assert.deepEqual([(await datei(p, 'plan')).bloecke.length, (await datei(p, 'schule')).hausaufgaben.length], [vorher, 0]);
  return p;
});
test('Kopfzeile: laufende Sitzungen mit Projektname, ohne Lebenszeichen „frei“, ohne Werte ein grauer Ring', async () => {
  const d = daten(), vor = min => new Date(Date.parse('2027-03-10T11:50:00+01:00') - min * 6e4).toISOString();
  d.projekte.projekte[0].repo = 'jemand/Repo-Eins';
  d.status = { laeuft: true, titel: 'repo-eins', sitzungen: { a: { repo: 'repo-eins', link: 'https://claude.ai/code/x', seit: vor(30), geaendert: vor(2) }, tot: { repo: 'uralt', geaendert: vor(90) } } }; d.limits = { sitzung: {}, woche: {} };
  const p = await oeffne({ daten: d }), pille = () => p.locator('#pille').textContent();
  assert.match(await pille(), new RegExp('Claude Code baut: ' + d.projekte.projekte[0].name)); assert.equal(await p.locator('#pille a').getAttribute('href'), 'https://claude.ai/code/x');
  assert.equal(await p.locator('#projekte .projekt').first().locator('.wann').textContent(), 'jetzt');
  assert.match(await pille(), /Sitzungslimit –noch kein Wert/); assert.doesNotMatch(await pille(), /antippen/i); assert.deepEqual(await p.locator('#pille svg text').allTextContents(), ['–', '–']);
  await p.clock.runFor(45 * 6e4); assert.match(await pille(), /Claude Code: frei/);
  return p;
});
test('Gehirn: Kamera gleitet von Notiz zu Notiz, zuletzt Bearbeitetes hat Namen, Legende steht frei', async () => {
  const p = await mitNetz({ groesse: [900, 700], ...LEICHT }); await ruhe(p); await p.locator('.neuheit').first().waitFor(); await ruhe(p);
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('sz.geraet.aktuell')).map(a => a.pfad)), ['projekte/beispiel-app.md', 'schule.md', 'gym-ideen.md', 'ferien-plan.md']);
  await p.evaluate(() => { const alt = CanvasRenderingContext2D.prototype.fillText; window.worte = new Set(); CanvasRenderingContext2D.prototype.fillText = function (t, ...r) { window.worte.add(t); return alt.call(this, t, ...r); }; });
  await p.locator('.netz').tap(); for (let i = 0; i < 6; i++) await p.clock.runFor(400);
  assert.deepEqual(await p.evaluate(() => ['Beispiel app', 'Schule', 'Gym ideen', 'Ferien plan'].filter(w => !window.worte.has(w))), []);
  const orte = []; for (let k = 0; k < 3; k++) { orte.push(await punkte(p, '.netzgross')); if (k < 2) for (let i = 0; i < 10; i++) await p.clock.runFor(400); }
  for (let k = 1; k < 3; k++) { const weg = Math.max(...orte[k].map((q, i) => Math.hypot(q[0] - orte[k - 1][i][0], q[1] - orte[k - 1][i][1]))); assert.ok(weg > 15 && weg < 700, `gleitet: ${weg}`); }
  const { b, h } = await p.evaluate(() => { const c = document.querySelector('.netzgross canvas'); return { b: c.clientWidth, h: c.clientHeight }; }); assert.ok(orte.flat().every(([x, y]) => x > 0 && y > 0 && x < b && y < h - 20), 'keine Notiz fährt aus dem Bild');
  assert.equal(await p.locator('.legende span').count(), 6); assert.equal(await p.locator('.blatt input').count(), 0);
  return p;
});
/** Wo liegt die Hülle des Gehirns auf dem Bildschirm? */
const huelle = p => p.evaluate(async () => { const { gehirn } = await import('./js/gehirn.js'), c = document.querySelector('.netzgross canvas'), r = c.getBoundingClientRect(), l = gehirn().huelle.map(q => c.punkte.wohin(q)), x = l.map(q => q[0] + r.left), y = l.map(q => q[1] + r.top), L = document.querySelector('.legende').getBoundingClientRect(), K = document.querySelector('.ganz .blattkopf').getBoundingClientRect(); return { feld: [r.left, r.top, r.width, r.height], l: Math.min(...x), r: Math.max(...x), o: Math.min(...y), u: Math.max(...y), legende: [L.top, L.bottom], kopf: K.bottom, w: innerWidth, h: innerHeight }; });
for (const [name, groesse, rand, breit, hoch] of [['iPad quer', [1366, 1024], IPAD, .78, .8], ['iPad 11 quer', [1180, 820], IPAD, .7, .78], ['iPad hoch', [1024, 1366], IPAD, .78, .8], ['iPhone', [393, 852], IPHONE, .8, .6]]) test(`Gehirn-Vollbild (${name}): füllt den ganzen Bildschirm, mittig, Legende am unteren Rand`, async () => {
  const p = await mitNetz({ groesse, rand, ...LEICHT }); await ruhe(p); await p.locator('.neuheit').first().waitFor(); await ruhe(p);
  await p.evaluate(() => { document.querySelector('#meldung').style.setProperty('--tasten', '342px'); document.querySelector('#zentrale .oeffnen').click(); });   // auch wenn noch Platz für eine Tastatur gemerkt ist
  const pruefe = async was => {
    const m = await huelle(p), t = was + ' ' + JSON.stringify(m); assert.deepEqual(m.feld, [0, 0, m.w, m.h], 'ganzer Bildschirm ' + t);
    assert.ok(m.l > 0 && m.r < m.w && m.o >= m.kopf - 4 && m.u <= m.legende[0] + 4, 'ganz zu sehen ' + t);
    assert.ok((m.r - m.l) / m.w > breit && (m.u - m.o) / m.h > hoch, 'groß genug ' + t);
    assert.ok(Math.abs((m.l + m.r) / 2 - m.w / 2) < m.w * .03 && Math.abs((m.o + m.u) / 2 - m.h / 2) < m.h * .06, 'mittig ' + t); assert.ok(m.h - m.legende[1] < 40 && m.legende[1] <= m.h - Math.min(8, rand.bottom), 'Legende unten ' + t);
  };
  await steht(p);
  for (let i = 0; i < 3; i++) { await p.clock.runFor(1700); await pruefe('Bild ' + i); }
  if (groesse[0] > 700) { await p.setViewportSize({ width: groesse[1], height: groesse[0] }); await p.waitForTimeout(150); await p.clock.runFor(4000); await steht(p); const m = await huelle(p), t = 'gedreht ' + JSON.stringify(m); assert.deepEqual(m.feld, [0, 0, m.w, m.h], t); assert.ok(m.l > 0 && m.r < m.w && m.u <= m.legende[0] + 4 && (m.r - m.l) / m.w > .68 && (m.u - m.o) / m.h > .74, t); }
  return p;
});
test('Gehirn wächst: neue Notiz erscheint mit Animation, alle anderen bleiben, Dateien sind auch Punkte', async () => {
  const g = new FalschesGitHub({ ...notizen(), 'auftraege/entwurf.png': 'x', 'dashboard-daten/gym.json': '{}' }, { commits: COMMITS }), p = await mitNetz({ github: g, ...LEICHT }); await ruhe(p); await p.locator('.neuheit').first().waitFor(); await ruhe(p); await p.clock.runFor(4000);
  const platz = () => p.evaluate(() => JSON.parse(localStorage.getItem('sz.geraet.gehirn'))), vor = await platz(), n = Object.keys(vor.platz).length;
  assert.equal(n, Object.keys(g.dateien).filter(f => !/^dashboard-daten\/.*json$/.test(f)).length, 'jede Datei ein Punkt'); assert.ok(vor.platz['auftraege/entwurf.png'] >= 0); assert.equal((await punkte(p, '.netz')).length, n);
  g.dateien['projekte/ganz-neu.md'] = '# Neu\n[[start]]';
  await p.evaluate(async () => { await (await import('./js/kacheln/zentrale.js')).lade(); }); await p.clock.runFor(150);   // ein, zwei Bilder, noch vor dem Wachsen
  const nach = await platz(); assert.deepEqual(nach.neu.includes('projekte/ganz-neu.md'), true); for (const k in vor.platz) assert.equal(nach.platz[k], vor.platz[k]);
  const i = await p.evaluate(async () => (await import('./js/netz.js')).gemerktesNetz().then(n => n.punkte.findIndex(q => q.pfad === 'projekte/ganz-neu.md'))), r = async f => (await punkte(p, f))[i][2];
  assert.ok(await r('.netz') < .05, 'fängt bei null an'); await p.clock.runFor(1600); assert.ok(await r('.netz') > .5, 'ist gewachsen');
  await p.locator('#zentrale .oeffnen').tap(); await p.clock.runFor(200); assert.ok(await r('.netzgross') < 1, 'im Vollbild auch'); await p.clock.runFor(3500); assert.ok(await r('.netzgross') > 4); assert.deepEqual((await platz()).neu, []);
  // Zweites Öffnen: nichts wächst noch einmal
  await p.locator('.blatt [data-zu]').tap(); await p.clock.runFor(500); await p.locator('#zentrale .oeffnen').tap(); await p.clock.runFor(200); assert.ok(await r('.netzgross') > 4);
  return p;
});
test('Projekte: Name öffnet die App, ohne App den Auftrag, „…“ zeigt Auftrag und Repo', async () => {
  const d = daten(); Object.assign(d.projekte.projekte[0], { app: 'https://example.com/app/', link: 'https://example.com/auftrag', repo: 'wer/was' }); Object.assign(d.projekte.projekte[1], { app: '', link: 'https://example.com/zwei' });
  const p = await oeffne({ daten: d, touch: true });
  const l = p.locator('.projekt a.name'); assert.deepEqual([await l.nth(0).getAttribute('href'), await l.nth(1).getAttribute('href')], ['https://example.com/app/', 'https://example.com/zwei']);
  await p.locator('.projekt .mehr').first().tap(); await p.clock.runFor(400);
  assert.deepEqual(await p.locator('.menue button').allTextContents(), ['Bearbeiten', 'App öffnen', 'Auftrag öffnen', 'Repo öffnen', 'Löschen']);
  await p.evaluate(() => { window.open = (...a) => { window.auf = a[0]; }; });
  await p.locator('.menue button').nth(2).tap(); assert.equal(await p.evaluate(() => window.auf), 'https://example.com/auftrag');
  return p;
});
/** Bildschirmstelle des vordersten großen Punkts, Zustand des Netzes */
const punktIm = (p, feld = '.netzgross') => p.evaluate(feld => { const c = document.querySelector(feld + ' canvas'), r = c.getBoundingClientRect(); const q = [...c.punkte].sort((a, b) => (b[2] ?? 0) - (a[2] ?? 0))[0]; return [r.left + q[0], r.top + q[1]]; }, feld);
const punkte = (p, feld) => p.evaluate(feld => document.querySelector(feld + ' canvas').punkte.map(q => q.slice(0, 3)), feld);
/** Für Tests, die nur Lage und Größe prüfen: Die Grafik malt nichts und es gibt 17 Bilder pro Sekunde. In Software dauert ein großes Bild sonst zu lange. */
const LEICHT = { vorher: p => p.addInitScript(() => { for (const n of ['drawArrays', 'drawElements']) WebGLRenderingContext.prototype[n] = () => {}; window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 58); window.cancelAnimationFrame = clearTimeout; }) };
const mitNetz = (o = {}) => oeffne({ touch: true, rand: IPAD, github: new FalschesGitHub(notizen(), { commits: COMMITS }), token: 'github_pat_test', ...o });
/** Leuchtet wirklich etwas auf dem Bild? Zählt helle lila Bildpunkte in einem Bildschirmfoto. */
const leuchtet = async (p, sel) => { const url = 'data:image/png;base64,' + (await p.locator(sel).screenshot()).toString('base64'); return p.evaluate(async url => { const i = new Image(); i.src = url; await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }), x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let j = 0; j < d.length; j += 4) if (d[j + 2] > 150 && d[j + 2] > d[j + 1] + 25) n++; return n; }, url); };
for (const [name, groesse, rand] of [['iPad', [1366, 1024], IPAD], ['iPhone', [393, 852], IPHONE]]) test(`Netz 3D (${name}): dreht sich selbst, Finger dreht, zwei Finger zoomen, Seite steht`, async () => {
  const p = await mitNetz({ groesse, rand }), f = await finger(p);
  await ruhe(p); await p.locator('.neuheit').first().waitFor(); await p.locator('.netz').scrollIntoViewIfNeeded(); await p.clock.runFor(200);
  assert.ok(await leuchtet(p, '.netz') > 60, 'Kugeln sind zu sehen');
  const gleich = (a, b) => a.every((q, i) => Math.hypot(q[0] - b[i][0], q[1] - b[i][1]) < .5), roll = () => p.evaluate(() => document.querySelector('#raster').scrollTop), r0 = await roll();
  const a = await punkte(p, '.netz'); await p.clock.runFor(4000); /* länger als die Pause an einer Notiz */ assert.ok(!gleich(a, await punkte(p, '.netz')), 'dreht sich von selbst');
  const [x, y] = await mitte(p, '.netz'), vor = await punkte(p, '.netz');
  await zuegig(p, async () => { await f.ab(x, y); await f.zu(x + 30, y - 90, [x, y], 6); }); await p.clock.runFor(60);
  assert.ok(!gleich(vor, await punkte(p, '.netz')), 'Finger dreht'); assert.equal(await roll(), r0, 'Seite bleibt stehen');
  await f.auf(); await p.clock.runFor(300);
  assert.equal(await p.locator('.schleier').count(), 0, 'Drehen öffnet nichts');
  await p.waitForTimeout(750); await p.locator('.netz').tap(); await p.clock.runFor(600); await steht(p);
  assert.equal(await p.locator('.netzgross').count(), 1);
  const breit = l => Math.max(...l.map(q => q[0])) - Math.min(...l.map(q => q[0])), b0 = breit(await punkte(p, '.netzgross'));
  const c = await p.context().newCDPSession(p), [mx, my] = await mitte(p, '.netzgross'), zwei = (type, d) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: mx - d, y: my, id: 1 }, { x: mx + d, y: my, id: 2 }] });
  await zwei('touchStart', 40); for (let d = 50; d <= 110; d += 10) await zwei('touchMove', d); await zwei('touchEnd'); await p.clock.runFor(100);
  const b1 = breit(await punkte(p, '.netzgross')); assert.ok(b1 > b0 * 1.8, `zoomt: ${b0} → ${b1}`);
  assert.equal(await p.evaluate(() => visualViewport.scale), 1, 'die Seite selbst zoomt nicht');
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.karte,.karte *')].filter(e => getComputedStyle(e).touchAction === 'none' && !e.closest('.pfeld,.netzbild')).length), 0, 'touch-action none nur auf dem Netz');
  await p.locator('.blatt [data-zu]').tap(); await p.clock.runFor(400);
  assert.equal(await p.locator('.netzgross').count(), 0); assert.ok(await leuchtet(p, '.netz') > 60, 'Kachel lebt weiter');
  return p;
});
test('Netz ohne WebGL: flach, schieben, antippen', async () => {
  const p = await mitNetz({ vorher: p => p.addInitScript(() => { const alt = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (art, ...r) { return /webgl/.test(art) ? null : alt.call(this, art, ...r); }; }) });
  await ruhe(p); await p.locator('.neuheit').first().waitFor(); await ruhe(p); assert.equal(await p.locator('.netzbild.raum').count(), 0); assert.ok(await leuchtet(p, '.netz') > 60);
  await p.locator('.netz').tap(); await p.clock.runFor(600); await steht(p);
  const [x, y] = await punktIm(p); await p.touchscreen.tap(x, y); await p.clock.runFor(400); await p.waitForTimeout(100);
  assert.equal(await p.locator('.notiz').count(), 1);
  return p;
});
test('Netz 3D: Grafik geht verloren und kommt wieder', async () => {
  const p = await mitNetz(); await ruhe(p); await p.locator('.neuheit').first().waitFor(); await ruhe(p);
  await p.evaluate(() => { const g = document.querySelector('.netz canvas').getContext('webgl'); window.v = g.getExtension('WEBGL_lose_context'); window.v.loseContext(); }); await p.clock.runFor(300); await p.waitForTimeout(100);
  await p.evaluate(() => window.v.restoreContext()); await p.waitForTimeout(200); await p.clock.runFor(300);
  assert.ok(await leuchtet(p, '.netz') > 60);
  return p;
});
test('Bösartige Inhalte werden nur als Text gezeigt', async () => {
  const x = '<img src=x onerror="window.boese=1"><script>window.boese=1</script>';
  const g = new FalschesGitHub({ 'start.md': `# ${x}\n${x}\n[k](javascript:window.boese=1) [[${x}]]` }, { commits: [[x, ZEIT]] });
  const d = daten(); d.todos.todos[1].titel = x; d.plan.bloecke[1].titel = x; d.plan.bloecke[1].farbe = 'red;background:url(//x)'; d.projekte.projekte[0].link = 'javascript:window.boese=1'; d.status.link = 'javascript:1'; d.inbox.eintraege[0].art = x; d.gym.werte.erholungText = x;
  const p = await oeffne({ daten: d, github: g, token: 'github_pat_test' });
  await ruhe(p); await p.click('.netz'); await p.clock.runFor(500); await p.waitForTimeout(150);
  await p.mouse.click(...await punktIm(p)); await p.waitForTimeout(150);
  assert.equal(await p.locator('.notiz').count(), 1);
  assert.equal(await p.evaluate(() => window.boese), undefined);
  assert.equal(await p.locator('img').count(), 0);
  assert.equal(await p.locator('a[href^="javascript"]').count(), 0);
  return p;
});

// ── Löschen ──────────────────────────────────────────────
// Fenster, die noch hereinfahren, und Listen, die noch nachrollen, erst zur Ruhe kommen lassen
const steht = p => p.waitForFunction(() => !document.querySelector('.blatt.faehrt') && !document.getAnimations().some(a => a.playState === 'running' && a.effect.getTiming().iterations !== Infinity));
// Zügige Bewegung: Die Uhr der Seite steht so lange, sonst wird auf einem langsamen Rechner ein langes Drücken daraus
const zuegig = async (p, tu) => {
  await p.clock.pauseAt(await p.evaluate(() => Date.now()) + 400);
  await tu();
  await p.clock.resume();
};
const wische = async (p, f, sel, weg, n = 0) => {
  await steht(p);
  const l = p.locator(sel).nth(n);
  await l.scrollIntoViewIfNeeded();
  const q = await l.boundingBox(), x = q.x + q.width * (sel.includes('block') ? .5 : .8), y = q.y + q.height / 2;
  await zuegig(p, async () => { await f.ab(x, y); await f.zu(x - weg, y, [x, y], 10); await f.auf(x - weg, y); });
  await p.clock.runFor(300);
  // CSS-Übergänge laufen in echter Zeit: warten, bis der Knopf ganz da oder wieder weg ist
  await p.waitForFunction(() => { const k = document.querySelector('.wischweg'); return !k || (!document.getAnimations().some(a => a.effect.target === k || a.effect.target?.classList.contains('gewischt')) && k.offsetWidth > 60); });
  return q;
};
const ARTEN = [
  // Art, Datei, Liste, Kennung, Zeile in der Kachel, Fenster mit Liste, Zeile darin
  ['todo', 'todos', 'todos', 'd2', '#todos .todo[data-id=d2]', '#todos .titel', '.blatt .gzl[data-id=d2]'],
  ['inbox', 'inbox', 'eintraege', 'e1', '#inbox .eintrag[data-id=e1]', '#inbox .titel', '.blatt .gzl[data-id=e1]'],
  ['termin', 'termine', 'termine', 't2', '#termine .termin[data-id=t2]'],
  ['block', 'plan', 'bloecke', 'b4', '[data-block=b4]'],
  ['aufgabe', 'schule', 'hausaufgaben', 'h1', '#schule .aufgabe[data-id=h1]', '#schule .titel', '.blatt .gzl[data-id=h1]'],
  ['klausur', 'schule', 'klausuren', 'k1', '#schule .klausur[data-id=k1]', '#schule .titel', '.blatt .gzl[data-id=k1]'],
  ['gewohnheit', 'gewohnheiten', 'gewohnheiten', 'klavier', '#gewohnheiten .gzeile[data-id=klavier]', '#gewohnheiten .titel', '.blatt .gzl[data-id=klavier]'],
  ['projekt', 'projekte', 'projekte', 'p1', '#projekte .projekt[data-id=p1]', '#projekte .titel', '.blatt .gzl[data-id=p1]'],
];
for (const [art, name, feld, id, zeile, fenster, inListe] of ARTEN) for (const [geraet, groesse] of [['iPad', [1366, 1024]], ['iPhone', [393, 793]]]) for (const sel of [zeile, inListe].filter(Boolean)) {
  test(`Löschen ${art} (${geraet}, ${sel === zeile ? 'Kachel' : 'Liste'}): wischen, durchwischen, Menü, rückgängig`, async () => {
    const p = await oeffne({ touch: true, groesse }), f = await finger(p), l = async () => (await datei(p, name))[feld], vorher = await l(), platz = vorher.findIndex(e => e.id === id);
    const da = async () => (await l()).some(e => e.id === id), ohne = ({ id, geaendert, ...x }) => x;
    if (sel === inListe) { await p.locator(fenster).first().tap(); await p.clock.runFor(400); }
    const ein = async () => { const alt = (await l())[platz].id; return sel.replace(/=[\w-]+\]/, `="${alt}"]`); };   // nach „Rückgängig“ neue Kennung
    // kurz wischen: Knopf bleibt stehen, Tipp daneben schließt nur
    await wische(p, f, await ein(), 60);
    assert.equal(await p.locator('.wischweg').textContent(), 'Löschen');
    const k = await p.locator('.wischweg span').boundingBox();
    assert.ok(k.width > 70 && k.width < 90, 'Knopfbreite ' + k.width);
    const zl = await p.locator(await ein()).first().boundingBox(); assert.ok(Math.abs(k.y + k.height / 2 - zl.y - zl.height / 2) < 4 && Math.abs(k.x - zl.x - zl.width - 4) < 3, 'Knopf liegt neben seiner Zeile');
    const fe = await p.locator('.schleier').count();
    await p.touchscreen.tap(...(sel === zeile ? [k.x - 30, k.y + k.height / 2] : [k.x - 60, k.y + k.height / 2])); await p.clock.runFor(400);
    assert.equal(await p.locator('.wischweg').count(), 0, 'Knopf wieder zu');
    assert.equal(await p.locator('.schleier').count(), fe, 'Tipp hat nichts geöffnet');
    assert.deepEqual((await l()).map(ohne), vorher.map(ohne), 'nichts verändert');
    // Knopf antippen löscht
    await wische(p, f, await ein(), 60); await p.locator('.wischweg span').tap(); await p.clock.runFor(400);
    assert.equal((await l()).length, vorher.length - 1);
    assert.match(await p.locator('#meldung.da').textContent(), /^Gelöscht\s*Rückgängig$/);
    await p.locator('#meldung button').tap(); await p.clock.runFor(300);
    assert.deepEqual((await l()).map(ohne), vorher.map(ohne), 'an alter Stelle wieder da');
    // ganz durchwischen löscht direkt
    const breite = (await p.locator(await ein()).first().boundingBox()).width;
    await wische(p, f, await ein(), art === 'block' ? 215 : breite * .75); await p.clock.runFor(400);
    assert.equal((await l()).length, vorher.length - 1, 'durchgewischt');
    assert.equal(await p.locator('.wischweg').count(), 0);
    await p.locator('#meldung button').tap(); await p.clock.runFor(300);
    // lange drücken
    await steht(p);
    const [x, y] = await mitte(p, await ein());
    await f.ab(x, y); await p.clock.runFor(2000);   // sehr lange
    const punkte = await p.locator('.menue button').allTextContents();
    assert.equal(punkte[0], 'Bearbeiten'); assert.equal(punkte.at(-1), 'Löschen');
    await f.auf(); await p.clock.runFor(300);
    assert.equal(await p.locator('.menue').count(), 1, 'Menü bleibt nach dem Loslassen');
    await p.locator('.menue button', { hasText: 'Bearbeiten' }).tap(); await p.clock.runFor(400);
    assert.equal(await p.locator('.blatt form [data-weg]').count(), 1, 'Formular mit Löschen');
    await p.locator('.blatt [data-zu]').last().tap(); await p.clock.runFor(400);
    await steht(p);
    const [x2, y2] = await mitte(p, await ein());
    await f.ab(x2, y2); await p.clock.runFor(900); await f.auf(); await p.clock.runFor(300);
    await p.locator('.menue button.rot').tap(); await p.clock.runFor(400);
    assert.equal((await l()).length, vorher.length - 1, 'über das Menü gelöscht');
    await p.locator('#meldung button').tap(); await p.clock.runFor(300);
    assert.ok(!(await da()), 'alte Kennung bleibt gelöscht');
    const w = (await datei(p, name)).geloescht;
    assert.ok(w.some(g => g.id === id && g.liste === feld && !Number.isNaN(Date.parse(g.geaendert))));
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    return p;
  });
}
test('Löschen: Meldung bleibt genau 5 Sekunden', async () => {
  const p = await oeffne({ touch: true }), f = await finger(p);
  await p.evaluate(() => { window.zeiten = []; new MutationObserver(() => { const da = !!document.querySelector('#meldung.da'); if (da === !(zeiten.length % 2)) zeiten.push(Date.now()); }).observe(document.body, { subtree: true, childList: true, attributes: true }); });
  await wische(p, f, '#todos .todo[data-id=d1]', 250);
  await p.clock.runFor(6000);
  const [an, aus] = await p.evaluate(() => zeiten);
  assert.ok(Math.abs(aus - an - 5000) < 250, `Meldung stand ${aus - an} ms`);
  return p;
});
test('Löschen: nach rechts, senkrecht und halb zurück löscht nichts', async () => {
  const p = await oeffne({ touch: true, groesse: [393, 793] }), f = await finger(p), n = async () => (await datei(p, 'todos')).todos.length, vorher = await n();
  await p.locator('#todos .todo[data-id=d2]').scrollIntoViewIfNeeded();
  const [x, y] = await mitte(p, '#todos .todo[data-id=d2]');
  await f.ab(x, y); await f.zu(x + 150, y, [x, y]); await f.auf(); await p.clock.runFor(300);
  assert.equal(await p.locator('.wischweg').count(), 0);
  const y0 = await p.evaluate(() => document.querySelector('#raster').scrollTop);
  await f.ab(x, y); await f.zu(x - 8, y - 200, [x, y], 12); await f.auf(); await p.clock.runFor(300); await p.waitForTimeout(150);
  assert.ok(await p.evaluate(() => document.querySelector('#raster').scrollTop) > y0 + 50, 'Seite rollt senkrecht');
  await p.locator('#todos .todo[data-id=d2]').scrollIntoViewIfNeeded();
  const [a, c] = await mitte(p, '#todos .todo[data-id=d2]');
  await f.ab(a + 100, c); await f.zu(a - 150, c, [a + 100, c]); await f.zu(a + 90, c, [a - 150, c]); await f.auf(); await p.clock.runFor(400);
  assert.equal(await n(), vorher); assert.equal(await p.locator('.wischweg').count(), 0);
  assert.ok(!(await datei(p, 'todos')).todos.find(t => t.id === 'd2').erledigt, 'nicht aus Versehen abgehakt');
  return p;
});
test('Löschen im Plan: Menü beim Stillhalten, ausgewählt losziehen verschiebt trotzdem', async () => {
  const p = await oeffne({ touch: true }), f = await finger(p), std = await proStunde(p), [x, y] = await mitte(p, '[data-block=b4]');
  await f.ab(x, y); await p.clock.runFor(600); await f.auf(); await p.clock.runFor(300);
  assert.deepEqual(await p.locator('.menue button').allTextContents(), ['Bearbeiten', 'Erledigt ✓', 'Löschen']);
  await p.touchscreen.tap(20, 20); await p.clock.runFor(100);
  assert.equal(await p.locator('.menue').count(), 0); assert.equal((await block(p, 'b4')).start, '14:00');
  if (!await p.locator('.gewaehlt').count()) await waehle(p, f, x, y);
  await f.ab(x, y); await p.clock.runFor(600); assert.equal(await p.locator('.menue').count(), 1);
  await f.zu(x + std, y, [x, y]); assert.equal(await p.locator('.menue').count(), 0, 'Menü geht beim Ziehen zu');
  await f.auf(); assert.equal((await block(p, 'b4')).start, '15:00');
  return p;
});
test('Löschen im Plan (iPad hochkant): wischen auf Block löscht, daneben rollt der Plan', async () => {
  const p = await oeffne({ touch: true, groesse: [820, 1180] }), f = await finger(p), roll = () => p.evaluate(() => document.querySelector('.prollen').scrollLeft);
  await p.locator('#plan').scrollIntoViewIfNeeded();
  const s = await p.locator('.pstunden').boundingBox(), r0 = await roll();
  await f.ab(300, s.y + 6); await f.zu(150, s.y + 6, [300, s.y + 6], 12); await f.auf(); await p.waitForTimeout(200);
  assert.ok(await roll() > r0 + 60, 'Plan rollt über die Stundenleiste');
  for (let v = -1, n; (n = await roll()) !== v; v = n) await p.waitForTimeout(120);   // Schwung ausrollen lassen
  const r1 = await roll(), [x, y] = await mitte(p, '[data-block=b4]');
  await zuegig(p, async () => { await f.ab(x, y); await f.zu(x + 80, y, [x, y], 10); await f.auf(); }); await p.waitForTimeout(100);
  assert.ok(await roll() < r1 - 40, 'nach rechts rollt auch auf einem Block');
  return p;
});
test('Löschen mit der Maus: ziehen, Rechtsklick, Woche', async () => {
  const p = await oeffne(), [x, y] = await mitte(p, '#projekte .projekt[data-id=p1]');
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 60, y, { steps: 6 }); await p.mouse.up(); await p.clock.runFor(300);
  await p.click('.wischweg span'); await p.clock.runFor(400);
  assert.equal(await p.locator('.projekt[data-id=p1]').count(), 0);
  await p.click('[data-block=b4]', { button: 'right' }); await p.clock.runFor(300);
  await p.click('.menue button.rot'); assert.equal(await block(p, 'b4'), undefined);
  await p.click('#termine [data-akt=woche]'); await p.clock.runFor(400);
  await p.click('[data-wb=b5]', { button: 'right' }); await p.clock.runFor(300); await p.click('.menue button.rot'); await p.clock.runFor(100);
  assert.equal(await p.locator('[data-wb=b5]').count(), 0); assert.equal(await block(p, 'b5'), undefined);
  return p;
});
test('Beispiel- und Testdaten: Frage, abwählen, löschen, rückgängig, Echtes bleibt', async () => {
  const d = { todos: { todos: [{ id: '1', titel: 'Test' }, { id: '2', titel: 'Mathe-Test lernen' }, { id: '3', titel: 'Testaufgabe 5' }, { id: '4', titel: 'Müll raus', beispiel: true }] },
    inbox: { eintraege: [{ id: '5', text: 'Treffen Sonntag 14 Uhr', art: 'termin' }, { id: '6', text: 'Hallo test 123', art: 'idee' }, { id: '7', text: 'Test in Physik am Freitag', art: 'termin' }] },
    schule: { hausaufgaben: [{ id: '8', fach: 'Englisch', aufgabe: 'Test' }], klausuren: [{ id: '9', fach: 'Beispielklausur', datum: MORGEN }] } };
  const p = await oeffne({ daten: d, touch: true }), titel = () => p.locator('.blatt:has([data-los]) .gzl .links').allTextContents();
  const offen = async () => { await p.locator('#fuss button').tap(); await p.clock.runFor(400); await p.locator('[data-beispiele]').tap(); await p.clock.runFor(400); };
  await offen();
  assert.deepEqual((await titel()).sort(), ['Beispielklausur', 'Hallo test 123', 'Müll raus', 'Test', 'Testaufgabe 5', 'Treffen Sonntag 14 Uhr']);
  await p.locator('.blattkopf button', { hasText: 'Abbrechen' }).tap(); await p.clock.runFor(400);
  assert.equal((await datei(p, 'todos')).todos.length, 4, 'Abbrechen löscht nichts');
  await p.locator('[data-beispiele]').tap(); await p.clock.runFor(400);
  await p.locator('.blatt .gzl', { hasText: 'Müll raus' }).tap();
  assert.equal(await p.locator('[data-los]').textContent(), '5 Einträge löschen');
  await p.locator('[data-los]').tap(); await p.clock.runFor(400);
  assert.deepEqual((await datei(p, 'todos')).todos.map(t => t.titel), ['Mathe-Test lernen', 'Müll raus']);
  assert.deepEqual((await datei(p, 'inbox')).eintraege.map(t => t.id), ['7']);
  assert.equal((await datei(p, 'schule')).klausuren.length, 0);
  assert.match(await p.locator('#meldung').textContent(), /^5 gelöscht/);
  await p.locator('#meldung button').tap();
  assert.deepEqual((await datei(p, 'todos')).todos.map(t => t.titel), ['Test', 'Mathe-Test lernen', 'Testaufgabe 5', 'Müll raus']);
  return p;
});
test('Löschen + Abgleich: zwei Geräte, altes Gerät holt nichts zurück', async () => {
  const start = { todos: ['a', 'b', 'c'].map(id => ({ id, titel: id.toUpperCase(), wann: 'heute', geaendert: '2027-03-01T10:00:00Z' })) };
  const g = new FalschesGitHub(json('todos', start)), o = { daten: {}, github: g, token: 'github_pat_test', touch: true };
  const [p1, p2] = [await oeffne(o), await oeffne(o)], titel = p => p.locator('#todos .todo').allTextContents();
  await ruhe(p1); await ruhe(p2);
  assert.deepEqual(await titel(p2), ['A', 'B', 'C']);
  const f = await finger(p1);
  await wische(p1, f, '#todos .todo[data-id=b]', 250); await ruhe(p1, 1500);
  assert.deepEqual(g.json('todos').todos.map(t => t.id), ['a', 'c']);
  assert.deepEqual(g.json('todos').geloescht.map(t => [t.id, t.liste]), [['b', 'todos']]);
  // Gerät 2 weiß noch nichts und ändert den Eintrag SPÄTER: bleibt trotzdem gelöscht
  await p2.locator('#todos .todo[data-id=b]').tap(); await ruhe(p2, 1500);
  assert.deepEqual(await titel(p2), ['A', 'C']);
  assert.deepEqual(g.json('todos').todos.map(t => t.id), ['a', 'c']);
  // Jemand schreibt den alten Stand samt neuerem Zeitstempel zurück ins Repo
  Object.assign(g.dateien, json('todos', { todos: [...start.todos, { id: 'b2', titel: 'B neu', wann: 'heute' }].map(t => ({ ...t, geaendert: '2027-04-01T10:00:00Z' })) }));
  await p1.clock.fastForward(5 * 60e3 + 1000); await ruhe(p1);
  assert.deepEqual(await titel(p1), ['A', 'C', 'B neu']);
  assert.ok(!g.json('todos').todos.some(t => t.id === 'b'), 'auch im Repo wieder entfernt');
  // Rückgängig, nachdem das Löschen schon in der Zentrale ist: gilt überall
  await wische(p1, f, '#todos .todo[data-id=a]', 250); await p1.evaluate(() => dispatchEvent(new Event('online')));
  for (let i = 0; i < 30 && g.json('todos').todos.some(t => t.id === 'a'); i++) await p1.waitForTimeout(50);
  assert.ok(!g.json('todos').todos.some(t => t.id === 'a'), 'schon abgeglichen');
  await p1.locator('#meldung button').tap(); await ruhe(p1, 1500);
  assert.deepEqual(await titel(p1), ['A', 'C', 'B neu']);
  assert.deepEqual(g.json('todos').todos.map(t => t.titel).sort(), ['A', 'B neu', 'C']);
  await p2.clock.fastForward(6 * 60e3); await ruhe(p2);
  assert.deepEqual((await titel(p2)).sort(), ['A', 'B neu', 'C']);
  assert.deepEqual(p2.fehler, []); await p2.context().close();
  return p1;
});
test('Löschen offline: kommt nach, Vorgaben (Gewohnheiten) bleiben auf neuem Gerät weg', async () => {
  const g = new FalschesGitHub(json('todos', { todos: [{ id: 'a', titel: 'A', wann: 'heute' }] })), o = { daten: {}, github: g, token: 'github_pat_test', touch: true };
  const p = await oeffne(o), f = await finger(p);
  await ruhe(p); g.aus = true;
  await wische(p, f, '#todos .todo', 250); await wische(p, f, '.gzeile[data-id=lesen]', 250); await ruhe(p, 1500);
  g.aus = false; await p.evaluate(() => dispatchEvent(new Event('online'))); await ruhe(p, 1500);
  assert.deepEqual(g.json('todos').todos, []);
  const p2 = await oeffne(o); await ruhe(p2, 1000);
  assert.deepEqual(await p2.locator('.gzeile b').allTextContents(), ['Duolingo', 'Klavier']);
  await p2.context().close();
  return p;
});

// ── Kein Gummiband ───────────────────────────────────────
for (const [name, groesse, rand] of [['iPad quer', [1366, 1024], IPAD], ['iPad 11 quer', [1210, 834], IPAD], ['iPhone', [393, 852], IPHONE]]) {
  test(`Wischen (${name}): auf keiner Kachel bewegt sich etwas, nichts wird gelöscht oder geöffnet`, async () => {
    const g = new FalschesGitHub(notizen(), { commits: COMMITS });
    const p = await oeffne({ touch: true, groesse, rand, github: g, token: 'github_pat_test' }), f = await finger(p), hoch = groesse[0] < 700;
    for (let i = 0; i < 4; i++) { await p.clock.runFor(700); await p.waitForTimeout(60); }
    await p.locator('.netzbild').waitFor(); await p.clock.runFor(200);
    const vorher = await p.evaluate(() => ({ ...localStorage }));
    // Lage relativ zum Inhalt: rollen darf auf dem iPhone nur der Inhalt als Ganzes
    const lage = sel => p.evaluate(sel => { const q = document.querySelector(sel).getBoundingClientRect(), k = document.querySelector(sel).closest('.karte')?.getBoundingClientRect() ?? { left: 0, top: 0 }, a = document.querySelector('#app'), r = document.querySelector('#raster'); return [q.left - k.left, q.top - k.top, q.width, q.height, k.left, scrollX, scrollY, a.scrollLeft, a.scrollTop, r.scrollLeft].map(Math.round); }, sel);
    const roll = () => p.evaluate(() => { const r = document.querySelector('#raster'); return [r.scrollTop, r.scrollHeight - r.clientHeight]; });
    for (const sel of ['.figur', '.wetterlinks', '#wetter .titel', '.koerper', '.wert', '.netz', '.neuheit', '#schritt h2', '#schule .kopfzeile', '#inbox .kopfzeile', '#gewohnheiten .kopfzeile', '#gruss', '#pille', ...(hoch ? ['#leiste'] : ['#termine .titel', '.pstunden', '#fuss button'])]) {
      const l = p.locator(sel).first();
      await l.scrollIntoViewIfNeeded();
      const q = await l.boundingBox(), x = q.x + q.width / 2, y = Math.min(q.y + q.height / 2, groesse[1] - 5);
      const da = await lage(sel);
      for (const [dx, dy] of [[-160, 0], [160, 0], [0, -160], [0, 160]]) {
        const r0 = (await roll())[0];
        await zuegig(p, async () => {
          await f.ab(x, y); await f.zu(x + dx, y + dy, [x, y], 6);
          assert.deepEqual(await lage(sel), da, `${sel} bewegt sich beim Wischen ${dx},${dy}`);
          assert.equal(await p.locator('.wischweg').count(), 0, sel + ': Löschen-Knopf ohne Eintrag');
          await f.auf();
        });
        const [r1, max] = await roll();
        assert.ok(r1 >= 0 && r1 <= max + 1, 'nicht über den Rand');
        if (!hoch || dx || ['#gruss', '#pille', '#leiste'].includes(sel)) assert.equal(r1, r0, `${sel}: Inhalt rollt bei ${dx},${dy}`);
        if (hoch && dy) { for (let v = -1, n; (n = (await roll())[0]) !== v; v = n) await p.waitForTimeout(80); await p.evaluate(r0 => { document.querySelector('#raster').scrollTop = r0; }, r0); }   // Schwung abwarten, zurück
      }
      await p.clock.runFor(300);
      assert.equal(await p.locator('.schleier,.menue').count(), 0, sel + ': Wischen hat etwas geöffnet');
    }
    assert.deepEqual(await p.evaluate(() => ({ ...localStorage })), vorher);
    return p;
  });
}
test('Wischen: Inhalt rollt auf dem iPhone, am Rand ist Schluss, Kopf und Leiste stehen', async () => {
  const p = await oeffne({ touch: true, groesse: [393, 852], rand: IPHONE }), f = await finger(p);
  const m = () => p.evaluate(() => { const r = document.querySelector('#raster'); return [r.scrollTop, document.querySelector('#kopf').getBoundingClientRect().top, document.querySelector('#leiste').getBoundingClientRect().bottom, document.querySelector('#schritt').getBoundingClientRect().top]; });
  const [, k0, l0, s0] = await m();
  await f.ab(200, 400); await f.zu(200, 700, [200, 400]); assert.deepEqual(await m(), [0, k0, l0, s0], 'ganz oben nach unten ziehen'); await f.auf();
  await f.ab(200, 700); await f.zu(200, 300, [200, 700], 12);
  const [r1, k1, l1] = await m(); assert.ok(r1 > 300, 'rollt: ' + r1); assert.deepEqual([k1, l1], [k0, l0]); await f.auf();
  await p.evaluate(() => { const r = document.querySelector('#raster'); r.scrollTop = 1e6; }); await p.waitForTimeout(100);
  const [r2] = await m(), fu = await p.locator('#fuss').boundingBox(), le = await p.locator('#leiste').boundingBox();
  assert.ok(fu.y + fu.height <= le.y, 'letzte Zeile verschwindet nicht hinter der Leiste');
  await f.ab(200, 600); await f.zu(200, 300, [200, 600]); assert.equal((await m())[0], r2); await f.auf();
  // Regeln, die Safari braucht
  const css = await p.evaluate(() => ['html', 'body', '#app', '#raster'].map(s => { const c = getComputedStyle(document.querySelector(s)); return [c.overscrollBehaviorY, c.touchAction]; }));
  assert.deepEqual(css, [['none', 'none'], ['none', 'none'], ['none', 'none'], ['none', 'pan-y']]);
  return p;
});
test('Fenster: Inhalt rollt, daneben und am Rand bewegt sich nichts', async () => {
  const d = daten(); d.todos.todos = Array.from({ length: 40 }, (_, i) => ({ id: 'v' + i, titel: 'Beispielaufgabe ' + i, wann: 'heute' }));
  const p = await oeffne({ touch: true, groesse: [1366, 1024], rand: IPAD, daten: d }), f = await finger(p);
  await p.locator('#todos .titel').tap(); await p.clock.runFor(500); await steht(p);
  const o = () => p.evaluate(() => [document.querySelector('.blattinhalt').scrollTop, Math.round(document.querySelector('.blatt').getBoundingClientRect().top), document.querySelector('#app').scrollTop, scrollY]), a = await o();
  await f.ab(683, 300); await f.zu(683, 380, [683, 300]); await p.clock.runFor(200); await f.zu(683, 381, [683, 380], 1); await p.clock.runFor(200); await f.auf(); await p.waitForTimeout(500); await steht(p); assert.deepEqual(await o(), a, 'kurz herunterziehen: federt zurück');
  await zuegig(p, async () => { await f.ab(100, 600); await f.zu(100, 300, [100, 600]); await f.auf(); }); assert.deepEqual(await o(), a, 'neben dem Fenster');
  await zuegig(p, async () => { await f.ab(683, 700); await f.zu(683, 400, [683, 700], 10); await f.auf(); }); await p.waitForTimeout(100);
  assert.ok((await o())[0] > 150, 'Liste rollt'); assert.deepEqual((await o()).slice(1), a.slice(1));
  return p;
});
test('Bilder nicht ziehbar, Text nur in Eingabefeldern markierbar', async () => {
  const g = new FalschesGitHub(notizen(), { commits: COMMITS });
  const p = await oeffne({ touch: true, github: g, token: 'github_pat_test' }), f = await finger(p);
  for (let i = 0; i < 4; i++) { await p.clock.runFor(700); await p.waitForTimeout(60); }
  const falsch = () => p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => { const c = getComputedStyle(e); return e.matches('input,textarea') ? c.userSelect !== 'text' : c.userSelect !== 'none' || (e.matches('img,svg,canvas') && c.webkitUserDrag !== 'none'); }).map(e => e.outerHTML.slice(0, 80)));
  assert.deepEqual(await falsch(), []);
  for (const sel of ['.wtipp b', '#schritt h2', '.projekt .was', '#gruss h1']) {
    const [x, y] = await mitte(p, sel);
    await f.ab(x, y); await p.clock.runFor(700); await p.waitForTimeout(650); await f.auf(); await p.clock.runFor(300);
    assert.equal(await p.evaluate(() => String(getSelection())), '', sel);
    await p.keyboard.press('Escape'); if (await p.locator('.menuefang').count()) await p.locator('.menuefang').click({ position: { x: 5, y: 5 } }); await p.clock.runFor(400);
  }
  await p.locator('.figur').tap(); await p.clock.runFor(400);
  assert.deepEqual(await falsch(), []);
  await p.locator('.blatt [name=ort]').fill('Teststadt'); await p.locator('.blatt [name=ort]').selectText();
  assert.equal(await p.evaluate(() => { const e = document.querySelector('[name=ort]'); return e.selectionEnd - e.selectionStart; }), 9, 'im Feld geht Markieren');
  return p;
});

// ── Home-Bildschirm auf iOS ──────────────────────────────
const alsApp = (schirm) => p => p.addInitScript(([w, h]) => { Object.defineProperty(navigator, 'standalone', { value: true }); Object.defineProperty(screen, 'width', { value: Math.min(w, h) }); Object.defineProperty(screen, 'height', { value: Math.max(w, h) }); }, schirm);
test('iOS meldet das Fenster zu kurz: App füllt trotzdem den ganzen Bildschirm', async () => {
  const p = await oeffne({ groesse: [1210, 802], rand: IPAD26, touch: true, vorher: alsApp([1210, 834]) });
  const m = () => p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { app: r('#app').height, datum: r('#gruss p').top, unten: r('#raster').bottom, fuss: r('#fuss').bottom }; }), a = await m();
  assert.equal(a.app, 834); assert.ok(a.datum >= 38, 'Datum ' + a.datum); assert.ok(a.unten >= 834 - 26 && a.unten <= 814, 'Raster ' + a.unten); assert.equal(a.fuss, 834);
  await p.locator('#todos .titel').tap(); await p.clock.runFor(400); assert.equal(await p.evaluate(() => document.querySelector('.schleier').offsetHeight), 834);
  return p;
});
test('iPhone vom Home-Bildschirm: Leiste ganz unten, kein Streifen darunter', async () => {
  const p = await oeffne({ groesse: [393, 793], rand: IPHONE, touch: true, zeit: undefined, vorher: async p => { await alsApp([393, 852])(p); await p.route('**/css/app.css', async r => { const a = await r.fetch(), css = await a.text(); assert.match(css, /@media \(display-mode:standalone\)/); r.fulfill({ response: a, body: css.replaceAll('(display-mode:standalone)', '(min-width:1px)') }); }); } });
  const m = () => p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), l = getComputedStyle(document.querySelector('#leiste')); return { app: r('#app').height, seite: document.documentElement.offsetHeight, leiste: r('#leiste').bottom, knopf: r('#leiste button').bottom, fuss: parseFloat(l.paddingBottom), schirm: getComputedStyle(document.documentElement).getPropertyValue('--schirm').trim(), farbe: getComputedStyle(document.documentElement).backgroundColor === l.backgroundColor }; });
  // „App vom Home-Bildschirm“ kennt Chromium hier nicht, deshalb gilt die CSS-Regel oben immer. So startet iOS: 59 Pixel zu kurz. Gezeichnet wird schon für den ganzen Bildschirm, und die Seite ist so hoch, dass iOS die App wachsen lässt.
  let a = await m(); assert.deepEqual([a.app, a.seite, a.leiste, a.schirm], [852, 852, 852, '100vh']); assert.equal(a.fuss, 26, 'genau ein Abstand zum Home-Balken');
  // Gewachsen: nichts bewegt sich, und die Seite bleibt auf 100vh
  await p.setViewportSize({ width: 393, height: 852 }); await p.waitForTimeout(300);
  a = await m(); assert.deepEqual([a.app, a.seite, a.leiste, a.schirm], [852, 852, 852, '100vh']);
  // Wächst sie einmal nicht, bleibt die Leiste ganz zu sehen, und der Streifen darunter hat ihre Farbe
  await p.setViewportSize({ width: 393, height: 793 }); await p.waitForTimeout(3000);
  a = await m(); assert.deepEqual([a.app, a.leiste, a.farbe], [793, 793, true]); assert.ok(a.knopf <= 793 - 5); assert.ok(a.seite >= 852, 'iOS darf weiter wachsen');
  await p.setViewportSize({ width: 393, height: 852 }); await p.waitForTimeout(300);
  a = await m(); assert.deepEqual([a.app, a.leiste, a.fuss], [852, 852, 26]);
  return p;
});
test('iOS meldet keinen oberen Rand: Datum liegt trotzdem unter der Statusleiste', async () => {
  const p = await oeffne({ groesse: [1366, 1024], touch: true, vorher: alsApp([1366, 1024]) });
  assert.ok(await p.evaluate(() => document.querySelector('#gruss p').getBoundingClientRect().top) >= 40);
  return p;
});
test('Viele Gewohnheiten: alle zu sehen, sie rücken zusammen', async () => {
  for (const [n, klasse] of [[4, /^liste\s*$/], [5, /eng1/], [6, /eng2$/], [12, /rollt/]]) {
    const d = daten(); d.gewohnheiten.gewohnheiten = Array.from({ length: n }, (_, i) => ({ id: 'g' + i, name: 'Gewohnheit ' + (i + 1), ziel: '10 Min', erledigt: [] }));
    const p = await oeffne({ groesse: [1210, 834], rand: IPAD, touch: true, daten: d }), l = p.locator('#gewohnheiten .liste');
    assert.match(await l.getAttribute('class'), klasse);
    assert.equal(await p.locator('#gewohnheiten .gzeile:visible').count(), n);
    if (n < 12) assert.ok(await l.evaluate(e => [...e.children].every(z => z.getBoundingClientRect().bottom <= e.getBoundingClientRect().bottom + 1 && z.getBoundingClientRect().top >= e.getBoundingClientRect().top - 1)), n + ' passen ganz');
    await p.context().close();
  }
});

// ── Volle Kacheln ────────────────────────────────────────
for (const [name, groesse, rand] of [['iPad quer 13', [1366, 1024], IPAD26], ['iPad quer 11', [1180, 820], IPAD], ['iPad hoch', [1024, 1366], IPAD26], ['iPhone', [393, 852], IPHONE]]) {
  test(`Stresstest (${name}): nichts ragt raus, jeder Eintrag ist durch Rollen erreichbar`, async () => {
    const p = await oeffne({ groesse, rand, touch: true, daten: stress() });
    await p.clock.runFor(500);
    const aus = await p.evaluate(async () => {
      const aus = [], app = document.querySelector('#app');
      if (app.scrollWidth > innerWidth) aus.push('Seite zu breit');
      for (const k of document.querySelectorAll('.karte')) {
        const r = k.getBoundingClientRect();
        if (r.left < 0 || r.right > innerWidth + 1) aus.push(k.id + ' ragt raus');
        for (const l of k.querySelectorAll('[data-passend]')) {
          const sicht = [...l.children].filter(e => e.offsetHeight);
          for (const e of [sicht[0], sicht.at(-1)]) {
            l.scrollTop = e === sicht[0] ? 0 : l.scrollHeight;
            const z = e.getBoundingClientRect(), f = l.getBoundingClientRect();
            if (l.classList.contains('rollt') && (z.top < f.top - 1.5 || z.bottom > f.bottom + 1.5)) aus.push(`${k.id}: „${e.textContent.trim().slice(0, 20)}“ nicht erreichbar`);
            if (!l.classList.contains('rollt') && l.scrollHeight > l.clientHeight + 2) aus.push(`${k.id}: abgeschnitten, rollt aber nicht`);
          }
          if ([...l.querySelectorAll('*')].some(e => e.offsetWidth && e.getBoundingClientRect().right > l.getBoundingClientRect().right + 1)) aus.push(k.id + ': Zeile zu breit');
        }
      }
      return aus;
    });
    assert.deepEqual(aus, []);
    if (name !== 'iPhone') assert.equal(await p.locator('#schule .klausur').evaluateAll(l => l.filter(e => { const r = e.getBoundingClientRect(), f = e.parentElement.getBoundingClientRect(); return r.top >= f.top - 1.5 && r.bottom <= f.bottom + 1.5; }).length >= 1), true, 'Klausuren bleiben neben vielen Hausaufgaben zu sehen');
    return p;
  });
}
test('Tagesplan: kurze Blöcke am Tagesende zeigen den ganzen Namen und bleiben im Plan', async () => {
  const d = daten(); d.termine.termine = [];
  d.plan.bloecke = [['18:30', '21:15', 'Film mit Abendessen'], ['21:45', '22:15', 'Beispiel aufräumen'], ['22:15', '22:30', 'Handgriff Eins'], ['22:30', '22:45', 'Licht aus, schlafen']].map(([start, ende, titel], i) => ({ id: 'n' + i, datum: HEUTE, start, ende, titel, farbe: 'blau' }));
  const p = await oeffne({ groesse: [1366, 1024], rand: IPAD, touch: true, daten: d });
  const l = await p.evaluate(() => { const s = document.querySelector('.pspur').getBoundingClientRect(); return [...document.querySelectorAll('.pspur .block .schild')].slice(0, 3).map(e => [e.innerText.replace(/\s+/g, ' ').trim(), e.getBoundingClientRect().right <= s.right + 1.5]); });
  assert.deepEqual(l, [['Beispiel aufräumen 21:45', true], ['Handgriff Eins 22:15', true], ['Licht aus, schlafen 22:30', true]]);
  return p;
});
test('Volle Liste: mit dem Finger rollen, Stelle bleibt beim Neuzeichnen, Wischen löscht weiter', async () => {
  const p = await oeffne({ groesse: [1366, 1024], rand: IPAD, touch: true, daten: stress() }), f = await finger(p), l = p.locator('#gewohnheiten .liste');
  const [x, y] = await mitte(p, '#gewohnheiten .liste');
  await f.ab(x, y + 50); await f.zu(x, y - 70, [x, y + 50], 12); await p.waitForTimeout(150); await f.auf();
  await p.waitForTimeout(500);
  const wo = await l.evaluate(e => e.scrollTop);
  assert.ok(wo > 60, 'gerollt: ' + wo);
  assert.equal(await p.evaluate(() => scrollY + document.querySelector('#app').scrollTop), 0, 'die Seite selbst bleibt stehen');
  const sichtbar = await l.evaluate(e => { const r = e.getBoundingClientRect(); return [...e.querySelectorAll('.gzeile')].findIndex(z => z.getBoundingClientRect().top > r.top + 12); });
  await p.locator('#gewohnheiten .gzeile').nth(sichtbar).locator('.gkreis').tap(); await p.clock.runFor(300);
  assert.ok(Math.abs(await l.evaluate(e => e.scrollTop) - wo) <= 2, 'nach dem Abhaken an derselben Stelle');
  const n = await p.locator('#gewohnheiten .gzeile').count();
  await wische(p, f, `#gewohnheiten .gzeile >> nth=${sichtbar}`, 120); await p.locator('.wischweg span').tap(); await lauf(p);
  assert.equal(await p.locator('#gewohnheiten .gzeile').count(), n - 1);
  return p;
});
test('iPhone: Fenster mit sehr langen Wörtern bleiben so breit wie der Bildschirm', async () => {
  const p = await oeffne({ groesse: [393, 852], rand: IPHONE, touch: true, daten: stress() });
  for (const akt of ['schule', 'todos', 'projekte']) {
    await p.locator(`#${akt} .titel`).first().tap(); await p.clock.runFor(500); await steht(p);
    assert.deepEqual(await p.locator('.blatt').evaluate(e => [e.offsetWidth, e.querySelector('.blattinhalt').scrollWidth]), [393, 393], akt);
    await p.locator('.blatt [data-zu]').first().tap(); await p.clock.runFor(500);
  }
  return p;
});

// ── Lernen ───────────────────────────────────────────────
for (const [name, groesse, rand] of [['iPad', [1366, 1024], IPAD], ['iPhone', [393, 852], IPHONE]]) {
  test(`Klausur (${name}): Ansicht, Lernblock abhaken, Lernstand steigt`, async () => {
    const p = await oeffne({ touch: true, groesse, rand }), text = () => p.locator('.blatt').last().textContent();
    await p.locator('.klausur[data-id=k1]').tap(); await p.clock.runFor(400); await steht(p);
    assert.match(await text(), /Fach C.*40 %Lernstandin 7 TagenKlausur · Mi, 17\. März · 9:40 Uhr.*1 von 3 erledigt · 3 Std.*Thema Eins2 von 4Thema Zwei0 von 2Thema Drei.*Lernzettel.*Heft S\. 4–9/s);
    assert.equal(await p.locator('.blatt a[href="https://example.com/zettel"]').count(), 1);
    assert.equal(await p.locator('.fortschritt i').evaluate(e => e.style.width), '40%');
    assert.equal(await p.evaluate(() => { const e = document.querySelector('.blattinhalt'); return e.scrollWidth - e.clientWidth; }), 0);
    await p.locator('[data-lblock=l1]').tap(); await p.clock.runFor(400); await steht(p);
    await p.locator('[data-schritt="0"]').tap(); await p.clock.runFor(100);
    let l1 = await block(p, 'l1'); assert.deepEqual([l1.schritte[0].erledigt, l1.erledigt], [true, null]);
    assert.match(await p.locator('.blatt').first().textContent(), /50 %/, '20 von 60 Minuten zählen schon');
    await p.locator('[data-schritt="1"]').tap(); await p.clock.runFor(100);
    l1 = await block(p, 'l1'); assert.ok(l1.erledigt, 'alle Schritte = Block erledigt'); assert.equal(l1.schritte[1].aufgabe, 'Ohne Heft erklären');
    await p.locator('.blatt [data-zu]').last().tap(); await p.clock.runFor(400); await steht(p);
    assert.match(await text(), /70 %.*2 von 3 erledigt.*Thema Zweigeschafft/s);
    await p.locator('[data-um=l2]').tap(); await p.clock.runFor(100); assert.match(await text(), /100 %.*3 von 3/s);
    await p.locator('[data-um=l2]').tap(); await p.clock.runFor(100); assert.match(await text(), /70 %/);
    await p.locator('.blatt [data-zu]').last().tap(); await p.clock.runFor(400);
    assert.match(await p.locator('.klausur[data-id=k1]').textContent(), /in 7 T\. · 70 %/);
    return p;
  });
}
test('Klausur: Lernplan anfragen, zurücknehmen, Claude antwortet', async () => {
  const p = await oeffne({ touch: true });
  await p.locator('.klausur[data-id=k2]').tap(); await p.clock.runFor(400); await steht(p);
  assert.match(await p.locator('.blatt').textContent(), /Themen fehlen noch/);
  await p.locator('[data-anfragen]').tap(); await p.clock.runFor(600); assert.equal((await datei(p, 'inbox')).eintraege.some(e => e.art === 'lernplan' && e.status === 'neu'), false, 'erst nach dem Ja'); await p.locator('[data-ja]').tap(); await p.clock.runFor(600);
  const anfragen = async () => (await datei(p, 'inbox')).eintraege.filter(e => e.art === 'lernplan'), [e] = await anfragen();
  assert.deepEqual([e.klausur, e.status, e.text], ['k2', 'neu', 'Lernplan Fach D mit Namen, Test am 29. März']); assert.ok(e.erstellt && e.geaendert);
  assert.equal(await p.locator('[data-anfragen]').count(), 0, 'nicht doppelt');
  await p.locator('[data-zurueck]').tap(); await p.clock.runFor(200); assert.equal((await anfragen()).length, 0);
  await p.locator('[data-anfragen]').tap(); await p.clock.runFor(600); assert.equal((await datei(p, 'inbox')).eintraege.some(e => e.art === 'lernplan' && e.status === 'neu'), false, 'erst nach dem Ja'); await p.locator('[data-ja]').tap(); await p.clock.runFor(600);
  // Claude plant: Block anlegen, Anfrage auf „geplant“
  await p.evaluate(async () => { const { speichere, aendere, hole } = await import('./js/speicher.js'); aendere('inbox', 'eintraege', hole('inbox').eintraege.find(x => x.art === 'lernplan').id, { status: 'geplant', ergebnis: '1 Block' }); speichere('plan', 'bloecke', { id: 'neu1', datum: '2027-03-12', start: '15:00', ende: '16:00', titel: 'Fach D: Start', art: 'lernen', klausur: 'k2', schritte: [{ thema: 'A', aufgabe: 'B', minuten: 30 }] }); });
  assert.match(await p.locator('.blatt').textContent(), /0 von 1 erledigt.*Von Claude anpassen lassen/s);
  await p.locator('.blatt [data-zu]').tap(); await p.clock.runFor(400);
  await p.locator('.neuzahl').tap(); await p.clock.runFor(400);
  assert.match(await p.locator('.blatt').textContent(), /eingeplant.*1 Block/s);
  return p;
});
test('Klausur: eintragen mit Themen und Material, Unbekanntes bleibt erhalten', async () => {
  const d = daten(); d.schule.klausuren[0].eigenes = 7;
  const p = await oeffne({ daten: d }), finde = async f => (await datei(p, 'schule')).klausuren.find(f);
  await p.click('#schule .titel'); await p.clock.runFor(300); await p.click('.blatt [data-k=""]'); await p.clock.runFor(400);
  await p.fill('[name=fach]', 'Fach Neu'); await p.click('[data-wahl=test]'); await p.fill('[name=datum]', '2027-03-20'); await p.fill('[name=zeit]', '14:00');
  await p.fill('[name=themen]', 'Eins\n\n Zwei '); await p.fill('[name=material]', 'Blatt 3 https://example.com/b\nBuch S. 5'); await p.fill('[name=lernstand]', '120');
  await p.click('.blatt [data-fertig]'); assert.match(await p.locator('[data-fehler]').textContent(), /0 bis 100/);
  await p.fill('[name=lernstand]', '25'); await p.click('.blatt [data-fertig]'); await p.clock.runFor(400);
  const { id, geaendert, ...k } = await finde(k => k.fach === 'Fach Neu');
  assert.deepEqual(k, { fach: 'Fach Neu', art: 'test', datum: '2027-03-20', zeit: '14:00', themen: ['Eins', 'Zwei'], material: [{ titel: 'Blatt 3', link: 'https://example.com/b' }, { titel: 'Buch S. 5' }], lernstand: 25, notiz: '' });
  await p.click('.klausur[data-id=k1]'); await p.clock.runFor(400); await p.click('.blattkopf [data-bearbeiten]'); await p.clock.runFor(400);
  await p.locator('.blatt').last().locator('[data-fertig]').click(); await p.clock.runFor(300);
  const k1 = await finde(k => k.id === 'k1'); assert.deepEqual([k1.eigenes, k1.lernplan, k1.lernstand, k1.themen.length, k1.material[1].titel], [7, true, 10, 3, 'Heft S. 4–9']);
  return p;
});
test('Klausur löschen und zurückholen: Lernblöcke hängen wieder dran', async () => {
  const p = await oeffne({ touch: true }), f = await finger(p);
  await wische(p, f, '#schule .klausur[data-id=k1]', 200); await p.clock.runFor(400);
  assert.ok(!(await datei(p, 'schule')).klausuren.some(k => k.id === 'k1'));
  await p.locator('#meldung button').tap(); await p.clock.runFor(300);
  assert.match(await p.locator('.klausur').first().textContent(), /in 7 T\. · 40 %/);
  return p;
});
test('Lernblock im Tagesplan: eigene Farbe, verschieben, Menü, Formular behält Thema', async () => {
  const p = await oeffne({ touch: true }), f = await finger(p), h = await proStunde(p);
  assert.equal(await p.locator('[data-block=l1]').evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(95, 227, 208)');
  const [x, y] = await mitte(p, '[data-block=l1]');
  await waehle(p, f, x, y); await f.ab(x, y); await f.zu(x + h, y, [x, y]); await f.auf(); await p.clock.runFor(300);
  const l1 = await block(p, 'l1'); assert.deepEqual([l1.start, l1.ende, l1.art, l1.klausur], ['15:00', '16:00', 'lernen', 'k1']); assert.equal(l1.farbe, undefined); assert.equal(l1.fest, true, 'selbst verschoben = bleibt beim Neuverteilen');
  const [x2, y2] = await mitte(p, '[data-block=l1]');
  await f.ab(x2, y2); await p.clock.runFor(900); await f.auf(); await p.clock.runFor(300);
  assert.deepEqual(await p.locator('.menue button').allTextContents(), ['Bearbeiten', 'Erledigt ✓', 'Zur Klausur', 'Darf wieder umziehen', 'Löschen']);
  await p.locator('.menue button', { hasText: 'Bearbeiten' }).tap(); await p.clock.runFor(400); await steht(p);
  assert.equal(await p.locator('[name=schritte]').inputValue(), 'Beispielaufgabe A lösen (20)\nOhne Heft erklären (40)');
  await p.fill('[name=schritte]', '✓ Beispielaufgabe A lösen (25)\nOhne Heft erklären (40)\nNeu (5)'); await p.locator('.blatt [data-fertig]').tap(); await p.clock.runFor(300);
  assert.deepEqual((await block(p, 'l1')).schritte, [{ thema: 'Thema Zwei', aufgabe: 'Beispielaufgabe A lösen', minuten: 25, erledigt: true }, { thema: 'Thema Zwei', aufgabe: 'Ohne Heft erklären', minuten: 40 }, { titel: 'Neu', minuten: 5 }]);
  return p;
});
test('Nächster Schritt zeigt Aufgabe und Thema eines Lernblocks', async () => {
  const d = daten(); d.plan.bloecke = [{ ...d.plan.bloecke.find(b => b.id === 'l1'), datum: HEUTE, start: '11:30', ende: '12:30' }];
  const p = await oeffne({ daten: d });
  assert.match(await p.locator('#schritt').textContent(), /Fach C: Thema Zwei.*Ohne Heft erklären.*danach 14:00 Testtermin 3 · Schritt 2 von 2.*noch 40 Min/s, 'nach der Uhr läuft um 11:50 schon der zweite Schritt');
  await p.click('[data-akt=schrittFertig]');
  assert.match(await p.locator('.klausur').first().textContent(), /%/); assert.deepEqual((await block(p, 'l1')).schritte.map(s => !!s.erledigt), [false, true]);
  assert.match(await p.locator('#schritt').textContent(), /Beispielaufgabe A lösen.*bis 12:30 · Schritt 1 von 2/s, 'was offen blieb, kommt danach');
  return p;
});
// ── Lern-Pool ────────────────────────────────────────────
const PLANTEXT = 'LERNPLAN\nFach: Fach C\nKlausur: 17.03.2027\n- Vokabeln Abschnitt 4 | 30\n- Regeln | 90\n- Wiederholung Abschnitt 4 | 20\nohne Zahl\nENDE\nLERNPLAN\nFach: Fach E\nKlausur: 22.03.2027\n- Kapitel 1 | 45\n- Wiederholung | 30\nENDE';
const lauf = async (p, ms = 400) => { await p.clock.runFor(ms); await steht(p); };
const poolBloecke = async p => (await datei(p, 'plan')).bloecke.filter(b => b.pool);
/** Ohne die eigenen Lernblöcke der Testdaten, damit nur der Pool zählt */
const nurPool = (aufgaben = [], bloecke = []) => { const d = daten(); d.plan.bloecke = [...d.plan.bloecke.filter(b => b.art !== 'lernen'), ...bloecke]; d.lernpool = { aufgaben }; return d; };
const LA = (id, o = {}) => ({ id, fach: 'Fach C', titel: 'Thema ' + id, minuten: 30, klausur: 'k1', folge: 1, erledigt: null, ...o });
const LB = (id, datum, start, ende, o = {}) => ({ id, datum, start, ende, titel: 'Block ' + id, art: 'lernen', fach: 'Fach C', klausur: 'k1', erledigt: null, ...o });

for (const [name, groesse, rand] of [['iPad', [1210, 834], IPAD], ['iPhone', [393, 852], IPHONE]]) {
  test(`Lernblöcke einfügen (${name}): Vorschau, Klausur anlegen, verteilen, rückgängig`, async () => {
    const p = await oeffne({ touch: true, groesse, rand, daten: nurPool() }), text = () => p.locator('.blatt').last().textContent();
    await p.locator('[data-akt=lernEinfuegen]').tap(); await lauf(p);
    await p.locator('[data-weiter]').tap(); assert.match(await p.locator('[data-fehler]').textContent(), /zuerst den Text/);
    await p.fill('textarea', 'Hallo'); await p.locator('[data-weiter]').tap(); assert.match(await p.locator('[data-fehler]').textContent(), /keinen Lernplan/);
    await p.fill('textarea', PLANTEXT); await p.locator('[data-weiter]').tap(); await lauf(p);
    assert.match(await text(), /Fach C.*steht schon drin.*Regeln.*1 Std 30 Min.*Ohne Minuten.*ohne Zahl.*Fach E.*22\. März · wird neu angelegt.*5 Aufgaben übernehmen/s);
    assert.equal((await datei(p, 'lernpool'))?.aufgaben?.length ?? 0, 0, 'vor dem Bestätigen wird nichts gespeichert');
    await p.locator('[data-los]').tap(); await lauf(p);
    const K = (await datei(p, 'schule')).klausuren, E = K.find(k => k.fach === 'Fach E');
    assert.deepEqual([K.length, E.datum, E.art], [3, '2027-03-22', 'klausur']);
    assert.deepEqual((await datei(p, 'lernpool')).aufgaben.map(a => [a.fach, a.minuten, a.klausur, a.folge]), [['Fach C', 30, 'k1', 1], ['Fach C', 90, 'k1', 2], ['Fach C', 20, 'k1', 3], ['Fach E', 45, E.id, 1], ['Fach E', 30, E.id, 2]]);
    assert.match(await text(), /So würde ich es verteilen.*6 Blöcke · zusammen 3 Std 35 Min/s);
    const knopf = await p.locator('.blatt [data-los]').boundingBox(); assert.ok(knopf.y + knopf.height <= groesse[1] - rand.bottom, 'Übernehmen ist sofort zu sehen');
    assert.equal(await p.evaluate(() => { const e = document.querySelector('.blattinhalt'); return e.scrollWidth - e.clientWidth; }), 0);
    assert.equal((await poolBloecke(p)).length, 0);
    await p.locator('[data-los]').tap(); await lauf(p);
    const B = await poolBloecke(p);
    assert.equal(B.length, 6); assert.ok(B.every(b => b.art === 'lernen' && b.klausur && !b.fest && b.erledigt === null));
    assert.ok(B.filter(b => b.klausur === 'k1').every(b => b.datum < '2027-03-17' && (b.wiederholung || b.datum < '2027-03-16')));
    assert.equal(await p.locator('[data-akt=lernVerteilen]').count(), 0, 'Pool ist leer');
    assert.equal(await p.locator('[data-akt=lernNeu]').count(), 0, 'nichts überlappt');
    await p.locator('#meldung button').tap(); await lauf(p); assert.equal((await poolBloecke(p)).length, 0);
    assert.match(await p.locator('[data-akt=lernVerteilen]').textContent(), /3 Std 35 Min verteilen/);
    // derselbe Text noch mal: nichts doppelt
    await p.locator('[data-akt=lernEinfuegen]').tap(); await lauf(p); await p.fill('textarea', PLANTEXT); await p.locator('[data-weiter]').tap(); await lauf(p);
    assert.match(await text(), /ist schon da.*Nichts zu übernehmen/s); assert.ok(await p.locator('[data-los]').isDisabled());
    return p;
  });
}
test('Einfügen: Klausur mit längerem Namen wird erkannt, falsches Datum gemeldet, Fremdes bleibt Text', async () => {
  const p = await oeffne({ daten: nurPool() }), text = () => p.locator('.blatt').last().textContent();
  await p.click('.klausur[data-id=k2]'); await lauf(p); await p.click('[data-einfuegen]'); await lauf(p);
  await p.locator('textarea').fill('Fach: Fach D\nTest: 29.3.27\n- <img src=x onerror=alert(1)> | 20\nFach: Fach F\nKlausur: 01.02.2027\n- Alt | 30'); await p.locator('[data-weiter]').click(); await lauf(p);
  assert.match(await text(), /Test am 29\. März · steht schon drin \(Fach D mit Namen\).*Fach F.*nicht in der Zukunft.*1 Aufgabe übernehmen/s);
  assert.equal(await p.locator('.blatt img').count(), 0);
  await p.locator('[data-los]').click(); await lauf(p);
  assert.deepEqual((await datei(p, 'lernpool')).aufgaben.map(a => a.klausur), ['k2']); assert.equal((await datei(p, 'schule')).klausuren.length, 2);
  return p;
});
test('Klausur-Ansicht: „Lernplan erstellen“ verteilt den Pool sofort, ohne Auftrag an Claude', async () => {
  const p = await oeffne({ touch: true, daten: nurPool([LA('a'), LA('b', { folge: 2 }), LA('x', { fach: 'Fach D', klausur: 'k2' })]) });
  await p.locator('.klausur[data-id=k1]').tap(); await lauf(p);
  assert.equal(await p.locator('[data-anfragen]').count(), 0); assert.match(await p.locator('.blatt').textContent(), /Im Lern-Pool · 1 Std.*Lernplan erstellen/s);
  await p.locator('[data-verteilen]').tap(); await lauf(p); await p.locator('.blatt').last().locator('[data-los]').tap(); await lauf(p);
  assert.deepEqual((await poolBloecke(p)).map(b => b.pool).sort(), ['a', 'b'], 'nur diese Klausur');
  assert.ok(!(await datei(p, 'inbox')).eintraege.some(e => e.art === 'lernplan'));
  assert.match(await p.locator('.blatt').textContent(), /0 von 2 erledigt/);
  return p;
});
test('Neu verteilen: neuer Termin überlappt, Verschobenes und Erledigtes bleibt', async () => {
  const p = await oeffne({ touch: true, daten: nurPool([], [LB('n1', '2027-03-13', '10:00', '10:30'), LB('n2', '2027-03-13', '11:00', '11:30', { fest: true }), LB('n3', '2027-03-13', '12:00', '12:30', { erledigt: 'x' }), LB('n4', '2027-03-14', '10:00', '10:30')]) });
  assert.equal(await p.locator('[data-akt=lernNeu]').count(), 0);
  await p.evaluate(async () => { const { speichere } = await import('./js/speicher.js'); speichere('termine', 'termine', { titel: 'Neu', datum: '2027-03-13', zeit: '09:00', ende: '13:00' }); });
  assert.match(await p.locator('#plan [data-akt=lernNeu]').textContent(), /1 Lernblock überlappt · Neu verteilen/);
  await p.locator('#plan [data-akt=lernNeu]').tap(); await lauf(p);
  assert.match(await p.locator('.blatt').textContent(), /Block n1vorher Sa, 13\. März, 10:00/); assert.doesNotMatch(await p.locator('.blatt').textContent(), /Block n[234]/);
  await p.locator('[data-los]').tap(); await lauf(p);
  const z = async () => Promise.all(['n1', 'n2', 'n3', 'n4'].map(async i => { const b = await block(p, i); return `${b.datum.slice(8)} ${b.start}`; }));
  assert.deepEqual(await z(), ['13 13:00', '13 11:00', '13 12:00', '14 10:00']);
  await p.locator('#meldung button').tap(); await lauf(p); assert.equal((await z())[0], '13 10:00');
  return p;
});
test('Verpasstes: am selben Tag bleibt es, am nächsten kommt es in den Pool, „Doch gemacht“ holt es zurück', async () => {
  const d = nurPool([LA('a')], [LB('v1', HEUTE, '10:00', '10:30', { pool: 'a', poolMinuten: 30 }), LB('v2', HEUTE, '10:40', '11:20', { schritte: [{ titel: 'eins', minuten: 20, erledigt: true }, { titel: 'zwei', minuten: 20 }] }), LB('v3', HEUTE, '08:00', '08:30', { erledigt: 'x' })]);
  const p = await oeffne({ daten: d });
  await p.clock.runFor(31e3); assert.ok(await block(p, 'v1')); assert.equal((await datei(p, 'lernpool')).aufgaben.length, 1);
  await p.clock.fastForward(13 * 3600e3); await p.clock.runFor(500);
  assert.equal(await block(p, 'v1'), undefined); assert.ok(await block(p, 'v3'));
  const v2 = await block(p, 'v2'); assert.deepEqual([v2.ende, !!v2.erledigt, v2.schritte.length], ['11:00', true, 1], 'der geschaffte Teil bleibt stehen');
  const A = (await datei(p, 'lernpool')).aufgaben;
  assert.deepEqual(A.map(a => [a.id, a.minuten]), [['a', 30], ['rest-v2', 20]]); assert.equal(A[1].schritte[0].titel, 'zwei');
  assert.match(await p.locator('[data-akt=lernVerteilen]').textContent(), /50 Min verteilen/);
  assert.match(await p.locator('#meldung').textContent(), /1 verpasster Lernblock ist wieder im Pool/);
  await p.click('#meldung button'); await p.clock.runFor(31e3);
  assert.match(await p.locator('[data-akt=lernVerteilen]').textContent(), /20 Min verteilen/);
  assert.ok((await datei(p, 'lernpool')).aufgaben.find(a => a.id === 'a').erledigt);
  return p;
});
test('Pool bearbeiten: neu, ändern, wischen, rückgängig, Lernzeiten einstellen', async () => {
  const p = await oeffne({ touch: true, daten: nurPool([LA('a')]) }), f = await finger(p), A = async () => (await datei(p, 'lernpool')).aufgaben;
  await p.locator('#schule .titel').tap(); await lauf(p); await p.locator('[data-pool=""]').tap(); await lauf(p);
  await p.fill('[name=titel]', 'Neues Thema'); await p.fill('[name=minuten]', '2'); await p.locator('.blatt').last().locator('[data-fertig]').tap(); assert.match(await p.locator('[data-fehler]').last().textContent(), /5 bis 600/);
  await p.fill('[name=minuten]', '40'); await p.locator('.blatt').last().locator('[data-fertig]').tap(); await lauf(p);
  assert.deepEqual((await A()).map(a => [a.titel, a.minuten]), [['Thema a', 30], ['Neues Thema', 40]]);
  await wische(p, f, '.blatt [data-pool=a]', 120); await p.locator('.wischweg span').tap(); await lauf(p); assert.equal((await A()).length, 1);
  await p.locator('#meldung button').tap(); await lauf(p); assert.equal((await A()).length, 2);
  await p.locator('.blatt [data-zu]').tap(); await lauf(p);
  await p.locator('[data-akt=lernVerteilen]').tap(); await lauf(p); await p.locator('[data-zeiten]').tap(); await lauf(p);
  await p.fill('[name=von]', '20:00'); await p.fill('[name=bis]', '19:00'); await p.locator('.blatt').last().locator('[data-fertig]').tap(); assert.match(await p.locator('[data-fehler]').last().textContent(), /nach „Frühestens“/);
  await p.fill('[name=bis]', '21:00'); await p.fill('[name=maxSchule]', '0,5'); await p.locator('.blatt').last().locator('[data-fertig]').tap(); await lauf(p);
  assert.deepEqual((({ von, bis, maxFerien, maxSchule }) => ({ von, bis, maxFerien, maxSchule }))((await datei(p, 'einstellungen')).lernzeiten), { von: '20:00', bis: '21:00', maxFerien: 120, maxSchule: 30 });
  assert.match(await p.locator('.blatt').textContent(), /20:00–20:30/, 'der Vorschlag rechnet sofort neu');
  return p;
});
test('Abgleich: Claude schreibt in lernpool.json, das Dashboard verteilt', async () => {
  const d = nurPool(), g = new FalschesGitHub({ ...json('schule', d.schule), ...json('einstellungen', d.einstellungen) }), p = await oeffne({ daten: {}, github: g, token: 'github_pat_test' });
  await ruhe(p); assert.ok(!('dashboard-daten/lernpool.json' in g.dateien), 'ein leerer Pool wird nicht geschrieben');
  Object.assign(g.dateien, json('lernpool', { aufgaben: [{ id: 'c1', fach: 'Fach C', titel: 'Von Claude', minuten: 60, klausur: 'k1', eigenes: 1 }] }));
  await p.clock.fastForward(5 * 60e3 + 1000); await ruhe(p);
  await p.click('[data-akt=lernVerteilen]'); await lauf(p); await p.click('[data-los]'); await ruhe(p, 1500);
  assert.deepEqual(g.json('plan').bloecke.map(b => [b.pool, b.klausur, b.art]), [['c1', 'k1', 'lernen']]);
  assert.equal(g.json('lernpool').aufgaben[0].eigenes, 1);
  return p;
});
test('Verpasstes: erst abgleichen, dann aufräumen, zwei Geräte legen nichts doppelt an', async () => {
  const alt = [LB('v1', '2027-03-09', '15:00', '15:30'), LB('v2', '2027-03-09', '16:00', '16:30')], d = nurPool([], alt), fertig = nurPool([], [alt[0], { ...alt[1], erledigt: '2027-03-09T15:30:00Z', geaendert: '2027-03-09T15:30:00Z' }]);
  const g = new FalschesGitHub(json('plan', fertig.plan)); g.aus = true;
  const p1 = await oeffne({ daten: d, github: g, token: 'github_pat_test' }), p2 = await oeffne({ daten: d, github: g, token: 'github_pat_test' });
  await p1.clock.runFor(31e3); assert.ok(await block(p1, 'v2'), 'ohne Abgleich wird nichts angefasst');
  g.aus = false;
  for (let i = 0; i < 3; i++) for (const p of [p1, p2]) { await p.clock.fastForward(5 * 60e3 + 1000); await ruhe(p, 1500); }
  assert.deepEqual(g.json('lernpool').aufgaben.map(a => a.id), ['rest-v1']);
  assert.ok(g.json('plan').bloecke.find(b => b.id === 'v2').erledigt); assert.ok(!g.json('plan').bloecke.some(b => b.id === 'v1'));
  assert.deepEqual(p2.fehler, []); await p2.context().close();
  return p1;
});
test('Tagesvorlage und Lernplan von Claude überstehen den Abgleich unverändert', async () => {
  const d = daten(), rein = { ...d.einstellungen, vorlagen: { ferien: { bloecke: [{ start: '08:00', ende: '08:15', titel: 'Beispiel' }], notiz: 'n', geaendert: '2027-03-10T09:00:00Z' }, geaendert: '2027-03-10T09:00:00Z' } };
  const g = new FalschesGitHub(json('einstellungen', rein)), p = await oeffne({ daten: {}, github: g, token: 'github_pat_test' });
  await ruhe(p);
  assert.deepEqual((await datei(p, 'einstellungen')).vorlagen, rein.vorlagen); assert.equal(g.schreiben.filter(s => /einstellungen/.test(s[0])).length, 0, 'nichts zurückgeschrieben');
  await p.evaluate(async () => { const { setze } = await import('./js/speicher.js'); setze('einstellungen', 'profil', { name: 'Neu' }); }); await ruhe(p, 2000);
  const da = JSON.parse(g.dateien['dashboard-daten/einstellungen.json']); assert.equal(da.profil.name, 'Neu'); assert.deepEqual(da.vorlagen, rein.vorlagen);
  return p;
});
test('Tagesvorlage: schwach im Hintergrund, Antippen zeigt sie, richtiger Tag', async () => {
  for (const [groesse, rand, touch] of [[[1366, 1024], IPAD, true], [[393, 852], IPHONE, true]]) {
    const p = await oeffne({ groesse, rand, touch }), v = p.locator(`.pspur[data-tag="${HEUTE}"] .vorlage`);
    const namen = l => l.evaluateAll(e => e.filter(x => !x.matches('.vtermin')).map(x => x.querySelector('b').firstChild.data.trim() + (x.querySelector('br') ? ' ' + x.querySelector('br').nextSibling.data.trim() : '')));
    assert.deepEqual(await namen(v), ['Beispiel Schule', 'Beispiel Essen', 'Beispiel Training']);
    assert.ok((await v.evaluateAll(l => l.map(e => e.querySelector('small').textContent))).every(z => /^\d+:\d\d/.test(z)), 'immer mit Uhrzeit');
    if (groesse[0] > 700) assert.deepEqual(await namen(p.locator(`.pspur[data-tag="${MORGEN}"] .vorlage`)), ['Beispiel Schule', 'Beispiel Essen'], 'Training nur mittwochs');
    await v.nth(1).scrollIntoViewIfNeeded(); await p.clock.runFor(100);
    const r = await v.nth(1).boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height * .7); await p.clock.runFor(400);
    assert.equal(await p.locator('.blatt h2').textContent(), 'Beispiel Essen'); assert.match(await p.locator('.blatt').innerText(), /Tagesvorlage/); assert.equal(await p.locator('[name=start]').count(), 0, 'kein neuer Block');
    await p.context().close();
  }
  const d = daten(); d.einstellungen.ferien = [{ id: 'f', von: HEUTE, bis: HEUTE, name: 'Ferien' }];
  const p = await oeffne({ daten: d });
  assert.match((await p.locator('.vorlage:not(.vtermin) b').allTextContents()).join('|'), /^Beispiel Frühstück[^|]*\|Beispiel Schule[^|]*\|Beispiel Essen/);
  return p;
});

test('Tagesplan: jeder kurze Eintrag zeigt Name und Uhrzeit, nichts verdeckt fremde Schrift', async () => {
  const d = daten(), k = (id, datum, start, ende, titel) => ({ id, datum, start, ende, titel });
  d.termine.termine = []; d.plan.bloecke = [k('q1', HEUTE, '19:00', '21:30', 'Beispielabend'), k('q2', HEUTE, '21:30', '21:45', 'Beispiel eins'), k('q3', HEUTE, '21:45', '22:00', 'Zwei'), k('q4', MORGEN, '08:00', '08:15', 'Beispiel drei')];
  const V = [k('', '', '08:00', '08:15', 'Aufwachen'), k('', '', '17:00', '18:00', 'Beispiel Sport'), k('', '', '21:45', '22:00', 'Abendzeug'), k('', '', '22:00', '23:00', 'Ruhe')]; d.einstellungen.vorlagen = { schultag: { bloecke: V } };
  await Promise.all([[[1376, 1032], IPAD26], [[1210, 834], IPAD], [[1133, 744], IPAD], [[820, 1180], IPAD], [[393, 852], IPHONE]].map(async ([groesse, rand]) => {
    const p = await oeffne({ groesse, rand, touch: true, daten: d });
    const m = await p.evaluate(() => [...document.querySelectorAll('.pspur')].map(s => {
      const R = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }, S = s.getBoundingClientRect();
      const T = [...s.querySelectorAll('.vorlage,.block')].filter(e => e.querySelector('b')).map(e => { const b = e.querySelector('b'), z = e.querySelector('small'); return { n: b.innerText.replace(/\s+/g, ' ').trim(), z: z?.textContent, r: [b, z].filter(Boolean).map(R) }; });
      const schlecht = T.filter(x => !x.z || x.r.some(q => q.left < S.left - 1 || q.right > S.right + 1) || T.some(y => y !== x && x.r.some(q => y.r.some(u => q.left < u.right - 1 && q.right > u.left + 1 && q.top < u.bottom - 3 && q.bottom > u.top + 3)))).map(x => x.n);
      return { namen: T.map(x => x.n).join('|'), schlecht };
    }));
    for (const z of m) assert.deepEqual(z.schlecht, [], groesse.join('×') + ' ' + z.namen);
    for (const n of ['Aufwachen', 'Beispiel Sport', 'Beispielabend', 'Beispiel', 'Zwei']) assert.ok(m[0].namen.includes(n), groesse.join('×') + ' ' + n + ' fehlt: ' + m[0].namen);
    await p.context().close();
  }));
});
test('Freizeit: Lücken im Plan grün mit Dauer, antippen legt Block an, in den Einstellungen abschaltbar', async () => {
  const p = await oeffne({ touch: true, groesse: [1366, 1024], rand: IPAD }), z = p.locator(`.pspur[data-tag="${MORGEN}"] .freizeit`);
  assert.ok((await z.allTextContents()).includes('Freizeit · 5 h'));
  assert.equal((await datei(p, 'plan')).bloecke.some(b => /Freizeit/.test(b.titel)), false, 'keine echten Blöcke');
  const r = await z.last().boundingBox(); await p.touchscreen.tap(r.x + r.width * .53, r.y + r.height / 2); await p.clock.runFor(400); await p.locator('.blatt [data-neu]').tap(); await p.clock.runFor(700);
  assert.equal(await p.locator('.blatt [name=start]').inputValue(), '20:30'); await p.keyboard.press('Escape'); await p.clock.runFor(500);
  await p.locator('#fuss button').tap(); await p.clock.runFor(500); await p.locator('.schalter').tap(); await p.clock.runFor(300);
  assert.equal(await p.locator('.freizeit').count(), 0);
  assert.equal((await datei(p, 'einstellungen')).anzeige.freizeit, false);
  return p;
});
test('Kalender: iPhone zeigt einen Tag groß, Tage antippbar, Viertelstunde mit Name und Uhrzeit', async () => {
  const d = daten(); d.plan.bloecke = [{ id: 'k', datum: MORGEN, start: '15:00', ende: '15:15', titel: 'Kurzes', farbe: 'rot' }];
  const p = await oeffne({ groesse: [393, 852], rand: IPHONE, touch: true, daten: d });
  await p.locator('#termine .gross').tap(); await p.clock.runFor(600);
  assert.equal(await p.locator('.wtag').count(), 1); assert.match(await p.locator('.wkopf b').textContent(), /Mittwoch, 10\. März/);
  await p.locator(`[data-wtag="${MORGEN}"]`).tap(); await p.clock.runFor(200);
  const k = p.locator('.wspur [data-wb=k]'); assert.equal(await k.innerText().then(s => s.replace(/\s+/g, ' ')), 'Kurzes 15:00');
  assert.ok(await k.evaluate(e => e.scrollHeight <= e.clientHeight + 1), 'passt in die Zeile');
  await p.locator('[data-heute]').tap(); await p.clock.runFor(200); assert.match(await p.locator('.wkopf b').textContent(), /10\. März/);
  return p;
});

test('Tagesplan: 15-Min-Block zeigt Name und Uhrzeit, lässt sich antippen und ziehen', async () => {
  const d = daten(); d.plan.bloecke = [{ id: 'kurz', datum: HEUTE, start: '15:00', ende: '15:15', titel: 'Anruf bei der Werkstatt', farbe: 'grau' }]; d.einstellungen.vorlagen = {};
  const p = await oeffne({ groesse: [1180, 820], rand: IPAD, touch: true, daten: d }), f = await finger(p), b = p.locator('#plan [data-block=kurz]');
  assert.equal(await b.locator('b').innerText().then(s => s.replace(/\s+/g, ' ').trim()), 'Anruf bei der Werkstatt 15:00');
  assert.ok(await b.locator('.schild').evaluate(e => e.offsetWidth > e.parentElement.offsetWidth * 2), 'Schild ist breiter als die Viertelstunde');
  { const [x, y] = await mitte(p, '#plan [data-block=kurz]'); await formularVon(p, f, x, y); } assert.equal(await p.locator('.blatt h2').textContent(), 'Block'); await p.keyboard.press('Escape'); await p.clock.runFor(400);
  const [x, y] = await mitte(p, '#plan [data-block=kurz]'), std = (await p.locator('.pspur').first().boundingBox()).width / 15;
  await waehle(p, f, x, y); await f.ab(x, y); await f.zu(x + std, y, [x, y]); await f.auf(); await p.clock.runFor(400);
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage['sz.daten.plan']).bloecke.map(b => [b.start, b.ende])), [['16:00', '16:15']]);
  return p;
});
test('Kopf: Gruß und Datum liegen unter dem Schleier von iOS 26, Überschriften aller Kacheln auf einer Höhe', async () => {
  for (const [groesse, rand] of [[[1366, 1024], IPAD26], [[1180, 820], IPAD], [[1024, 1366], IPAD26]]) {
    const p = await oeffne({ groesse, rand, touch: true });
    const m = await p.evaluate(() => { const g = document.querySelector('#gruss p').getBoundingClientRect(), h = document.querySelector('#gruss h1').getBoundingClientRect();
      return { oben: g.top, gruss: h.top, neben: g.left > h.right, farbe: getComputedStyle(document.querySelector('#gruss p')).color, titel: [...document.querySelectorAll('.karte')].map(k => { const t = k.querySelector('.titel').getBoundingClientRect(); return t.top + t.height / 2 - k.getBoundingClientRect().top; }) }; });
    assert.ok(m.oben >= rand.top + 38 && m.gruss >= rand.top + 24 && m.neben, JSON.stringify(m)); assert.equal(m.farbe, 'rgb(199, 199, 204)');
    assert.ok(Math.max(...m.titel) - Math.min(...m.titel) < 1, JSON.stringify(m.titel));
    await p.context().close();
  }
});
test('Gehirn in der Kachel füllt das Feld und bleibt ganz drin', async () => {
  for (const groesse of [[1366, 1024], [1180, 820], [393, 852]]) {
    const p = await oeffne({ groesse, touch: true, github: new FalschesGitHub(notizen(), { commits: COMMITS }), token: 'github_pat_test', ...LEICHT });
    await p.locator('#zentrale .neuheit').first().waitFor(); await p.locator('#zentrale').scrollIntoViewIfNeeded();
    for (let i = 0; i < 6; i++) {
      await p.clock.runFor(900); await p.waitForTimeout(60);
      const m = await p.evaluate(() => { const c = [...document.querySelectorAll('#zentrale canvas')].find(c => c.punkte?.length), P = c.punkte, x = P.map(q => q[0]), y = P.map(q => q[1]); return { b: c.clientWidth, h: c.clientHeight, l: Math.min(...x), r: Math.max(...x), o: Math.min(...y), u: Math.max(...y) }; });
      assert.ok(m.l >= 0 && m.o >= 0 && m.r <= m.b && m.u <= m.h, 'alles drin ' + JSON.stringify(m));
      assert.ok((m.r - m.l) / m.b > .22 && (m.u - m.o) / m.h > .4, 'füllt ' + JSON.stringify(m));   // die Notizen liegen im Gehirn, das selbst bis an den Rand reicht
    }
    await p.context().close();
  }
});

// ── iPhone ───────────────────────────────────────────────
const amTelefon = (o = {}) => oeffne({ touch: true, groesse: [393, 852], rand: IPHONE, ...o });
test('iPhone: Reihenfolge, kompakter Kopf, Leiste springt', async () => {
  const p = await amTelefon();
  const folge = await p.evaluate(() => [...document.querySelectorAll('.karte')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map(e => e.id));
  assert.deepEqual(folge, ['schritt', 'termine', 'todos', 'plan', 'gewohnheiten', 'inbox', 'schule', 'gym', 'wetter', 'projekte', 'zentrale']);
  assert.ok(await p.evaluate(() => [...document.querySelectorAll('.karte')].every(e => { const r = e.getBoundingClientRect(); return r.left === 14 && r.right === 379; })), 'volle Breite');
  const kopf = await p.locator('#kopf').boundingBox(), schritt = await p.locator('#schritt').boundingBox();
  assert.ok(kopf.y >= 59 && kopf.height <= 66 && schritt.y < 142, 'Kopf unter der Notch und kompakt');
  assert.deepEqual((await p.locator('#pille em').allTextContents()).map(t => t.replace('\u00ad', '')), ['Sitzungslimit', 'Wochenlimit']);
  for (const s of ['#mikro', '#pille button >> nth=0', '#pille button >> nth=1', ...[0, 1, 2, 3].map(i => `#leiste button >> nth=${i}`)]) { const r = await p.locator(s).boundingBox(); assert.ok(r.width >= 44 && r.height >= 44 && r.y >= 59 && r.y + r.height <= 852 - 21, `${s} ${JSON.stringify(r)}`); }
  const an = () => p.locator('#leiste [aria-current] span').allTextContents(), oben = id => p.evaluate(id => document.querySelector(id).getBoundingClientRect().top - document.querySelector('#raster').getBoundingClientRect().top, id);
  const tippe = async t => { await p.locator(`[data-tab=${t}]`).tap(); await p.clock.runFor(400); for (let v = -1, n; (n = await oben('#schritt')) !== v; v = n) await p.waitForTimeout(150); await p.clock.runFor(50); };
  assert.deepEqual(await an(), ['Heute']);
  await tippe('plan'); assert.deepEqual(await an(), ['Plan']);
  const j = await p.locator('.jetzt').boundingBox(), sch = await p.locator('#plan .reiter').boundingBox();
  assert.ok(j.y > 200 && j.y < 600 && sch.y > 110 && sch.y < 160, 'aktuelle Uhrzeit im Bild, Umschalter bleibt oben');
  await tippe('inbox'); assert.deepEqual(await an(), ['Inbox']); assert.ok(Math.abs(await oben('#inbox') - 4) < 2);
  await tippe('mehr');
  const m = await p.locator('.menue').boundingBox(); assert.ok(m.x >= 8 && m.x + m.width <= 385 && m.y + m.height <= 780, JSON.stringify(m));
  assert.deepEqual(await p.locator('.menue button').allTextContents(), ['Gewohnheiten', 'Schule', 'Gym & Health', 'Wetter', 'Projekte', 'Zentrale', 'Einstellungen']);
  await p.locator('.menue button', { hasText: 'Wetter' }).tap(); await p.waitForTimeout(700); await p.clock.runFor(50);
  assert.ok(Math.abs(await oben('#wetter') - 4) < 2); assert.deepEqual(await an(), ['Mehr']);
  await tippe('heute'); assert.equal(await p.evaluate(() => document.querySelector('#raster').scrollTop), 0); assert.deepEqual(await an(), ['Heute']);
  return p;
});
test('iPhone-Plan: antippen und ziehen verschiebt im 15-Min-Raster, Seite bleibt stehen', async () => {
  const p = await amTelefon(), f = await finger(p), roll = () => p.evaluate(() => document.querySelector('#raster').scrollTop);
  await p.locator('[data-tab=plan]').tap(); await p.waitForTimeout(700);
  const std = (await p.locator('.pspur').boundingBox()).height / 15; assert.equal(std, 56);
  const [x, y] = await mitte(p, '[data-block=b4]'), r0 = await roll();
  await waehle(p, f, x, y); await f.ab(x, y); await f.zu(x + 30, y + std * 1.3, [x, y]); await p.clock.runFor(40); assert.ok(await p.locator('[data-block=b4].zieht').count()); assert.equal(await p.locator('.pblase').textContent(), '15:15–16:45'); await f.auf();
  assert.deepEqual(await block(p, 'b4').then(e => [e.datum, e.start, e.ende]), [HEUTE, '15:15', '16:45']); assert.equal(await roll(), r0);
  // Nicht ausgewählt rollt dieselbe Bewegung die Seite
  await p.clock.runFor(300); await p.touchscreen.tap(20, 30); await p.clock.runFor(300); assert.equal(await p.locator('.gewaehlt').count(), 0); if (await p.locator('.schleier').count()) { await p.keyboard.press('Escape'); await p.clock.runFor(400); }
  const [x1, y1] = await mitte(p, '[data-block=b4]');
  await zuegig(p, async () => { await f.ab(x1, y1); await f.zu(x1, y1 - 120, [x1, y1], 10); await f.auf(); }); await p.waitForTimeout(300);
  assert.ok(await roll() > r0 + 60, 'rollt'); assert.equal((await block(p, 'b4')).start, '15:15');
  return p;
});
test('iPhone-Plan: Länge am unteren Rand, auch kurze Blöcke', async () => {
  const d = daten(); d.plan.bloecke.push({ id: 'kurz', datum: HEUTE, start: '16:00', ende: '16:15', titel: 'Kurz', farbe: 'rot' });
  const p = await amTelefon({ daten: d }), f = await finger(p), roll = () => p.evaluate(() => document.querySelector('#raster').scrollTop);
  await p.locator('[data-tab=plan]').tap(); await p.waitForTimeout(700);
  const r = await p.locator('[data-block=b4]').boundingBox(), x = r.x + r.width / 2, y = r.y + r.height - 3, r0 = await roll();
  await waehle(p, f, x, y - 30);
  await f.ab(x, y); await f.zu(x, y - 28, [x, y]); await f.auf();
  assert.deepEqual(await block(p, 'b4').then(e => [e.start, e.ende]), ['14:00', '15:00']); assert.equal(await roll(), r0);
  const [a, b] = await mitte(p, '[data-block=kurz]');
  await waehle(p, f, a, b); await f.ab(a, b); await f.zu(a, b + 14, [a, b]); await f.auf(); await p.clock.runFor(300);
  assert.equal((await block(p, 'kurz')).start, '16:15');
  const k = await p.locator('[data-block=kurz]').boundingBox(), ky = k.y + k.height + 6;
  await f.ab(a, ky); await f.zu(a, ky + 42, [a, ky]); await f.auf();
  assert.deepEqual(await block(p, 'kurz').then(e => [e.start, e.ende]), ['16:15', '17:15']);
  return p;
});
test('iPhone-Plan: am Bildschirmrand rollt der Tag beim Ziehen mit, Tagesende hält', async () => {
  const p = await amTelefon(), f = await finger(p);
  await p.locator('[data-tab=plan]').tap(); await p.waitForTimeout(700);
  const [x, y] = await mitte(p, '[data-block=b4]');
  await waehle(p, f, x, y); await f.ab(x, y); await f.zu(x, 750, [x, y]);
  for (let i = 0; i < 60; i++) await p.clock.runFor(32);
  const m = await p.evaluate(() => { const r = document.querySelector('#raster').getBoundingClientRect(), b = document.querySelector('[data-block=b4]').getBoundingClientRect(); return b.top < r.bottom && b.bottom > r.top; });
  assert.ok(m, 'Block bleibt im Bild');
  await f.auf();
  const e = await block(p, 'b4'); assert.ok(e.start >= '19:00' && e.ende <= '23:00', e.start + '–' + e.ende);
  return p;
});
test('iPhone-Plan: Heute/Morgen, Tag wechseln übers Menü, freie Stelle, Überschneidung, leerer Tag', async () => {
  const d = daten(); d.plan.bloecke.push({ id: 'z', datum: HEUTE, start: '14:30', ende: '16:00', titel: 'Doppelt', farbe: 'rot' });
  const p = await amTelefon({ daten: d }), f = await finger(p);
  await p.locator('[data-tab=plan]').tap(); await p.waitForTimeout(700);
  const [a, z] = [await p.locator('[data-block=b4]').boundingBox(), await p.locator('[data-block=z]').boundingBox()];
  assert.ok(a.x + a.width <= z.x + 1, 'nebeneinander'); assert.equal(await p.locator('.pspur').count(), 1);
  const [x, y] = await mitte(p, '[data-block=b4]');
  await f.ab(x, y); await p.clock.runFor(900); await f.auf(); await p.clock.runFor(300);
  assert.deepEqual(await p.locator('.menue button').allTextContents(), ['Bearbeiten', 'Erledigt ✓', 'Auf morgen verschieben', 'Löschen']);
  await p.locator('.menue button', { hasText: 'Auf morgen' }).tap(); assert.equal((await block(p, 'b4')).datum, MORGEN);
  await p.locator('[data-akt=planTag][data-n="1"]').tap(); await p.clock.runFor(100);
  assert.ok(await p.locator('[data-block=b4]').count() && !await p.locator('[data-block=b5]').count()); assert.equal(await p.locator('.jetzt').isVisible(), false);
  const s = await p.locator('.pspur').boundingBox();
  await p.touchscreen.tap(s.x + 100, s.y + 56 * 5.6); await p.clock.runFor(400); await p.locator('.blatt [data-neu]').tap(); await p.clock.runFor(700);
  assert.deepEqual([await p.locator('.blatt [name=start]').inputValue(), await p.locator('.blatt [name=datum]').inputValue()], ['13:30', MORGEN]);
  await p.locator('.blatt [data-zu]').first().tap(); await p.clock.runFor(400);
  return p;
});
test('iPhone drehen und zurück: beide Pläne funktionieren', async () => {
  const p = await amTelefon();
  await p.setViewportSize({ width: 852, height: 393 }); await p.clock.runFor(200); assert.equal(await p.locator('.pspur').count(), 2);
  await p.setViewportSize({ width: 393, height: 852 }); await p.clock.runFor(200); assert.equal(await p.locator('.pfeld.hoch .pspur').count(), 1);
  return p;
});

// ── Installierte App ─────────────────────────────────────
for (const [name, groesse, rand] of [['iPad', [1366, 1024], IPAD], ['iPhone', [393, 852], IPHONE]]) test(`Startet offline (${name})`, async () => {
  const p = await seite(b, s.url, { daten: daten(), sw: true, touch: true, groesse, rand });
  await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(400);
  await p.context().setOffline(true); await p.reload(); await p.waitForTimeout(400);
  assert.equal(await p.locator('#raster .karte').count(), 11);
  assert.match(await p.locator('#projekte').textContent(), /Projekt Eins/);
  assert.equal(await p.locator('#leiste').isVisible(), name === 'iPhone');
  return p;
});
test('Neue Version kommt von selbst an, Daten bleiben', async () => {
  let version = null;
  const s2 = await server((name, p) => version && ['sw.js', 'js/version.js'].includes(name) ? fs.readFileSync(p, 'utf8').replace(/VERSION = \d+/, 'VERSION = ' + version) : null);
  try {
    const p = await seite(b, s2.url, { daten: daten(), sw: true });
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(500);
    await p.click('#todos .todo[data-id=d1]');
    version = 999;
    await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()).catch(() => {}));
    await p.getByText('Version 999').waitFor();
    assert.ok((await datei(p, 'todos')).todos.find(t => t.id === 'd1').erledigt);
    assert.deepEqual(await p.evaluate(() => caches.keys()), ['steuerzentrale-v999']);
    return p;
  } finally { s2.zu(); }
});
test('Wetter: eigenes Foto pro Outfit bleibt auf dem Gerät', async () => {
  const p = await oeffne();
  await p.click('.figur'); await p.clock.runFor(400);
  await p.locator('.blatt input[type=file]').first().setInputFiles('icons/icon-192.png');
  for (let i = 0; i < 5; i++) { await p.clock.runFor(200); await p.waitForTimeout(60); }
  await p.keyboard.press('Escape'); await p.clock.runFor(400);
  assert.equal(await p.locator('.figur img').count(), 1);
  assert.ok(!Object.keys(await p.evaluate(() => ({ ...localStorage }))).filter(k => k.startsWith('sz.daten.')).some(k => k.includes('foto')));
  return p;
});

// ── Fenster und Tastatur (nachgestellt wie auf iOS: meldet sich spät und nur über visualViewport) ──
const GERAETE = { 'iPad quer': [1180, 820], 'iPad hoch': [820, 1180], iPhone: [393, 852] };
// Die echte Erkennung des Test-Browsers hat kein Mikrofon und hält beim ersten Aufruf das Bild an
const mitTasten = (groesse, o = {}) => oeffne({ vorher: p => p.addInitScript(() => { window.webkitSpeechRecognition = window.SpeechRecognition = class { start() { this.onstart?.(); } stop() { this.onend?.(); } abort() {} }; }), zeit: undefined, touch: true, groesse, rand: groesse[0] < 700 ? IPHONE : IPAD, tastatur: { quer: 420, hoch: groesse[0] < 700 ? 336 : 340 }, ...o });
/** Bild für Bild: Oberkante des obersten Fensters, während tu() läuft */
async function verlauf(p, tu, ms = 1200) {
  await p.evaluate(() => {
    const l = window.spur = []; window.misst = true;
    const blatt = document.querySelector('.schleier:not(.geht) .blatt');
    const f = () => { if (!window.misst) return; const b = blatt ?? document.querySelector('.blatt'); if (b?.isConnected) l.push([b.getBoundingClientRect().top, document.querySelector('#app').getBoundingClientRect().height, document.querySelector('#raster').getBoundingClientRect().top]); requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
  await tu(); await p.waitForTimeout(ms);
  return p.evaluate(() => { window.misst = false; return window.spur; });
}
/** Eine durchgehende Bewegung: höchstens eine Richtung, kein Bild springt, das Dashboard dahinter steht */
function ruhigeFahrt(l, wo, hoehe) {
  const y = l.map(x => x[0]), d = y.slice(1).map((v, i) => v - y[i]).filter(v => Math.abs(v) > .6), wechsel = d.slice(1).filter((v, i) => Math.sign(v) !== Math.sign(d[i])).length;
  assert.equal(wechsel, 0, `${wo}: Richtung wechselt (${y.map(Math.round).join(' ')})`);
  assert.ok(Math.max(0, ...d.map(Math.abs)) < hoehe * .3, `${wo}: springt um ${Math.max(...d.map(Math.abs))}`);
  for (const i of [1, 2]) assert.ok(Math.max(...l.map(x => x[i])) - Math.min(...l.map(x => x[i])) < 1, `${wo}: Hintergrund bewegt sich`);
}
const feldFrei = (p, wo) => p.waitForFunction(() => !document.querySelector('.blatt.faehrt')).then(() => p.evaluate(() => {
  const a = document.activeElement, r = a.getBoundingClientRect(), k = innerHeight - tastatur.hoehe(), kopf = a.closest('.blatt')?.querySelector('.blattkopf')?.getBoundingClientRect().bottom ?? 0;
  return { feld: a.name || a.tagName, oben: r.top, unten: r.bottom, k, kopf, hoch: r.height };
})).then(f => { assert.ok(f.unten <= f.k + 1 && (f.oben >= f.kopf - 1 || f.hoch > f.k - f.kopf - 20), `${wo}: verdeckt ${JSON.stringify(f)}`); return f; });

// ── Listen: großes Fenster ohne Tastatur (V15) ───────────
for (const [geraet, groesse] of Object.entries(GERAETE)) test(`Alle ansehen: großes Fenster ohne Tastatur, ziehbar, alles erreichbar: ${geraet}`, async () => {
  const d = daten(); d.inbox.eintraege = Array.from({ length: 26 }, (_, i) => ({ id: 'i' + i, text: `Beispiel ${i} mit etwas mehr Text zum Lesen`, art: 'idee', status: 'neu', erstellt: `2027-03-09T${String(10 + i % 10)}:00:00Z` }));
  const p = await mitTasten(groesse, { daten: d }), f = await finger(p), lage = () => p.evaluate(() => { const r = document.querySelector('.blatt').getBoundingClientRect(), i = document.querySelector('.blattinhalt'); return { oben: r.top, tasten: tastatur.hoehe(), aktiv: document.activeElement.tagName, unten: i.scrollHeight - i.clientHeight - i.scrollTop }; });
  const ziehe = async (sel, weg, langsam = true) => { await steht(p); const r = await p.locator(sel).first().boundingBox(), x = r.x + r.width / 2, y = Math.max(r.y + 20, 0); await f.ab(x, y); await f.zu(x, y + weg, [x, y], 10); if (langsam) { await p.waitForTimeout(260); await f.zu(x, y + weg + 1, [x, y + weg], 1); await p.waitForTimeout(200); await f.zu(x, y + weg, [x, y + weg + 1], 1); await p.waitForTimeout(120); } await f.auf(); await p.waitForTimeout(700); await steht(p); };
  for (const sel of [geraet === 'iPhone' ? '#inbox .alle' : '#inbox .neuzahl', '#inbox .eintrag .eine', '#todos .titel', '#projekte .titel', '#gewohnheiten .titel', '#schule .titel']) {
    await p.locator(sel).first().tap(); await p.waitForTimeout(800); await steht(p);
    const l = await lage(); assert.ok(l.oben < groesse[1] * .12, `${sel}: fast ganze Höhe (${l.oben})`); assert.equal(l.tasten, 0, sel); assert.notEqual(l.aktiv, 'TEXTAREA'); assert.notEqual(l.aktiv, 'INPUT');
    await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  }
  await p.locator('#inbox .titel').tap(); await p.waitForTimeout(800); const gross = (await lage()).oben;
  // Alle Einträge sind erreichbar
  await p.evaluate(() => { document.querySelector('.blattinhalt').scrollTop = 1e5; }); await p.waitForTimeout(200);
  assert.ok((await p.locator('.blatt .gzl').last().boundingBox()).y < groesse[1] - 40, 'letzter Eintrag ist zu sehen'); await p.evaluate(() => { document.querySelector('.blattinhalt').scrollTop = 0; });
  // Herunter auf halbe Höhe, am Inhalt wieder hoch, weit herunter: zu
  await ziehe('.blattkopf', groesse[1] * .4); let l = await lage(); assert.ok(l.oben > groesse[1] * .4 && l.oben < groesse[1] * .6, `halb: ${l.oben}`);
  await ziehe('.blatt .gzl .links', -groesse[1] * .3); l = await lage(); assert.ok(Math.abs(l.oben - gross) < 2, `wieder groß: ${l.oben}`); assert.equal(await p.locator('.schleier').count(), 1);
  // Erst ins Feld getippt kommt die Tastatur, aus halber Höhe wird dabei die ganze
  await ziehe('.blattkopf', groesse[1] * .4); await p.locator('.blatt textarea').tap(); await p.waitForTimeout(900); l = await lage(); assert.ok(l.tasten > 0 && Math.abs(l.oben - gross) < 2); await feldFrei(p, 'Schreibzeile');
  await p.keyboard.type('Zeile eins, die so lang ist, dass sie auf dem Telefon umbrechen muss'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  assert.equal(await p.locator('.blatt .gzl', { hasText: 'Zeile eins' }).count(), 1); assert.equal(await p.locator('.blatt textarea').inputValue(), '');
  await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(900);
  await ziehe('.blattkopf', groesse[1] * .8); assert.equal(await p.locator('.schleier:not(.geht)').count(), 0, 'weit herunter: zu');
  return p;
});

for (const [geraet, groesse] of Object.entries(GERAETE)) for (const last of [1, 6]) test(`Fenster fahren ruhig: ${geraet}${last > 1 ? ', gebremster Prozessor' : ''}`, async () => {
  const p = await mitTasten(groesse), H = groesse[1];
  if (last > 1) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: last });
  const ms = last > 1 ? 2200 : 1200, tipp = sel => () => p.locator(sel).last().tap();
  await tipp('#inbox .sprich')(); await p.locator('[data-mikro=schreiben]').waitFor(); ruhigeFahrt(await verlauf(p, tipp('[data-mikro=schreiben]'), ms), 'Inbox auf', H); assert.equal(await p.evaluate(() => tastatur.hoehe()), 0, 'keine Tastatur von selbst');
  ruhigeFahrt(await verlauf(p, () => p.locator('.blatt textarea').tap(), ms), 'erste Tastatur', H); await feldFrei(p, 'Inbox');
  ruhigeFahrt(await verlauf(p, () => p.evaluate(() => document.activeElement.blur()), ms), 'Tastatur zu', H);
  ruhigeFahrt(await verlauf(p, () => p.locator('.blatt textarea').tap(), ms), 'Tastatur auf', H); await feldFrei(p, 'Inbox wieder');
  await p.keyboard.type('Eine Beispielidee');
  await p.evaluate(() => { window.feld = document.querySelector('.blatt textarea'); });
  ruhigeFahrt(await verlauf(p, tipp('.blatt .knopf.blau'), ms), 'Merken', H);
  assert.ok(await p.evaluate(() => window.feld === document.activeElement), 'Textfeld bleibt dasselbe, die Tastatur geht nicht zu');
  ruhigeFahrt(await verlauf(p, tipp('.blatt [data-zu]'), ms), 'Inbox zu', H);
  assert.equal(await p.locator('.schleier').count(), 0);
  return p;
});
for (const [geraet, groesse] of Object.entries(GERAETE)) test(`Tastatur verdeckt nie ein Feld: ${geraet}`, async () => {
  const p = await mitTasten(groesse), auf = {
    Einstellungen: () => p.locator('#fuss button').last().tap(), 'To-do': async () => { await p.locator('#todos .titel').first().tap(); await p.waitForTimeout(600); await p.locator('.blatt .gzl[data-id=d2] .links').tap(); }, Projekt: async () => { await p.locator('#projekte .titel').first().tap(); await p.waitForTimeout(600); await p.locator('.blatt .gzl[data-id=p1]').first().tap(); }, Termin: () => p.locator('#termine .termin').first().tap(),
    Inbox: () => zumSchreiben(p), Plan: async () => { await p.locator('.planmikro').tap(); await p.waitForTimeout(500); await p.locator('.pansage textarea').tap(); }, Hausaufgabe: () => p.locator('#schule .aufgabe .eine, #schule .aufgabe span').first().tap(),
  };
  const gezaehlt = {};
  let n = 0;
  for (const [wo, tu] of Object.entries(auf)) {
    await tu(); await p.waitForTimeout(700);
    const felder = p.locator('.schleier:not(.geht) .blatt').last().locator('textarea:visible,input:visible:not([type=checkbox],[type=file],[type=date],[type=time],[type=radio],[type=color])');
    for (let i = 0, z = await felder.count(); i < z; i++) { await felder.nth(i).focus(); await p.waitForTimeout(320); await feldFrei(p, `${wo}, Feld ${i + 1}`); n++; }
    gezaehlt[wo] = n;
    for (let i = 0; i < 4 && await p.locator('.schleier:not(.geht)').count(); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(350); }
    if (await p.locator('.menue button').count()) await p.locator('.menue button').last().tap();
  }
  assert.ok(n > 8, `nur ${n} Felder geprüft ${JSON.stringify(gezaehlt)}`);
  // Außerhalb von Fenstern: neues To-do in der Kachel
  await p.locator('#todos .neuzeile input').scrollIntoViewIfNeeded(); await p.locator('#todos .neuzeile input').focus(); await p.waitForTimeout(900); await feldFrei(p, 'To-do in der Kachel');
  await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(900);
  assert.equal(await p.evaluate(() => document.querySelector('#app').style.transform), '', 'Seite steht wieder normal');
  return p;
});
test('Tastatur: Drehen, Tastatur zum Anstecken und langer Text', async () => {
  const p = await mitTasten([1180, 820]);
  await zumSchreiben(p); await p.waitForTimeout(700); await feldFrei(p, 'quer');
  await p.setViewportSize({ width: 820, height: 1180 }); await p.waitForTimeout(900); await feldFrei(p, 'hoch gedreht');
  await p.setViewportSize({ width: 1180, height: 820 }); await p.waitForTimeout(900); await feldFrei(p, 'zurückgedreht');
  // Angesteckte Tastatur: Es kommt keine, das vorsorglich hochgefahrene Fenster geht wieder herunter
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  await p.evaluate(() => { tastatur.an = false; });
  await zumSchreiben(p); await p.locator('.blatt textarea').tap(); await p.waitForTimeout(1900);
  assert.ok(await p.evaluate(() => Math.abs(document.querySelector('.blatt').getBoundingClientRect().bottom - innerHeight) < 1), 'Fenster liegt unten');
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  // Beim nächsten Mal rechnet es gar nicht erst mit ihr
  await p.locator('#inbox .sprich').tap(); await p.locator('[data-mikro=schreiben]').waitFor(); await p.locator('[data-mikro=schreiben]').tap(); await p.waitForTimeout(900); const l = await verlauf(p, () => p.locator('.blatt textarea').tap()); ruhigeFahrt(l, 'mit angesteckter Tastatur', 820);
  assert.ok(Math.min(...l.map(x => x[0])) > l.at(-1)[0] - 2, 'schießt nicht über das Ziel hinaus');
  return p;
});

test('iPhone-Tagesplan: Der Name langer Blöcke bleibt beim Rollen zu sehen', async () => {
  const d = daten(); d.termine.termine = []; d.plan.bloecke = [{ id: 'x1', datum: HEUTE, start: '09:00', ende: '14:00', titel: 'Langer Block', farbe: 'blau' }]; d.einstellungen.vorlagen.schultag.bloecke = [];
  const p = await oeffne({ touch: true, groesse: [393, 852], rand: IPHONE, daten: d, zeit: undefined, vorher: p => p.clock.setFixedTime(new Date(ZEIT)) });
  await p.locator('#leiste button', { hasText: 'Plan' }).tap(); await p.waitForTimeout(500);
  for (const [sel, rest] of [['[data-block=x1]', 90], ['.hoch .freizeit', 90]]) {
    const l = await p.evaluate(([sel, rest]) => {
      const r = document.querySelector('#raster'), e = [...document.querySelectorAll(sel)].at(-1), kopf = document.querySelector('.phoch');
      r.scrollTop += e.getBoundingClientRect().bottom - kopf.getBoundingClientRect().bottom - rest;            // nur noch das untere Ende ist zu sehen
      const n = e.querySelector('b').getBoundingClientRect(), k = kopf.getBoundingClientRect(), b = e.getBoundingClientRect();
      return { frei: n.top >= k.bottom, drin: n.bottom <= b.bottom, oben: b.top < k.top };
    }, [sel, rest]);
    assert.deepEqual(l, { frei: true, drin: true, oben: true }, sel);
  }
  return p;
});

test('iPad hochkant: Namen im Tagesplan bleiben beim Rollen zu sehen', async () => {
  const d = daten(); d.termine.termine = []; d.plan.bloecke = [{ id: 'x1', datum: HEUTE, start: '09:00', ende: '16:00', titel: 'Langer Block', farbe: 'blau' }]; d.einstellungen.vorlagen.schultag.bloecke = [];
  const p = await oeffne({ touch: true, groesse: [834, 1194], rand: IPAD, daten: d });
  const l = await p.evaluate(() => [['[data-block=x1]', 90], ['.freizeit', 130]].map(([sel, rest]) => {
    const r = document.querySelector('.prollen'), e = document.querySelectorAll(sel)[sel === '.freizeit' ? document.querySelectorAll('.pzeile')[0].querySelectorAll(sel).length - 1 : 0], name = document.querySelector('.pzeile>b');
    r.scrollLeft = 0; r.scrollLeft = sel === '.freizeit' ? 1e4 : e.getBoundingClientRect().right - r.getBoundingClientRect().left - 90 - rest;
    const n = e.querySelector('b').getBoundingClientRect(), b = e.getBoundingClientRect();
    return { frei: n.left >= name.getBoundingClientRect().right - 12, drin: n.right <= b.right + 1, text: e.querySelector('b').textContent.length > 3 };
  }));
  assert.deepEqual(l, Array(2).fill({ frei: true, drin: true, text: true }));
  return p;
});
test('Kleines iPhone: Begrüßung und Datum stehen ganz da', async () => {
  const d = daten(); d.einstellungen.name = 'Rubina';
  const p = await oeffne({ touch: true, groesse: [375, 667], rand: { top: 20, bottom: 0 }, daten: d, zeit: '2027-03-10T07:30:00+01:00' });
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#gruss h1,#gruss p')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.textContent)), []);
  return p;
});

test('Drehen: Das erste Bild sitzt, danach rückt nichts mehr nach', async () => {
  const p = await oeffne({ touch: true, groesse: [1194, 834], rand: IPAD, daten: stress(), zeit: undefined, vorher: p => p.clock.setFixedTime(new Date(ZEIT)) });
  await p.waitForTimeout(500);
  for (const [b, h] of [[834, 1194], [1194, 834]]) {
    await p.evaluate(b => {
      window.bilder = []; const ende = performance.now() + 900, f = () => {
        if (innerWidth === b) bilder.push(JSON.stringify([...document.querySelectorAll('.karte,.liste>*,#kopf,.pspur>*')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); })));
        if (performance.now() < ende) requestAnimationFrame(f);
      }; requestAnimationFrame(f);
    }, b);
    await p.setViewportSize({ width: b, height: h }); await p.waitForTimeout(1000);
    const n = await p.evaluate(() => [bilder.length > 5, new Set(bilder).size]);
    assert.deepEqual(n, [true, 1], `${b}×${h}`);
  }
  return p;
});

test('iOS beendet die App im Hintergrund: Angefangenes steht beim nächsten Start wieder da', async () => {
  const p = await oeffne({ touch: true, groesse: [393, 852], rand: IPHONE }), feld = '.blatt textarea';
  const neu = async () => { await p.reload(); await p.clock.runFor(1200); await p.waitForTimeout(400); };
  const zu = async () => { for (let i = 0; i < 3 && await p.locator('.schleier').count(); i++) { await p.locator('.blatt [data-zu]').last().tap(); await p.clock.runFor(700); await p.waitForTimeout(400); } };
  // Freitext
  await zumSchreiben(p, '#mikro'); await p.clock.runFor(500); await p.locator(feld).fill('eine halbe Idee'); await neu();
  assert.equal(await p.locator(feld).inputValue(), 'eine halbe Idee');
  await p.locator('.blatt .blau').tap(); await p.clock.runFor(700); await zu();
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('sz.daten.inbox')).eintraege.filter(e => e.text === 'eine halbe Idee').length), 1);
  await neu(); assert.equal(await p.locator('.schleier').count(), 0, 'nach dem Merken geht nichts mehr von selbst auf');
  // Plan per Sprache
  await p.locator('.planmikro').tap(); await p.clock.runFor(500); await p.locator(feld).fill('Heute nicht ins Gym'); await neu();
  assert.equal(await p.locator('.blatt h2').textContent(), 'Plan ändern'); assert.equal(await p.locator(feld).inputValue(), 'Heute nicht ins Gym'); await zu();
  // Formular: ein bestehender Termin mit geändertem Namen und neuer Farbe
  await p.locator('#termine .termin').first().tap(); await p.clock.runFor(700); await p.locator('.blatt [name=titel]').fill('Umbenannt'); await p.locator('.blatt [data-farbe]').nth(3).tap();
  const farbe = await p.locator('.blatt [data-feld=farbe]').getAttribute('data-wert'), n = await p.evaluate(() => JSON.parse(localStorage.getItem('sz.daten.termine')).termine.length); await neu();
  assert.equal(await p.locator('.blatt [name=titel]').inputValue(), 'Umbenannt'); assert.equal(await p.locator('.blatt [data-feld=farbe]').getAttribute('data-wert'), farbe);
  await p.locator('.fertigknopf').tap(); await p.clock.runFor(700);
  assert.deepEqual(await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('sz.daten.termine')).termine; return [l.length, l.filter(t => t.titel === 'Umbenannt').length]; }), [n, 1], 'geändert, nicht doppelt');
  await neu(); assert.equal(await p.locator('.schleier').count(), 0);
  return p;
});

// ── Tagesplan per Sprache ────────────────────────────────
const FREI = () => { const d = daten(), z = (start, ende, titel) => ({ start, ende, titel }); d.termine.termine = []; d.einstellungen.ferien = [{ name: 'Ferien', von: '2027-03-01', bis: '2027-03-20' }]; d.einstellungen.vorlagen.ferien.bloecke = [z('09:00', '09:30', 'Aufstehen'), z('09:30', '10:00', 'Frühstück'), z('15:00', '16:00', 'Klavier üben'), z('16:15', '17:15', 'Gym'), z('19:15', '19:45', 'Abendessen'), z('22:00', '22:30', 'Schlafen')]; d.plan.bloecke = d.plan.bloecke.filter(b => ['b4', 'l1'].includes(b.id)); return d; };
const sprich = async (p, text) => { const f = await finger(p), [x, y] = await mitte(p, '#mikro'); await p.evaluate(t => { window.sagt = t; }, text); await f.ab(x, y); await p.clock.runFor(400); await f.auf(); await p.clock.runFor(500); await steht(p); };
const hoert = p => p.addInitScript(() => { window.webkitSpeechRecognition = window.SpeechRecognition = class { start() { setTimeout(() => this.onresult?.({ results: [[{ transcript: window.sagt }]] }), 50); } stop() { setTimeout(() => this.onend?.(), 50); } abort() {} }; });
const planTage = async p => ((await datei(p, 'plan')).tage ?? []).filter(t => t.befehle?.length);
for (const [geraet, groesse] of [['iPad', [1366, 1024]], ['iPhone', [393, 852]]]) test(`Sprach-Planer (${geraet}): Vorschau, übernehmen, rückgängig, nichts in der Inbox`, async () => {
  const p = await oeffne({ touch: true, groesse, daten: FREI(), vorher: hoert }), inbox0 = (await datei(p, 'inbox')).eintraege.length;
  await sprich(p, 'heute nicht ins Jim');
  assert.match(await p.locator('.pverstanden').innerText(), /Kein Gym/);
  assert.match(await p.locator('.pvz.weg').innerText(), /Gym[\s\S]*fällt weg/);
  assert.equal((await planTage(p)).length, 0, 'erst nach Übernehmen');
  const breit = await p.evaluate(() => { const f = document.querySelector('.blattinhalt'); return f.scrollWidth - f.clientWidth; }); assert.ok(breit <= 0, 'nichts ragt zur Seite');
  await p.locator('[data-ja]').tap(); await p.clock.runFor(600);
  assert.deepEqual((await planTage(p)).map(t => [t.id, t.gym]), [[HEUTE, false]]);
  assert.match(await p.locator('#plan').innerText(), /Angepasst/);
  assert.equal(await p.locator('#plan .pspur').first().getByText('Gym').count(), 0);
  await p.locator('#meldung button').tap(); await p.clock.runFor(400);
  assert.equal((await planTage(p)).length, 0);
  assert.ok(await p.locator('#plan .pspur').first().getByText('Gym').count(), 'Gym steht wieder da');
  assert.equal((await datei(p, 'inbox')).eintraege.length, inbox0);
  return p;
});
test('Sprach-Planer: Spiel legt den Termin an, später zurücksetzen über „Angepasst“', async () => {
  const p = await oeffne({ touch: true, daten: FREI(), vorher: hoert });
  await sprich(p, 'Morgen habe ich ein Spiel um 15 Uhr'); await p.locator('[data-ja]').tap(); await p.clock.runFor(600);
  const t = (await datei(p, 'termine')).termine[0]; assert.deepEqual([t.datum, t.zeit, t.ende, t.titel], [MORGEN, '15:00', '17:00', 'Spiel']);
  assert.ok(await p.locator('#plan .pspur').nth(1).getByText(/Anfahrt/).count());
  await steht(p); await p.locator('#plan [data-akt=planAendern]').first().tap(); await p.clock.runFor(400); await steht(p);
  await p.locator('[data-normal]').tap(); await p.clock.runFor(400);
  assert.equal((await planTage(p)).length, 0);
  return p;
});
test('Sprach-Planer: Freies geht als Wunsch an Claude, das Ergebnis kommt zurück', async () => {
  const g = new FalschesGitHub(notizen()), p = await oeffne({ touch: true, daten: FREI(), vorher: hoert, github: g, token: 'github_pat_test' });
  await sprich(p, 'Mach meinen Tag morgen irgendwie entspannter');
  assert.match(await p.locator('.blatt').innerText(), /bis spätestens morgen 3:00/);
  await p.locator('[data-claude]').tap(); await p.clock.runFor(600);
  const w = (await datei(p, 'plan-wuensche')).wuensche; assert.deepEqual([w.length, w[0].status, w[0].text], [1, 'neu', 'Mach meinen Tag morgen irgendwie entspannter']);
  assert.match(await p.locator('#plan').innerText(), /1 Wunsch · wird bis spätestens morgen 3:00 angepasst/);
  // Der geplante Auftrag schreibt den Tag zurück: Der Abgleich zeigt es an
  await ruhe(p, 2500);
  const dort = JSON.parse(g.dateien['dashboard-daten/plan-wuensche.json']), jetzt = await p.evaluate(() => new Date(Date.now() + 1000).toISOString());
  assert.equal(dort.wuensche[0].status, 'neu', 'Wunsch liegt in der Zentrale');
  Object.assign(dort.wuensche[0], { status: 'erledigt', ergebnis: 'Morgen ist mehr Luft', geaendert: jetzt }); g.dateien['dashboard-daten/plan-wuensche.json'] = JSON.stringify(dort);
  const plan = JSON.parse(g.dateien['dashboard-daten/plan.json']); plan.tage = [{ id: MORGEN, befehle: [], vorlage: [{ start: '10:00', ende: '10:30', titel: 'Aufstehen' }, { start: '18:00', ende: '20:00', titel: 'Freier Abend' }], bloecke: [], weg: [], geaendert: jetzt }]; g.dateien['dashboard-daten/plan.json'] = JSON.stringify(plan);
  await p.clock.fastForward(5 * 60e3 + 1000); await ruhe(p);
  assert.match(await p.locator('#meldung').innerText(), /Claude hat deinen Plan angepasst: Morgen ist mehr Luft/);
  assert.match(await p.locator('#plan').innerText(), /Angepasst/); assert.ok(await p.locator('#plan').getByText('Freier Abend').count());
  return p;
});
test('Sprach-Planer: Gesundheitliches geht nie als Wunsch in die Zentrale', async () => {
  const p = await oeffne({ touch: true, daten: FREI(), vorher: hoert });
  await sprich(p, 'Mach meinen Tag morgen entspannter, mein Knie tut weh');
  await p.locator('[data-claude]').tap(); await p.clock.runFor(600);
  assert.equal(((await datei(p, 'plan-wuensche'))?.wuensche ?? []).length, 0); assert.match(await p.locator('#meldung').innerText(), /Gesundheit speichere ich nicht/);
  return p;
});
test('Sprach-Planer: Zeiten des Claude-Auftrags stehen in den Einstellungen', async () => {
  const p = await oeffne({ touch: true, daten: { ...FREI(), einstellungen: { ...FREI().einstellungen, helfer: { stunden: [2, 7, 12, 16, 20], minute: 37 } } }, vorher: hoert });
  await sprich(p, 'Mach meinen Tag morgen irgendwie entspannter');
  assert.match(await p.locator('.blatt').innerText(), /bis spätestens \d\d?:00/);
  return p;
});
test('Sprach-Planer: Ereignis und Folge, genaue Uhrzeit zum Antippen', async () => {
  const p = await oeffne({ touch: true, daten: FREI(), vorher: hoert });
  await sprich(p, 'Morgen früh Basketball, deshalb heute früher ins Bett');
  assert.match(await p.locator('.pverstanden').innerText(), /Basketball um 9:00[\s\S]*Ins Bett um/);
  assert.match(await p.locator('.blatt').innerText(), /Wann genau ist „Basketball“/);
  await p.locator('[data-satz]').first().tap(); await p.clock.runFor(400);
  assert.match(await p.locator('.pverstanden').innerText(), /Basketball um 8:00/);
  await p.locator('[data-ja]').tap(); await p.clock.runFor(600);
  const t = (await datei(p, 'termine')).termine[0]; assert.deepEqual([t.datum, t.zeit, t.titel], [MORGEN, '08:00', 'Basketball']);
  assert.deepEqual((await planTage(p)).map(x => x.id).sort(), [HEUTE, MORGEN]);
  return p;
});
test('Sprach-Planer: „um 30“ wird nachgefragt', async () => {
  const p = await oeffne({ touch: true, daten: FREI(), vorher: hoert });
  await sprich(p, 'Ich hab um 30 einen Friseurtermin');
  assert.equal(await p.locator('[data-ja]').count(), 0); await p.locator('[data-satz]').getByText('15:30').tap(); await p.clock.runFor(400);
  assert.match(await p.locator('.pverstanden').innerText(), /Friseurtermin um 15:30/); assert.match(await p.locator('.pvor').first().innerText(), /Anfahrt/);
  return p;
});
test('Abläufe: ansagen, bestätigen, steht bei jedem Spiel im Plan, ändern und löschen', async () => {
  const d = FREI(), p = await oeffne({ touch: true, daten: { ...d, termine: { termine: [{ id: 'sp', titel: 'Spiel', datum: MORGEN, zeit: '15:00', ende: '17:00', farbe: 'rot' }] } }, vorher: hoert });
  const ablauf = async () => ((await datei(p, 'einstellungen')).ablaeufe ?? []).find(a => a.id === 'spiel');
  await sprich(p, 'Vor einem Spiel brauche ich 15 Minuten zum Fertigmachen und muss 3 Stunden vorher Haare waschen');
  assert.match(await p.locator('.blatt').innerText(), /Soll ich das für jedes Spiel so machen\?/);
  assert.equal(await ablauf(), undefined, 'erst nach dem Ja');
  await p.locator('[data-ja]').tap(); await p.clock.runFor(600);
  assert.deepEqual((await ablauf()).schritte.map(s => [s.titel, s.dauer, s.abstand]), [['Fertigmachen', 15, undefined], ['Haare waschen', 20, 180]]);
  const morgen = p.locator('#plan .pspur').nth(1); assert.ok(await morgen.getByText(/Haare/).count()); assert.ok(await morgen.getByText(/Fertig/).count());
  assert.equal((await planTage(p)).length, 0, 'der Tag selbst bleibt unverändert');
  // Rückgängig und noch einmal: Die Kennung bleibt benutzbar
  await p.locator('#meldung button').tap(); await p.clock.runFor(400); assert.equal((await ablauf()).schritte.length, 0); assert.equal(await morgen.getByText(/Haare/).count(), 0);
  await sprich(p, 'Vor einem Spiel muss ich 3 Stunden vorher Haare waschen'); await p.locator('[data-ja]').tap(); await p.clock.runFor(600); assert.equal((await ablauf()).schritte.length, 1);
  // In den Einstellungen ansehen, ändern, löschen
  await p.locator('[data-akt=einstellungen]').first().tap(); await p.clock.runFor(500); await p.locator('[data-ablaeufe]').tap(); await p.clock.runFor(500);
  const oben = p.locator('.schleier:not(.geht)').last(); assert.match(await oben.innerText(), /Haare waschen[\s\S]*20 Min · 3 Std vorher/);
  await p.locator('[data-schritt]').first().tap(); await p.clock.runFor(500); await p.locator('input[name=dauer]').fill('25'); await p.locator('[data-fertig]').last().tap(); await p.clock.runFor(500);
  assert.equal((await ablauf()).schritte[0].dauer, 25); assert.equal((await ablauf()).schritte[0].abstand, 180);
  await p.locator('[data-leeren]').tap(); await p.clock.runFor(500); assert.equal((await ablauf()).schritte.length, 0); assert.equal(await p.locator('[data-schritt]').count(), 0);
  return p;
});
test('Sprach-Planer: Hausaufgaben und Ideen landen weiter an ihrem Platz', async () => {
  const p = await oeffne({ touch: true, daten: FREI(), vorher: hoert });
  await sprich(p, 'Lampe mit Sensor bauen'); assert.equal(await p.locator('.schleier').count(), 0); assert.equal((await datei(p, 'inbox')).eintraege.at(-1).art, 'idee');
  await sprich(p, 'Mathe Seite 84 Nummer 3 bis Montag'); assert.match(await p.locator('.blatt h2').innerText(), /Hausaufgabe/i);
  return p;
});

// ── Inbox räumt sich auf ─────────────────────────────────
const AUFGERAEUMT = () => { const d = FREI(), auf = `${HEUTE}T01:40:00.000Z`, alt = '2027-03-09T08:00:00.000Z', f = { geaendert: auf, erstellt: alt };
  d.inbox = { eintraege: [
    { id: 'i1', text: 'Heft kaufen', art: 'todo', status: 'einsortiert', aufgeraeumt: auf, ziel: 'todo', ergebnis: 'To-dos, irgendwann', schritte: [{ datei: 'todos', liste: 'todos', id: 'tneu' }], ...f },
    { id: 'i2', text: 'Lampe mit Sensor', art: 'idee', status: 'einsortiert', aufgeraeumt: auf, ziel: 'idee', ergebnis: 'Ideenliste', schritte: [{ zeile: '- Lampe mit Sensor', pfad: 'projekte/ideen.md' }], ...f },
    { id: 'i3', text: 'Das mit dem Ding', art: 'idee', status: 'neu', frage: 'Welches Projekt meinst du?', vorschlaege: ['Projekt Eins', 'Projekt Zwei'], ...f },
    { id: 'i4', text: 'Ganz neuer Eintrag', art: 'idee', status: 'neu', erstellt: `${HEUTE}T10:00:00.000Z`, geaendert: `${HEUTE}T10:00:00.000Z` } ] };
  d.todos = { todos: [{ id: 'tneu', titel: 'Heft kaufen', wann: 'irgendwann', erledigt: null, geaendert: auf }] }; return d; };
test('Inbox aufgeräumt: Satz auf der Kachel, jeder Schritt lässt sich zurücknehmen', async () => {
  const p = await oeffne({ touch: true, daten: AUFGERAEUMT() });
  assert.match(await p.locator('#inbox').innerText(), /Aufgeräumt\s*1 Idee einsortiert, 1 To-do verschoben/);
  await p.locator('#inbox .aufgeraeumt').tap(); await p.clock.runFor(600); await steht(p);
  assert.match(await p.locator('.blatt').innerText(), /Claude fragt nach[\s\S]*Heft kaufen/);
  await p.locator('.gzl', { hasText: 'Heft kaufen' }).locator('.zurueckknopf').tap(); await p.clock.runFor(500);
  assert.equal((await datei(p, 'todos')).todos.length, 0, 'To-do ist wieder weg');
  let e = (await datei(p, 'inbox')).eintraege.find(x => x.id === 'i1'); assert.deepEqual([e.status, e.bleibt, e.schritte], ['neu', true, undefined]);
  await p.locator('.gzl', { hasText: 'Lampe mit Sensor' }).locator('.zurueckknopf').tap(); await p.clock.runFor(500);
  e = (await datei(p, 'inbox')).eintraege.find(x => x.id === 'i2'); assert.equal(e.zurueck[0].zeile, '- Lampe mit Sensor', 'Der Helfer nimmt die Zeile beim nächsten Lauf heraus');
  return p;
});
test('Inbox: Räumt Claude nur nachts auf, gibt es kein „nicht warten“', async () => {
  const p = await oeffne({ touch: true, daten: AUFGERAEUMT() });
  await p.locator('#inbox .neuzahl').tap(); await p.clock.runFor(600);
  assert.equal(await p.locator('[data-akt=inboxEilig]').count(), 0); assert.match(await p.locator('.blatt').innerText(), /heute Nacht/);
  return p;
});
test('Inbox fragt nach: Antwort antippen, nicht bis nachts warten', async () => {
  const d = AUFGERAEUMT(); d.einstellungen = { ...d.einstellungen, helfer: { stunden: [2, 7, 12, 16, 20], minute: 37 } };
  const p = await oeffne({ touch: true, daten: d });
  assert.match(await p.locator('#inbox .neuzahl').innerText(), /1 Frage/);
  await p.locator('#inbox .neuzahl').tap(); await p.clock.runFor(600); await steht(p);
  await p.locator('.antworten button', { hasText: 'Projekt Zwei' }).tap(); await p.clock.runFor(400);
  assert.equal((await datei(p, 'inbox')).eintraege.find(x => x.id === 'i3').antwort, 'Projekt Zwei');
  await p.locator('[data-akt=inboxEilig]').tap(); await p.clock.runFor(400);
  assert.ok((await datei(p, 'inbox')).eintraege.find(x => x.id === 'i4').eilig);
  return p;
});
test('Inbox aufgeräumt: Der Abgleich meldet es einmal', async () => {
  const g = new FalschesGitHub(notizen()), d = AUFGERAEUMT(), da = d.inbox; d.inbox = { eintraege: [] }; g.dateien['dashboard-daten/inbox.json'] = JSON.stringify(da);
  const p = await oeffne({ touch: true, daten: d, github: g, token: 'github_pat_test' }); await ruhe(p);
  assert.match(await p.locator('#meldung').innerText(), /Inbox aufgeräumt: 1 Idee einsortiert, 1 To-do verschoben/);
  return p;
});

// ── Training aus der Gym-App ─────────────────────────────
const mitGym = (o = {}, plan = {}) => new FalschesGitHub({ ...notizen(), 'gym-daten/plan.json': JSON.stringify(gymplan(plan)), 'gym-daten/stand.json': JSON.stringify(gymstand(o)), 'gym-daten/ziele.json': JSON.stringify(gymziele()) });
const gymJson = g => JSON.parse(g.dateien['gym-daten/plan.json']);
test('Gym-App: Training steht mit Uhrzeit auf der Kachel und im Tagesplan', async () => {
  const g = mitGym(), p = await oeffne({ touch: true, daten: FREI(), github: g, token: 'github_pat_test' }); await ruhe(p);
  const k = await p.locator('#gym').innerText(); assert.match(k, /3 Wo\. in Folge/); assert.match(k, /Ziel: Sprungkraft 41 → 50 cm/);
  const [, wann, name, von, bis] = /(Heute|Morgen|Fr|Sa|So|Mo): (\S+)\s+(\d+:\d\d)–(\d+:\d\d)/.exec(k) ?? []; assert.ok(name, k);
  const text = await p.locator('#plan').innerText(); assert.match(text, /Gym: (Push|Beine|Pull)|Laufen: Dauerlauf/, wann + von + bis);
  assert.equal(g.schreiben.filter(([d]) => d.startsWith('gym-daten')).length, 0, 'ohne Grund wird nichts geschrieben');
  await p.locator('#gym .titel').tap(); await p.clock.runFor(600); await steht(p);
  assert.match(await p.locator('.blatt').innerText(), /Training[\s\S]*Ziele[\s\S]*Prioritäten[\s\S]*Fortschritt[\s\S]*In der Gym-App öffnen/);
  assert.equal(await p.locator('.blatt a.knopf').getAttribute('href'), '../gym/?von=dashboard#heute');
  return p;
});
test('Gym-App: „Morgen nicht ins Gym“ gilt dort auch, zurücknehmen ebenso', async () => {
  const g = mitGym({}, { tage: [{ id: MORGEN, einheit: 'push', geaendert: '2027-03-09T08:00:00Z' }] }), p = await oeffne({ touch: true, daten: FREI(), vorher: hoert, github: g, token: 'github_pat_test' }); await ruhe(p);
  assert.ok(await p.locator('#plan .pspur').nth(1).getByText(/Gym: Push/).count());
  await sprich(p, 'Morgen gehe ich nicht ins Gym'); await p.locator('[data-ja]').tap(); await p.clock.runFor(600);
  assert.equal(await p.locator('#plan .pspur').nth(1).getByText(/Gym: Push/).count(), 0, 'im Tagesplan sofort weg');
  await ruhe(p, 3000);
  let t = gymJson(g).tage.find(x => x.id === MORGEN); assert.deepEqual([t.einheit, t.von], ['frei', 'dashboard']); assert.equal(gymJson(g).einheiten.length, 4);
  await steht(p); await p.locator('#plan [data-akt=planAendern]').first().tap(); await p.clock.runFor(400); await steht(p);
  await p.locator('[data-normal]').first().tap(); await p.clock.runFor(400); await ruhe(p, 3000);
  t = gymJson(g).tage.find(x => x.id === MORGEN); assert.notEqual(t?.einheit, 'frei', 'wieder zurückgenommen');
  return p;
});
test('Gym-App: „frei“ dort nimmt das Training hier aus dem Plan', async () => {
  const g = mitGym({}, { tage: [{ id: MORGEN, einheit: 'push', geaendert: '2027-03-09T08:00:00Z' }] }), p = await oeffne({ touch: true, daten: FREI(), github: g, token: 'github_pat_test' }); await ruhe(p);
  assert.ok(await p.locator('#plan .pspur').nth(1).getByText(/Gym: Push/).count());
  g.dateien['gym-daten/plan.json'] = JSON.stringify(gymplan({ tage: [{ id: MORGEN, einheit: 'frei', geaendert: `${HEUTE}T10:00:00Z` }] }));
  await p.clock.fastForward(5 * 60e3 + 1000); await ruhe(p);
  assert.equal(await p.locator('#plan .pspur').nth(1).getByText(/Gym: Push/).count(), 0);
  return p;
});
test('Gym-App: ohne Plan bleibt alles wie vorher, ohne Fehler', async () => {
  const p = await oeffne({ touch: true, github: new FalschesGitHub(notizen()), token: 'github_pat_test' }); await ruhe(p);
  assert.equal(await p.locator('#gym .gymheute').count(), 0); assert.doesNotMatch(await p.locator('#app').innerText(), /Fehler/);
  return p;
});
test('Weg zum Gym lässt sich einstellen', async () => {
  const p = await oeffne({ touch: true, daten: FREI() });
  await p.locator('[data-akt=einstellungen]').first().tap(); await p.clock.runFor(600); await steht(p);
  await p.locator('[data-gymweg]').scrollIntoViewIfNeeded(); await p.locator('[data-gymweg]').tap(); await p.clock.runFor(600); await steht(p);
  await p.locator('[name=weg]').fill('25'); await p.locator('.blatt [data-fertig]').last().tap(); await p.clock.runFor(600);
  assert.equal((await datei(p, 'einstellungen')).gym.weg, 25);
  return p;
});

// ── Mikrofon: Erlaubnis, Ablehnung, Zeitlimits ───────────
/**
 * Spracherkennung wie auf iOS: nur aus einem Tippen, fragt beim ersten Mal, merkt sich ein Nein bis zum Neustart. Ja/Nein kommt über window.antworte.
 * recht: 'fragen' | 'ja' | 'nein' (gesperrt) · stumm: startet, meldet sich aber nie
 */
const iosMikro = (recht, { stumm, sagt = 'Lampe mit Sensor bauen' } = {}) => p => p.addInitScript(([recht, stumm, sagt]) => {
  const M = window.M = { recht: sessionStorage.recht ?? recht, sprache: 'fragen', gefragt: 0, gestartet: 0, sagt }; let wartet = null;
  if (M.recht === 'ja') M.sprache = 'ja';
  let tipp = -1e9; for (const n of ['pointerup', 'click']) addEventListener(n, () => { tipp = performance.now(); }, true);   // iOS zählt das Aufsetzen des Fingers nicht
  Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { get isActive() { return performance.now() - tipp < 5000; } } });
  const frag = () => { M.gefragt++; return new Promise(f => { wartet = f; }); };
  window.antworte = ja => { const f = wartet; wartet = null; f?.(ja); };
  const mikro = async () => { if (M.recht === 'gesperrt') return false; if (M.recht !== 'ja') M.recht = await frag() ? 'ja' : 'nein'; return M.recht === 'ja'; };
  window.webkitSpeechRecognition = window.SpeechRecognition = class {
    async start() {
      const aktiv = navigator.userActivation.isActive; M.gestartet++;
      const nein = () => setTimeout(() => { this.onerror?.({ error: 'not-allowed' }); this.onend?.(); }, 20);
      if (stumm) return; if (!aktiv || M.sprache === 'nein') return nein();
      if (!await mikro()) { M.sprache = 'nein'; return nein(); }
      M.sprache = 'ja'; this.an = true; this.onstart?.(); setTimeout(() => this.an && this.onresult?.({ results: [[{ transcript: M.sagt }]] }), 100);
    }
    stop() { if (!stumm) setTimeout(() => { this.an = false; this.onend?.(); }, 50); } abort() { this.an = false; }
  };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { if (!navigator.userActivation.isActive || !await mikro()) throw new DOMException('nein', 'NotAllowedError'); return { getTracks: () => [{ stop() {} }] }; } } });
  navigator.permissions.query = async () => ({ state: M.recht === 'gesperrt' ? 'denied' : M.recht === 'ja' ? 'granted' : 'prompt' });
}, [recht, stumm, sagt]);
const karte = p => p.locator('.aufnahme').innerText();
for (const [geraet, groesse, rand] of [['iPhone', [393, 852], IPHONE], ['iPad', [1210, 834], IPAD]]) {
  test(`Mikro ${geraet}: abgelehnt, danach neu fragen und sprechen`, async () => {
    const p = await oeffne({ touch: true, groesse, rand, vorher: iosMikro('fragen') });
    await p.locator('#mikro').tap(); await p.clock.runFor(100); assert.match(await karte(p), /Mikro startet[\s\S]*Erlauben/);
    await p.evaluate(() => antworte(false)); await p.clock.runFor(200);
    assert.match(await karte(p), /Mikrofon ist nicht erlaubt[\s\S]*Nochmal fragen[\s\S]*So geht es/);
    const raus = await p.evaluate(() => { const k = document.querySelector('.aufnahme').getBoundingClientRect(); return [...document.querySelectorAll('.aufnahme button,.aufnahme b,.aufnahme p')].filter(e => { const r = e.getBoundingClientRect(); return r.left < k.left || r.right > k.right || r.bottom > k.bottom || e.scrollWidth > e.clientWidth + 1; }).map(e => e.textContent); });
    assert.deepEqual(raus, []); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.aufnahmeschleier')).opacity), '1', 'Karte ist wirklich zu sehen');
    // Ausweg 1: zumachen, beim nächsten Tippen fragt die App von selbst neu
    await p.locator('[data-mikro=abbrechen]').tap(); await p.clock.runFor(100); assert.equal(await p.locator('.aufnahme').count(), 0);
    await p.locator('#mikro').tap(); await p.clock.runFor(100); assert.equal(await p.evaluate(() => M.gefragt), 2, 'fragt erneut');
    await p.evaluate(() => antworte(true)); await p.clock.runFor(200);
    // Das Nein zur Spracherkennung merkt sich iOS bis zum Neustart: Das sagt die App und bietet ihn an
    assert.match(await karte(p), /App neu starten/); await p.evaluate(() => { sessionStorage.recht = 'ja'; }); await Promise.all([p.waitForEvent('load'), p.locator('.aufnahme [data-mikro=neuladen]').tap()]); await p.clock.runFor(500);
    await p.locator('#mikro').tap(); await p.clock.runFor(400); assert.match(await karte(p), /Ich höre zu[\s\S]*Lampe mit Sensor/);
    await p.locator('.aufnahme .welle').tap(); await p.clock.runFor(400);
    assert.equal((await datei(p, 'inbox')).eintraege.at(-1).text, 'Lampe mit Sensor bauen');
    return p;
  });
  test(`Mikro ${geraet}: gesperrt zeigt genaue Schritte, nichts hängt`, async () => {
    const p = await oeffne({ touch: true, groesse, rand, vorher: iosMikro('gesperrt') });
    await p.locator('#mikro').tap(); await p.clock.runFor(200); await p.locator('[data-mikro=nochmal]').last().tap(); await p.clock.runFor(200);
    assert.match(await karte(p), /fragt nicht mehr nach/);
    await p.locator('.aufnahme [data-mikro=anleitung]').tap(); await p.clock.runFor(700); await steht(p);
    assert.match(await p.locator('.blatt').innerText(), /Einstellungen → Apps → Safari → Mikrofon/); assert.equal(await p.locator('.aufnahme').count(), 0);
    return p;
  });
}
test('Mikro halten wie auf iOS: beim Loslassen geht es los, keine falsche Ablehnung', async () => {
  const p = await oeffne({ touch: true, vorher: iosMikro('ja') }), f = await finger(p), [x, y] = await mitte(p, '#mikro');
  await f.ab(x, y); await p.clock.runFor(500); assert.match(await karte(p), /Loslassen, dann sprechen/);
  await f.auf(); await p.clock.runFor(400); assert.match(await karte(p), /Ich höre zu/);
  await p.clock.runFor(5000); assert.equal(await p.locator('.aufnahme').count(), 0, 'Stille beendet von selbst');
  assert.equal((await datei(p, 'inbox')).eintraege.at(-1).text, 'Lampe mit Sensor bauen');
  return p;
});
test('Mikro reagiert nicht: „Moment …“ und „startet“ haben ein Zeitlimit', async () => {
  const p = await oeffne({ touch: true, vorher: iosMikro('ja', { stumm: true }) });
  await p.locator('#mikro').tap(); await p.clock.runFor(21e3); assert.match(await karte(p), /Keine Antwort[\s\S]*Nochmal versuchen/);
  await p.locator('.aufnahme .knopf.blau').tap(); await p.clock.runFor(300); await p.locator('.aufnahme .welle').tap(); await p.clock.runFor(100);
  assert.match(await karte(p), /Moment/); await p.clock.runFor(3600); assert.equal(await p.locator('.aufnahme').count(), 0); assert.match(await p.locator('#meldung.da').textContent(), /Nichts verstanden/);
  await p.locator('#mikro').tap(); await p.clock.runFor(100); assert.equal(await p.locator('.aufnahme').count(), 1, 'danach geht es wieder');
  return p;
});
test('Mikro: App-Wechsel mitten im Satz liefert den Text ab', async () => {
  const p = await oeffne({ touch: true, vorher: iosMikro('ja') });
  await p.locator('#mikro').tap(); await p.clock.runFor(400);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  assert.equal(await p.locator('.aufnahme').count(), 0); assert.equal((await datei(p, 'inbox')).eintraege.at(-1).text, 'Lampe mit Sensor bauen');
  return p;
});
test('Mikro: zehnmal schnell tippen lässt nichts offen', async () => {
  const p = await oeffne({ touch: true, vorher: iosMikro('ja') }), [x, y] = await mitte(p, '#mikro');
  for (let i = 0; i < 10; i++) { await p.touchscreen.tap(x, y); await p.clock.runFor(40); }
  assert.ok(await p.locator('.aufnahme').count() <= 1); await p.clock.runFor(20e3); assert.equal(await p.locator('.aufnahme').count(), 0);
  return p;
});
for (const [geraet, groesse, rand] of [['iPhone', [393, 852], IPHONE], ['iPad', [1210, 834], IPAD]]) test(`Tagesplan-Mikro ${geraet}: ein Fenster, hört sofort zu, keine Tastatur`, async () => {
  const p = await oeffne({ touch: true, groesse, rand, vorher: iosMikro('ja', { sagt: 'Morgen bis 10 schlafen' }) });
  await p.evaluate(() => { window.L = { fokus: 0, hoechst: 0 }; document.addEventListener('focusin', e => { if (e.target.matches('textarea,input')) L.fokus++; }); new MutationObserver(() => { L.hoechst = Math.max(L.hoechst, document.querySelectorAll('.schleier,.aufnahme').length); }).observe(document.body, { childList: true }); });
  if (groesse[0] < 700) { await p.locator('#leiste button').nth(1).tap(); await p.clock.runFor(500); }
  await p.locator('.planmikro').tap(); await p.clock.runFor(300);
  assert.match(await p.locator('.blatt [data-sprich]').innerText(), /Ich höre zu/); assert.equal(await p.locator('.pansage textarea').inputValue(), 'Morgen bis 10 schlafen');
  await p.locator('.blatt [data-sprich]').tap(); await p.clock.runFor(500); await steht(p);
  assert.match(await p.locator('.pverstanden').innerText(), /10/); assert.deepEqual(await p.evaluate(() => L), { fokus: 0, hoechst: 1 });
  return p;
});
test('Tagesplan-Mikro abgelehnt: Hinweis im selben Fenster, schreiben geht weiter', async () => {
  const p = await oeffne({ touch: true, vorher: iosMikro('fragen') });
  await p.locator('.planmikro').tap(); await p.clock.runFor(300); await p.evaluate(() => antworte(false)); await p.clock.runFor(200);
  assert.match(await p.locator('.mikrozeile').innerText(), /nicht erlaubt[\s\S]*So geht es/); assert.equal(await p.locator('.schleier').count(), 1);
  await p.locator('.pansage textarea').fill('Morgen bis 10 schlafen'); await p.clock.runFor(400); assert.ok(await p.locator('[data-ja]').count());
  return p;
});
test('Begrüßung: nachts „Gute Nacht“', async () => {
  for (const [z, g] of [['01:59', 'Gute Nacht'], ['04:59', 'Gute Nacht'], ['05:00', 'Guten Morgen'], ['12:00', 'Guten Tag'], ['18:00', 'Guten Abend'], ['22:59', 'Guten Abend'], ['23:00', 'Gute Nacht']]) {
    const p = await oeffne({ zeit: `${HEUTE}T${z}:00+01:00` }); assert.match(await p.locator('#gruss h1').innerText(), new RegExp(g), z); await p.context().close();
  }
});

// ── Verschlafen: den Rest des Tages schieben ─────────────
const VERSCHLAFEN = () => {
  const d = daten(), v = (start, ende, titel) => ({ start, ende, titel });
  d.plan = { tage: [], bloecke: [{ id: 'l1', datum: HEUTE, start: '15:00', ende: '15:45', titel: 'Fach C: Thema', art: 'lernen', klausur: 'k1', schritte: [], erledigt: null }, { id: 'p1', datum: HEUTE, start: '20:00', ende: '21:15', titel: 'Projekt Eins', farbe: 'lila', schritte: [], erledigt: null }] };
  d.termine.termine = [{ id: 't1', datum: HEUTE, zeit: '17:00', ende: '18:00', titel: 'Testtermin', farbe: 'rot' }]; d.einstellungen.ferien = [{ name: 'F', von: HEUTE, bis: HEUTE }];
  d.einstellungen.vorlagen = { ferien: { bloecke: [v('08:00', '08:30', 'Aufstehen'), v('08:30', '09:00', 'Frühstück'), v('09:30', '11:00', 'Gym'), v('11:15', '12:45', 'Coden'), v('13:00', '13:45', 'Mittagessen'), v('18:30', '19:00', 'Abendessen'), v('19:00', '20:00', 'Lesen'), v('21:30', '22:00', 'Abendroutine')] }, schultag: { bloecke: [v('08:00', '13:00', 'Schule'), v('21:30', '22:00', 'Abendroutine')] } };
  return d;
};
const aufPlan = async (p, n) => { if (await p.locator('#leiste').isVisible()) { await p.locator('#leiste button').nth(n).tap(); await p.clock.runFor(500); } };
for (const [geraet, groesse, rand] of [['iPhone', [393, 852], IPHONE], ['kleines iPhone', [360, 700], IPHONE], ['iPad', [1210, 834], IPAD]]) test(`Verschlafen (${geraet}): Linie ziehen, alles rutscht mit, doch wichtig, übernehmen, rückgängig`, async () => {
  const p = await oeffne({ touch: true, groesse, rand, daten: VERSCHLAFEN(), zeit: HEUTE + 'T10:42:00+01:00' }), vorher = await datei(p, 'plan'), w = ms => p.clock.runFor(ms ?? 700);
  await aufPlan(p, 1);
  const k = p.locator('#plan .tschiebe'); assert.equal((await k.innerText()).trim(), 'Verschlafen'); await k.tap(); await w(); await steht(p);
  const stand = () => p.locator('.tstand').innerText(), oben = n => p.locator(`.tstueck[data-name="${n}"]`).evaluate(e => new DOMMatrix(e.style.transform).m42), raus = () => p.locator('.tstueck.raus:not(.ohne)').evaluateAll(l => l.map(e => e.dataset.name));
  assert.match(await stand(), /Weiter ab 10:45/); assert.deepEqual(await raus(), []);
  const g0 = await oben('Gym@570'), termin = await p.locator('.tstueck.fest', { hasText: 'Testtermin' }).evaluate(e => new DOMMatrix(e.style.transform).m42), blatt0 = await p.evaluate(() => document.querySelector('.blatt').getBoundingClientRect().top);
  // Live: noch beim Ziehen rutscht alles, Festes bleibt, das Fenster auch
  const m = await mitte(p, '.tsgriff b'); await p.mouse.move(m[0], m[1]); await p.mouse.down(); await p.mouse.move(m[0], m[1] + 30, { steps: 4 }); await w(300);
  assert.ok(await oben('Gym@570') > g0 + 15, 'rutscht live mit'); assert.equal(await p.locator('.tstueck.fest', { hasText: 'Testtermin' }).evaluate(e => new DOMMatrix(e.style.transform).m42), termin, 'Termin bleibt');
  await p.mouse.move(m[0], m[1] + 215, { steps: 8 }); await w(300); await p.mouse.up(); await w();
  assert.equal(await p.evaluate(() => document.querySelector('.blatt').getBoundingClientRect().top), blatt0, 'Fenster bleibt stehen');
  const weg = await raus(); assert.ok(weg.length, await stand()); assert.ok(!weg.includes('l1'), 'Lernen vor der Klausur bleibt'); assert.match(await p.locator('.tstueck.raus:not(.ohne)').first().innerText(), /→ morgen|morgen sowieso/);
  const aus = await p.evaluate(() => { const f = document.querySelector('.tsfeld').getBoundingClientRect(); return [...document.querySelectorAll('.tstueck')].filter(e => { const r = e.getBoundingClientRect(); return r.right > f.right + 1 || r.bottom > f.bottom + 1 || r.top < f.top - 1; }).map(e => e.innerText); }); assert.deepEqual(aus, []);
  // Doch wichtig: zurück auf heute, etwas anderes geht
  const x = weg[0], tippe = async n => { const l = p.locator(`.tstueck[data-name="${n}"]`); await l.scrollIntoViewIfNeeded(); await l.tap(); await w(300); };
  await tippe(x); const jetzt = await raus(); assert.ok(!jetzt.includes(x)); assert.ok(jetzt.some(n => !weg.includes(n)) || jetzt.length < weg.length);
  await p.locator('[data-ja]').tap(); await w(); await steht(p);
  const neu = await datei(p, 'plan'), morgen = neu.bloecke.filter(b => b.von === HEUTE); assert.ok(morgen.length && morgen.every(b => b.datum > HEUTE), JSON.stringify(neu)); assert.ok(neu.tage[0].vorlage.some(v => v.titel === 'Aufstehen' && v.start > '10:42'));
  await p.locator('#plan [data-akt=planTag][data-n="1"]').tap(); await w(300);
  assert.match(await p.locator('#plan').innerText(), /von heute|↪/);
  await p.locator('#meldung button').tap(); await w(400);
  const r = await datei(p, 'plan'), kurz = d => d.bloecke.filter(b => !b.geloescht).map(b => [b.id, b.datum, b.start, b.ende]).sort(); assert.deepEqual(kurz(r), kurz(vorher)); assert.ok(!r.tage.some(t => t.vorlage));
  return p;
});
test('Von gestern: steht am Block, bis er erledigt ist', async () => {
  for (const [groesse, rand] of [[[393, 852], IPHONE], [[1210, 834], IPAD]]) {
    const d = VERSCHLAFEN(); d.plan.bloecke = [{ id: 'v1', datum: MORGEN, start: '15:00', ende: '17:00', titel: 'Coden', farbe: 'blau', schritte: [], erledigt: null, von: HEUTE }];
    const p = await oeffne({ touch: true, groesse, rand, daten: d, zeit: MORGEN + 'T09:00:00+01:00' }); await aufPlan(p, 1);
    assert.match(await p.locator('[data-block=v1]').innerText(), /von gestern/); await p.context().close();
  }
});
test('Verschlafen per Sprache: Vorschau mit morgen, dann selbst ziehen; mittags heißt es „Rest schieben“', async () => {
  const p = await oeffne({ touch: true, groesse: [393, 852], rand: IPHONE, daten: VERSCHLAFEN(), zeit: HEUTE + 'T15:20:00+01:00' }); await aufPlan(p, 1);
  assert.equal((await p.locator('#plan .tschiebe').innerText()).trim(), 'Rest schieben');
  await p.locator('.planmikro').tap(); await p.clock.runFor(600); await p.fill('.blatt textarea', 'Ich hab verschlafen'); await p.clock.runFor(400);
  assert.match(await p.locator('.blatt').innerText(), /Verschlafen: Rest des Tages[\s\S]*Morgen[\s\S]*von heute/);
  await p.locator('[data-strich]').tap(); await p.clock.runFor(900); await steht(p); assert.equal(await p.locator('.tsgriff').count(), 1); assert.equal(await p.locator('.blatt').count(), 1);
  return p;
});

// ── App vom Home-Bildschirm auf iPhone und iPad ──────────
/** Wie auf dem echten iPhone: Die Spracherkennung ist da, startet das Mikro und lehnt dann ab. */
const ALSAPP = schirm => async p => { await alsApp(schirm)(p); await p.addInitScript(() => { window.gestartet = 0; window.webkitSpeechRecognition = window.SpeechRecognition = class { start() { window.gestartet++; setTimeout(() => { this.onerror?.({ error: 'service-not-allowed' }); this.onend?.(); }, 50); } stop() {} abort() {} }; }); };
// ── Spracherkennung auf dem Gerät (hoeren/). Das Modell selbst ist hier durch einen festen Satz ersetzt, der Rest ist echt ──
const amGeraet = (satz, { da = true, art = 'text' } = {}) => async p => {
  await alsApp([393, 852])(p);
  await p.addInitScript(d => { if (d && !localStorage.getItem('hoeren.da')) localStorage.setItem('hoeren.da', '"fastconformer-de-1"'); }, da);
  await p.route('**/hoeren/arbeiter.js', r => r.fulfill({ contentType: 'text/javascript', body: `onmessage = ({ data: d }) => { if (d.art === 'bereit') return postMessage({ art: 'bereit', ms: 900 }); const s = d.ton.length / d.rate; setTimeout(() => postMessage(${art === 'text' ? `{ art: 'text', nr: d.nr, text: s > .5 ? ${JSON.stringify(satz)} : '', ms: 300, sekunden: s }` : `{ art: 'fehler', nr: d.nr, text: 'kaputt' }`}), 30); }` }));
};
for (const [geraet, groesse, rand] of [['iPhone', [393, 852], IPHONE], ['iPad', [1210, 834], IPAD]]) test(`Am Gerät (${geraet}): Mikro antippen, sprechen, antippen = Planfenster, ohne Tastatur`, async () => {
  const p = await oeffne({ groesse, rand, touch: true, zeit: undefined, vorher: amGeraet('Heute um 23 Uhr ins Bett') });
  await p.locator('#mikro').click();
  await p.waitForFunction(() => /Ich höre zu/.test(document.querySelector('.aufnahme')?.innerText));
  await p.waitForFunction(() => /23 Uhr/.test(document.querySelector('.aufnahme')?.innerText));
  assert.equal(await p.evaluate(() => document.activeElement?.tagName !== 'TEXTAREA'), true);
  await p.locator('.aufnahme .welle').click();
  await p.locator('.pverstanden').waitFor();
  assert.match(await p.locator('.pverstanden').innerText(), /Ins Bett um 23:00/);
  assert.equal(await p.evaluate(() => document.activeElement?.tagName !== 'TEXTAREA'), true, 'keine Tastatur');
  assert.equal(await p.locator('p.diktat').count(), 0);
  return p;
});
test('Am Gerät: Rechnen klappt nicht, dann kommt das Textfeld mit Tastatur-Hinweis', async () => {
  const p = await oeffne({ groesse: [393, 852], rand: IPHONE, touch: true, zeit: undefined, vorher: amGeraet('', { art: 'fehler' }) });
  await p.locator('#mikro').click(); await p.waitForFunction(() => /Ich höre zu/.test(document.querySelector('.aufnahme')?.innerText)); await p.waitForTimeout(1300);
  await p.locator('.aufnahme .welle').click();
  await p.locator('.blatt textarea').first().waitFor();
  assert.match(await p.evaluate(() => localStorage.getItem('sz.geraet.protokoll') ?? ''), /Sprechen: kaputt/);
  return p;
});
test('Am Gerät: laden mit Erklärung und Fortschritt, aus dem Tastatur-Hinweis wird der Knopf, nach zwei Abstürzen Tastatur', async () => {
  const p = await oeffne({ groesse: [393, 852], rand: IPHONE, touch: true, zeit: undefined, vorher: amGeraet('', { da: false }) });
  await p.waitForFunction(() => /Einmalig lädt jetzt die Spracherkennung \(147 MB\)/.test(document.body.innerText), null, { timeout: 12e3 });
  await p.evaluate(() => document.querySelector('[data-akt="einstellungen"]').click());
  assert.match(await p.locator('[data-hoergruppe]').innerText(), /Spracherkennung laden \(147 MB\)|Lädt: \d+ %/);
  await p.evaluate(() => { localStorage.setItem('hoeren.absturz', JSON.stringify({ n: 1, geraet: navigator.userAgent })); });
  // Beim Rechnen abgestürzt: Die Marke steht beim nächsten Start noch da (beim normalen Schließen wird sie weggenommen)
  await p.addInitScript(() => { if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.setItem('hoeren.wacht', '1'); } });
  await p.reload(); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('[data-akt="einstellungen"]').click());
  assert.match(await p.locator('[data-hoergruppe]').innerText(), /Zu wenig Speicher/);
  await p.locator('[data-hoer="nochmal"]').click(); await p.waitForTimeout(300);
  assert.doesNotMatch(await p.locator('[data-hoergruppe]').innerText(), /Zu wenig Speicher/);
  return p;
});

for (const [geraet, groesse, rand] of [['iPhone', [393, 852], IPHONE], ['iPad', [1210, 834], IPAD]]) test(`Als App (${geraet}): jedes Mikro führt zum Textfeld mit Diktat-Hinweis, Fenster ganz zu sehen und ruhig`, async () => {
  const p = await oeffne({ zeit: undefined, touch: true, groesse, rand, tastatur: { quer: 420, hoch: 336 }, vorher: ALSAPP(groesse) });
  const pruefe = async wo => {
    await p.waitForTimeout(900); assert.equal(await p.evaluate(() => tastatur.hoehe()), 0, wo + ': keine Tastatur von selbst'); await p.locator('.blatt textarea').tap(); await p.waitForTimeout(900); await feldFrei(p, wo);
    const m = await p.evaluate(() => { const b = [...document.querySelectorAll('.blatt')].at(-1), d = b.querySelector('.diktat').getBoundingClientRect(), a = document.querySelector('#app').offsetHeight; return { unten: d.bottom, frei: a - tastatur.hoehe(), blatt: b.getBoundingClientRect().bottom, app: a, zahl: document.querySelectorAll('.blatt').length, start: window.gestartet, karte: document.querySelectorAll('.aufnahme').length }; });
    assert.ok(m.unten <= m.frei + 1, `${wo}: Hinweis steht über der Tastatur ${JSON.stringify(m)}`); assert.ok(m.blatt <= m.app + 1, wo); assert.deepEqual([m.zahl, m.start, m.karte], [1, 0, 0], wo);
  };
  await p.locator('#mikro').tap(); await pruefe('Inbox'); await p.locator('.blatt [data-zu]').tap(); await p.waitForTimeout(700);
  if (groesse[0] < 700) { await p.locator('#leiste button').nth(1).tap(); await p.waitForTimeout(500); }
  await p.locator('.planmikro').tap(); await pruefe('Plan');
  const oben = () => p.evaluate(() => document.querySelector('.blatt').getBoundingClientRect().top), o = await oben();
  await p.keyboard.type('Morgen bis 10 schlafen'); await p.waitForTimeout(500); assert.equal(await oben(), o, 'springt nicht'); assert.ok(await p.locator('[data-ja]').count());
  return p;
});
test('Als App: Gym-Kachel öffnet das Fenster, kein Link in den Browser', async () => {
  const p = await oeffne({ touch: true, daten: FREI(), github: mitGym(), token: 'github_pat_test', groesse: [393, 852], rand: IPHONE, vorher: ALSAPP([393, 852]) }), start = p.url(); await ruhe(p);
  await p.locator('[data-tab=mehr]').tap(); await p.clock.runFor(400); await p.locator('.menue button', { hasText: 'Gym' }).tap(); await p.waitForTimeout(700); await p.clock.runFor(300);
  for (const sel of ['#gym .gymheute', '#gym .gyminnen']) {
    await p.locator(sel).tap(); await p.clock.runFor(700); await steht(p); assert.equal(p.url(), start);
    assert.match(await p.locator('.blatt').innerText(), /Training[\s\S]*Home-Bildschirm/); assert.equal(await p.locator('.blatt a').count(), 0);
    await p.locator('.blatt [data-zu]').tap(); await p.clock.runFor(700); await steht(p);
  }
  return p;
});
test('Als App: nach der Safari-Ansicht wächst sie wieder auf den ganzen Bildschirm', async () => {
  const p = await oeffne({ groesse: [393, 852], rand: IPHONE, touch: true, zeit: undefined, vorher: alsApp([393, 852]) }); await p.waitForTimeout(3100);
  // iOS: nach dem Schließen ist das Fenster um die Statusleiste kürzer und wächst erst, wenn sich die Seite ändert
  await p.evaluate(() => { let h = 793; Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => h }); window.stoesse = 0; new MutationObserver(() => { if (document.documentElement.style.minHeight) { window.stoesse++; setTimeout(() => { h = 852; dispatchEvent(new Event('resize')); }, 50); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] }); dispatchEvent(new Event('blur')); dispatchEvent(new Event('focus')); });
  await p.waitForTimeout(2200);
  const m = await p.evaluate(() => ({ s: stoesse, app: document.querySelector('#app').offsetHeight, leiste: document.querySelector('#leiste').getBoundingClientRect().bottom, kurz: localStorage.getItem('sz.geraet.kurz'), sicht: document.querySelector('meta[name=viewport]').content, min: document.documentElement.style.minHeight }));
  assert.ok(m.s >= 1); assert.deepEqual([m.app, m.leiste, m.kurz, m.min], [852, 852, null, '']); assert.match(m.sicht, /viewport-fit=cover, maximum-scale=1,/);
  return p;
});

// Zwei Tests laufen gleichzeitig, jeder in seinem eigenen Browser-Profil (das Gehirn zeichnet hier ohne Grafikkarte, mehr überlastet den Rechner)
// Aufteilen: node tests/browser.test.mjs '' 1/2  und  '' 2/2  nebeneinander
const filter = process.argv[2], [teil, teile] = (process.argv[3] ?? '1/1').split('/').map(Number);
const reihe = tests.filter(([n]) => !filter || new RegExp(filter).test(n)).filter((_, i) => i % teile === teil - 1);
let schlecht = 0;
const grenze = f => { let uhr; return Promise.race([f(), new Promise((_, nein) => { uhr = setTimeout(() => nein(new Error('dauert über 40 s')), 40e3); })]).finally(() => clearTimeout(uhr)); };
await Promise.all(Array.from({ length: 2 }, async () => {
  for (let n; (n = reihe.shift());) {
    const [name, f] = n;
    try {
      const p = await grenze(f);
      if (p) { assert.deepEqual(p.fehler, [], 'Fehler in der Konsole'); await p.context().close(); }
      console.log('ok   ', name);
    } catch (e) { schlecht++; console.log('FEHLT', name, '\n     ', String(e.stack ?? e).split('\n').slice(0, 14).join('\n      ')); }
  }
}));
await b.close(); s.zu();
console.log(schlecht ? `${schlecht} fehlgeschlagen` : 'Alles bestanden');
process.exit(schlecht ? 1 : 0);
