// Lern-Pool ohne Browser: Text lesen und verteilen. Start: node --test tests/lernen.test.mjs
// Alle Fächer, Themen und Tage sind erfunden.
import test from 'node:test';
import assert from 'node:assert/strict';

const speicher = new Map();
globalThis.localStorage = { getItem: k => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, v), removeItem: k => speicher.delete(k) };
process.env.TZ = 'Europe/Berlin';
const { liesLernplan, datumAus, dauerAus, gleichesFach } = await import('../js/lernplantext.js');
const { verteile, verteileNeu, betroffene, teile, alsBlock, offeneMinuten, lernzeiten } = await import('../js/verteilen.js');
const { inMinuten, plusTage } = await import('../js/zeit.js');

const HEUTE = '2027-03-10';   // Mittwoch
const kurz = l => l.map(p => [p.fach, p.datum, p.aufgaben.map(a => `${a.titel}|${a.minuten}`)]);

test('Lesen: das vereinbarte Format, zwei Fächer', () => {
  const l = liesLernplan('LERNPLAN\nFach: Alchemie\nKlausur: 19.03.2027\n- Tränke Kapitel 4 | 30\n- Wenn-Sätze | 45\n- Wiederholung Kapitel 4 | 20\nENDE\n\nLERNPLAN\nFach: Sternkunde\n- Karten | 15\nENDE', HEUTE);
  assert.deepEqual(kurz(l), [['Alchemie', '2027-03-19', ['Tränke Kapitel 4|30', 'Wenn-Sätze|45', 'Wiederholung Kapitel 4|20']], ['Sternkunde', '', ['Karten|15']]]);
});
test('Lesen: kleine Abweichungen', () => {
  const l = liesLernplan('Klar, hier ist dein Plan:\n```\n**Lernplan**\n**Fach:** Alchemie\nTest am: 19.3.27\n* Kapitel 4 – 30 Min\n• Sätze: 45\n1. Lesen (1 h)\n- [ ] Formeln 1,5 Std\n– Üben | ca. 20 Minuten | bis 15.03.\nVokabeln Unit 4\nFach: Sternkunde\nKlausur: keine\n- Karten\t25\n```\nViel Erfolg!', HEUTE);
  assert.deepEqual(kurz(l), [['Alchemie', '2027-03-19', ['Kapitel 4|30', 'Sätze|45', 'Lesen|60', 'Formeln|90', 'Üben|20']], ['Sternkunde', '', ['Karten|25']]]);
  assert.equal(l[0].art, 'test'); assert.equal(l[0].aufgaben[4].bis, '2027-03-15');
  assert.deepEqual(l[0].unklar, ['Vokabeln Unit 4'], '„Unit 4“ sind keine 4 Minuten');
});
test('Lesen: Tabelle, Windows-Zeilen, kein Plan', () => {
  assert.deepEqual(kurz(liesLernplan('Fach: Alchemie\r\n| Thema | Minuten |\r\n|---|---|\r\n| Tränke | 30 |\r\n', HEUTE)), [['Alchemie', '', ['Tränke|30']]]);
  assert.deepEqual(liesLernplan('Hallo, wie geht es?', HEUTE), []);
  assert.deepEqual(liesLernplan('', HEUTE), []);
});
test('Lesen: Datum und Dauer', () => {
  assert.deepEqual(['19.01.2028', '19.1.28', '2028-01-19', '19. Januar 2028', 'Mi, 19.01.2028, 14 Uhr'].map(x => datumAus(x, HEUTE)), Array(5).fill('2028-01-19'));
  assert.equal(datumAus('5.2.', HEUTE), '2028-02-05', 'ohne Jahr: der nächste solche Tag');
  assert.equal(datumAus('31.02.2027', HEUTE), ''); assert.equal(datumAus('bald', HEUTE), '');
  assert.deepEqual(['30', '30 Min', '1,5 h', '1 h 15 min', '1:30 h', "20'", 'viel'].map(x => dauerAus(x)), [30, 30, 90, 75, 90, 20, null]);
});
test('Fächer erkennen', () => {
  assert.ok(gleichesFach('Alchemie', 'Alchemie Vokabeln')); assert.ok(gleichesFach('Mathe', 'mathematik'));
  assert.ok(!gleichesFach('Alchemie', 'Sternkunde')); assert.ok(!gleichesFach('', 'Sternkunde'));
});

