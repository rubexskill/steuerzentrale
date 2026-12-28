// Versteht gesprochene Hausaufgaben: „Hausaufgaben: Mathe S. 84 Nr. 3 bis Montag, Englisch Vokabeln bis Dienstag“. Ohne KI, ohne Oberfläche.
import { tag, plusTage, tageBis, montag, datumVon, TAGE_LANG, MONATE } from './zeit.js';
import { datumAus } from './lernplantext.js';
import { klemme } from './hilfe.js';

/** Name in der App ← was man sagt oder schreibt */
const FAECHER = {
  Mathe: 'mathe(?:matik)?', Deutsch: 'deutsch', Englisch: 'englisch|english', Französisch: 'französisch|franz', Spanisch: 'spanisch', Latein: 'latein', Italienisch: 'italienisch', Russisch: 'russisch',
  Physik: 'physik', Chemie: 'chemie', Bio: 'bio(?:logie)?', Geschichte: 'geschichte', Geografie: 'geogra(?:f|ph)ie|geo|erdkunde', Gemeinschaftskunde: 'gemeinschaftskunde|gk', Politik: 'politik|powi|sozialkunde', Wirtschaft: 'wirtschaft|wbs',
  Ethik: 'ethik', Religion: 'reli(?:gion)?', Philosophie: 'philosophie', Psychologie: 'psychologie', Pädagogik: 'pädagogik', BK: 'bk|bildende kunst', Kunst: 'kunst', Musik: 'musik', Sport: 'sport', Informatik: 'informatik|info', NwT: 'nwt', Technik: 'technik',
};
const VOR = '(?<![\\p{L}\\d])', NACH = '(?![\\p{L}\\d])';
const muster = new Map();   // Suchmuster zu bauen kostet mehr als das Suchen: jedes nur einmal
const wort = (m, f = 'giu') => muster.get(f + m) ?? muster.set(f + m, new RegExp(`${VOR}(?:${m})${NACH}`, f)).get(f + m);
const TAGE = TAGE_LANG.map(t => t.toLowerCase());
const TAG = `${TAGE.join('|')}|mo|di|mi|do|fr`;
const DATUM = `\\d{1,2}\\.\\s?(?:\\d{1,2}\\.?(?:\\s?\\d{2,4})?|(?:${MONATE.join('|')}))`;
const WANN = `(?:(?:zum|zur|spätestens|nächste[nr]?|kommende[nr]?|diese[nr]?|den|dem)\\s+)*(?:(?:nächste\\s+)?woche\\s+)?(?:heute|morgen|übermorgen|${TAG}|${DATUM}|(?:in )?(?:einer|nächste[rn]?) woche)(?:\\s+(?:früh|abend|nächster? woche|nächste woche))?`;
const FRIST = wort(`(?:bis|auf|für|zu|zum|am)\\s+${WANN}`);
const NACKT = new RegExp(`${VOR}(?:heute|morgen|übermorgen|${TAGE.join('|')})\\s*[.,!]*\\s*$`, 'iu');
/** Danach beginnt kein neues Fach: „auf Deutsch übersetzen“, „eine Geschichte schreiben“ */
const KEIN_START = /(?:^|\s)(?:auf|ins|aus|vom|von|nach|über|zu|zum|zur|eine?|die|der|das|den|dem|diese|deine|kurze)\s*$/iu;
const FUELL = /^(?:[\s,;:.!–-]|(?:ich|wir|habe|haben|hab|auf|in|im|heute|noch|folgende|und|sind|ist|muss|müssen|für|also|ja|äh|ähm|als|die|das|dann|außerdem|mach|mache|machen|zu|bitte|neue|meine|unsere|gibt|es|aufgabe|aufgaben)(?![\p{L}\d]))+/iu;
const REST = /(?:[\s,;:–-]|(?:\s|^)(?:und|in|im|für|dann|noch|außerdem|sowie|haben wir|ist|sind))+$/iu;

