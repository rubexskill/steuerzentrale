// „Verschlafen“ und „Rest des Tages schieben“ an erfundenen Tagen: Festes, Essen und Schlaf bleiben, Unwichtiges kommt auf morgen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { plane, eintraegeAm, rang, kontext } from '../js/planer.js';
import { versteh } from '../js/planbefehl.js';

const MI = '2027-03-10', DO = '2027-03-11', FR = '2027-03-12';
const v = (start, ende, titel, tage) => ({ start, ende, titel, ...(tage && { tage }) });
const VORLAGEN = {
  ferien: { bloecke: [v('08:00', '08:30', 'Aufstehen'), v('08:30', '09:00', 'Frühstück'), v('09:30', '11:00', 'Gym', ['Mi']), v('11:30', '13:00', 'Coden', ['Mi']), v('13:00', '13:45', 'Mittagessen'), v('14:00', '14:45', 'Klavier üben'), v('16:00', '18:00', 'Lesen'), v('18:30', '19:00', 'Abendessen'), v('21:30', '22:00', 'Abendroutine'), v('22:00', '22:30', 'Schlafen')] },
  schultag: { bloecke: [v('06:30', '07:00', 'Aufstehen'), v('07:00', '07:15', 'Frühstück'), v('07:20', '07:45', 'Schulweg'), v('08:00', '13:00', 'Schule'), v('13:30', '14:00', 'Mittagessen'), v('14:30', '16:00', 'Gym'), v('17:00', '18:30', 'Hockeytraining'), v('19:00', '19:30', 'Abendessen'), v('19:45', '21:00', 'Zocken'), v('21:30', '22:00', 'Schlafen')] },
};
const lern = (id, start, ende, titel, mehr) => ({ id, datum: MI, start, ende, titel, art: 'lernen', erledigt: null, ...mehr });
const stand = (h = 7, mehr = {}) => ({
  heute: MI, jetzt: h * 60, tage: [], aufgaben: [], termine: [], klausuren: [{ id: 'k', fach: 'Mathe', datum: FR }, { id: 'weit', fach: 'Bio', datum: '2027-04-20' }], hausaufgaben: [{ id: 'h', fach: 'Englisch', bis: DO }], gewohnheiten: [{ name: 'Klavier' }],
  einstellungen: { ferien: [{ name: 'Ferien', von: '2027-03-08', bis: DO }], vorlagen: VORLAGEN },
  bloecke: [lern('l1', '15:00', '15:45', 'Mathe: Brüche', { klausur: 'k' }), lern('l2', '19:15', '20:00', 'Englisch', { hausaufgabe: 'h' })], ...mehr,
});
const wende = (s, r) => { const u = (l, neu, weg) => [...l.filter(x => !weg.includes(x.id) && !neu.some(n => n.id === x.id)), ...neu], a = r.aenderung; return { ...s, bloecke: u(s.bloecke, a.bloecke, a.bloeckeWeg), termine: u(s.termine, a.termine, a.termineWeg), tage: u(s.tage, a.tage, a.tageWeg) }; };
const schieb = (s, b = {}) => { const r = plane(s, [{ art: 'schieb', tag: MI, ...b }]); return { r, s: wende(s, r) }; };
const hhmm = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const zeiten = (s, t = MI) => Object.fromEntries(eintraegeAm(t, s).map(x => [x.titel, `${hhmm(x.a)}-${hhmm(x.e)}`]));
const kern = (s, t = MI) => JSON.stringify(eintraegeAm(t, s).map(x => [x.titel, x.a, x.e]));

