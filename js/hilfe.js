// Kleine Helfer: sicheres HTML, IDs, Links, Text.

class Roh { constructor(s) { this.s = s; } toString() { return this.s; } }
export const roh = s => new Roh(s);

const ZEICHEN = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s).replace(/[&<>"']/g, z => ZEICHEN[z]);

const wert = v =>
  v == null || v === false || v === true ? '' :
  Array.isArray(v) ? v.map(wert).join('') :
  v instanceof Roh ? v.s : esc(v);

/** Vorlage, die alle eingesetzten Werte automatisch maskiert. */
export function html(teile, ...werte) {
  let aus = '';
  teile.forEach((t, i) => { aus += t; if (i < werte.length) aus += wert(werte[i]); });
  return new Roh(aus);
}

export const neueId = () =>
  Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);

/** Links aus Daten: Web- und App-Links erlaubt, ausführbare Schemata nicht. */
export function sichererLink(url) {
  if (typeof url !== 'string') return '';
  const u = url.trim();
  const schema = /^([a-z][a-z0-9+.-]*):/i.exec(u)?.[1].toLowerCase();
  if (!schema || ['javascript', 'data', 'vbscript', 'file', 'blob', 'about', 'http'].includes(schema)) return '';
  return u;
}

export const klemme = (x, min, max) => Math.min(max, Math.max(min, x));
export const zahl = v => {
  if (v === '' || v == null) return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
/** iPhone hochkant: eigene Ansicht mit Leiste unten und senkrechtem Tagesplan (gleiche Grenze wie im CSS). */
export const schmal = globalThis.matchMedia?.('(max-width:699.9px)') ?? { matches: false };
export const vibriere = ms => { try { navigator.vibrate?.(ms); } catch { /* iOS kann das nicht */ } };

/** Setzt innerHTML nur, wenn sich wirklich etwas geändert hat (kein Flackern). */
const letzte = new WeakMap();
export function zeige(el, inhalt) {
  const s = String(inhalt);
  if (letzte.get(el) === s) return false;
  letzte.set(el, s);
  el.innerHTML = s;
  passend(el);
  return true;
}

/**
 * Blendet in Listen mit [data-passend] so viele Zeilen aus, dass nichts abgeschnitten wird.
 * Zeilen mit data-weg (z. B. vergangene Termine) fliegen zuerst raus.
 * data-passend="alle": Es muss alles zu sehen sein. Die Zeilen rücken in zwei Stufen zusammen, erst danach rollt die Liste.
 */
/** Zu lange einzeilige Texte enden nach einem ganzen Wort statt mitten darin. Der volle Text bleibt gemerkt. */
const ganz = new WeakMap();
function ganzeWoerter(wurzel) {
  const zuLang = [];
  for (const e of $$('.eine,.block.hoch>b,.wspur>button>b:not(.zwei)', wurzel)) {
    const t = [...e.childNodes].filter(n => n.nodeType === 3 && n.data.trim()).sort((a, b) => b.data.length - a.data.length)[0];
    if (!t) continue;
    if (ganz.has(t)) t.data = ganz.get(t); else ganz.set(t, t.data);
    zuLang.push([e, t]);
  }
  for (const [e, t] of zuLang.filter(([e]) => e.clientWidth && e.scrollWidth > e.clientWidth)) {
    const w = t.data.trimEnd().split(' ');
    let i = w.length;
    while (--i > 0) { t.data = w.slice(0, i).join(' ').replace(/[\s,;:·+&–-]+$/, '') + '…'; if (e.scrollWidth <= e.clientWidth) break; }
    if (i < 1) t.data = ganz.get(t);     // ein einziges langes Wort: normale Auslassungspunkte
  }
}

const ENGER = ['eng1', 'eng2', 'rollt'];
export function passend(wurzel) {
  ganzeWoerter(wurzel);
  for (const box of $$('[data-passend]', wurzel)) {
    const zeilen = [...box.children];
    zeilen.forEach(z => { z.hidden = false; });
    box.classList.remove(...ENGER);
    const zuHoch = () => box.scrollHeight > box.clientHeight + 1;
    if (!box.clientHeight || !zuHoch()) continue;
    if (box.dataset.passend === 'alle') { for (const k of ENGER) if (zuHoch()) box.classList.add(k); continue; }
    const rang = z => ('weg' in z.dataset ? 0 : 'bleibt' in z.dataset ? 2 : 1);
    const reihenfolge = [0, 1, 2].flatMap(r => { const l = zeilen.filter(z => rang(z) === r); return r ? l.reverse() : l; });
    for (const z of reihenfolge) { if (!zuHoch()) break; z.hidden = true; }
  }
}

const svg = (innen, breite = 2) => roh(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${breite}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${innen}</svg>`);
export const ICON = {
  mikro: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  haken: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 3),
  mehr: roh('<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>'),
  neu: svg('<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>', 2.2),
  zu: svg('<path d="M6 6l12 12M18 6L6 18"/>', 2.4),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 2.4),
  links: svg('<path d="M15 5l-7 7 7 7"/>', 2.4),
  rechts: svg('<path d="M9 5l7 7-7 7"/>', 2.4),
};
export const PFEIL = roh('<span class="pfeil" aria-hidden="true">›</span>');
