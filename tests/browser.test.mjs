// Bedienung und Aussehen im echten Browser. Start: node tests/browser.test.mjs [Filter]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium, server, seite, FalschesGitHub, falschesWetter } from './hilfen.mjs';
import { daten, notizen, COMMITS, ZEIT, HEUTE, MORGEN } from './platzhalter.mjs';

const s = await server(), b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream'] });
const wetter = falschesWetter({ tag: HEUTE, temp: 3, gefuehlt: 0, regenAb: 16 });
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

// ── Aussehen ─────────────────────────────────────────────
for (const [w, h, touch] of [[1366, 1024], [1180, 820], [1366, 940], [1194, 834], [1024, 1366, true], [820, 1180, true], [393, 852, true], [393, 793, true], [852, 393, true]]) {
  for (const [art, inhalt] of [['voll', daten()], ['leer', {}]]) {
    test(`Layout ${w}×${h} ${art}: nichts ragt raus`, async () => {
      const g = new FalschesGitHub(notizen(), { commits: COMMITS });
      const p = await oeffne({ groesse: [w, h], touch, daten: inhalt, github: g, token: art === 'voll' ? 'github_pat_test' : undefined });
      await p.clock.runFor(2000); await p.waitForTimeout(300);
      const m = await p.evaluate(() => {
        const aus = [];
        if (document.documentElement.scrollWidth > innerWidth) aus.push('Seite scrollt seitlich');
        for (const k of document.querySelectorAll('.karte')) {
          const r = k.getBoundingClientRect(), st = getComputedStyle(k);
          if (k.scrollHeight > k.clientHeight + 1) aus.push(`${k.id} zu hoch: ${k.scrollHeight - k.clientHeight}`);
          for (const e of k.querySelectorAll('*')) {
            if (!e.offsetParent || e.closest('.pfeld,svg,[hidden]')) continue;
            const q = e.getBoundingClientRect();
            if (!q.width) continue;
            if (q.right > r.right - 6 || q.left < r.left + 6 || q.bottom > r.bottom - 6 || q.top < r.top + 6) if (!e.classList.contains('prollen')) aus.push(`${k.id}: ${e.className || e.tagName} zu nah am Rand (${[q.left - r.left, r.right - q.right, q.top - r.top, r.bottom - q.bottom].map(Math.round)})`);
            if (e.childNodes.length && !e.children.length && e.textContent.trim()) {
              const bereich = document.createRange(); bereich.selectNodeContents(e); const tx = bereich.getBoundingClientRect(), cs = getComputedStyle(e);
              if (cs.display !== 'inline' && cs.textOverflow !== 'ellipsis' && (tx.right > q.right + 1.5 || (cs.overflowY === 'hidden' && !cs.webkitLineClamp.match(/\d/) && tx.bottom > q.bottom + 3))) aus.push(`${k.id}: Text abgeschnitten „${e.textContent}“`);
            }
          }
        }
        // Blöcke im Tagesplan überlappen nie
        for (const sp of document.querySelectorAll('.pspur')) { const l = [...sp.children].map(e => e.getBoundingClientRect()); l.forEach((x, i) => l.slice(i + 1).forEach(y => { if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) aus.push('Blöcke überlappen'); })); }
        // Kopfzeile überlappt nicht
        const g = document.querySelector('#gruss h1').getBoundingClientRect(), pi = document.querySelector('#pille').getBoundingClientRect();
        const range = document.createRange(); range.selectNodeContents(document.querySelector('#gruss h1'));
        if (range.getBoundingClientRect().right > pi.left && g.bottom > pi.top && pi.left > g.left + 5) aus.push('Kopf überlappt');
        if (document.querySelector('#pille').scrollWidth > document.querySelector('#pille').clientWidth + 1) aus.push('Pille zu voll');
        return { aus, scrollt: document.documentElement.scrollHeight - innerHeight };
      });
      assert.deepEqual(m.aus, []);
      if (w > h && h >= 800) assert.ok(m.scrollt <= 0, 'muss ohne Scrollen passen, zu viel: ' + m.scrollt);
      return p;
    });
  }
}

