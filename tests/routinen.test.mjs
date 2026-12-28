// Schritte mit genauen Uhrzeiten (js/routinen.js). Alles erfunden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { zeiten, dran, mitHaken, hakeUm, schritteAusVorlage, vomBlock, beginn, minutenAm } from '../js/routinen.js';
import { mische } from '../js/mischen.js';

const S = [{ titel: 'Handgriff Eins', minuten: 3 }, { titel: 'Handgriff Zwei', minuten: 2 }, { titel: 'Handgriff Drei', minuten: 4 }];
const uhr = Z => Z.schritte.map(s => [s.a, s.e]), T = '2027-03-10', um = (h, m) => new Date(2027, 2, 10, h, m).toISOString();
test('Schritte bekommen minutengenaue Zeiten', () => {
  const Z = zeiten(S, 480, 525); assert.equal(Z.genau, true); assert.deepEqual(uhr(Z), [[480, 483], [483, 485], [485, 489]]);
  assert.equal(dran(Z, 484).jetzt.titel, 'Handgriff Zwei'); assert.equal(dran(Z, 484).dann.titel, 'Handgriff Drei'); assert.equal(dran(Z, 500).jetzt, null, 'danach läuft nur noch der Block');
});
test('Fehlende Minuten teilen sich den Rest, zu lange Schritte rücken zusammen, ohne Minuten keine Uhrzeit', () => {
  assert.deepEqual(uhr(zeiten([{ titel: 'a', minuten: 10 }, { titel: 'b' }, { titel: 'c' }], 0, 30)), [[0, 10], [10, 20], [20, 30]]);
  const eng = zeiten([{ titel: 'a', minuten: 40 }, { titel: 'b', minuten: 20 }], 600, 630); assert.deepEqual(uhr(eng), [[600, 620], [620, 630]]);
  assert.equal(zeiten([{ titel: 'a' }], 0, 30).genau, false); assert.equal(dran(zeiten([{ titel: 'a' }, { titel: 'b' }], 0, 30), 20).jetzt.titel, 'a');
});
test('Früher abgehakt: Der Rest rückt nach vorne, auch vor dem geplanten Beginn', () => {
  let h = hakeUm(undefined, 'Morgenroutine', S, 0, um(8, 1)), Z = zeiten(mitHaken(S, 'Morgenroutine', T, [{ id: T, haken: h }]), 480, 525);
  assert.deepEqual(uhr(Z), [[480, 481], [481, 483], [483, 487]]); assert.equal(dran(Z, 481).jetzt.titel, 'Handgriff Zwei');
  h = hakeUm(undefined, 'Morgenroutine', S, 0, um(7, 50)); Z = zeiten(mitHaken(S, 'Morgenroutine', T, [{ id: T, haken: h }]), 480, 525);
  assert.equal(beginn(Z, 480), 470); assert.deepEqual(uhr(Z)[1], [470, 472]);
});
test('Haken umlegen, alle davor mit, und wieder weg', () => {
  let h = hakeUm({}, 'Morgenroutine', S, 1, um(8, 4), true); assert.deepEqual(Object.keys(h.morgenroutine), ['handgriff eins', 'handgriff zwei']);
  h = hakeUm(h, 'Morgenroutine', S, 1); assert.deepEqual(Object.keys(h.morgenroutine), ['handgriff eins']);
  assert.equal(minutenAm(um(8, 4), T), 484); assert.equal(minutenAm(um(8, 4), '2027-03-11'), null);
});
test('Schritte finden: gleicher Name, sonst bei Routinen das erste Wort', () => {
  const V = { schultag: { bloecke: [{ titel: 'Morgenroutine', schritte: S }] }, wochenende: { bloecke: [{ titel: 'Lesen', schritte: [{ titel: 'x', minuten: 5 }] }] } };
  assert.equal(schritteAusVorlage('Morgenroutine', V, 'schultag').length, 3); assert.equal(schritteAusVorlage('Morgenroutine + Beispiel', V).length, 3); assert.equal(schritteAusVorlage('Lesen im Park', V).length, 0);
});
test('Eigener Block: erledigte Schritte zählen mit ihrer Uhrzeit', () => {
  const L = vomBlock({ datum: T, schritte: [{ titel: 'a', minuten: 5, erledigt: true, um: um(8, 2) }, { titel: 'b', minuten: 5 }] }, s => ({ titel: s.titel, minuten: s.minuten }));
  assert.deepEqual(uhr(zeiten(L, 480, 490)), [[480, 482], [482, 487]]);
});
test('Abgleich: Haken von iPad und iPhone bleiben beide, ein weggenommener bleibt weg', () => {
  const tag = (haken, geaendert) => ({ tage: [{ id: T, haken, geaendert }] });
  const aus = mische(tag({ r: { a: '1', b: '1' } }, '2027-03-10T07:00:00Z'), tag({ r: { b: '1', c: '2' } }, '2027-03-10T07:05:00Z'), tag({ r: { a: '1', b: '1', d: '3' }, x: { y: '4' } }, '2027-03-10T07:06:00Z'));
  assert.deepEqual(aus.tage[0].haken, { r: { b: '1', d: '3', c: '2' }, x: { y: '4' } });
});
