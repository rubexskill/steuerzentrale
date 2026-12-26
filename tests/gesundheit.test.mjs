// Gesundheit: Kurzbefehl-Texte lesen, Verschlüsselung, Schätzung. Start: node --test tests/gesundheit.test.mjs  (nur erfundene Werte)
import test from 'node:test';
import assert from 'node:assert/strict';
const speicher = new Map();
globalThis.localStorage = { getItem: k => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, v), removeItem: k => speicher.delete(k) };
process.env.TZ = 'Europe/Berlin';
await import('../js/kurzbefehl.js');
const K = globalThis.Kurzbefehl;
const T = await import('../js/tresor.js');
const { belastungVon, erholungVon, aktuell, trainingsAus } = await import('../js/gesundheit.js');
const JETZT = new Date('2027-03-10T08:00:00+01:00'), HEUTE = '2027-03-10';

test('Kurzbefehl und Dashboard verstehen sich gegenseitig, falsches Passwort fällt auf', async () => {
  const t = await T.leiteAb('ein langes Passwort', 'a/b'), u = await T.leiteAb('ein anderes Passwort', 'a/b');
  assert.notEqual(t.gym, t.gesundheit);
  for (const o of [{ a: 1 }, { text: 'äöü 😀'.repeat(900) }, {}]) {
    const h = K.verschluessle('gesundheit', t.gesundheit, o);
    assert.deepEqual(await T.entschluessle('gesundheit', h, t), o);
    assert.deepEqual(K.entschluessle('gesundheit', t.gesundheit, await T.verschluessle('gesundheit', o, t)), o);
    assert.throws(() => K.entschluessle('gesundheit', u.gesundheit, h), /passwort/);
    await assert.rejects(T.entschluessle('gesundheit', h, u), /passt nicht/);
    await assert.rejects(T.entschluessle('gym', h, { gym: t.gesundheit }), /passt nicht/, 'Dateien lassen sich nicht vertauschen');
  }
});

test('Zahlen und Zeiten in deutscher und englischer Schreibweise', () => {
  for (const [s, n] of [['8.432 Schritte', 8432], ['1.012,5 kcal', 1012.5], ['512,34', 512.34], ['512.34 kcal', 512.34], ['1,012.5', 1012.5], ['12.345.678', 12345678], ['', null], ['keine', null]]) assert.equal(K.zahl(s), n, s);
  const soll = new Date(2027, 2, 9, 23, 14).getTime();
  for (const s of ['9. März 2027 um 23:14', '09.03.2027, 23:14', '09.03.27, 23:14', '2027-03-09 23:14', '2027-03-09T23:14:00+01:00', '2027-03-09T23:14:00+0100', 'Mar 9, 2027 at 11:14 PM', '9 Mar 2027 at 23:14', '9. Mär. 2027, 23:14:00']) assert.equal(K.zeitpunkt(s)?.getTime(), soll, s);
});

test('Weg über Apple Health: Schlaf ohne Doppelte, Wachzeit und gestrigen Mittagsschlaf', () => {
  const x = K.lies(`Schritte: 8.432
Energie: 512,3 kcal
Trainingsminuten: 45 Min.
Schlaf: Im Bett
Kern
Tief
Wach
REM
Schläft
Kern
Von: 9. März 2027 um 22:45
9. März 2027 um 23:00
10. März 2027 um 01:00
10. März 2027 um 03:00
10. März 2027 um 03:15
9. März 2027 um 23:30
9. März 2027 um 14:00
Bis: 10. März 2027 um 07:00
10. März 2027 um 01:00
10. März 2027 um 03:00
10. März 2027 um 03:15
10. März 2027 um 06:15
10. März 2027 um 02:00
9. März 2027 um 15:00`, JETZT);
  assert.deepEqual(x.tage[HEUTE], { schritte: 8432, energie: 512, trainingsMin: 45, schlafMin: 420, tief: 120, rem: 180 });
});
test('Gesperrtes iPhone: leere Felder ergeben nichts, vorhandene Werte bleiben', () => {
  assert.deepEqual(K.lies('Schritte: \nEnergie: \nSchlaf: \nVon: \nBis: \nAthlytic: ', JETZT).tage, {});
  const a = K.fuege({ tage: { [HEUTE]: { schlafMin: 400, schritte: 10 } } }, { [HEUTE]: { schritte: 900 } }, JETZT);
  assert.equal(a.tage[HEUTE].schlafMin, 400); assert.equal(a.tage[HEUTE].schritte, 900);
  const viele = Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`2027-0${1 + Math.floor(i / 28)}-${String(1 + i % 28).padStart(2, '0')}`, { schritte: i }]));
  assert.equal(Object.keys(K.fuege(null, viele, JETZT).tage).length, 60);
});

