// Training aus der Gym-App: Uhrzeit im Tagesplan, „nicht ins Gym“ in beide Richtungen. Nur erfundene Daten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { uhrzeit, trainingstage, mitTraining, gymTag, abgleich, hatPlan, dauer } from '../js/gymplan.js';
import { gymplan } from './platzhalter.mjs';

const HEUTE = '2027-03-10', m = z => { const [h, n] = z.split(':'); return h * 60 + +n; }, b = (titel, a, e) => ({ titel, a: m(a), e: m(e) });
const dash = (tage = [], bloecke = []) => ({ plan: { tage, bloecke }, termine: { termine: [] }, einstellungen: {} });
const naechstes = f => { for (let i = 0; i < 7; i++) { const t = `2027-03-${10 + i}`, x = f(t); if (x) return [t, x]; } };

test('Uhrzeit: nichts überlappt, Abstand zum Essen, nicht zu spät', () => {
  const tag = [b('Schule', '8:00', '13:00'), b('Mittagessen', '13:15', '13:45'), b('Training', '18:00', '19:30'), b('Abendessen', '19:30', '20:00'), b('Abendroutine', '22:00', '22:30')];
  const z = uhrzeit(60, tag, { weg: 15 });
  assert.equal(z.e - z.a, 90);
  assert.ok(tag.every(x => z.e <= x.a || z.a >= x.e), 'überlappt');
  assert.ok(z.a + 15 - m('13:45') >= 75, 'zu dicht am Essen');
  assert.ok(z.e <= m('21:00'));
});
test('Uhrzeit: nimmt die gewohnte Zeit, wenn sie frei ist', () => assert.equal(uhrzeit(60, [], { wunsch: m('17:30') }).a, m('17:30')));
test('Uhrzeit: voller Tag gibt keine Uhrzeit statt einer schlechten', () => assert.equal(uhrzeit(60, [b('Termin', '8:00', '20:30'), b('Schlafen', '22:00', '23:59')]), null));
test('Uhrzeit: nie kurz vor dem Schlafen', () => {
  const z = uhrzeit(60, [b('Termin', '8:00', '18:00'), b('Schlafen', '21:00', '23:59')]);
  assert.ok(z && z.e <= m('20:45'), JSON.stringify(z));
});
test('Der Beispielplan der Gym-App zählt nicht als Plan', () => {
  assert.equal(hatPlan({ plan: gymplan({ beispiel: true }) }), false); assert.equal(hatPlan({}), false); assert.equal(hatPlan({ plan: { einheiten: [] } }), false);
  assert.equal(trainingstage({ plan: gymplan({ beispiel: true }) }, dash(), HEUTE)(HEUTE), null);
});
test('Training ersetzt die grobe Gym-Zeit der Vorlage', () => {
  const f = trainingstage({ plan: gymplan() }, dash(), HEUTE), [t, x] = naechstes(f), l = mitTraining(t, [b('Schule', '8:00', '13:00'), b('Gym', '16:00', '17:30')], { tagFrage: f });
  assert.deepEqual(l.map(y => y.titel), ['Schule', `${x.lauf ? 'Laufen' : 'Gym'}: ${x.name}`]);
  assert.equal(l[1].a, m('16:00'));
  const frei = trainingstage({ plan: gymplan({ tage: [{ id: t, einheit: 'frei' }] }) }, dash(), HEUTE);
  assert.deepEqual(mitTraining(t, [b('Gym', '16:00', '17:30')], { tagFrage: frei }), [], 'an freien Tagen bleibt kein Gym stehen');
});
test('Eigener Gym-Block am Tag gewinnt, das Training steht nicht doppelt', () => {
  const f = trainingstage({ plan: gymplan() }, dash(), HEUTE), [t] = naechstes(f);
  assert.deepEqual(mitTraining(t, [], { tagFrage: f, bloecke: [{ datum: t, start: '10:00', ende: '11:00', titel: 'Gym mit Test' }] }), []);
});
test('Schon trainiert: heute steht kein Training mehr da', () => {
  const g = { plan: gymplan(), stand: { letzteEinheiten: [{ datum: HEUTE, name: 'Push' }] } };
  assert.equal(trainingstage(g, dash(), HEUTE)(HEUTE), null);
});
test('Entlastungswoche ist kürzer', () => { const u = gymplan().einheiten[0].uebungen; assert.ok(dauer(u, true) < dauer(u)); });

const d = (gym, z, x = {}) => ({ id: HEUTE, gym, vorlage: [], geaendert: `2027-03-10T${z}:00Z`, ...x }), g = (einheit, z, x = {}) => ({ id: HEUTE, einheit, geaendert: `2027-03-10T${z}:00Z`, ...x });
test('„Nicht ins Gym“: das Neuere gilt, egal aus welcher App', () => {
  assert.equal(gymTag(d(false, '10:00')), 'frei');
  assert.equal(gymTag(d(false, '10:00'), g('push', '09:00')), 'frei');
  assert.equal(gymTag(d(false, '10:00'), g('push', '11:00')), null);
  assert.equal(gymTag(d(true, '12:00'), g('frei', '11:00')), 'offen');
  assert.equal(gymTag(d(undefined, '12:00'), g('frei', '11:00')), null, 'Frei aus der Gym-App bleibt frei');
  assert.equal(gymTag(d(undefined, '12:00'), g('frei', '11:00', { von: 'dashboard' })), 'offen', 'im Dashboard zurückgenommen');
});
test('Abgleich schreibt nur den einen Tag und lässt den Rest', () => {
  const p = gymplan({ tage: [{ id: '2027-03-12', einheit: 'pull', geaendert: '2027-03-09T08:00:00Z' }] }), n = abgleich(p, [d(false, '10:00')], HEUTE, '2027-03-10T10:01:00Z');
  assert.deepEqual(n.tage, [...p.tage, { id: HEUTE, einheit: 'frei', von: 'dashboard', geaendert: '2027-03-10T10:01:00Z' }]);
  assert.deepEqual(n.einheiten, p.einheiten);
  assert.equal(abgleich(n, [d(false, '10:00')], HEUTE), null, 'zweimal schreiben ist unnötig');
  assert.equal(abgleich(p, [{ ...d(false, '10:00'), id: '2027-03-09' }], HEUTE), null, 'Vergangenes bleibt');
  const z = abgleich(n, [d(undefined, '10:05')], HEUTE);
  assert.deepEqual(z.tage, p.tage); assert.equal(z.geloescht[0].liste, 'tage');
});
test('„Doch ins Gym“ ohne geplante Einheit bleibt im Plan', () => {
  const nie = Object.assign(() => null, { frei: () => false }), l = [b('Gym', '16:00', '17:00')];
  assert.deepEqual(mitTraining(HEUTE, l, { tagFrage: nie, eigen: { gym: true } }), l);
  assert.deepEqual(mitTraining(HEUTE, l, { tagFrage: Object.assign(() => null, { frei: () => true }), eigen: { gym: true } }), []);
});
