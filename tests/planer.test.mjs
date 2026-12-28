// Der Tagesplaner an einem erfundenen Tagesablauf: Was bleibt, was rutscht, was fällt weg – und kommt alles wieder zurück?
import test from 'node:test';
import assert from 'node:assert/strict';
import { versteh } from '../js/planbefehl.js';
import { plane, kontext, eintraegeAm, pruefe } from '../js/planer.js';
import { SAETZE } from './planbefehl.test.mjs';

const MI = '2027-03-10', DO = '2027-03-11', FR = '2027-03-12', SA = '2027-03-13';
const v = (start, ende, titel, tage) => ({ start, ende, titel, ...(tage && { tage }) });
const VORLAGEN = {
  ferien: { bloecke: [v('08:00', '08:30', 'Aufstehen'), v('08:30', '09:00', 'Frühstück'), v('09:30', '11:00', 'Gym'), v('11:30', '13:00', 'Coden'), v('13:00', '13:45', 'Mittagessen'), v('14:00', '14:45', 'Klavier üben'), v('16:00', '18:00', 'Lesen'), v('18:30', '19:00', 'Abendessen'), v('19:30', '21:00', 'Film'), v('21:30', '22:00', 'Abendroutine'), v('22:00', '22:30', 'Schlafen')] },
  schultag: { bloecke: [v('06:30', '07:00', 'Aufstehen'), v('07:20', '07:45', 'Schulweg'), v('08:00', '13:00', 'Schule'), v('13:30', '14:00', 'Mittagessen'), v('15:00', '16:00', 'Lernen'), v('17:00', '18:30', 'Hockeytraining', ['Fr']), v('19:00', '19:30', 'Abendessen'), v('21:30', '22:00', 'Schlafen')] },
};
const stand = (h = 7) => ({
  heute: MI, jetzt: h * 60, tage: [], aufgaben: [], termine: [], klausuren: [{ id: 'k', fach: 'Mathe', datum: '2027-03-22' }],
  einstellungen: { ferien: [{ name: 'Ferien', von: '2027-03-08', bis: DO }], vorlagen: VORLAGEN },
  bloecke: [{ id: 'l1', datum: MI, start: '15:00', ende: '15:45', titel: 'Mathe: Brüche', art: 'lernen', klausur: 'k', erledigt: null }, { id: 'e1', datum: MI, start: '14:45', ende: '15:00', titel: 'Kurz lüften', erledigt: null }],
});
const wende = (s, r) => {
  const u = (l, neu, weg) => [...l.filter(x => !weg.includes(x.id) && !neu.some(n => n.id === x.id)), ...neu], a = r.aenderung ?? r;
  return { ...s, bloecke: u(s.bloecke, a.bloecke, a.bloeckeWeg), termine: u(s.termine, a.termine, a.termineWeg), tage: u(s.tage, a.tage, a.tageWeg) };
};
const sag = (s, text) => { const { befehle } = versteh(text, kontext(s)); assert.ok(befehle.length, `nicht verstanden: ${text}`); const r = plane(s, befehle); return { r, s: wende(s, r) }; };
const hhmm = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const zeiten = (s, t = MI) => Object.fromEntries(eintraegeAm(t, s).map(x => [x.titel, `${hhmm(x.a)}-${hhmm(x.e)}`]));
const kern = s => JSON.stringify(eintraegeAm(MI, s).map(x => [x.titel, x.a, x.e]));