// ── Tagesplan ────────────────────────────────────────────
const proStunde = async p => (await p.locator('.pspur').first().boundingBox()).width / 15;
for (const [art, mach] of [['Finger', finger], ['Apple Pencil', stift]]) {
  test(`Plan (${art}): halten und ziehen verschiebt, 15-Min-Raster, andere Zeile`, async () => {
    const p = await oeffne({ touch: art === 'Finger' }), f = await mach(p), std = await proStunde(p);
    const [x, y] = await mitte(p, '[data-block=b4]');
    await f.ab(x, y); await p.clock.runFor(350);
    assert.ok(await p.locator('[data-block=b4].zieht').count(), 'hebt sich an');
    await f.zu(x + std * 1.3, y, [x, y]);
    assert.equal(await p.locator('.pblase').textContent(), '15:15–16:45');
    await f.auf(x + std * 1.3, y);
    let e = await block(p, 'b4');
    assert.deepEqual([e.datum, e.start, e.ende], [HEUTE, '15:15', '16:45']);
    assert.equal(await p.locator('.schleier').count(), 0, 'öffnet dabei keine Details');
    // in die Zeile "Morgen"
    const [x2, y2] = await mitte(p, '[data-block=b4]'), [, ym] = await mitte(p, '.pspur >> nth=1');
    await f.ab(x2, y2); await p.clock.runFor(350); await f.zu(x2 - std * 2, ym, [x2, y2]); await f.auf(x2 - std * 2, ym);
    e = await block(p, 'b4');
    assert.deepEqual([e.datum, e.start, e.ende], [MORGEN, '13:15', '14:45']);
    assert.equal(await p.locator('.pspur >> nth=1 >> [data-block=b4]').count(), 1);
    return p;
  });
  test(`Plan (${art}): Länge an beiden Rändern ändern`, async () => {
    const p = await oeffne({ touch: art === 'Finger' }), f = await mach(p), std = await proStunde(p);
    let [, y, r] = await mitte(p, '[data-block=b5]');
    let x = r.x + r.width - 5;
    await f.ab(x, y); await f.zu(x + std * .5, y, [x, y]); await f.auf(x + std * .5, y);
    assert.deepEqual(await block(p, 'b5').then(e => [e.start, e.ende]), ['17:30', '19:30']);
    [, y, r] = await mitte(p, '[data-block=b5]'); x = r.x + 5;
    await f.ab(x, y); await f.zu(x + std, y, [x, y]); await f.auf(x + std, y);
    assert.deepEqual(await block(p, 'b5').then(e => [e.start, e.ende]), ['18:30', '19:30']);
    // nie kürzer als 15 Minuten
    [, y, r] = await mitte(p, '[data-block=b5]'); x = r.x + r.width + 4;
    await f.ab(x, y); await f.zu(x - std * 4, y, [x, y]); await f.auf(x - std * 4, y);
    assert.deepEqual(await block(p, 'b5').then(e => [e.start, e.ende]), ['18:30', '18:45']);
    return p;
  });
}
test('Plan: kurzes Wischen verschiebt nichts, Ränder des Tages halten', async () => {
  const p = await oeffne({ touch: true }), f = await finger(p), std = await proStunde(p);
  const [x, y] = await mitte(p, '[data-block=b4]');
  await f.ab(x, y); await p.clock.runFor(80); await f.zu(x + std * 2, y, [x, y]); await f.auf();
  assert.equal((await block(p, 'b4')).start, '14:00');
  await f.ab(x, y); await p.clock.runFor(350); await f.zu(20, y, [x, y]); await f.auf();
  assert.equal((await block(p, 'b4')).start, '08:00');
  const [x2, y2] = await mitte(p, '[data-block=b6]');
  await f.ab(x2, y2); await p.clock.runFor(350); await f.zu(1360, y2, [x2, y2]); await f.auf();
  assert.deepEqual(await block(p, 'b6').then(e => [e.start, e.ende]), ['21:00', '23:00']);
  return p;
});
test('Plan: antippen öffnet Details, ändern, löschen, rückgängig', async () => {
  const p = await oeffne({ touch: true });
  await p.locator('[data-block=b4]').tap(); await p.clock.runFor(400);
  assert.equal(await p.locator('.blatt [name=titel]').inputValue(), 'Block Vier');
  await p.locator('.blatt [name=titel]').fill('Neu benannt'); await p.locator('.blatt [name=ende]').fill('16:00');
  await p.locator('.blatt [data-farbe=rot]').tap(); await p.locator('.blatt .knopf.blau').tap(); await p.clock.runFor(400);
  assert.deepEqual(await block(p, 'b4').then(e => [e.titel, e.ende, e.farbe]), ['Neu benannt', '16:00', 'rot']);
  await p.locator('[data-block=b4]').tap(); await p.clock.runFor(400);
  await p.locator('.blatt [data-weg]').tap(); await p.clock.runFor(400);
  assert.equal(await block(p, 'b4'), undefined);
  await p.locator('#meldung button').tap();
  assert.equal((await datei(p, 'plan')).bloecke[3].titel, 'Neu benannt', 'an alter Stelle wieder da');
  return p;
});
test('Plan: freie Stelle antippen legt neuen Block an (bis zum nächsten Block)', async () => {
  const p = await oeffne({ touch: true }), std = await proStunde(p), r = await p.locator('.pspur').first().boundingBox();
  await p.touchscreen.tap(r.x + std * 8.6, r.y + r.height / 2); await p.clock.runFor(400);
  assert.deepEqual([await p.locator('.blatt [name=start]').inputValue(), await p.locator('.blatt [name=ende]').inputValue()], ['16:30', '17:30']);
  await p.locator('.blatt .knopf.blau').tap();
  assert.match(await p.locator('.blatt [data-fehler]').textContent(), /heißt/);
  await p.locator('.blatt [name=titel]').fill('Neuer Block'); await p.locator('.blatt .knopf.blau').tap(); await p.clock.runFor(400);
  assert.equal(await p.locator('.pspur >> nth=0 >> text=Neuer Block').count(), 1);
  return p;
});
test('Plan auf dem iPhone: ziehen ohne dass die Seite scrollt, wischen rollt weiter', async () => {
  const p = await oeffne({ groesse: [393, 852], touch: true }), f = await finger(p);
  await p.locator('#plan').scrollIntoViewIfNeeded();
  const [x, y] = await mitte(p, '[data-block=b2]'), planY = () => p.evaluate(() => Math.round(document.querySelector('#plan').getBoundingClientRect().top)), y0 = await planY(), roll = () => p.evaluate(() => document.querySelector('.prollen').scrollLeft), r0 = await roll();
  await f.ab(x, y); await p.clock.runFor(350); await f.zu(x + 40, y + 60, [x, y]); await f.auf();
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
test('Schritt: los, Timer, fertig, nächster rückt nach', async () => {
  const p = await oeffne(), h = () => p.locator('#schritt h2').textContent();
  assert.equal(await h(), 'Erster Beispielschritt');
  assert.match(await p.locator('#schritt .unter').textContent(), /Schritt 1 von 2 · ca. 10 Min · hier steht/);
  await p.click('[data-akt=schrittLos]'); await p.clock.runFor(65e3);
  assert.match(await p.locator('#schritt .uhr').textContent(), /^1:0\d/);
  await p.click('[data-akt=schrittFertig]');
  assert.equal(await h(), 'Zweiter Beispielschritt');
  await p.click('[data-akt=schrittLos]'); await p.click('[data-akt=schrittFertig]');
  assert.equal(await h(), 'Block Drei');
  assert.ok(await p.locator('[data-block=b2].erledigt').count());
  return p;
});
test('Schritt: Was Kleineres aus Plan und To-dos', async () => {
  const p = await oeffne();
  await p.click('[data-akt=kleiner]'); assert.equal(await p.locator('#schritt h2').textContent(), 'Kleiner Ersatz');
  await p.click('[data-akt=kleiner]'); assert.equal(await p.locator('#schritt h2').textContent(), 'Beispielaufgabe 1');
  await p.click('[data-akt=kleinLos]'); await p.click('[data-akt=kleinFertig]');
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
  await p.locator('.blatt input[name=titel]').fill('Ganz neu'); await p.locator('.blatt input[name=titel]').press('Enter');
  await p.locator('.blatt input[name=titel]').pressSequentially('Zweites'); await p.keyboard.press('Enter');
  assert.deepEqual((await datei(p, 'todos')).todos.slice(-2).map(t => t.titel), ['Ganz neu', 'Zweites']);
  return p;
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
  assert.deepEqual(await p.locator('.chip').allTextContents(), ['in 7 T.', 'in 19 T.']);
  assert.ok(await p.locator('.chip.bald').count() === 1);
  await p.click('[data-akt=aufgabeFertig][data-id=h1]');
  assert.ok((await datei(p, 'schule')).hausaufgaben[0].erledigt);
  return p;
});
test('Gym: Training und Werte eintragen', async () => {
  const p = await oeffne();
  assert.match(await p.locator('.fehlt').textContent(), /Rücken, Bizeps \+1/);
  await p.click('.gyminnen'); await p.clock.runFor(400);
  await p.click('.blatt [data-art=Pull]');
  assert.match(await p.locator('.fehlt').textContent(), /Fehlt: Bauch$/);
  await p.click('.blatt [data-werte]'); await p.clock.runFor(400);
  await p.fill('.blatt:last-child [name=erholung]', '101'); await p.click('.blatt .knopf.blau');
  assert.match(await p.locator('[data-fehler]').textContent(), /0 bis 100/);
  await p.fill('[name=erholung]', '80'); await p.fill('[name=belastung]', '7,5'); await p.click('.blatt .knopf.blau'); await p.clock.runFor(400);
  assert.match(await p.locator('.werte').textContent(), /80%Bereit.*7,5\/10Hoch/s);
  return p;
});

// ── Inbox ────────────────────────────────────────────────
const falscheErkennung = (text, fehler) => p => p.addInitScript(([text, fehler]) => {
  window.webkitSpeechRecognition = window.SpeechRecognition = class {
    start() { setTimeout(() => (fehler ? (this.onerror?.({ error: fehler }), this.onend?.()) : this.onresult?.({ results: [[{ transcript: text }]] })), 50); }
    stop() { setTimeout(() => this.onend?.(), 50); } abort() {}
  };
}, [text, fehler]);
test('Inbox: halten, sprechen, loslassen speichert mit Etikett', async () => {
  for (const [text, art] of [['Treffen am Sonntag um 14 Uhr', 'termin'], ['ich muss noch Milch kaufen', 'todo'], ['Lampe mit Sensor bauen', 'idee'], ['bis Freitag muss ich noch lesen', 'todo']]) {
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
test('Inbox: ohne Mikrofon öffnet sich das Textfeld', async () => {
  const p = await oeffne({ touch: true, vorher: falscheErkennung('', 'service-not-allowed') }), f = await finger(p), [x, y] = await mitte(p, '#mikro');
  await f.ab(x, y); await p.clock.runFor(500); await f.auf(); await p.clock.runFor(400);
  assert.match(await p.locator('.blatt .hinweis').first().textContent(), /Mikro unten auf der Tastatur/);
  await p.fill('.blatt textarea', 'Getippte Idee'); await p.locator('.blatt .knopf.blau').tap();
  assert.equal((await datei(p, 'inbox')).eintraege.at(-1).text, 'Getippte Idee');
  return p;
});
test('Inbox: antippen öffnet Textfeld, Etikett wechselt', async () => {
  const p = await oeffne({ touch: true });
  await p.locator('#inbox .etikett').first().tap();
  assert.equal((await datei(p, 'inbox')).eintraege[0].art, 'termin');
  await p.locator('#mikro').tap(); await p.clock.runFor(300);
  assert.ok(await p.locator('.blatt textarea').evaluate(e => e === document.activeElement), 'Tastatur geht direkt auf');
  return p;
});

// ── Kopf, Wetter ─────────────────────────────────────────
test('Kopf: Begrüßung, Limits, Status', async () => {
  const p = await oeffne();
  assert.match(await p.locator('#gruss').textContent(), /Mittwoch, 10. März · SchultagGuten Morgen, Test/);
  assert.match(await p.locator('#pille').textContent(), /Sitzung 30 %zurück um 15:20.*Woche 60 %So 15:00 · Beispiel.*Claude Code baut: Projekt Eins/s);
  assert.equal(await p.locator('#pille a').getAttribute('href'), 'https://example.com/auftrag');
  await p.click('[data-akt=limits]'); await p.fill('[name=sp]', '55'); await p.click('.blatt .knopf.blau');
  assert.match(await p.locator('#pille').textContent(), /Sitzung 55 %/);
  await p.clock.setFixedTime(new Date('2027-03-10T19:00:00+01:00')); await p.clock.runFor(31e3);
  return p;
});
test('Wetter: Anzieh-Tipp, Regen, Figur, Ort fehlt', async () => {
  let p = await oeffne();
  assert.match(await p.locator('#wetter').textContent(), /3°\s*ab 16 Uhr Regen\s*Anziehen · 11–14 UhrDaunenjacke, Mütze, Schal\+ Regenjacke einpacken\s*Stand 11:50 · neu um 14:50/);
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
  const g = new FalschesGitHub({ ...json('todos', { todos: [{ id: 'a', titel: 'A', wann: 'heute' }, { id: 'b', titel: 'B', wann: 'heute' }] }), 'dashboard-daten/gym.json': '{ kaputt' });
  const p = await oeffne({ daten: {}, github: g, token: 'github_pat_test' });
  await ruhe(p);
  assert.match(await p.locator('#fuss').textContent(), /gym.json ist kein gültiges JSON/);
  g.vorSchreiben = () => { g.vorSchreiben = null; Object.assign(g.dateien, json('todos', { todos: [{ id: 'a', titel: 'A', wann: 'heute' }, { id: 'b', titel: 'B neu', wann: 'heute' }, { id: 'c', titel: 'C', wann: 'heute' }] })); };
  await p.click('#todos .todo >> nth=0'); await ruhe(p, 1500);
  const t = g.json('todos').todos;
  assert.deepEqual(t.map(x => x.titel), ['A', 'B neu', 'C']);
  assert.ok(t[0].erledigt, 'eigener Haken bleibt');
  assert.equal(g.dateien['dashboard-daten/gym.json'], '{ kaputt', 'kaputte Datei wird nie überschrieben');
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
  await ruhe(p);
  assert.deepEqual(await p.locator('.neuheit').allTextContents(), ['Beispielnotiz ergänztheute', 'Zweite Beispieländerunggestern']);
  assert.match(await p.locator('.projekt[data-id=p1]').textContent(), /vor 2 T\./);
  await p.click('.netz'); await p.clock.runFor(600); await p.waitForTimeout(150);
  const c = await p.locator('.netzgross canvas').boundingBox();
  // Punkt suchen: helle lila Fläche
  const [x, y] = await p.evaluate(() => { const c = document.querySelector('.netzgross canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] === 168 && d[i + 1] === 139 && d[i + 2] === 250 && d[i + 3] === 255) { const q = i / 4; return [q % c.width / c.width, Math.floor(q / c.width) / c.height]; } return [0, 0]; });
  await p.mouse.click(c.x + x * c.width, c.y + y * c.height + 4); await p.clock.runFor(400); await p.waitForTimeout(100);
  assert.equal(await p.locator('.notiz .md li').count(), 2);
  const vorher = await p.locator('.notiz header b').textContent();
  await p.click('.notiz [data-zu-notiz]'); await p.waitForTimeout(100);
  assert.notEqual(await p.locator('.notiz header b').textContent(), vorher);
  return p;
});
test('Bösartige Inhalte werden nur als Text gezeigt', async () => {
  const x = '<img src=x onerror="window.boese=1"><script>window.boese=1</script>';
  const g = new FalschesGitHub({ 'start.md': `# ${x}\n${x}\n[k](javascript:window.boese=1) [[${x}]]` }, { commits: [[x, ZEIT]] });
  const d = daten(); d.todos.todos[1].titel = x; d.plan.bloecke[1].titel = x; d.plan.bloecke[1].farbe = 'red;background:url(//x)'; d.projekte.projekte[0].link = 'javascript:window.boese=1'; d.status.link = 'javascript:1'; d.inbox.eintraege[0].art = x; d.gym.werte.erholungText = x;
  const p = await oeffne({ daten: d, github: g, token: 'github_pat_test' });
  await ruhe(p); await p.click('.netz'); await p.clock.runFor(500); await p.waitForTimeout(150);
  const c = await p.locator('.netzgross canvas').boundingBox();
  await p.mouse.click(c.x + c.width / 2, c.y + c.height / 2); await p.waitForTimeout(150);
  assert.equal(await p.locator('.notiz').count(), 1);
  assert.equal(await p.evaluate(() => window.boese), undefined);
  assert.equal(await p.locator('img').count(), 0);
  assert.equal(await p.locator('a[href^="javascript"]').count(), 0);
  return p;
});

// ── Löschen ──────────────────────────────────────────────
// Fenster, die noch hereinfahren, und Listen, die noch nachrollen, erst zur Ruhe kommen lassen
const steht = p => p.waitForFunction(() => !document.getAnimations().some(a => a.playState === 'running' && a.effect.getTiming().iterations !== Infinity));
// Zügige Bewegung: Die Uhr der Seite steht so lange, sonst wird auf einem langsamen Rechner ein langes Drücken daraus
const zuegig = async (p, tu) => {
  await p.clock.pauseAt(await p.evaluate(() => Date.now()) + 100);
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
    const k = await p.locator('.wischweg').boundingBox();
    assert.ok(k.width > 70 && k.width < 90, 'Knopfbreite ' + k.width);
    const fe = await p.locator('.schleier').count();
    await p.touchscreen.tap(...(sel === zeile ? [k.x - 30, k.y + k.height / 2] : [k.x - 60, k.y + k.height / 2])); await p.clock.runFor(400);
    assert.equal(await p.locator('.wischweg').count(), 0, 'Knopf wieder zu');
    assert.equal(await p.locator('.schleier').count(), fe, 'Tipp hat nichts geöffnet');
    assert.deepEqual((await l()).map(ohne), vorher.map(ohne), 'nichts verändert');
    // Knopf antippen löscht
    await wische(p, f, await ein(), 60); await p.locator('.wischweg').tap(); await p.clock.runFor(400);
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
  const [x, y] = await mitte(p, '#todos .todo[data-id=d2]');
  await f.ab(x, y); await f.zu(x + 150, y, [x, y]); await f.auf(); await p.clock.runFor(300);
  assert.equal(await p.locator('.wischweg').count(), 0);
  const y0 = await p.evaluate(() => scrollY);
  await f.ab(x, y); await f.zu(x - 8, y - 200, [x, y], 12); await f.auf(); await p.clock.runFor(300); await p.waitForTimeout(150);
  assert.ok(await p.evaluate(() => scrollY) > y0 + 50, 'Seite rollt senkrecht');
  await p.locator('#todos .todo[data-id=d2]').scrollIntoViewIfNeeded();
  const [a, c] = await mitte(p, '#todos .todo[data-id=d2]');
  await f.ab(a + 100, c); await f.zu(a - 150, c, [a + 100, c]); await f.zu(a + 90, c, [a - 150, c]); await f.auf(); await p.clock.runFor(400);
  assert.equal(await n(), vorher); assert.equal(await p.locator('.wischweg').count(), 0);
  assert.ok(!(await datei(p, 'todos')).todos.find(t => t.id === 'd2').erledigt, 'nicht aus Versehen abgehakt');
  return p;
});
test('Löschen im Plan: Menü beim Stillhalten, losziehen verschiebt trotzdem', async () => {
  const p = await oeffne({ touch: true }), f = await finger(p), std = await proStunde(p), [x, y] = await mitte(p, '[data-block=b4]');
  await f.ab(x, y); await p.clock.runFor(900);
  assert.equal(await p.locator('.menue').count(), 1);
  await f.zu(x + std, y, [x, y]); assert.equal(await p.locator('.menue').count(), 0, 'Menü geht beim Ziehen zu');
  await f.auf(); assert.equal((await block(p, 'b4')).start, '15:00');
  // kurz halten und loslassen öffnet es auch
  const [x2, y2] = await mitte(p, '[data-block=b4]');
  await f.ab(x2, y2); await p.clock.runFor(350); await f.auf(); await p.clock.runFor(300);
  assert.deepEqual(await p.locator('.menue button').allTextContents(), ['Bearbeiten', 'Löschen']);
  await p.touchscreen.tap(20, 20); await p.clock.runFor(100);
  assert.equal(await p.locator('.menue').count(), 0); assert.equal((await block(p, 'b4')).start, '15:00');
  return p;
});
test('Löschen im Plan (iPhone): wischen auf Block löscht, daneben rollt der Plan', async () => {
  const p = await oeffne({ touch: true, groesse: [393, 793] }), f = await finger(p), roll = () => p.evaluate(() => document.querySelector('.prollen').scrollLeft);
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
  await p.click('.wischweg'); await p.clock.runFor(400);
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
  await p.locator('.blatt .knopf', { hasText: 'Abbrechen' }).tap(); await p.clock.runFor(400);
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

// ── Installierte App ─────────────────────────────────────
test('Startet offline', async () => {
  const p = await seite(b, s.url, { daten: daten(), sw: true });
  await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(400);
  await p.context().setOffline(true); await p.reload(); await p.waitForTimeout(400);
  assert.equal(await p.locator('#raster .karte').count(), 11);
  assert.match(await p.locator('#projekte').textContent(), /Projekt Eins/);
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

// Vier Tests laufen gleichzeitig, jeder in seinem eigenen Browser-Profil
// Aufteilen: node tests/browser.test.mjs '' 1/2  und  '' 2/2  nebeneinander
const filter = process.argv[2], [teil, teile] = (process.argv[3] ?? '1/1').split('/').map(Number);
const reihe = tests.filter(([n]) => !filter || new RegExp(filter).test(n)).filter((_, i) => i % teile === teil - 1);
let schlecht = 0;
const grenze = f => { let uhr; return Promise.race([f(), new Promise((_, nein) => { uhr = setTimeout(() => nein(new Error('dauert über 40 s')), 40e3); })]).finally(() => clearTimeout(uhr)); };
await Promise.all(Array.from({ length: 4 }, async () => {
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
