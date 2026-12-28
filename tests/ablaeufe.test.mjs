// Abläufe („vor jedem Spiel …“): verstehen, in den Plan legen, wieder ändern. Alles hier ist erfunden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { versteheAblauf, festeZeiten, belegt, leererAblauf, artVon, mitWeg } from '../js/ablaeufe.js';
import { versteh } from '../js/planbefehl.js';
import { plane, kontext, eintraegeAm } from '../js/planer.js';

const DI = '2027-03-30', MI = '2027-03-31', FR = '2027-04-02', SA = '2027-04-03';
const v = (start, ende, titel) => ({ start, ende, titel });
const VORLAGE = [v('08:30', '09:00', 'Aufstehen'), v('09:00', '09:30', 'Frühstück'), v('11:00', '12:30', 'Gym'), v('13:00', '13:45', 'Mittagessen'), v('15:00', '16:00', 'Lesen'), v('19:00', '19:45', 'Abendessen'), v('22:00', '22:30', 'Abendroutine'), v('22:30', '23:00', 'Schlafen')];
const SPIEL = versteheAblauf('Vor einem Spiel brauche ich 15 Minuten zum Fertigmachen und muss drei Stunden vorher Haare waschen und am Abend davor meine Tasche packen').ablauf;
const stand = (ablaeufe = [SPIEL], mehr = {}) => ({ heute: DI, jetzt: 600, bloecke: [], tage: [], termine: [], klausuren: [], aufgaben: [], hausaufgaben: [], gewohnheiten: [], einstellungen: { ferien: [{ von: '2027-03-25', bis: '2027-04-10', name: 'Ferien' }], vorlagen: { ferien: { bloecke: VORLAGE } }, ablaeufe }, ...mehr });
const sag = (s, text) => { const { befehle } = versteh(text, kontext(s)); assert.ok(befehle.length, text); const r = plane(s, befehle), u = (l, neu, weg) => [...l.filter(x => !weg.includes(x.id) && !neu.some(n => n.id === x.id)), ...neu], a = r.aenderung; return { r, s: { ...s, bloecke: u(s.bloecke, a.bloecke, a.bloeckeWeg), termine: u(s.termine, a.termine, a.termineWeg), tage: u(s.tage, a.tage, a.tageWeg) } }; };
const hhmm = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const zeiten = (s, t) => Object.fromEntries(eintraegeAm(t, s).map(x => [x.titel, `${hhmm(x.a)}-${hhmm(x.e)}`]));
const kurz = a => a.schritte.map(s => [s.titel, s.dauer, s.lage, s.abstand ?? '', s.vortag ? 'vortag' : ''].join('|'));