test('Länger schlafen: Folgendes rutscht, Festes und Abend bleiben', () => {
  const { s } = sag(stand(), 'Ich will bis 10 schlafen'), z = zeiten(s);
  assert.equal(z.Aufstehen, '10:00-10:30');
  assert.equal(z['Frühstück'], '10:30-11:00');
  assert.equal(z.Gym, '11:00-12:30');
  assert.equal(z.Mittagessen, '13:00-13:45');
  assert.equal(z.Abendroutine, '21:30-22:00');
});
test('Doch früher aufstehen holt zurück, was weggefallen war', () => {
  let { s } = sag(stand(), 'heute bis 12 schlafen');
  assert.ok(!zeiten(s)['Frühstück']);
  ({ s } = sag(s, 'ich will heute doch schon um 9 aufstehen'));
  assert.equal(zeiten(s)['Frühstück'], '9:30-10:00');
});
test('Schultag: Aufstehen höchstens so spät, dass der Schulweg klappt', () => {
  const { r, s } = sag(stand(), 'Freitag bis 10 schlafen');
  assert.ok(+zeiten(s, FR).Aufstehen.split(/[:-]/)[0] < 7);
  assert.match(r.hinweise.join(), /Schulweg/);
  assert.equal(zeiten(s, FR).Schule, '8:00-13:00');
});
test('Gym: raus, wieder rein, auf eine Uhrzeit, auf morgen', () => {
  let { s } = sag(stand(), 'Heute nicht ins Gym');
  assert.ok(!zeiten(s).Gym); assert.equal(s.tage[0].gym, false);
  ({ s } = sag(s, 'Heute doch ins Gym'));
  assert.equal(zeiten(s).Gym, '9:30-11:00'); assert.equal(s.tage[0].gym, true);
  assert.equal(zeiten(sag(s, 'Gym heute um 17 Uhr').s).Gym, '17:00-18:30');
  const m = sag(stand(), 'Gym auf Freitag verschieben').s;
  assert.ok(!zeiten(m).Gym); assert.ok(zeiten(m, FR).Gym);
  // Um 14:30 „Gym um 18 Uhr“, obwohl es um 9:30 im Plan stand
  assert.equal(zeiten(sag(stand(14.5), 'heute gym um 18 uhr').s).Gym, '18:00-19:30');
});
test('Spiel: Termin, Anfahrt, Heimweg, kein Gym; Absage räumt alles weg', () => {
  let { s } = sag(stand(), 'Am Samstag habe ich ein Spiel um 14 Uhr');
  const z = zeiten(s, SA);
  assert.equal(s.termine[0].zeit, '14:00');
  assert.equal(z['Anfahrt & Aufwärmen'], '13:00-14:00'); assert.equal(z.Heimweg, '16:00-16:30');
  assert.ok(!z.Gym); assert.ok(z.Mittagessen.split('-')[1] <= '13:00');
  // Im Kalender verschoben: Anfahrt zieht mit
  const um = { ...s, termine: s.termine.map(t => ({ ...t, zeit: '16:00', ende: '18:00' })) };
  assert.equal(zeiten(wende(um, pruefe(um)), SA)['Anfahrt & Aufwärmen'], '15:00-16:00');
  const ohne = { ...s, termine: [] }, nach = wende(ohne, pruefe(ohne));
  assert.deepEqual(zeiten(nach, SA), zeiten(stand(), SA));
  assert.equal(pruefe(nach), null);
  ({ s } = sag(s, 'das spiel am samstag fällt aus'));
  assert.equal(s.termine.length, 0); assert.deepEqual(zeiten(s, SA), zeiten(stand(), SA));
});
test('Krank: nur Ruhe bleibt, und der Grund steht nirgends in den Daten', () => {
  const { s } = sag(stand(), 'Ich bin krank'), z = zeiten(s);
  assert.deepEqual(['Gym', 'Coden', 'Mathe: Brüche'].filter(n => z[n]), []);
  assert.ok(z.Mittagessen);
  assert.equal(s.bloecke.find(b => b.id === 'l1').datum > MI, true, 'Lernblock zieht um');
  assert.doesNotMatch(JSON.stringify(s), /krank|fieber/i);
  assert.equal(s.tage[0].grund, 'Ruhetag');
});
test('Krank am Schultag: keine Schule, kein Training', () => {
  const z = zeiten(sag(stand(), 'Freitag bin ich krank').s, FR);
  assert.ok(!z.Schule && !z.Hockeytraining && !z.Schulweg);
});
test('Lernen auf morgen, unterwegs, alles später, früher ins Bett', () => {
  assert.equal(sag(stand(), 'Lernen auf morgen').s.bloecke.find(b => b.id === 'l1').datum, DO);
  const w = zeiten(sag(stand(12), 'Ich komme erst um 17 Uhr heim').s);
  assert.equal(w.Unterwegs, '12:00-17:00'); assert.ok(w['Mathe: Brüche'] >= '17:00');
  assert.equal(zeiten(sag(stand(), 'Alles eine Stunde später').s).Gym, '10:30-12:00');
  const b = zeiten(sag(stand(), 'Heute um 21 Uhr ins Bett').s);
  assert.equal(b.Abendroutine, '20:30-21:00'); assert.equal(b.Schlafen, '21:00-21:30');
});
test('Alle Sätze: nichts überlappt, nichts Ungültiges, und „wieder normal“ stellt den Tag wieder her', () => {
  for (const h of [7, 11, 15, 21]) for (const [text] of SAETZE) {
    const s0 = stand(h), { befehle } = versteh(text, kontext(s0));
    if (!befehle.length) continue;
    const r = plane(s0, befehle), s1 = wende(s0, r), wo = `${h} Uhr: ${text}`;
    assert.equal(JSON.stringify(s0), JSON.stringify(stand(h)), wo + ' (Eingabe verändert)');
    for (const d of s1.tage) for (const x of d.vorlage) { assert.match(x.start, /^([01]\d|2[0-3]):[0-5]\d$/, wo); assert.match(x.ende, /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/, wo); assert.ok(x.ende > x.start, wo + JSON.stringify(x)); }
    for (const b of s1.bloecke) { assert.ok(b.ende > b.start && /^\d\d:\d\d$/.test(b.start) && b.id, wo); assert.ok(b.datum >= MI, wo); }
    for (const t of r.tage) {
      const l = t.nachher.filter(x => !x.fest && !(t.tag === MI && x.a < h * 60)), alle = t.nachher;
      for (const x of l) for (const y of alle) if (x !== y && x.a < y.e && y.a < x.e && !(t.tag === MI && y.a < h * 60)) assert.fail(`${wo} (${t.tag}): ${x.titel} ${hhmm(x.a)}-${hhmm(x.e)} liegt auf ${y.titel} ${hhmm(y.a)}-${hhmm(y.e)}`);
      // Vergangenes wird nicht verschoben (außer beim Verschlafen oder wenn es genau darum ging)
    }
    // Zurück auf Anfang (Termine und neue Blöcke bleiben, die hat er ja gewollt)
    if (befehle.every(b => !['termin', 'neu', 'zurueck', 'um', 'laenge'].includes(b.art))) {
      let s2 = s1;
      for (const d of [...s1.tage]) s2 = wende(s2, plane(s2, [{ art: 'zurueck', tag: d.id }]));
      assert.equal(kern(s2), kern(s0), wo + ' (nicht wiederhergestellt)');
      assert.equal(s2.tage.length, 0, wo);
    }
  }
});
test('Abends länger: Abendroutine und Schlafen rutschen dahinter', () => {
  const { r, s } = sag(stand(9), 'heute um 21 uhr 30 eine stunde telefonieren'), z = zeiten(s);
  assert.equal(z.Telefonieren, '21:30-22:30'); assert.equal(z.Schlafen, '23:00-23:30');
  assert.ok(!r.tage[0].weg.some(x => /schlafen/i.test(x.titel)));
  const p = sag(stand(9), 'heute party um 20 uhr'); assert.equal(zeiten(p.s).Schlafen, '23:15-23:45', 'auch nach dem Heimweg');
  assert.ok(!sag(stand(9), 'heute bis 1 uhr wach bleiben').r.tage[0].weg.some(x => /schlafen/i.test(x.titel)), '„Schlafen fällt weg“ steht nie da');
});
test('Früh am Morgen mit Uhrzeit: Aufstehen kommt davor', () => {
  const z = zeiten(sag(stand(9), 'morgen um halb 6 joggen').s, DO);
  assert.equal(z.Joggen, '5:30-6:30'); assert.equal(z.Aufstehen, '4:45-5:15');
});
test('Von Claude geschriebener Tag: weitere Befehle bauen darauf auf', () => {
  const s = { ...stand(9), tage: [{ id: DO, befehle: [], vorlage: [v('10:00', '10:30', 'Aufstehen'), v('11:00', '12:30', 'Gym'), v('14:00', '15:00', 'Zeichnen'), v('22:00', '22:30', 'Schlafen')], bloecke: [], weg: [] }] };
  assert.equal(zeiten(s, DO).Zeichnen, '14:00-15:00');
  const { s: s1 } = sag(s, 'morgen nicht ins gym'), z = zeiten(s1, DO);
  assert.equal(z.Zeichnen, '14:00-15:00'); assert.equal(z.Gym, undefined);
  const { s: s2 } = sag(s1, 'morgen doch ins gym'); assert.equal(zeiten(s2, DO).Gym, '11:00-12:30'); assert.equal(zeiten(s2, DO).Zeichnen, '14:00-15:00');
  assert.equal(zeiten(sag(s2, 'morgen wieder normal').s, DO).Zeichnen, undefined);
});
test('Vergangenes bleibt stehen', () => {
  const z = zeiten(sag(stand(15), 'Alles eine Stunde später').s);
  assert.equal(z.Coden, '11:30-13:00'); assert.equal(z.Mittagessen, '13:00-13:45');
});
