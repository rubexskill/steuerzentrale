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

/** Volle Kacheln: viele Einträge, lange Titel, überlappende Blöcke. Alles erfunden. */
export const stress = () => { const v = daten(), L = ['Kurz', 'Eine mittellange Beispielaufgabe', 'Ein wirklich sehr langer Titel, der ganz sicher in keine einzige Zeile einer Kachel passt', 'Donaudampfschifffahrtsgesellschaftskapitän anrufen'];
  const F = ['blau','lila','orange','gruen','hellblau','gelb','rot','indigo'];
  v.gewohnheiten.gewohnheiten = ['Duolingo','Klavier','Lesen','Dehnen','Wasser trinken','Zimmer aufräumen','Spanische Vokabeln wiederholen','Schach','Kalt duschen','Meditieren','Tagebuch','Früh schlafen'].map((name, i) => ({ id: 'g' + i, name, farbe: F[i % 8], ziel: ['', '15 Min', '10 Seiten'][i % 3], erledigt: i % 2 ? ['2027-03-08', '2027-03-09'] : ['2027-03-08', '2027-03-09', HEUTE] }));
  v.todos.todos = Array.from({ length: 15 }, (_, i) => ({ id: 'd' + i, titel: L[i % 4] + ' ' + (i + 1), wann: 'heute', ...(i > 11 && { erledigt: '2027-03-10T10:30:00+01:00' }) })).concat(Array.from({ length: 15 }, (_, i) => ({ id: 'i' + i, titel: L[i % 4] + ' ' + i, wann: 'irgendwann' })));
  v.termine.termine = ['', '08:15', '09:30', '11:30', '12:15', '13:00', '14:00', '15:30', '17:30', '19:00'].map((zeit, i) => ({ id: 't' + i, datum: HEUTE, zeit, ...(i === 6 && { ende: '16:00' }), titel: L[(i + 1) % 4], farbe: F[i % 8] })).concat(Array.from({ length: 6 }, (_, i) => ({ id: 'tm' + i, datum: MORGEN, zeit: `1${i}:00`, titel: L[i % 4], farbe: F[i] })));
  v.inbox.eintraege = Array.from({ length: 25 }, (_, i) => ({ id: 'e' + i, text: L[(i + 2) % 4], art: ['idee', 'termin', 'todo', 'hausaufgabe', 'notiz'][i % 5], status: i > 20 ? 'fertig' : 'neu', erstellt: new Date(Date.parse('2027-03-10T09:00:00Z') - i * 36e5).toISOString() }));
  v.projekte.projekte = Array.from({ length: 12 }, (_, i) => ({ id: 'p' + i, name: ['App', 'Ein Projekt mit sehr langem Namen Nummer', 'Webseite'][i % 3] + ' ' + (i + 1), naechster: L[(i + 1) % 4], farbe: F[i % 8], link: 'https://example.com', app: i % 2 ? 'https://example.com/a' : '', zuletzt: new Date(Date.parse('2027-03-09T10:00:00Z') - i * 9e7).toISOString() }));
  v.schule.hausaufgaben = Array.from({ length: 10 }, (_, i) => ({ id: 'h' + i, fach: ['Mathe', 'Politik und Wirtschaft', 'Englisch'][i % 3], aufgabe: L[i % 4], bis: `2027-03-1${i % 6 + 1}` }));
  v.schule.klausuren = v.schule.klausuren.concat(['Mathe', 'Politik und Wirtschaft', 'Physik', 'Darstellendes Spiel'].map((fach, i) => ({ id: 'kk' + i, fach, datum: `2027-04-0${i + 1}`, art: 'klausur' })));
  let k = 0; const bl = (d, a, e, titel) => ({ id: 'x' + k++, datum: d, start: a, ende: e, titel, farbe: F[k % 8] });
  v.plan.bloecke = [bl(HEUTE,'08:00','08:15','Frühstück'), bl(HEUTE,'08:15','08:30','Handgriff Eins'), bl(HEUTE,'08:30','08:45','Tasche packen'), bl(HEUTE,'09:30','10:00',L[1]), bl(HEUTE,'10:00','11:00',L[2]), bl(HEUTE,'10:30','11:30',L[3]), bl(HEUTE,'11:30','12:30',L[2]), bl(HEUTE,'13:00','13:20','Pause'), bl(HEUTE,'13:20','13:40','Vokabeln'), bl(HEUTE,'13:40','14:00','Müll rausbringen'), bl(HEUTE,'14:00','15:00','Mathe'), bl(HEUTE,'14:30','15:30','Physik'), bl(HEUTE,'16:00','18:00',L[2]), bl(HEUTE,'18:00','18:15','Anruf'), bl(HEUTE,'20:00','22:45','Film'),
    ...Array.from({ length: 12 }, (_, i) => bl(MORGEN, `${String(8 + i).padStart(2, 0)}:00`, `${String(8 + i).padStart(2, 0)}:${i % 2 ? 15 : 45}`, L[i % 4])), ...v.plan.bloecke.filter(x => x.klausur && x.datum !== MORGEN)];
  v.status.titel = 'Ein Projekt mit sehr langem Namen'; v.einstellungen.vorlagen.schultag.bloecke.push({ start: '22:00', ende: '22:30', titel: 'Beispiel Abendroutine mit Aufräumen' });
  return v; };

