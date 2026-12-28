// Der Sprach-Planer an echten Sätzen, auch mit Hörfehlern der Spracherkennung. Der Tagesablauf hier ist erfunden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { versteh } from '../js/planbefehl.js';
import { mitWeg } from '../js/ablaeufe.js';

const MI = '2027-03-10', DO = '2027-03-11', FR = '2027-03-12', SA = '2027-03-13', SO = '2027-03-14', MO = '2027-03-15';   // heute ist Mittwoch
const PLAN = ['Aufstehen', 'Frühstück', 'Gym', 'Coden', 'Mittagessen', 'Mathe: Brüche', 'Klavier üben', 'Film oder Lesen', 'Abendessen', 'Abendroutine', 'Schlafen'];
const k = (jetzt = 9, namen = PLAN) => ({ heute: MI, jetzt: jetzt * 60, namen: () => namen, aufstehen: () => 8 * 60, hausaufgabe: t => /\b(?:S\.|Seite|Nr\.?|Nummer) ?\d/i.test(t) });
const U = (h, m = 0) => h * 60 + m;

/** [Satz, erwartete Befehle, Uhrzeit jetzt] – geprüft werden nur die genannten Felder */
export const SAETZE = [
  // ── Aufstehen, ausschlafen
  ['Ich will länger schlafen', [{ art: 'aufstehen', tag: DO, plus: 60 }], 21],
  ['ich will morgen länger schlafen', [{ art: 'aufstehen', tag: DO, plus: 60 }]],
  ['Ich will länger schlafen', [{ art: 'aufstehen', tag: MI, plus: 60 }], 7],
  ['bis 10 schlafen', [{ art: 'aufstehen', tag: DO, um: U(10) }], 22],
  ['Ich will bis 10 schlafen', [{ art: 'aufstehen', tag: DO, um: U(10) }], 22],
  ['ich schlaf bis zehn', [{ art: 'aufstehen', tag: DO, um: U(10) }], 22],
  ['ich möchte morgen bis 10 Uhr schlafen', [{ art: 'aufstehen', tag: DO, um: U(10) }]],
  ['morgen bis halb zehn schlafen bitte', [{ art: 'aufstehen', tag: DO, um: U(9, 30) }]],
  ['lass mich morgen bis viertel nach neun schlafen', [{ art: 'aufstehen', tag: DO, um: U(9, 15) }]],
  ['Morgen will ich ausschlafen', [{ art: 'aufstehen', tag: DO, plus: 60 }]],
  ['am Samstag ausschlafen', [{ art: 'aufstehen', tag: SA, plus: 60 }]],
  ['Samstag schlaf ich bis 11', [{ art: 'aufstehen', tag: SA, um: U(11) }]],
  ['ich will ne Stunde länger pennen', [{ art: 'aufstehen', tag: DO, plus: 60 }], 22],
  ['Morgen zwei Stunden länger schlafen', [{ art: 'aufstehen', tag: DO, plus: 120 }]],
  ['morgen ne halbe Stunde länger schlafen', [{ art: 'aufstehen', tag: DO, plus: 30 }]],
  ['morgen anderthalb Stunden länger schlafen', [{ art: 'aufstehen', tag: DO, plus: 90 }]],
  ['Ich stehe morgen erst um 9 auf', [{ art: 'aufstehen', tag: DO, um: U(9) }]],
  ['Morgen um 7 aufstehen', [{ art: 'aufstehen', tag: DO, um: U(7) }]],
  ['Morgen um sieben Uhr dreißig aufstehen', [{ art: 'aufstehen', tag: DO, um: U(7, 30) }]],
  ['Stell den Wecker auf 6:30', [{ art: 'aufstehen', tag: DO, um: U(6, 30) }], 20],
  ['morgen eine Stunde früher aufstehen', [{ art: 'aufstehen', tag: DO, plus: -60 }]],
  ['ich will morgen früher aufstehen', [{ art: 'aufstehen', tag: DO, plus: -30 }]],
  ['heut bis 10 schlafn', [{ art: 'aufstehen', tag: MI, um: U(10) }], 7],
  ['Ich bin gerade erst aufgestanden', [{ art: 'aufstehen', tag: MI, um: U(10, 30) }], 10.5],
  ['ich hab verschlafen', [{ art: 'schieb', tag: MI, verschlafen: true }], 10],
  ['ich will morgen nicht so früh aufstehen', [{ art: 'aufstehen', tag: DO, plus: 60 }]],
  ['morgen später aufstehen', [{ art: 'aufstehen', tag: DO, plus: 60 }]],
  // ── Bett
  ['Früher ins Bett', [{ art: 'bett', tag: MI, plus: -60 }]],
  ['ich will heute früher ins Bett', [{ art: 'bett', tag: MI, plus: -60 }]],
  ['Heute um 10 ins Bett', [{ art: 'bett', tag: MI, um: U(22) }]],
  ['heute um halb elf ins bett gehen', [{ art: 'bett', tag: MI, um: U(22, 30) }]],
  ['ich geh heute um 21:30 schlafen', [{ art: 'bett', tag: MI, um: U(21, 30) }]],
  ['heute eine halbe Stunde später ins Bett', [{ art: 'bett', tag: MI, plus: 30 }]],
  ['ich will heute nicht so spät ins Bett', [{ art: 'bett', tag: MI, plus: -60 }]],
  ['Heute bleib ich länger wach', [{ art: 'bett', tag: MI, plus: 60 }]],
  ['Samstag bis 1 Uhr wach bleiben', [{ art: 'bett', tag: SA, um: U(25) }]],
  ['heute früh schlafen gehen', [{ art: 'bett', tag: MI, plus: -60 }]],
  // ── Gym
  ['Heute nicht ins Gym', [{ art: 'gym', tag: MI, an: false }]],
  ['Heute doch ins Gym', [{ art: 'gym', tag: MI, an: true }]],
  ['heute doch nicht ins gym', [{ art: 'gym', tag: MI, an: false }]],
  ['kein Gym heute', [{ art: 'gym', tag: MI, an: false }]],
  ['Heute kein Jim', [{ art: 'gym', tag: MI, an: false }]],
  ['heute nicht ins Jim', [{ art: 'gym', tag: MI, an: false }]],
  ['heute nicht in den Dschim', [{ art: 'gym', tag: MI, an: false }]],
  ['Ich gehe heute nicht ins Fitnessstudio', [{ art: 'gym', tag: MI, an: false }]],
  ['heute doch ins GM', [{ art: 'gym', tag: MI, an: true }]],
  ['Gym fällt heute aus', [{ art: 'gym', tag: MI, an: false }]],
  ['Gym heute ausfallen lassen', [{ art: 'gym', tag: MI, an: false }]],
  ['Ich lass heute das Gym ausfallen', [{ art: 'gym', tag: MI, an: false }]],
  ['streich das Gym für heute', [{ art: 'gym', tag: MI, an: false }]],
  ['ich hab heute keine Lust auf Gym', [{ art: 'gym', tag: MI, an: false }]],
  ['Ich schaffe es heute nicht ins Gym', [{ art: 'gym', tag: MI, an: false }]],
  ['ich will heute um 17 Uhr ins Gym', [{ art: 'gym', tag: MI, an: true, um: U(17) }]],
  ['Gym heute um 5', [{ art: 'gym', tag: MI, an: true, um: U(17) }]],
  ['heute abend um 7 ins gym', [{ art: 'gym', tag: MI, an: true, um: U(19) }]],
  ['morgen früh ins Gym', [{ art: 'gym', tag: DO, an: true }]],
  ['Morgen vor der Schule um 6 ins Gym', [{ art: 'gym', tag: DO, an: true, um: U(6) }]],
  ['Gym auf morgen verschieben', [{ art: 'gym', tag: MI, an: false }, { art: 'gym', tag: DO, an: true }]],
  ['verschieb Gym auf Freitag um 16 Uhr', [{ art: 'gym', tag: MI, an: false }, { art: 'gym', tag: FR, an: true, um: U(16) }]],
  ['heute kein Gym, sondern morgen', [{ art: 'gym', tag: MI, an: false }, { art: 'gym', tag: DO, an: true }]],
  ['ich geh nicht heute ins Gym sondern morgen', [{ art: 'gym', tag: MI, an: false }, { art: 'gym', tag: DO, an: true }]],
  ['Heute nur eine Stunde Gym', [{ art: 'laenge', tag: MI, name: 'gym', dauer: 60 }]],
  ['Gym heute später', [{ art: 'um', tag: MI, name: 'gym', plus: 60 }]],
  ['Gym eine Stunde nach hinten', [{ art: 'um', tag: MI, name: 'gym', plus: 60 }]],
  ['heute und morgen kein Gym', [{ art: 'gym', tag: MI, an: false }, { art: 'gym', tag: DO, an: false }]],
  ['Gym nach dem Mittagessen', [{ art: 'gym', tag: MI, an: true, nach: 'Mittagessen' }]],
  ['Freitag kein Gym weil ich müde bin', [{ art: 'gym', tag: FR, an: false }]],
  ['ähm also heute halt doch kein Gym', [{ art: 'gym', tag: MI, an: false }]],
  // ── Spiele und Termine
  ['Am Samstag habe ich ein Spiel um 14 Uhr', [{ art: 'termin', tag: SA, titel: 'Spiel', um: U(14), spiel: true, anfahrt: 60 }]],
  ['Samstag Spiel um 2', [{ art: 'termin', tag: SA, um: U(14), spiel: true }]],
  ['Samstag hockeyspiel um halb drei', [{ art: 'termin', tag: SA, titel: 'Hockeyspiel', um: U(14, 30), spiel: true }]],
  ['am samstach hab ich hokey spiel um 14 uhr', [{ art: 'termin', tag: SA, um: U(14), spiel: true }]],
  ['Sonntag Turnier ab 9 Uhr', [{ art: 'termin', tag: SO, titel: 'Turnier', um: U(9), spiel: true }]],
  ['Am Samstag um 14 Uhr Spiel in Musterstadt, Anfahrt 90 Minuten', [{ art: 'termin', tag: SA, titel: 'Spiel in Musterstadt', um: U(14), anfahrt: 90 }]],
  ['Das Spiel am Samstag fällt aus', [{ art: 'weg', tag: SA, name: 'Hockeyspiel' }], 9, ['Hockeyspiel']],
  ['Morgen um 15 Uhr Zahnarzt', [{ art: 'termin', tag: DO, titel: 'Zahnarzt', um: U(15), dauer: 60 }]],
  ['ich hab morgen um 3 einen Zahnarzttermin', [{ art: 'termin', tag: DO, um: U(15) }]],
  ['Freitag um 18 Uhr treffe ich Max', [{ art: 'termin', tag: FR, um: U(18) }]],
  ['Heute Abend um 8 Kino mit Lea', [{ art: 'termin', tag: MI, titel: 'Kino mit Lea', um: U(20) }]],
  ['heute von 16 bis 18 Uhr Nachhilfe', [{ art: 'termin', tag: MI, titel: 'Nachhilfe', um: U(16), dauer: 120 }]],
  ['Heute kommt Oma um 15 Uhr', [{ art: 'termin', tag: MI, um: U(15) }]],
  ['Am Montag um viertel vor vier Friseur', [{ art: 'termin', tag: MO, titel: 'Friseur', um: U(15, 45) }]],
  // ── krank, frei, schulfrei
  ['Ich bin krank', [{ art: 'krank', tag: MI }]],
  ['Mir geht es nicht gut, ich bin krank', [{ art: 'krank', tag: MI }]],
  ['ich fühl mich nicht, ich hab Fieber', [{ art: 'krank', tag: MI }]],
  ['mir geht\'s heute schlecht', [{ art: 'krank', tag: MI }]],
  ['Ich bin wieder gesund', [{ art: 'zurueck', tag: MI }]],
  ['Heute frei', [{ art: 'frei', tag: MI }]],
  ['Ich will heute frei haben', [{ art: 'frei', tag: MI }]],
  ['Morgen mach ich gar nichts', [{ art: 'frei', tag: DO }]],
  ['heute einfach nur chillen', [{ art: 'frei', tag: MI }]],
  ['ab 18 Uhr frei', [{ art: 'frei', tag: MI, von: U(18) }]],
  ['Heute Nachmittag frei', [{ art: 'frei', tag: MI }]],
  ['Morgen schulfrei', [{ art: 'schulfrei', tag: DO }]],
  ['morgen ist keine Schule', [{ art: 'schulfrei', tag: DO }]],
  ['Morgen hab ich erst um 10 Schule', [{ art: 'schule', tag: DO, von: U(10) }]],
  ['Morgen hab ich nur bis 12 Schule', [{ art: 'schule', tag: DO, bis: U(12) }]],
  ['Schule ist morgen schon um 1 aus', [{ art: 'schule', tag: DO, bis: U(13) }]],
  // ── Lernen
  ['Lernen auf morgen', [{ art: 'lernen', tag: MI, auf: DO }]],
  ['Verschieb das Lernen auf morgen', [{ art: 'lernen', tag: MI, auf: DO }]],
  ['Ich will heute nicht lernen', [{ art: 'lernen', tag: MI, an: false }]],
  ['heute kein lernen mehr', [{ art: 'lernen', tag: MI, an: false }]],
  ['Lernen erst um 16 Uhr', [{ art: 'um', tag: MI, name: 'lernen', um: U(16) }]],
  ['heute nur 30 Minuten lernen', [{ art: 'laenge', tag: MI, name: 'lernen', dauer: 30 }]],
  ['Mathe auf morgen verschieben', [{ art: 'um', tag: MI, name: 'Mathe: Brüche', auf: DO }]],
  ['lern lieber morgen', [{ art: 'lernen', tag: MI, auf: DO }]],
  // ── unterwegs
  ['Ich komme erst um 17 Uhr heim', [{ art: 'weg-von-zuhause', tag: MI, bis: U(17) }]],
  ['ich bin erst um 5 zuhause', [{ art: 'weg-von-zuhause', tag: MI, bis: U(17) }]],
  ['komme heute erst gegen halb sechs nach Hause', [{ art: 'weg-von-zuhause', tag: MI, bis: U(17, 30) }]],
  ['Ich bin von 14 bis 18 Uhr weg', [{ art: 'weg-von-zuhause', tag: MI, von: U(14), bis: U(18) }]],
  ['bin heute bis 16 uhr unterwegs', [{ art: 'weg-von-zuhause', tag: MI, bis: U(16) }]],
  // ── Einträge verschieben, kürzen, streichen
  ['Coden erst um 15 Uhr', [{ art: 'um', tag: MI, name: 'Coden', um: U(15) }]],
  ['Klavier heute streichen', [{ art: 'weg', tag: MI, name: 'Klavier üben' }]],
  ['heute kein Klavier', [{ art: 'weg', tag: MI, name: 'Klavier üben' }]],
  ['kein Film heute Abend', [{ art: 'weg', tag: MI, name: 'Film oder Lesen' }]],
  ['Mittagessen erst um 14 Uhr', [{ art: 'um', tag: MI, name: 'Mittagessen', um: U(14) }]],
  ['Mittagessen eine halbe Stunde später', [{ art: 'um', tag: MI, name: 'Mittagessen', plus: 30 }]],
  ['Coden eine Stunde länger', [{ art: 'laenge', tag: MI, name: 'Coden', plus: 60 }]],
  ['weniger coden heute, nur eine Stunde', [{ art: 'laenge', tag: MI, name: 'Coden', dauer: 60 }]],
  ['Klavier auf morgen', [{ art: 'um', tag: MI, name: 'Klavier üben', auf: DO }]],
  ['Coden nach dem Gym', [{ art: 'um', tag: MI, name: 'Coden', nach: 'gym' }]],
  // ── alles, Pause, Neues, zurück
  ['Alles eine Stunde später', [{ art: 'alles', tag: MI, plus: 60 }]],
  ['verschieb alles um 30 Minuten nach hinten', [{ art: 'alles', tag: MI, plus: 30 }]],
  ['Ich hänge 20 Minuten hinterher', [{ art: 'alles', tag: MI, plus: 20 }]],
  ['Ich brauch jetzt ne Pause', [{ art: 'neu', tag: MI, titel: 'Pause', dauer: 30 }]],
  ['Heute um 16 Uhr Zimmer aufräumen', [{ art: 'neu', tag: MI, titel: 'Zimmer aufräumen', um: U(16) }]],
  ['um 18 Uhr eine Stunde joggen gehen', [{ art: 'neu', tag: MI, um: U(18), dauer: 60 }]],
  ['Mach den Plan wieder normal', [{ art: 'zurueck', tag: MI }]],
  ['Rückgängig', [{ art: 'zurueck', tag: MI }]],
  // ── mehreres auf einmal
  ['Morgen bis 10 schlafen und kein Gym', [{ art: 'aufstehen', tag: DO, um: U(10) }, { art: 'gym', tag: DO, an: false }]],
  ['Ich will morgen bis 10 schlafen und dann ins Gym', [{ art: 'aufstehen', tag: DO, um: U(10) }, { art: 'gym', tag: DO, an: true }]],
  ['Heute nicht ins Gym, dafür eine Stunde Klavier', [{ art: 'gym', tag: MI, an: false }, { art: 'laenge', name: 'Klavier üben', dauer: 60 }]],
  ['Am Samstag habe ich ein Spiel um 14 Uhr und davor will ich ausschlafen', [{ art: 'termin', tag: SA, um: U(14) }, { art: 'aufstehen', tag: SA }]],
  ['Heute frei und morgen um 8 aufstehen', [{ art: 'frei', tag: MI }, { art: 'aufstehen', tag: DO, um: U(8) }]],
  ['Ich komme erst um 17 Uhr heim und will dann noch ins Gym', [{ art: 'weg-von-zuhause', bis: U(17) }, { art: 'gym', an: true }]],
  // ── ohne Satzzeichen, wie es die Spracherkennung oft liefert
  ['bis 9 schlafen gym um 10 und um 15 uhr lernen', [{ art: 'aufstehen', um: U(9) }, { art: 'gym', um: U(10) }, { art: 'um', name: 'lernen', um: U(15) }], 7],
  ['gym um 10 lernen um 15 uhr', [{ art: 'gym', um: U(10) }, { art: 'um', name: 'lernen', um: U(15) }]],
  ['um 10 gym um 15 uhr lernen', [{ art: 'gym', um: U(10) }, { art: 'um', name: 'lernen', um: U(15) }]],
  ['heute nicht ins gym bis 10 schlafen', [{ art: 'gym', an: false }, { art: 'aufstehen', um: U(10) }], 7],
  ['samstag spiel um 14 uhr kein gym', [{ art: 'termin', tag: SA, um: U(14) }, { art: 'gym', tag: SA, an: false }]],
  ['ich bin erkältet kein gym heute', [{ art: 'krank' }, { art: 'gym', an: false }]],
  ['heute kein gym lernen auf morgen', [{ art: 'gym', an: false }, { art: 'lernen', auf: DO }]],
  ['morgen bis 10 schlafen gym um 12 abends früher ins bett', [{ art: 'aufstehen', tag: DO, um: U(10) }, { art: 'gym', tag: DO, um: U(12) }, { art: 'bett', tag: DO, plus: -60 }]],
  ['ich komme um 16 uhr heim dann gym um 17 uhr', [{ art: 'weg-von-zuhause', bis: U(16) }, { art: 'gym', um: U(17) }]],
  ['morgen um 8 aufstehen dann frühstück dann gym', [{ art: 'aufstehen', tag: DO, um: U(8) }, { art: 'um', name: 'Frühstück' }, { art: 'gym', tag: DO, nach: 'Frühstück' }]],
  // ── zweite Runde: neue Sätze, die beim Bauen der Regeln nicht vorlagen
  ['weck mich morgen um acht', [{ art: 'aufstehen', tag: DO, um: U(8) }]],
  ['kannst du morgen das aufstehen auf halb zehn legen', [{ art: 'aufstehen', tag: DO, um: U(9, 30) }]],
  ['morgen kein wecker', [{ art: 'aufstehen', tag: DO, plus: 60 }]],
  ['ich will bis elf im bett bleiben', [{ art: 'aufstehen', um: U(11) }], 8],
  ['ich will heute mal vor 11 schlafen', [{ art: 'bett', um: U(23) }]],
  ['ich will spätestens um 23 uhr im bett sein', [{ art: 'bett', um: U(23) }]],
  ['heute zeitig ins bett weil morgen spiel ist', [{ art: 'bett', plus: -60 }]],
  ['bitte kein gim heute', [{ art: 'gym', an: false }]],
  ['ins gym geh ich heute um viertel nach vier', [{ art: 'gym', an: true, um: U(16, 15) }]],
  ['ich geh in einer halben stunde ins gym', [{ art: 'gym', an: true, um: U(9, 30) }]],
  ['ich gehe erst am freitag wieder ins gym', [{ art: 'gym', tag: MI, an: false }, { art: 'gym', tag: FR, an: true }]],
  ['gym morgen ausfallen lassen und dafür am samstag', [{ art: 'gym', tag: DO, an: false }, { art: 'gym', tag: SA, an: true }]],
  ['diese woche kein gym mehr', [MI, DO, FR, SA, SO].map(tag => ({ art: 'gym', tag, an: false }))],
  ['morgen gym und danach lernen', [{ art: 'gym', tag: DO, an: true }, { art: 'um', tag: DO, name: 'lernen', nach: 'gym' }]],
  ['nach dem gym noch eine halbe stunde lernen', [{ art: 'neu', titel: 'Lernen', dauer: 30, nach: 'gym' }]],
  ['am sonntag spielen wir um 12 gegen musterverein', [{ art: 'termin', tag: SO, titel: 'Spiel gegen musterverein', um: U(12), spiel: true }]],
  ['das spiel wurde auf sonntag verschoben', [{ art: 'um', name: 'Hockeyspiel', auf: SO }], 9, ['Hockeyspiel']],
  ['nächsten donnerstag um 17 uhr klavierunterricht', [{ art: 'termin', titel: 'Klavierunterricht', um: U(17) }]],
  ['morgen 11 uhr zahnarzt dauert 30 minuten', [{ art: 'termin', tag: DO, titel: 'Zahnarzt', um: U(11), dauer: 30 }]],
  ['am 20. märz geburtstag von oma um 15 uhr', [{ art: 'termin', tag: '2027-03-20', um: U(15) }]],
  ['mir ist schlecht', [{ art: 'krank' }]],
  ['ich will den nachmittag frei haben', [{ art: 'frei', von: U(13), bis: U(18) }]],
  ['heute nur gym sonst nichts', [{ art: 'frei', tag: MI }]],
  ['morgen haben wir hitzefrei ab 12', [{ art: 'schule', tag: DO, bis: U(12) }]],
  ['ich hab heute nur 4 stunden schule', [{ art: 'schule', dauer: 240 }]],
  ['ich lerne heute lieber abends', [{ art: 'um', name: 'lernen', teil: 'abend' }]],
  ['bin bis 15 uhr bei oma', [{ art: 'weg-von-zuhause', bis: U(15) }]],
  ['ich bin um 17 uhr wieder da', [{ art: 'weg-von-zuhause', bis: U(17) }]],
  ['ich bin heute den ganzen tag weg', [{ art: 'frei', unterwegs: true }]],
  ['bus hat verspätung ich bin erst um viertel nach fünf daheim', [{ art: 'weg-von-zuhause', bis: U(17, 15) }]],
  ['klavier und lesen heute nicht', [{ art: 'weg', name: 'Klavier üben' }, { art: 'weg', name: 'Film oder Lesen' }]],
  ['heute kein coden sondern lesen', [{ art: 'ersetze', name: 'Coden', titel: 'Lesen' }]],
  ['tausch gym und coden', [{ art: 'tausche', name: 'gym', mit: 'Coden' }]],
  ['wir essen heute erst um 20 uhr', [{ art: 'um', name: 'Abendessen', um: U(20) }]],
  ['pack noch 30 minuten spaziergang rein', [{ art: 'neu', titel: 'Spaziergang', dauer: 30 }]],
  ['bitte alles um eine stunde verschieben', [{ art: 'alles', plus: 60 }]],
  // ── dritte Runde
  ['heute training fällt aus', [{ art: 'weg', name: 'Hockeytraining' }], 9, ['Gym', 'Hockeytraining']],
  ['sport fällt heute aus', [{ art: 'gym', an: false }]],
  ['gym am montag statt morgen', [{ art: 'gym', tag: DO, an: false }, { art: 'gym', tag: MO, an: true }]],
  ['morgen vormittag lernen statt nachmittag', [{ art: 'um', tag: DO, name: 'lernen', teil: 'frueh' }]],
  ['morgen bin ich ab 12 uhr bei opa', [{ art: 'weg-von-zuhause', tag: DO, von: U(12) }]],
  ['wir fahren am freitag um 10 uhr zu oma', [{ art: 'weg-von-zuhause', tag: FR, von: U(10) }]],
  ['ich hab am sonntag um elf ein spiel muss um halb zehn los', [{ art: 'termin', tag: SO, titel: 'Spiel', um: U(11), anfahrt: 90 }]],
  ['ab jetzt frei', [{ art: 'frei', tag: MI }]],
  ['coden heute abend', [{ art: 'um', name: 'Coden', teil: 'abend' }]],
  ['heute um viertel vor 9 bett', [{ art: 'bett', um: U(20, 45) }]],
  ['ich bin um drei fertig', [{ art: 'weg-von-zuhause', bis: U(15) }]],
  ['morgen will ich um 7 aufstehen und um 8 ins gym', [{ art: 'aufstehen', tag: DO, um: U(7) }, { art: 'gym', tag: DO, um: U(8) }]],
  ['ey ich komm heute später ich bin erst um sechs zuhause', [{ art: 'weg-von-zuhause', bis: U(18) }]],
  ['am samstag turnier von 9 bis 17 uhr', [{ art: 'termin', tag: SA, um: U(9), dauer: 480, spiel: true }]],
  ['mach die letzte änderung rückgängig', [{ art: 'zurueck', letzte: true }]],
  ['kein Gym heute und früher ins Bett', [{ art: 'gym', an: false }, { art: 'bett', plus: -60 }]],
  // ── Termine mit Weg
  ['Zahnarzt am Dienstag um Viertel nach 10, 20 Minuten Weg', [{ art: 'termin', tag: '2027-03-16', titel: 'Zahnarzt', um: U(10, 15), dauer: 60, anfahrt: 20 }]],
  ['Morgen um 9 Zahnarzt, brauche 30 Minuten hin', [{ art: 'termin', tag: DO, titel: 'Zahnarzt', um: U(9), anfahrt: 30 }]],
  ['Ich hab morgen um zehn Friseur, Fahrt dauert 25 Minuten', [{ art: 'termin', tag: DO, titel: 'Friseur', um: U(10), dauer: 60, anfahrt: 25 }]],
  ['Freitag um halb vier Zahnarzt mit einer halben Stunde Fahrt', [{ art: 'termin', tag: FR, titel: 'Zahnarzt', um: U(15, 30), anfahrt: 30 }]],
  ['morgen 14 uhr kiefer orthopäde 15 minuten weg', [{ art: 'termin', tag: DO, titel: 'Kieferorthopäde', um: U(14), anfahrt: 15 }]],
  ['Morgen um 15 Uhr Friseur, 20 Minuten Weg, danach noch einkaufen', [{ art: 'termin', tag: DO, titel: 'Friseur', um: U(15), anfahrt: 20 }, { art: 'neu', tag: DO, titel: 'Einkaufen', nach: 'Friseur' }]],
  ['Ich bin morgen um 10 beim Zahnarzt, brauch 20 Minuten dahin', [{ art: 'termin', tag: DO, titel: 'Zahnarzt', um: U(10), anfahrt: 20 }]],
  ['Heute um 5 Basketball mit Max, 10 Minuten Weg', [{ art: 'termin', tag: MI, titel: 'Basketball mit Max', um: U(17), anfahrt: 10 }]],
  ['morgen halbvier friseuer', [{ art: 'termin', tag: DO, um: U(15, 30) }]],
  ['Morgen Klettern um 16 Uhr bis 18 Uhr', [{ art: 'termin', tag: DO, titel: 'Klettern', um: U(16), dauer: 120 }]],
  ['Heute wird es spät, deshalb morgen länger schlafen', [{ art: 'aufstehen', tag: DO, plus: 60 }]],
  ['Morgen gehe ich früh ins Guem, deshalb heute um 10 ins Bett', [{ art: 'gym', tag: DO, an: true, teil: 'frueh' }, { art: 'bett', tag: MI, um: U(22) }]],
  ['Morgen muss ich um halb sieben raus', [{ art: 'aufstehen', tag: DO, um: U(6, 30) }]],
];
/** Ereignis und Folge in einem Satz. Gerechnet mit Aufstehen 8:00 und Schlafen 22:30, Weg 15 Minuten. */
const KETTEN = [
  ['Ich will morgen früh Basketball spielen gehen, deshalb will ich morgen sehr früh aufstehen, deshalb heute früher ins Bett', [{ art: 'aufstehen', tag: DO, um: U(7) }, { art: 'termin', tag: DO, titel: 'Basketball', um: U(9), anfahrt: 15 }, { art: 'bett', tag: MI, um: U(22) }]],
  ['ich will morgen früh basketballspielen gehen desshalb will ich morgen sehr früh aufstehen desshalb heute früher ins bed', [{ art: 'aufstehen', tag: DO, um: U(7) }, { art: 'termin', tag: DO, titel: 'Basketball', um: U(9) }, { art: 'bett', tag: MI, um: U(22) }]],
  ['morgen früh basket ball deswegen heute um zehn ins bett', [{ art: 'termin', tag: DO, titel: 'Basketball', um: U(9) }, { art: 'bett', tag: MI, um: U(22) }]],
  ['Morgen um 7 Schwimmen gehen, deshalb heute früher schlafen', [{ art: 'termin', tag: DO, titel: 'Schwimmen', um: U(7) }, { art: 'bett', tag: MI, um: U(20, 45) }]],
  ['ich gehe morgen um acht schwimmen also muss ich früh raus', [{ art: 'aufstehen', tag: DO, um: U(6, 45) }, { art: 'termin', tag: DO, titel: 'Schwimmen', um: U(8) }]],
  ['Ich muss morgen um 6 raus, also heute früher ins Bett', [{ art: 'aufstehen', tag: DO, um: U(6) }, { art: 'bett', tag: MI, um: U(21) }]],
  ['Morgen früh will ich joggen gehen und deswegen früher aufstehen', [{ art: 'neu', tag: DO, titel: 'Joggen', teil: 'frueh' }, { art: 'aufstehen', tag: DO, plus: -30 }]],
  ['Weil ich morgen früh ein Spiel habe, will ich heute früher schlafen', [{ art: 'termin', tag: DO, titel: 'Spiel', spiel: true, um: U(9) }, { art: 'bett', tag: MI, um: U(22) }]],
  ['weil ich morgen früh ein spiel habe will ich heute früher schlafen', [{ art: 'termin', tag: DO, titel: 'Spiel', spiel: true }, { art: 'bett', tag: MI }]],
  ['Am Samstag um 11 Spiel, deshalb Freitag früher ins Bett', [{ art: 'termin', tag: SA, um: U(11) }, { art: 'bett', tag: FR, plus: -60 }]],
  ['Übermorgen früh um 8 Tennis, dafür morgen früher schlafen', [{ art: 'termin', tag: FR, titel: 'Tennis', um: U(8) }, { art: 'bett', tag: DO, um: U(21, 45) }]],
  ['Morgen früh Basketball mit Freunden um 9, muss dafür früh raus', [{ art: 'aufstehen', tag: DO }, { art: 'termin', tag: DO, titel: 'Basketball mit Freunden', um: U(9) }]],
  ['Morgen Spiel um 10, Treffpunkt um 9, deshalb früher aufstehen', [{ art: 'aufstehen', tag: DO }, { art: 'termin', tag: DO, titel: 'Spiel', um: U(10), anfahrt: 60 }]],
  ['Heute früher ins Bett, morgen um 6 aufstehen', [{ art: 'bett', tag: MI, um: U(21) }, { art: 'aufstehen', tag: DO, um: U(6) }]],
];
/** Etwas fehlt oder klingt verhört: Die App fragt nach. [Satz, erste Antwort, was dann herauskommt] */
const FRAGEN = [
  ['Ich hab um 30 einen Friseurtermin', 0, { art: 'termin', tag: MI, titel: 'Friseurtermin', um: U(15, 30) }],
  ['ich hab um dreißig einen frisörtermin', 0, { art: 'termin', tag: MI, um: U(15, 30) }],
  ['Morgen früh Basketball', 0, { art: 'termin', tag: DO, titel: 'Basketball', um: U(8) }],
  ['Morgen Abend Kino', 2, { art: 'termin', tag: DO, titel: 'Kino', um: U(19) }],
  ['Morgen Basketball', 1, { art: 'termin', tag: DO, titel: 'Basketball', um: U(15) }],
];

