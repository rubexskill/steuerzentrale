// Tippen und langes Drücken zentral: data-akt="name" → aktionen.name(el, e), data-halten="name" → gehalten.name(el, x, y)
// data-sonst="name" an Kachel oder Zeile: Dorthin führt jeder Tipp, der sonst ins Leere ginge (Überschrift, Uhrzeit, freie Fläche)
import { vibriere } from './hilfe.js';

export const aktionen = {};
export const gehalten = {};

let sperre = 0; // nach langem Drücken den folgenden Klick schlucken
export const schluckeKlick = () => { sperre = Date.now() + 700; };

const EIGEN = 'button,a,input,textarea,select,label,[role=button],.pspur,.neuzeile';
const sonst = z => { if (Date.now() < ruhig) return null; const n = z.closest('[data-sonst]'), eigen = z.closest(EIGEN); return n && !(eigen && n.contains(eigen)) ? n : null; };
let ruhig = 0;
/** Dieser Tipp hatte schon einen Zweck (Auswahl aufheben): kein Fenster dazu */
export const ohneSonst = () => { ruhig = Date.now() + 700; };

document.addEventListener('click', e => {
  if (Date.now() < sperre) { sperre = 0; e.preventDefault(); e.stopPropagation(); return; }
  const el = e.target.closest('[data-akt]') ?? sonst(e.target);
  const f = el && aktionen[el.dataset.akt ?? el.dataset.sonst];
  if (f) { if (el.tagName !== 'A') e.preventDefault(); f(el, e); }
}, true);

let uhr = null, start = null, lang = false;
const ab = () => { clearTimeout(uhr); uhr = null; };
document.addEventListener('pointerdown', e => {
  sperre = 0;
  lang = false;
  const el = e.target.closest?.('[data-halten]');
  if (!el || !e.isPrimary || e.button) return;
  start = [e.clientX, e.clientY];
  ab();
  uhr = setTimeout(() => { uhr = null; lang = true; schluckeKlick(); vibriere(12); gehalten[el.dataset.halten]?.(el, ...start); }, 480);
});
document.addEventListener('pointermove', e => { if (uhr && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 9) ab(); });
// Auch wer sehr lange drückt: Das Loslassen darf das Menü nicht gleich wieder schließen.
document.addEventListener('pointerup', () => { ab(); if (lang) { lang = false; schluckeKlick(); } });
document.addEventListener('pointercancel', ab);
document.addEventListener('contextmenu', e => {
  if (e.target.closest?.('input,textarea')) return;
  e.preventDefault();
  // Rechtsklick mit Maus = langes Drücken
  const el = e.target.closest?.('[data-halten]');
  if (el && e.pointerType === 'mouse') { ab(); gehalten[el.dataset.halten]?.(el, e.clientX, e.clientY); }
});