const pruefeAthlytic = tage => {
  const x = tage[HEUTE];
  assert.deepEqual([x.erholung, x.belastung, x.ziel, x.hrv, x.ruhepuls, x.schlafMin], [72, 5.4, [4.2, 6.8], 61, 52, 455]);
};
test('Athlytic-Export: verschiedene Bauarten, Ziel und Durchschnitt werden nicht verwechselt', () => {
  const lies = o => K.lies('Schritte: 100\nAthlytic: ' + (typeof o === 'string' ? o : JSON.stringify(o, null, 2)), JETZT);
  const tageweise = lies({ version: 1, exportedAt: '2027-03-10T07:58:00Z', days: [
    { date: '2027-03-09', recovery: { score: 40 }, exertion: 'unavailable', workouts: [{ type: 'Hockey', startDate: '2027-03-09T18:00:00+01:00', durationMinutes: 80, effort: 7 }] },
    { date: HEUTE, isComplete: false, recovery: { score: 72, hrv: 61, hrvBaseline: 55, restingHeartRate: 52 }, exertion: { score: 5.4, targetRange: { lower: 4.2, upper: 6.8 } }, trainingLoad: { acute: 300, chronic: 280 }, sleep: { durationMinutes: 455, targetMinutes: 480, deepMinutes: 70, remMinutes: 95, quality: 81 } }] });
  pruefeAthlytic(tageweise.tage);
  assert.equal(tageweise.tage[HEUTE].schritte, 100); assert.equal(tageweise.tage['2027-03-09'].erholung, 40); assert.equal(tageweise.tage['2027-03-09'].belastung, undefined);
  assert.deepEqual(tageweise.tage['2027-03-09'].trainings, [{ art: 'Hockey', min: 80, start: '18:00', last: 7 }]);
  assert.deepEqual(Object.keys(tageweise.tage), ['2027-03-09', HEUTE]);
  pruefeAthlytic(lies({ recovery: [{ date: HEUTE, value: 72, hrv: { value: 61, unit: 'ms' }, rhr: 52 }], exertion: [{ date: HEUTE, exertion: 5.4, target_low: 4.2, target_high: 6.8 }], sleep: [{ date: HEUTE, sleep_duration_hours: 7.583, sleep_need_hours: 8 }] }).tage);
  pruefeAthlytic(lies({ [HEUTE]: { recoveryPercentage: 72, hrv: 61, restingHR: 52, exertion: 5.4, exertionTargetMin: 4.2, exertionTargetMax: 6.8, totalSleepSeconds: 27300 } }).tage);
  pruefeAthlytic(lies(`Athlytic Export\n${HEUTE}\nRecovery: 72 %\nHRV: 61 ms\nResting Heart Rate: 52 bpm\nExertion: 5.4\nExertion Target: 4.2–6.8\nSleep Duration: 7h 35m\n`).tage);
});
test('Athlytic: Unbekanntes meldet nur Feldnamen, keine Werte', () => {
  const x = K.lies('Athlytic: {"foo":{"bar":123456}}', JETZT), b = K.bericht(x);
  assert.deepEqual(x.tage, {}); assert.match(b, /nichts erkannt. Felder: foo\.bar/); assert.doesNotMatch(b, /123456/);
});

test('Schätzung: plausibel, begrenzt, echte Werte gewinnen', () => {
  assert.deepEqual(belastungVon({ belastung: 5.4, trainingsMin: 300 }), { wert: 5.4, geschaetzt: false });
  const b = m => belastungVon({ trainingsMin: m }).wert;
  assert.ok(b(0) === 0 && b(30) > 2.5 && b(30) < 4 && b(90) > 6 && b(90) < 8 && b(600) <= 10);
  assert.equal(belastungVon({ schritte: 5 }), null);
  const e = (heute, gestern = {}) => erholungVon({ [HEUTE]: heute, '2027-03-09': gestern }, HEUTE)?.wert;
  assert.equal(e({ schritte: 3 }), undefined);
  assert.ok(e({ schlafMin: 480 }, { trainingsMin: 0 }) > e({ schlafMin: 480 }, { trainingsMin: 120 }));
  assert.ok(e({ schlafMin: 480 }) > e({ schlafMin: 300 }));
  assert.ok(e({ schlafMin: 60 }, { trainingsMin: 400 }) >= 5 && e({ schlafMin: 700 }, { trainingsMin: 0 }) <= 99);
  assert.equal(aktuell(HEUTE, { '2027-03-01': { schritte: 5 } }), null, 'Uraltes zählt nicht');
  assert.equal(aktuell(HEUTE, { [HEUTE]: { schlafMin: 455 } }).schlaf, 95);
  assert.deepEqual(trainingsAus({ [HEUTE]: { trainings: [{ art: 'Traditional Strength Training', min: 60 }, { art: 'Hockey' }, { art: 'Laufen (Outdoor)' }] } }).map(t => t.art), ['Ganzkörper', 'Hockey', 'Laufen']);
});