/** Das gehört nicht in den Plan, sondern wie bisher in Inbox, Hausaufgaben oder To-dos */
export const NICHT = [
  'Idee: App für Einkaufslisten', 'Mathe S. 84 Nr. 3 bis Montag', 'Milch kaufen', 'Ich muss noch Mama anrufen', 'Geschenk für Papa besorgen', 'Neue Schuhe wären cool',
  'Morgen Brot kaufen', 'Erinner mich an die Unterschrift', 'Wie spät ist es', 'Wann ist das Spiel am Samstag?', 'Video über Beispiele drehen', 'Ich war heute im Gym', 'Gym war super heute', 'Englisch Vokabeln lernen bis Freitag',
  'Neue Basketballschuhe kaufen', 'Ich muss den Müll raus bringen', 'Der Weg zum Bäcker ist gesperrt',
  'Mit Jim über das Projekt reden', 'Website für den Verein bauen', 'Buch über Schlaf lesen', 'Notiz: Schlaf ist wichtig', 'Rechnung bezahlen', 'Neue Idee für die Zentrale',
];
/** Klingt nach dem Plan, ist aber zu frei für feste Regeln: geht als Wunsch an Claude */
export const WUNSCH = ['Mach meinen Tag morgen entspannter', 'Plan den Tag so, dass ich mehr Freizeit habe', 'Ich will heute irgendwie produktiver sein', 'Verschieb das irgendwie sinnvoll', 'Bau mehr Pausen in den Tagesplan ein', 'Morgen erst zur dritten Stunde', 'ich will jeden tag um 9 aufstehen', 'ab jetzt immer um 22 Uhr ins Bett', 'spiel um 14 uhr auf 15 uhr verschoben'];