/** Erfundener Plan aus der Gym-App (zentrale/gym-daten/) */
export const gymplan = (extra = {}) => {
  const x = (uebung, saetze, wdh, pause) => ({ id: uebung, uebung, saetze, wdh, pause });
  return { beispiel: false, einheiten: [
    { id: 'push', name: 'Push', uebungen: [x('bankdruecken', 3, [6, 8], 150), x('schulterdruecken', 3, [8, 10], 120), x('seitheben', 3, [12, 15], 60)] },
    { id: 'beine', name: 'Beine', uebungen: [x('box_jumps', 4, [4, 5], 120), x('kniebeugen', 3, [6, 8], 180), x('rum_kreuzheben', 3, [8, 10], 120)] },
    { id: 'pull', name: 'Pull', uebungen: [x('klimmzuege', 3, [5, 8], 150), x('rudern', 3, [8, 10], 120)] },
    { id: 'dauerlauf', name: 'Dauerlauf', uebungen: [x('laufen', 1, [1500, 2400], 0)] },
  ], tage: [], spiele: [], entlastungen: [], regeln: { proWoche: 3 }, ...extra };
};
export const gymstand = (extra = {}) => ({ wochenInFolge: 3, einheitenDieseWoche: 1, letzteEinheiten: [], uebungen: [{ uebung: 'Bankdrücken', trendProzent: 4.2 }, { uebung: 'Kniebeugen', trendProzent: -1 }], ...extra });
export const gymziele = () => ({ prioritaeten: [{ id: 'a', name: 'Beispielziel A' }, { id: 'b', name: 'Sprungkraft' }], ziele: [{ id: 'z', titel: 'Sprungkraft', start: 41, ziel: 50, einheit: 'cm', bis: '2027-05-31' }] });
/** Ein Schultag mit Routinen, Schule, Weg, Puffer, Hockey, Ablauf vor dem Hockey, Termin mit Notiz, eigenem Block und Lernblock. Alles erfunden. */
export const routinen = () => {
  const d = daten(), v = (start, ende, titel, schritte) => ({ start, ende, titel, ...(schritte && { schritte: schritte.map(([titel, minuten]) => ({ titel, minuten })) }) });
  d.einstellungen.vorlagen.schultag.bloecke = [v('06:30', '07:15', 'Morgenroutine', [['Handgriff Eins', 3], ['Handgriff Zwei', 2], ['Handgriff Drei', 4]]), v('07:15', '07:35', 'Schulweg'), v('07:45', '09:30', 'Schule'), v('15:40', '15:55', 'Puffer'),
    v('17:00', '18:15', 'Hockeytraining'), v('21:30', '22:00', 'Bettfertig', [['Handgriff Vier', 5], ['Handgriff Eins', 3]]), v('22:00', '22:50', 'Schlafen')];
  d.einstellungen.ablaeufe = [{ id: 'hockey', name: 'Hockeytraining', weg: 15, schritte: [{ id: 's1', titel: 'Sporttasche packen', dauer: 10, lage: 'vor' }] }];
  d.plan.bloecke = d.plan.bloecke.filter(b => !['b5', 'b6'].includes(b.id)); d.termine.termine = [{ id: 'arzt', datum: HEUTE, zeit: '19:30', ende: '20:15', titel: 'Testtermin am Abend', farbe: 'orange', notiz: 'Beispielnotiz' }, { id: 'tm', datum: MORGEN, zeit: '19:30', titel: 'Testtermin morgen', farbe: 'blau' }];
  return d;
};
