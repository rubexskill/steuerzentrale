// Erfundene Platzhalter für Tests und die öffentlichen Screenshots. Hier nie echte Daten eintragen.
export const HEUTE = '2027-03-10', MORGEN = '2027-03-11', ZEIT = '2027-03-10T11:50:00+01:00';
const b = (id, datum, start, ende, titel, farbe, mehr) => ({ id, datum, start, ende, titel, farbe, ...mehr });
const lern = (id, datum, start, ende, titel, thema, mehr) => ({ id, datum, start, ende, titel, art: 'lernen', klausur: 'k1', schritte: [{ thema, aufgabe: 'Beispielaufgabe A lösen', minuten: 20 }, { thema, aufgabe: 'Ohne Heft erklären', minuten: 40 }], ...mehr });
const frueh = '2027-03-10T10:30:00+01:00';
export const daten = () => structuredClone({
  plan: { bloecke: [
    b('b1', HEUTE, '10:00', '10:45', 'Block Eins', 'gelb'),
    b('b2', HEUTE, '11:00', '13:00', 'Block Zwei mit einem sehr langen Titel', 'blau', { schritte: [{ titel: 'Erster Beispielschritt', minuten: 10, hinweis: 'hier steht ein Hinweis' }, { titel: 'Zweiter Beispielschritt', minuten: 20 }], kleiner: ['Kleiner Ersatz'] }),
    b('b3', HEUTE, '13:00', '13:45', 'Block Drei', 'lila'), b('b4', HEUTE, '14:00', '15:30', 'Block Vier', 'gruen'),
    b('b5', HEUTE, '17:30', '19:00', 'Block Fünf', 'orange'), b('b6', HEUTE, '20:00', '22:00', 'Block Sechs', 'frei'),
    b('m1', MORGEN, '10:30', '11:15', 'Block A', 'gelb'), b('m2', MORGEN, '11:30', '12:30', 'Block B', 'hellblau'), b('m3', MORGEN, '17:00', '18:00', 'Block C', 'indigo'),
    // Lernplan für Fach C: einer geschafft, zwei offen
    lern('l0', '2027-03-09', '15:00', '16:00', 'Fach C: Thema Eins', 'Thema Eins', { erledigt: '2027-03-09T16:00:00+01:00' }),
    lern('l1', MORGEN, '14:00', '15:00', 'Fach C: Thema Zwei', 'Thema Zwei'), lern('l2', '2027-03-16', '16:00', '17:00', 'Fach C: Wiederholen', 'Thema Eins')] },
  termine: { termine: [['10:00', 'gelb'], ['11:30', 'blau'], ['14:00', 'gruen'], ['17:30', 'orange'], ['19:00', 'grau']].map(([zeit, farbe], i) => ({ id: 't' + i, datum: HEUTE, zeit, titel: `Testtermin ${i + 1}`, farbe })) },
  todos: { todos: [{ id: 'd0', titel: 'Aufgabe erledigt', wann: 'heute', erledigt: frueh }, ...[1, 2, 3].map(i => ({ id: 'd' + i, titel: `Beispielaufgabe ${i}`, wann: 'heute' })), ...[1, 2, 3, 4].map(i => ({ id: 'i' + i, titel: `Später ${i}`, wann: 'irgendwann' }))] },
  inbox: { eintraege: [['Eine Beispielidee', 'idee'], ['Testtermin um 14 Uhr', 'termin'], ['Noch etwas testen', 'todo']].map(([text, art], i) => ({ id: 'e' + i, text, art, status: 'neu', erstellt: `2027-03-10T0${9 - i}:00:00Z` })) },
  gewohnheiten: { gewohnheiten: [
    { id: 'duolingo', name: 'Duolingo', farbe: 'gruen', ziel: '', erledigt: ['2027-03-08', '2027-03-09', HEUTE] },
    { id: 'klavier', name: 'Klavier', farbe: 'lila', ziel: '15 Min', erledigt: ['2027-03-08'] }, { id: 'lesen', name: 'Lesen', farbe: 'hellblau', ziel: '10 Seiten', erledigt: ['2027-03-09'] }] },
  schule: { lehrer: { link: 'https://example.com/lehrer' }, hausaufgaben: [{ id: 'h1', fach: 'Fach A', aufgabe: 'Beispiel S. 1', bis: '2027-03-12' }, { id: 'h2', fach: 'Fach B', aufgabe: 'Beispiel 2', bis: '2027-03-15' }], klausuren: [{ id: 'k1', fach: 'Fach C', datum: '2027-03-17', zeit: '09:40', art: 'klausur', lernplan: true, lernstand: 10, themen: ['Thema Eins', 'Thema Zwei', 'Thema Drei'], material: [{ titel: 'Lernzettel', link: 'https://example.com/zettel' }, 'Heft S. 4–9'] }, { id: 'k2', fach: 'Fach D mit Namen', datum: '2027-03-29', art: 'test' }] },
  gym: { werte: { datum: HEUTE, erholung: 50, schlaf: 75, schlafText: '7 h 30 min', belastung: 5, energie: 1500, energieZiel: 3000, belastungZiel: [4, 6.5] }, trainings: [{ id: 'g1', datum: '2027-03-09', art: 'Push' }, { id: 'g2', datum: HEUTE, art: 'Hockey' }] },
  status: { laeuft: true, titel: 'Projekt Eins', link: 'https://example.com/auftrag', geaendert: frueh },
  limits: { sitzung: { prozent: 30, zurueck: '2027-03-10T15:20:00+01:00', geaendert: frueh }, woche: { prozent: 60, zurueck: '2027-03-14T15:00:00+01:00', hinweis: 'Beispiel', geaendert: frueh } },
  projekte: { projekte: ['Eins', 'Zwei', 'Drei', 'Vier', 'Fünf'].map((n, i) => ({ id: 'p' + i, name: 'Projekt ' + n, naechster: `Nächster Schritt von Projekt ${n}`, farbe: ['blau', 'lila', 'orange', 'gruen', 'hellblau'][i], link: 'https://example.com', zuletzt: `2027-03-0${9 - i}T10:00:00Z` })) },
  einstellungen: { profil: { name: 'Test' }, ort: { name: 'Teststadt', lat: 50, lon: 10 }, ferien: [], vorlagen: {
    ferien: { bloecke: [{ start: '09:00', ende: '09:45', titel: 'Beispiel Frühstück' }] },
    schultag: { bloecke: [{ start: '08:00', ende: '09:30', titel: 'Beispiel Schule' }, { start: '15:45', ende: '16:30', titel: 'Beispiel Essen' }, { start: '19:15', ende: '20:00', titel: 'Beispiel Training', tage: ['Mi'] }] } } },
});
/** Erfundene Notizen fürs Netz */
export const notizen = () => {
  const mitte = ['start', 'planung', 'wissen', 'projekte', 'ideen'], aus = {};
  for (const m of mitte) aus[m + '.md'] = `# ${m}\n\n**Beispiel** mit Liste:\n\n- eins\n- [[${mitte.find(x => x !== m)}|Verweis]]\n\n` + mitte.filter(x => x !== m).map(x => `[[${x}]]`).join(' ');
  for (let i = 0; i < 34; i++) aus[`notizen/notiz-${i}.md`] = `# Notiz ${i}\n\nGehört zu [[${mitte[i % 5]}]].` + (i % 4 ? '' : ` Siehe [[notiz-${(i * 7) % 34}]].`);
  // je Bereich ein paar, damit alle Regionen im Gehirn besetzt sind
  for (const [pfad, zu] of [['schule.md', 'planung'], ['gym-ideen.md', 'ideen'], ['ferien-plan.md', 'planung'], ['projekte/beispiel-app.md', 'projekte'], ['projekte/zweite-app.md', 'projekte'], ['auftraege/beispiel.md', 'projekte'], ['prompts.md', 'ideen'], ['regeln.md', 'start'], ...Array.from({ length: 8 }, (_, i) => [`archiv/alt-${i}.md`, 'wissen'])]) aus[pfad] = `# ${pfad}\n\nGehört zu [[${zu}]].`;
  return aus;
};
export const COMMITS = [['Dashboard-Sync: todos', '2027-03-10T10:00:00Z'], ['Beispielnotiz ergänzt', '2027-03-10T08:00:00Z', ['projekte/beispiel-app.md']], ['Zweite Beispieländerung', '2027-03-09T08:00:00Z', ['schule.md', 'gym-ideen.md']], ['Dritte', '2027-03-08T08:00:00Z', ['ferien-plan.md']]];