const passt = (ist, soll) => Object.entries(soll).every(([a, b]) => ist?.[a] === b);
const text = l => JSON.stringify(l);
test('Sprach-Planer: echte Sätze', () => {
  const falsch = SAETZE.filter(([s, soll, um, namen]) => { const { befehle } = versteh(s, k(um, namen)); return befehle.length !== soll.length || !soll.every((b, i) => passt(befehle[i], b)); });
  assert.equal(falsch.length, 0, '\n' + falsch.map(([s, soll, um, namen]) => `„${s}“\n   soll ${text(soll)}\n   ist  ${text(versteh(s, k(um, namen)))}`).join('\n'));
});
test('Sprach-Planer: Alltägliches bleibt draußen', () => {
  const falsch = NICHT.filter(s => { const r = versteh(s, k()); return r.befehle.length || r.wunsch; });
  assert.equal(falsch.length, 0, '\n' + falsch.map(s => `„${s}“ ${text(versteh(s, k()))}`).join('\n'));
});
test('Sprach-Planer: freie Wünsche gehen an Claude', () => {
  const falsch = WUNSCH.filter(s => { const r = versteh(s, k()); return r.befehle.length || !r.wunsch; });
  assert.equal(falsch.length, 0, '\n' + falsch.map(s => `„${s}“ ${text(versteh(s, k()))}`).join('\n'));
});
const mehr = { schlafen: () => U(22, 30), mitWeg: l => mitWeg(l, {}) };
test('Sprach-Planer: Ereignis und Folge in einem Satz', () => {
  const lies = s => versteh(s, { ...k(), ...mehr });
  const falsch = KETTEN.filter(([s, soll]) => { const { befehle } = lies(s); return befehle.length !== soll.length || !soll.every((b, i) => passt(befehle[i], b)); });
  assert.equal(falsch.length, 0, '\n' + falsch.map(([s, soll]) => `„${s}“\n   soll ${text(soll)}\n   ist  ${text(lies(s))}`).join('\n'));
});
test('Sprach-Planer: fragt nach, statt zu raten', () => {
  for (const [s, i, soll] of FRAGEN) { const { frage } = versteh(s, k()); assert.ok(frage?.wahl[i], s); const { befehle } = versteh(frage.wahl[i].satz, k()); assert.ok(befehle.length === 1 && passt(befehle[0], soll), `${s} → ${frage.wahl[i].satz} → ${text(befehle)}`); }
  assert.ok(!versteh('Alles um 30 Minuten verschieben', k()).frage); assert.ok(!versteh('Friseur um 15:30', k()).frage);
});