// ── Verteilen ──
const FERIEN = [{ von: '2027-03-01', bis: '2027-04-30' }];
const stand = (o = {}) => ({ bloecke: [], termine: [], klausuren: [], aufgaben: [], heute: HEUTE, jetzt: 480, ...o, einstellungen: { ferien: FERIEN, ...o.einstellungen } });
const auf = (id, minuten, o = {}) => ({ id, fach: 'Alchemie', titel: id, minuten, ...o });
const bild = r => r.neu.map(g => `${g.datum.slice(8)} ${g.start}-${g.ende} ${g.stueck.titel}`);
/** Was immer gelten muss */
function pruefe(r, s) {
  const l = lernzeiten(s.einstellungen);
  const alle = [...s.bloecke.filter(b => b.art === 'lernen' && !r.neu.some(g => g.stueck.block?.id === b.id)), ...r.neu].map(g => ({ d: g.datum, a: inMinuten(g.start), e: inMinuten(g.ende) }));
  for (const g of r.neu) {
    const a = inMinuten(g.start), e = inMinuten(g.ende);
    assert.ok(a >= l.von && e <= l.bis, 'in der Lernzeit'); assert.ok(e - a <= 60, 'höchstens 60 Min');
    assert.ok(g.datum > s.heute || a > s.jetzt, 'nicht in der Vergangenheit');
    if (g.stueck.k) assert.ok(g.datum < g.stueck.k.datum, 'vor dem Klausurtag');
    if (g.stueck.k && !g.stueck.wieder) assert.ok(g.datum < plusTage(g.stueck.k.datum, -1), 'am Tag davor nur Wiederholung');
  }
  for (const x of alle) for (const y of alle) if (x !== y && x.d === y.d && x.a <= y.a) assert.ok(y.a >= x.e + 10, `10 Min Pause ${JSON.stringify([x, y])}`);
}

