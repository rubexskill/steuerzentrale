// Liest den Text aus dem Lern-Chat („LERNPLAN … ENDE“) – auch mit kleinen Abweichungen. Ohne Oberfläche.
import { tag, istTag, MONATE } from './zeit.js';

const zz = n => String(n).padStart(2, '0');
const MONAT = `(${MONATE.map(m => m.slice(0, 3)).join('|')}|mrz|maerz)[a-zä]*\\.?`;

/** Erstes Datum im Text: 05.03.2030, 5.3.30, 5.3., 2030-03-05, 5. März. Ohne Jahr gilt der nächste solche Tag. */
export function datumAus(text, heute = tag()) {
  const s = String(text ?? '');
  let m = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/.exec(s), j, mo, d;
  if (m) [, j, mo, d] = m;
  else if ((m = /\b(\d{1,2})\s*[./]\s*(\d{1,2})(?:\s*[./]\s*(\d{4}|\d{2})?)?(?!\d)/.exec(s))) [, d, mo, j] = m;
  else if ((m = new RegExp(`\\b(\\d{1,2})\\.?\\s*${MONAT}\\s*(\\d{4})?`, 'i').exec(s))) {
    d = m[1]; j = m[3];
    const kurz = m[2].toLowerCase().replace('mrz', 'mär').replace('maerz', 'mär');
    mo = MONATE.findIndex(x => x.toLowerCase().startsWith(kurz)) + 1;
  } else return '';
  const bau = jahr => `${jahr}-${zz(mo)}-${zz(d)}`;
  let t = bau(j ? (String(j).length === 2 ? '20' + j : j) : heute.slice(0, 4));
  if (!j && t < heute) t = bau(+heute.slice(0, 4) + 1);
  // 31.02. gibt es nicht
  return istTag(t) && +mo >= 1 && +mo <= 12 && tag(new Date(+t.slice(0, 4), mo - 1, +d, 12)) === t ? t : '';
}