test('Abläufe: Sätze für jedes Mal werden verstanden', () => {
  assert.deepEqual(kurz(SPIEL), ['Fertigmachen|15|vor||', 'Haare waschen|20|vor|180|', 'Tasche packen|10|vor||vortag']);
  for (const [s, id, soll, weg] of [
    ['vor dem hockeytraining brauche ich 20 minuten zum umziehen', 'hockey', ['Umziehen|20|vor||']],
    ['Nach jedem Spiel will ich 30 Minuten duschen', 'spiel', ['Duschen|30|nach||']],
    ['Wenn ich ein Spiel habe, muss ich am Vortag die Tasche packen', 'spiel', ['Tasche packen|10|vor||vortag']],
    ['Zum Spiel brauche ich immer 40 Minuten Fahrt', 'spiel', [], 40],
    ['Vor Spielen immer 3 Stunden vorher Haare waschen und 20 Minuten fertig machen', 'spiel', ['Haare waschen|20|vor|180|', 'Fertigmachen|20|vor||']],
    ['Vor dem Guem brauche ich 10 Minuten zum Umziehen', 'gym', ['Umziehen|10|vor||']],
  ]) { const r = versteheAblauf(s); assert.equal(r?.art, 'merken', s); assert.equal(r.ablauf.id, id, s); assert.deepEqual(kurz(r.ablauf), soll, s); assert.equal(r.ablauf.weg, weg, s); }
  const r = versteheAblauf('Vor einem Spiel muss ich X Stunden vorher Haare waschen');
  assert.equal(r.art, 'frage'); assert.equal(kurz(versteheAblauf(r.wahl[1].satz).ablauf)[0], 'Haare waschen|20|vor|180|');
});
test('Abläufe: ändern und streichen, der Rest bleibt', () => {
  const weg = versteheAblauf('Haare waschen brauche ich nicht mehr', [SPIEL]); assert.equal(weg.art, 'weg'); assert.equal(weg.schritt.titel, 'Haare waschen');
  assert.deepEqual(kurz(versteheAblauf('Fertigmachen dauert nur noch 10 Minuten', [SPIEL]).ablauf), ['Fertigmachen|10|vor||', 'Haare waschen|20|vor|180|', 'Tasche packen|10|vor||vortag']);
  assert.equal(versteheAblauf('Haare waschen schon 4 Stunden vorher', [SPIEL]).ablauf.schritte[1].abstand, 240);
  assert.equal(versteheAblauf('Nach jedem Spiel 20 Minuten dehnen', [SPIEL]).ablauf.schritte.length, 4);
});
test('Abläufe: Einmaliges und Alltägliches ist keine Regel', () => {
  for (const s of ['Heute nach dem Gym duschen', 'Nach dem Gym lernen', 'Vor dem Spiel morgen Haare waschen', 'Morgen vor der Schule joggen', 'Lernen vor dem Gym', 'Am Samstag Spiel um 11', 'Ich muss zum Friseur', 'Milch für das Training kaufen', 'Klavier vor dem Abendessen', 'Wann ist das Spiel?', 'Haare waschen heute nicht']) assert.equal(versteheAblauf(s, [SPIEL]), null, s);
});
test('Abläufe: Ein neues Spiel bringt seine Schritte mit, auch am Abend davor', () => {
  const { r, s } = sag(stand(), 'Am Samstag Spiel um 14 Uhr'), z = zeiten(s, SA);
  assert.equal(z['Haare waschen'], '11:00-11:20'); assert.equal(z.Fertigmachen, '12:45-13:00'); assert.equal(z['Anfahrt & Aufwärmen'], '13:00-14:00');
  assert.equal(zeiten(s, FR)['Tasche packen'], '21:50-22:00');
  assert.deepEqual(r.tage.map(t => t.tag), [FR, SA], 'die Vorschau zeigt auch den Abend davor');
  assert.ok(!s.tage.some(d => d.vorlage.some(x => /Haare|Fertig|Tasche/.test(x.titel))), 'die Schritte stehen nicht fest in der Datei');
  // Spiel früh: Haare waschen passt morgens nicht mehr, also am Abend davor
  const f = sag(stand(), 'Am Samstag Spiel um 11 Uhr').s; assert.ok(!zeiten(f, SA)['Haare waschen']); assert.equal(zeiten(f, FR)['Haare waschen'], '21:30-21:50');
});
test('Abläufe: Nichts überlappt, und nur an diesem Tag ändern geht auch', () => {
  let { s } = sag(stand(), 'Am Samstag Spiel um 14 Uhr');
  const l = eintraegeAm(SA, s).filter(x => !/Schlafen/.test(x.titel)); for (let i = 1; i < l.length; i++) assert.ok(l[i].a >= l[i - 1].e, `${l[i - 1].titel} und ${l[i].titel}`);
  const a = sag(s, 'Haare waschen am Samstag um 10').s; assert.equal(zeiten(a, SA)['Haare waschen'], '10:00-10:20');
  const b = sag(s, 'Am Samstag kein Haare waschen').s; assert.ok(!zeiten(b, SA)['Haare waschen']); assert.ok(zeiten(b, SA).Fertigmachen);
  assert.ok(belegt(b.einstellungen.ablaeufe[0]) && b.einstellungen.ablaeufe[0].schritte.length === 3, 'die Regel bleibt');
});
test('Abläufe: gelten auch für Termine aus dem Kalender und verschwinden mit der Regel', () => {
  const termine = [{ id: 't', titel: 'Hockeyspiel', datum: MI, zeit: '15:00', ende: '17:00' }], da = s => festeZeiten(MI, s).map(x => x.titel);
  assert.ok(da(stand([SPIEL], { termine })).includes('Haare waschen'));
  assert.ok(!da(stand([leererAblauf('spiel')], { termine })).includes('Haare waschen'));
  assert.ok(!da(stand([], { termine })).includes('Fertigmachen')); assert.ok(!da(stand([SPIEL])).includes('Fertigmachen'), 'ohne Spiel nichts');
  const w = festeZeiten(MI, stand([{ ...SPIEL, weg: 45 }], { termine })); assert.equal(hhmm(w.find(x => /^Anfahrt/.test(x.titel)).a), '14:15'); assert.equal(hhmm(w.find(x => x.titel === 'Fertigmachen').e), '14:15');
});
test('Abläufe: eigenes Wort geht vor, Weg kommt aus dem Ablauf', () => {
  const b = versteheAblauf('Vor dem Basketball brauche ich 10 Minuten zum Umziehen und 25 Minuten Fahrt').ablauf;
  assert.equal(b.id, 'basketball'); assert.equal(b.weg, 25);
  assert.equal(mitWeg([{ art: 'termin', titel: 'Basketball', um: 600 }], { ablaeufe: [b] })[0].anfahrt, 25);
  assert.equal(mitWeg([{ art: 'termin', titel: 'Telefontermin', um: 600 }], {})[0].anfahrt, undefined);
  assert.equal(artVon({ titel: 'Brettspiele spielen' }), ''); assert.equal(artVon({ titel: 'Turnier' }), 'spiel');
});
test('Abläufe: Ein eigener Block auf der Zeit verdeckt keinen Schritt', () => {
  const b = (id, start, ende) => ({ id, datum: MI, start, ende, titel: 'Zimmer ' + id, erledigt: null }), termine = [{ id: 't', titel: 'Spiel', datum: MI, zeit: '15:00', ende: '17:00' }];
  const s = stand([SPIEL], { termine, bloecke: [b('eins', '11:30', '12:30'), b('zwei', '14:00', '15:00')] }), l = festeZeiten(MI, s), z = n => { const x = l.find(x => x.titel === n); return `${hhmm(x.a)}-${hhmm(x.e)}`; };
  assert.equal(z('Haare waschen'), '12:30-12:50'); assert.equal(z('Fertigmachen'), '13:45-14:00');
});