test('Verschlafen bis 10:40: Morgen ab jetzt, Unwichtiges morgen, Essen und Schlaf bleiben', () => {
  const { r, s } = schieb(stand(10 + 2 / 3), { verschlafen: true }), z = zeiten(s), m = zeiten(s, DO);
  assert.equal(z.Aufstehen, '10:40-11:10'); assert.equal(z['Frühstück'], '11:10-11:40');
  for (const x of ['Gym', 'Mathe: Brüche', 'Englisch', 'Mittagessen', 'Klavier üben']) assert.ok(z[x], x + ' bleibt ' + JSON.stringify(z));
  assert.equal(z.Abendessen, '18:30-19:00'); assert.equal(z.Abendroutine, '21:30-22:00'); assert.equal(z.Schlafen, '22:00-22:30');
  assert.ok(z.Lesen && z.Coden, 'an diesem Tag passt noch alles'); assert.equal(r.schub.weg.length, 0); assert.equal(m.Lesen, '16:00-18:00');
  assert.deepEqual(r.tage[0].tag, MI);
});
test('Was heute rausfällt, steht morgen in freier Zeit mit „von“', () => {
  const { r, s } = schieb(stand(15), { verschlafen: true }), m = eintraegeAm(DO, s);
  const c = m.find(x => x.titel === 'Coden'); assert.ok(c, JSON.stringify(zeiten(s, DO)) + JSON.stringify(zeiten(s))); assert.equal(c.b.von, MI);
  assert.ok(!m.some(x => x !== c && x.a < c.e && x.e > c.a), 'überlappt nicht');
  assert.ok(r.tage.some(d => d.tag === DO && d.nachher.some(x => x.von === MI)));
  assert.ok(!zeiten(s)['Frühstück'], 'um 15 Uhr gleich Mittagessen'); assert.equal(zeiten(s).Mittagessen, '15:30-16:15');
  assert.equal(r.schub.weg.find(x => x.titel === 'Lesen').schon, true, 'Lesen steht morgen sowieso');
});
test('Reihenfolge der Wichtigkeit', () => {
  const s = stand(), b = (id, titel, mehr) => ({ titel, a: 600, e: 660, b: lern(id, '10:00', '11:00', titel, mehr) });
  const l = [b('1', 'Mathe', { klausur: 'k' }), b('2', 'Englisch', { hausaufgabe: 'h' }), { titel: 'Gym', a: 0, e: 60 }, { titel: 'Klavier', a: 0, e: 60 }, { titel: 'Coden', a: 0, e: 60 }, { titel: 'Lesen', a: 0, e: 60 }].map(x => rang(x, s));
  assert.deepEqual(l, [...l].sort((x, y) => y - x)); assert.equal(new Set(l).size, l.length); assert.equal(rang({ titel: 'Laufen', a: 0, e: 30 }, s), 70);
});
test('„Doch wichtig“: bleibt heute, dafür rutscht etwas anderes raus; „lieber morgen“ umgekehrt', () => {
  const s = stand(15), a = schieb(s, { verschlafen: true }), raus = a.r.schub.weg.filter(x => a.r.schub.beweglich.has(x.name));
  assert.ok(raus.length);
  const c = raus.find(x => x.titel === 'Coden'), b = schieb(s, { verschlafen: true, behalte: [c.name] });
  assert.ok(zeiten(b.s).Coden); assert.ok(!zeiten(b.s, DO).Coden); assert.ok(b.r.schub.weg.some(x => !raus.some(y => y.name === x.name)), 'etwas anderes geht');
  const m = schieb(s, { verschlafen: true, morgen: ['l1'] });
  assert.equal(m.s.bloecke.find(x => x.id === 'l1').datum, DO, 'noch vor der Klausur'); assert.equal(m.s.bloecke.find(x => x.id === 'l1').von, MI);
  assert.match(zeiten(schieb(s, { verschlafen: true, behalte: [c.name], zeiten: { [c.name]: 19 * 60 + 30 } }).s).Coden, /^19:30/);
});
test('Mitten am Tag: Vorbei bleibt vorbei, der laufende Block beginnt neu, sonst 30 Minuten später', () => {
  const z = zeiten(schieb(stand(14.25)).s);
  assert.equal(z.Gym, '9:30-11:00'); assert.equal(z['Klavier üben'], '14:15-15:00'); assert.equal(z['Mathe: Brüche'], '15:15-16:00');
  assert.equal(zeiten(schieb(stand(14.8)).s)['Mathe: Brüche'], '15:30-16:15');
  assert.equal(zeiten(schieb(stand(14.8), { um: 17 * 60 }).s)['Mathe: Brüche'], '17:00-17:45');
});
test('Schultag: Schule, Weg und Training bleiben, abends gibt es keinen Platz mehr', () => {
  const s = { ...stand(), einstellungen: { ferien: [], vorlagen: VORLAGEN } }, z = zeiten(schieb({ ...s, jetzt: 450 }, { verschlafen: true }).s);
  assert.equal(z.Schule, '8:00-13:00'); assert.equal(z.Schulweg, '7:20-7:45'); assert.equal(z.Hockeytraining, '17:00-18:30');
  const n = schieb({ ...s, jetzt: 14 * 60, bloecke: [] }, { um: 16 * 60 }); assert.equal(zeiten(n.s).Hockeytraining, '17:00-18:30');
  assert.equal(zeiten(n.s).Gym, '19:30-21:00', 'Gym ist wichtiger als Zocken'); assert.ok(!zeiten(n.s).Zocken);
});
test('Leerer Tag und Tag schon vorbei', () => {
  const leer = { ...stand(10), bloecke: [], einstellungen: {} };
  assert.equal(schieb(leer, { verschlafen: true }).r.leer, true);
  const spaet = schieb(stand(23)); assert.equal(zeiten(spaet.s).Schlafen, '22:00-22:30');
  const eins = { ...leer, bloecke: [{ id: 'x', datum: MI, start: '09:00', ende: '10:00', titel: 'Coden', erledigt: null }] };
  assert.equal(zeiten(schieb(eins, { verschlafen: true }).s).Coden, '10:00-11:00');
});
test('Wieder wie immer holt alles zurück, auch nach zweimal Schieben und anderen Ansagen', () => {
  const s0 = stand(10); let { s } = schieb(s0, { verschlafen: true });
  ({ s } = schieb({ ...s, jetzt: 13 * 60 }));
  s = wende(s, plane(s, versteh('Lernen auf morgen', kontext(s)).befehle));
  s = wende(s, plane(s, [{ art: 'zurueck', tag: MI }]));
  assert.equal(kern(s), kern(s0)); assert.equal(kern(s, DO), kern(s0, DO));
});
test('Ansagen', () => {
  const s = stand(10), l = t => versteh(t, kontext(s)).befehle.map(b => b.art + (b.verschlafen ? '!' : ''));
  for (const t of ['Ich hab verschlafen', 'Verschlafen', 'Hab leider voll verschlafen']) assert.deepEqual(l(t), ['schieb!'], t);
  assert.deepEqual(l('Alles nach hinten schieben'), ['schieb']);
  assert.deepEqual(l('Ich habe nicht verschlafen'), []);
});
test('600 zufällige Tage: nichts überlappt, nichts geht verloren, Festes bleibt, Schlaf bleibt', () => {
  let z = 7; const r = n => (z = (z * 48271) % 2147483647) % n, T = ['Coden', 'Lesen', 'Klavier üben', 'Zimmer aufräumen', 'Gym', 'Film', 'Projekt', 'Einkaufen'];
  let langsam = 0;
  for (let i = 0; i < 600; i++) {
    const s = stand(6 + r(68) / 4), voll = r(3); let a = 480; s.bloecke = [];
    if (r(4) === 0) s.einstellungen = { ferien: [], vorlagen: VORLAGEN };
    for (let n = 0; a < 1290 && voll; n++) { a += r(voll === 1 ? 24 : 8) * 15; const d = 15 * (1 + r(8)); if (a + d > 1320) break; const lt = r(3) === 0; s.bloecke.push(lt ? lern('b' + n, uhr(a), uhr(a + d), 'Lernen ' + n, { ...(r(2) && { klausur: r(2) ? 'k' : 'weit' }), ...(r(4) === 0 && { fest: true }) }) : { id: 'b' + n, datum: MI, start: uhr(a), ende: uhr(a + d), titel: T[r(8)], erledigt: r(5) ? null : 'ja' }); a += d; }
    if (r(3) === 0) s.termine = [{ id: 't', datum: MI, zeit: uhr(600 + r(40) * 15), titel: 'Zahnarzt' }];
    const b = { ...(r(2) && { verschlafen: true }), ...(r(2) && { um: s.jetzt + r(40) * 15 }) }, t0 = performance.now(), p = plane(s, [{ art: 'schieb', tag: MI, ...b }]); langsam = Math.max(langsam, performance.now() - t0);
    const n = wende(s, p), P = p.schub, wo = JSON.stringify({ i, jetzt: hhmm(s.jetzt), b, vorher: zeiten(s), nachher: zeiten(n) });
    const beweglich = P.liegt.filter(x => P.beweglich.has(x.name));
    for (const x of beweglich) { assert.ok(x.a >= P.start && x.e <= P.schluss, `im Tag ${x.titel} ${wo}`); for (const y of P.liegt) if (y !== x && y.e > P.start) assert.ok(y.a >= x.e || y.e <= x.a || y.b?.erledigt, `überlappt ${x.titel}/${y.titel} ${wo}`); }
    for (const x of eintraegeAm(MI, s)) {
      const da = P.liegt.some(y => y.name === (x.b?.id ?? `${x.titel}@${x.a}`)), weg = P.weg.some(y => y.name === (x.b?.id ?? `${x.titel}@${x.a}`));
      assert.ok(da !== weg, `genau einmal ${x.titel} ${wo}`);
      if (x.t || /schul|hockey|schlaf/i.test(x.titel) || x.b?.fest || x.b?.erledigt) assert.ok(eintraegeAm(MI, n).some(y => y.titel === x.titel && y.a === x.a && y.e === x.e), `fest ${x.titel} ${wo}`);
      if (weg && x.b) assert.ok(n.bloecke.some(y => y.id === x.b.id && y.datum > MI) || n.tage[0].schub.weg.some(y => y.id === x.b.id), `verloren ${x.titel} ${wo}`);
    }
    for (const t of [DO, FR]) { const l = eintraegeAm(t, n); for (const x of l) if (x.b?.von) for (const y of l) if (y !== x) assert.ok(y.a >= x.e || y.e <= x.a, `morgen überlappt ${x.titel}/${y.titel} ${wo}`); }
  }
  assert.ok(langsam < 120, 'schnell genug fürs Ziehen: ' + langsam.toFixed(1) + ' ms');
});
function uhr(m) { return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