/** „30“, „30 Min“, „1,5 h“, „1 Std 15 Min“, „1:30 h“ → Minuten. einheit = true: eine nackte Zahl reicht nicht. */
export function dauerAus(text, einheit = false) {
  const s = String(text ?? '').trim().replace(/^(?:ca\.?|circa|etwa|~|≈)\s*/i, '').replace(/[.)\]]+$/, '');
  let m = /^(\d+):([0-5]\d)\s*(?:h|std\.?|stunden?)?$/i.exec(s);
  if (m) return +m[1] * 60 + +m[2];
  m = /^(\d+(?:[.,]\d+)?)\s*(?:h|std\.?|stunden?)(?:\s*(?:und\s*)?(\d+)\s*(?:m|min\.?|minuten?)?)?$/i.exec(s);
  if (m) return Math.round(+m[1].replace(',', '.') * 60) + +(m[2] ?? 0);
  m = /^(\d+)\s*(m|min\.?|minuten?|['′’])?$/i.exec(s);
  return m && (m[2] || !einheit) ? +m[1] : null;
}

const EINHEIT = "(?:h|std\\.?|stunden?|m|min\\.?|minuten?|['′’])";
/** „Vokabeln Unit 4 | 30 | bis 15.01.“ → { titel, minuten, bis }. „Unit 4“ am Ende zählt nie als Minuten. */
function aufgabeAus(z, heute) {
  let teile = z.replace(/^\||\|$/g, '').split(/\s*[|¦│]\s*|\t+/).map(t => t.trim()).filter(Boolean), bis = '';
  if (teile.length > 1) {
    teile = teile.filter((t, i) => { const b = i && /^(?:bis|fällig|spätestens)\b/i.test(t) && datumAus(t, heute); if (b) bis = b; return !b; });
    const i = teile.findLastIndex((t, i) => i && dauerAus(t) != null);
    return i > 0 ? { titel: teile.slice(0, i).join(' · '), minuten: dauerAus(teile[i]), bis } : null;
  }
  const s = teile[0] ?? '';
  const m = new RegExp(`^(.+?)\\s*[([]\\s*((?:ca\\.?\\s*)?\\d[^)\\]]*)[)\\]]$`, 'i').exec(s)            // Titel (30 Min)
    ?? /^(.+?)(?:\s*[:=→]\s*|\s+[-–—]+>?\s*)((?:ca\.?\s*|~)?\d+(?:[.,:]\d+)?\s*\S*(?:\s+\d+\s*\S*)?)$/i.exec(s)   // Titel: 30, Titel – 30 Min
    ?? new RegExp(`^(.+?)[\\s,]+((?:ca\\.?\\s*|~)?\\d+(?:[.,]\\d+)?\\s*${EINHEIT}(?:\\s*\\d+\\s*${EINHEIT})?)$`, 'i').exec(s);   // Titel 30 Min
  const minuten = m && dauerAus(m[2]);
  return minuten != null && m ? { titel: m[1].trim(), minuten, bis } : null;
}

const KOPF = /^(fach|klausur|test|klassenarbeit|arbeit|prüfung|pruefung|datum|termin|bis(?: spätestens)?|spätestens)(?:\s*(?:am|datum|termin))?\s*[:=–-]\s*(.*)$/i;
const TABELLE = /^\W*(?:nr\.?\W+)?(?:thema|aufgabe|titel|was|inhalt)\W+(?:minuten|min|dauer|zeit)\W*$/i;

/**
 * Rückgabe: [{ fach, datum, datumText, art, aufgaben: [{ titel, minuten, bis }], unklar: [Zeilen ohne Minuten] }]
 * Text vor „LERNPLAN“ bzw. „Fach:“ und nach „ENDE“ wird übergangen.
 */
export function liesLernplan(text, heute = tag()) {
  const plaene = [];
  let p = null, frisch = true;
  const neu = () => { p = { fach: '', datum: '', datumText: '', art: 'klausur', bis: '', aufgaben: [], unklar: [] }; plaene.push(p); frisch = true; };
  for (const roh of String(text ?? '').replace(/\u00a0/g, ' ').split(/\r?\n/)) {
    const nackt = roh.replace(/\*\*|__|`/g, '').replace(/^[\s>#]+/, '').trim();
    const punkt = /^(?:[-*+•‣◦▪·–—]|\d+[.)])\s+/.test(nackt), z = nackt.replace(/^(?:[-*+•‣◦▪·–—]|\d+[.)])\s+/, '').replace(/^\[[ x]?\]\s*/i, '').trim();
    if (!z || /^[-=_*|:\s]+$/.test(z)) continue;
    let m = /^lern(?:plan|blöcke)\b\W*(.*)$/i.exec(z);
    if (m && !punkt && dauerAus(m[1].split('|').at(-1)) == null) { neu(); if (m[1] && !KOPF.test(m[1])) p.fach = m[1].replace(/^für\s+/i, '').trim(); continue; }
    if (/^ende\b\W*$/i.test(z)) { p = null; continue; }
    m = KOPF.exec(z);
    if (m && !(p && punkt && aufgabeAus(z, heute))) {
      const art = m[1].toLowerCase(), wert = m[2].trim();
      if (art === 'fach') { if (!p || !frisch || p.fach) neu(); p.fach = wert; continue; }
      if (p) {
        if (/^(bis|spätestens)/.test(art)) p.bis = datumAus(wert, heute);
        else if (!/^(?:|[-–—]|keine?r?|offen|unbekannt|noch offen|\?)$/i.test(wert)) { p.datumText = wert; p.datum = datumAus(wert, heute); if (art === 'test') p.art = 'test'; }
        continue;
      }
    }
    if (!p || TABELLE.test(z)) continue;
    const a = aufgabeAus(z, heute);
    frisch = false;
    if (a && a.titel && a.minuten >= 5 && a.minuten <= 600) p.aufgaben.push({ ...a, bis: a.bis || p.bis });
    else p.unklar.push(z);
  }
  return plaene.filter(q => q.aufgaben.length || q.unklar.length || q.fach);
}

const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim();
/** „Englisch“ passt zu „Englisch Vokabeln“, „Mathe“ zu „Mathematik“. */
export const gleichesFach = (a, b) => { const [x, y] = [norm(a), norm(b)]; return !!x && !!y && (x === y || (Math.min(x.length, y.length) >= 3 && (x.startsWith(y) || y.startsWith(x)))); };
export const fachSchluessel = f => norm(f).split(' ')[0] || '';