const naechster = (n, heute) => { const d = (n - datumVon(heute).getDay() + 7) % 7; return plusTage(heute, d || 7); };
function wann(text, heute) {
  const s = text.toLowerCase();
  if (/übermorgen/.test(s)) return plusTage(heute, 2);
  if (/heute/.test(s)) return heute;
  const t = new RegExp(`${VOR}(${TAG})${NACH}`, 'iu').exec(s)?.[1];
  if (t) { const n = TAGE.findIndex(x => x.startsWith(t)); return /woche/.test(s) ? plusTage(montag(plusTage(heute, 7)), (n + 6) % 7) : naechster(n, heute); }
  if (/morgen/.test(s)) return plusTage(heute, 1);
  if (/woche/.test(s)) return plusTage(heute, 7);
  return datumAus(s, heute);
}

const DAUER = /(?:(?:dauert|braucht|ca\.?|etwa|ungefähr)\s+)*(?:(\d{1,3})\s*(?:min(?:uten?)?)|(eine[rn]?\s+)?(dreiviertel|halbe[n]?|viertel)\s*stunde|(eine|zwei|drei|\d)\s+stunden?)(?![\p{L}])\.?/iu;
function dauer(text) {
  const m = DAUER.exec(text);
  if (!m) return null;
  const std = { eine: 1, zwei: 2, drei: 3 };
  const min = m[1] ? +m[1] : m[3] ? { d: 45, h: 30, v: 15 }[m[3][0].toLowerCase()] : (std[m[4].toLowerCase()] ?? +m[4]) * 60;
  return { min: klemme(min, 5, 300), ohne: text.replace(m[0], ' ') };
}
/** Grobe Schätzung, wenn keine Dauer gesagt wurde. Standard 20 Minuten. */
export function schaetze(text) {
  if (/aufsatz|referat|präsentation|erörterung|analyse|interpretation|protokoll|vortrag/i.test(text)) return 45;
  if (/vokabel|vocab/i.test(text)) return 15;
  const nr = /(?:nr\.?|nummer|aufgaben?)\s*(\d+)\s*(?:-|–|bis)\s*(\d+)/i.exec(text), n = nr ? nr[2] - nr[1] + 1 : (/(?:nr\.?|nummern?|aufgaben?)\s*((?:\d+[a-z]?(?:\s*(?:,|und|\+)\s*)?)+)/i.exec(text)?.[1].match(/\d+/g) ?? []).length;
  return n > 1 ? klemme(n * 10, 20, 60) : 20;
}
const schoen = s => {
  s = s.replace(FUELL, '').replace(REST, '').replace(wort('seiten?'), 'S.').replace(wort('nummern?|nr'), 'Nr.').replace(/\.\.+/g, '.').replace(/\s+/g, ' ').replace(/^[\s,.:;–-]+|[\s,.:;–-]+$/g, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Alle Fristen in einem Stück Text: [{ ab, bis, tag }] */
function fristen(s, heute) {
  const l = [...s.matchAll(FRIST)].map(m => ({ a: m.index, e: m.index + m[0].length, tag: wann(m[0], heute) })).filter(f => f.tag);
  if (!l.length) { const m = NACKT.exec(s); if (m) l.push({ a: m.index, e: s.length, tag: wann(m[0], heute) }); }
  return l;
}

/**
 * Rückgabe: [{ fach, aufgabe, bis, minuten, geschaetzt }]. Fehlt eine Frist, gilt die vorangestellte oder die der nächsten Aufgabe.
 * `eigene`: weitere Fachnamen, die in der Zentrale schon vorkommen.
 */
export function liesHausaufgaben(text, heute = tag(), eigene = []) {
  let s = ` ${String(text ?? '').replace(/[\n;•]+/g, ' , ').replace(/\s+/g, ' ').trim()} `;
  s = s.replace(/(?<![\p{L}\d])(?:hausaufgaben?|ha)(?![\p{L}\d])\s*[:,]?/giu, ' ');
  const muster = [...Object.entries(FAECHER), ...eigene.filter(f => f && f.length > 1).map(f => [f, f.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')])];
  const starts = [];
  for (const [name, m] of muster) for (const x of s.matchAll(wort(m))) if (!KEIN_START.test(s.slice(0, x.index)) && !starts.some(q => q.a < x.index + x[0].length && q.e > x.index)) starts.push({ name, a: x.index, e: x.index + x[0].length });
  starts.sort((x, y) => x.a - y.a);
  const stuecke = [{ fach: '', s: s.slice(0, starts[0]?.a ?? s.length) }, ...starts.map((x, i) => ({ fach: x.name, s: s.slice(x.e, starts[i + 1]?.a ?? s.length) }))];
  const aus = [];
  let vorab = '';
  stuecke.forEach((st, i) => {
    const F = fristen(st.s, heute), teile = [];
    let ab = 0, warte = '';
    // „…, Referat vorbereiten“ nach einer Frist gehört nicht mehr zum Fach davor; „und S. 90“ schon
    const fremd = (von, t) => von > 0 && /^\s*[,.]/.test(st.s.slice(von)) && !/^(?:S\.|Nr\.|Vokabel|\d)/i.test(t);
    for (const f of F) {
      const t = schoen(st.s.slice(ab, f.a));
      if (t || (st.fach && !teile.length && f === F.at(-1))) teile.push({ roh: t, bis: f.tag, neu: fremd(ab, t) }); else warte = f.tag;
      ab = f.e;
    }
    const rest = schoen(st.s.slice(ab));
    if (rest) teile.push({ roh: rest, bis: warte, neu: fremd(ab, rest) });
    if (!i) { if (!teile.length) { vorab = warte; return; } if (starts.length && !/\d/.test(teile[0].roh) && !F.length && teile[0].roh.split(' ').length < 4) return; }
    if (!teile.length && st.fach) teile.push({ roh: '', bis: warte });
    // „… bis Montag, 30 Minuten“: Die Dauer gehört noch zur Aufgabe davor
    for (let j = teile.length - 1; j > 0; j--) { const d = dauer(teile[j].roh); if (d && !schoen(d.ohne)) { teile[j - 1].roh += ' ' + teile[j].roh; teile.splice(j, 1); } }
    for (const t of teile) { const d = dauer(t.roh), aufgabe = schoen(d ? d.ohne : t.roh); aus.push({ fach: t.neu ? '' : st.fach, aufgabe, bis: t.bis, minuten: d?.min ?? schaetze(aufgabe), geschaetzt: !d }); }
  });
  for (let i = aus.length - 1; i >= 0; i--) aus[i].bis ||= vorab || aus[i + 1]?.bis || '';
  return aus;
}

/** Sind das Hausaufgaben? Entweder steht es da, oder Fach, Seite/Nummer und Frist kommen zusammen vor. */
export function istHausaufgabe(text, heute = tag(), eigene = []) {
  const l = liesHausaufgaben(text, heute, eigene);
  if (/(?<!\p{L})hausaufgaben?(?!\p{L})/iu.test(text)) return l.some(a => a.fach || a.bis);
  return l.some(a => a.fach && a.bis && /(?:^|\s)(?:S\.|Nr\.|Vokabeln?|Aufgaben?|AB|Arbeitsblatt)(?:\s|$)/i.test(a.aufgabe));
}

/** Bis wann muss sie fertig sein? Am Abend vorher; ist das schon vorbei, heute. */
export const fertigBis = (bis, heute = tag()) => { if (!bis) return ''; const t = plusTage(bis, -1); return tageBis(t, heute) < 0 ? heute : t; };
/** Hausaufgabe als Aufgabe für den Verteiler (wie eine aus dem Lern-Pool) */
export const alsLernaufgabe = (h, heute = tag()) => ({ id: 'ha-' + h.id, hausaufgabe: h.id, fach: h.fach ?? '', titel: h.aufgabe || 'Hausaufgabe', minuten: h.minuten, bis: fertigBis(h.bis, heute), wiederholung: false });