test('Verteilen: Reihenfolge, 60 Minuten, Pause, 2 Stunden am Tag', () => {
  const s = stand({ aufgaben: [auf('B', 30, { folge: 2 }), auf('A', 100, { folge: 1 }), auf('C', 45, { folge: 3 })] }), r = verteile(s);
  pruefe(r, s);
  assert.deepEqual(bild(r), ['10 09:00-09:50 Alchemie: A (Teil 1)', '10 10:00-10:50 Alchemie: A (Teil 2)', '11 09:00-09:30 Alchemie: B', '11 09:40-10:25 Alchemie: C']);
  assert.deepEqual([teile(60), teile(61), teile(150)], [[60], [35, 26], [50, 50, 50]]);
});
test('Verteilen: Vorlage, Termine und Blöcke bleiben frei', () => {
  const s = stand({ aufgaben: [auf('A', 60), auf('B', 60)], einstellungen: { vorlagen: { ferien: { bloecke: [{ titel: 'x', start: '08:00', ende: '09:30' }] } } },
    termine: [{ id: 't', titel: 'T', datum: HEUTE, zeit: '10:00', ende: '11:00' }, { id: 'g', titel: 'Ganzer Tag', datum: '2027-03-11' }], bloecke: [{ id: 'b', titel: 'Essen', datum: HEUTE, start: '12:00', ende: '20:00' }] });
  const r = verteile(s); pruefe(r, s);
  assert.deepEqual(bild(r), ['10 11:00-12:00 Alchemie: A', '10 20:00-21:00 Alchemie: B']);
});
test('Verteilen: heute erst ab jetzt', () => {
  const s = stand({ jetzt: 14 * 60 + 7, aufgaben: [auf('A', 30)] });
  assert.deepEqual(bild(verteile(s)), ['10 14:15-14:45 Alchemie: A']);
});
test('Verteilen: alles vor der Klausur, am letzten Tag nur Wiederholung', () => {
  const K = [{ id: 'k', fach: 'Alchemie', datum: '2027-03-13' }];
  const s = stand({ klausuren: K, aufgaben: [auf('A', 60, { klausur: 'k' }), auf('B', 60, { klausur: 'k' }), auf('Wiederholung', 20, { klausur: 'k' })] }), r = verteile(s);
  pruefe(r, s);
  assert.equal(r.ohne.length, 0); assert.equal(r.neu.at(-1).datum, '2027-03-12'); assert.match(r.neu.at(-1).stueck.titel, /Wiederholung/);
  const eng = stand({ klausuren: [{ id: 'k', fach: 'Alchemie', datum: '2027-03-11' }], aufgaben: [auf('A', 30, { klausur: 'k' }), auf('Wiederholung', 20, { klausur: 'k' })] }), e = verteile(eng);
  assert.deepEqual([bild(e).length, e.ohne[0].grund], [1, 'Am Tag vor der Klausur wird nur wiederholt']);
  const vorbei = stand({ klausuren: [{ id: 'k', fach: 'Alchemie', datum: HEUTE }], aufgaben: [auf('A', 30, { klausur: 'k' })] });
  assert.deepEqual(bild(verteile(vorbei)), []);
});
test('Verteilen: Fächer wechseln sich ab, passt etwas nicht, geht die nähere Klausur vor', () => {
  const s = stand({ aufgaben: ['A', 'B'].map(t => auf(t, 30)).concat(['X', 'Y'].map(t => auf(t, 30, { fach: 'Sternkunde' }))) }), r = verteile(s);
  assert.deepEqual(r.neu.map(g => g.stueck.titel.slice(0, 1)), ['A', 'S', 'A', 'S']);
  const eng = stand({ klausuren: [{ id: 'k', fach: 'Sternkunde', datum: '2027-03-13' }, { id: 'm', fach: 'Alchemie', datum: '2027-03-20' }],
    aufgaben: ['A', 'B', 'C', 'D'].map(t => auf(t, 60, { klausur: 'm' })).concat(['W', 'X', 'Y', 'Z'].map(t => auf(t, 60, { klausur: 'k', fach: 'Sternkunde' }))) }), e = verteile(eng);
  pruefe(e, eng);
  assert.equal(e.ohne.length, 0, 'mit reinem Abwechseln wäre die nahe Klausur nicht fertig geworden');
});
test('Verteilen: Schultag 1 Stunde und ohne Vorlage erst nachmittags', () => {
  const s = stand({ einstellungen: { ferien: null }, aufgaben: [auf('A', 60), auf('B', 60)] }), r = verteile(s);
  pruefe(r, s); assert.ok(r.ohneSchulzeit);
  assert.deepEqual(bild(r), ['10 17:30-18:30 Alchemie: A', '11 17:30-18:30 Alchemie: B']);
  const v = stand({ einstellungen: { ferien: null, vorlagen: { schultag: { bloecke: [{ titel: 'Schule', start: '08:00', ende: '15:00' }] } } }, aufgaben: [auf('A', 60)] });
  assert.deepEqual([bild(verteile(v)), verteile(v).ohneSchulzeit], [['10 15:00-16:00 Alchemie: A'], false]);
});
test('Verteilen: Frist, kein Platz, eigene Lernzeiten, Unsinn darin', () => {
  const s = stand({ aufgaben: [auf('A', 60, { bis: HEUTE }), auf('B', 60, { bis: HEUTE }), auf('C', 60, { bis: HEUTE })] }), r = verteile(s);
  assert.deepEqual([r.neu.length, r.ohne.map(o => o.grund)], [2, ['Kein Platz mehr bis zur Frist']]);
  const n = stand({ einstellungen: { lernzeiten: { von: '16:00', bis: '18:00', maxFerien: 30 } }, aufgaben: [auf('A', 60)] }), q = verteile(n);
  pruefe(q, n); assert.deepEqual(bild(q), ['10 16:00-16:30 Alchemie: A (Teil 1)', '11 16:00-16:30 Alchemie: A (Teil 2)']);
  assert.deepEqual(lernzeiten({ lernzeiten: { von: '20:00', bis: '08:00', maxFerien: 'x', maxSchule: -5 } }), { von: 540, bis: 1260, maxFerien: 120, maxSchule: 60 });
  assert.equal(verteile(stand({ einstellungen: { lernzeiten: { maxFerien: 0, maxSchule: 0 } }, aufgaben: [auf('A', 60)] })).neu.length, 0);
});
test('Verteilen: nur was noch offen ist, Schritte nicht doppelt', () => {
  const a = auf('A', 90, { schritte: [{ id: '1', titel: 'eins', minuten: 45 }, { id: '2', titel: 'zwei', minuten: 45 }] });
  const s = stand({ aufgaben: [a], bloecke: [{ id: 'b', art: 'lernen', pool: 'A', poolMinuten: 45, datum: '2027-03-09', start: '10:00', ende: '10:45', erledigt: 'x', schritte: [{ id: '1', titel: 'eins', erledigt: 'x' }] }] }), r = verteile(s);
  assert.equal(offeneMinuten(a, s), 45); assert.deepEqual([bild(r), r.neu[0].stueck.schritte.map(x => x.id)], [['10 09:00-09:45 Alchemie: A (Teil 2)'], ['2']]);
  assert.deepEqual(verteile({ ...s, bloecke: [...s.bloecke, alsBlock(r.neu[0])] }).neu, [], 'zweimal Übernehmen legt nichts doppelt');
});
test('Neu verteilen: nur Betroffenes, Erledigtes und selbst Verschobenes bleibt', () => {
  const b = (id, start, ende, o = {}) => ({ id, art: 'lernen', titel: id, datum: '2027-03-11', start, ende, erledigt: null, ...o });
  const s = stand({ termine: [{ id: 't', titel: 'Zahnarzt', datum: '2027-03-11', zeit: '09:00', ende: '12:00' }],
    bloecke: [b('stoss', '09:00', '10:00'), b('fest', '10:10', '10:40', { fest: true }), b('fertig', '11:00', '11:30', { erledigt: 'x' }), b('frei', '14:00', '14:30')] });
  assert.deepEqual(betroffene(s).map(x => x.id), ['stoss']);
  const r = verteileNeu(s);
  assert.deepEqual(r.neu.map(g => [g.stueck.block.id, g.datum]), [['stoss', '2027-03-12']], 'am selben Tag wären es mehr als 2 Stunden');
  assert.deepEqual([alsBlock(r.neu[0]).id, betroffene({ ...s, bloecke: s.bloecke.map(x => (x.id === 'stoss' ? alsBlock(r.neu[0]) : x)) })], ['stoss', []]);
});
test('Verteilen: 200 zufällige Lagen halten alle Regeln ein', () => {
  let z = 7; const w = n => (z = (z * 48271) % 2147483647) % n;
  for (let i = 0; i < 200; i++) {
    const K = [0, 1, 2].map(n => ({ id: 'k' + n, fach: 'Fach' + n, datum: plusTage(HEUTE, 1 + w(14)) }));
    const s = stand({ jetzt: w(1300), klausuren: K, einstellungen: { ferien: w(2) ? FERIEN : null }, aufgaben: Array.from({ length: 1 + w(9) }, (_, n) => auf((w(3) ? 'T' : 'Wiederholung ') + n, 5 + w(150), { fach: 'Fach' + n % 3, klausur: 'k' + n % 3 })),
      termine: Array.from({ length: w(6) }, (_, n) => ({ id: 't' + n, titel: 'T', datum: plusTage(HEUTE, w(8)), zeit: `${10 + w(9)}:00` })) });
    const r = verteile(s), summe = l => l.reduce((n, p) => n + p.poolMinuten, 0);
    pruefe(r, s);
    assert.equal(summe(r.neu.map(g => g.stueck)) + summe(r.ohne.map(o => o.stueck)), s.aufgaben.reduce((n, a) => n + offeneMinuten(a, s), 0), 'nichts geht still verloren');
    const nach = { ...s, bloecke: r.neu.map((g, n) => ({ id: 'n' + n, ...alsBlock(g) })) };
    assert.deepEqual(betroffene(nach), [], 'frisch Verteiltes überlappt nie');
  }
});
