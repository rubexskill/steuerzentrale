// Nach links wischen wie in iOS-Mail: kurz = roter Löschen-Knopf bleibt stehen, ganz durch = löscht direkt.
// Gilt für alles mit data-wisch (siehe zeile() in eintraege.js) und für die Blöcke im Tagesplan.
import { vibriere, klemme } from './hilfe.js';
import { schluckeKlick } from './akt.js';
import { loesche, arten, finde } from './eintraege.js';
import { px, proBild, beginnt, endet } from './geste.js';

const KNOPF = 84;                        // Breite des Knopfs, wenn er stehen bleibt
let geste = null, auf = null;            // laufendes Wischen; Zeile, deren Knopf gerade zu sehen ist

/** Bewegt wird nur per transform. Der Knopf liegt fertig neben der Zeile und fährt in einem Ausschnitt mit herein. */
const setze = (w, x, sanft) => {
  w.x = x;
  if (!!w.sanft !== !!sanft) { w.sanft = sanft; for (const e of [w.el, w.knopf]) e.classList.toggle('gleitet', !!sanft); }
  const weit = `translate3d(${px(x)}px,0,0)`;
  w.el.style.transform = weit;
  w.knopf.style.transform = weit;
};
const weg = w => { w.bild.aus(); w.huelle.remove(); w.el.classList.remove('gleitet', 'gewischt'); w.el.style.transform = ''; w.feld.classList.remove('wischfeld'); };

function zu(w = auf) {
  if (!w) return;
  if (auf === w) auf = null;
  w.bild.aus();
  setze(w, 0, true);
  setTimeout(() => weg(w), 240);
}

function beginne(el, art, id, block) {
  const feld = el.parentElement;
  if (getComputedStyle(feld).position === 'static') feld.style.position = 'relative';   // vor dem Messen, sonst liegt der Knopf daneben
  const breite = el.offsetWidth, links = el.offsetLeft, oben = el.offsetTop, hoch = el.offsetHeight;
  // Bei kurzen Blöcken wäre „ganz durch“ sonst schon ein Zucken.
  const durch = block ? klemme(breite * .55, 170, 240) : Math.max(breite * .55, KNOPF + 50), ganz = Math.max(breite, durch + 40);
  const huelle = Object.assign(document.createElement('div'), { className: 'wischhuelle' });
  const knopf = Object.assign(document.createElement('button'), { className: 'wischweg', innerHTML: '<span>Löschen</span>', type: 'button' });
  huelle.style.cssText = `top:${oben}px;height:${hoch}px;left:${links + breite - ganz}px;width:${ganz}px`;
  huelle.append(knopf);
  const w = { el, knopf, huelle, feld, art, id, block, x: 0, breite, durch, ganz };
  w.bild = proBild(() => setze(w, w.soll));
  knopf.addEventListener('click', () => loescheSanft(w));
  el.classList.add('gewischt');
  if (!block) feld.classList.add('wischfeld');
  feld.append(huelle);
  return w;
}

function loescheSanft(w) {
  if (auf === w) auf = null;
  if (!w.el.isConnected) return loesche([[w.art, w.id]]);
  vibriere(12);
  w.bild.aus();
  setze(w, -Math.max(w.breite, w.block ? w.durch : 0), true);
  w.el.style.opacity = 0;
  setTimeout(() => { w.el.style.opacity = ''; weg(w); loesche([[w.art, w.id]]); }, 190);
}

document.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button || geste || e.target.closest?.('.wischweg')) return;
  if (auf && !auf.el.isConnected) auf = null;
  let zeile = e.target.closest?.('[data-wisch]');
  // Nur echte Einträge, nie Kacheln wie Wetter oder Gym
  if (zeile && !(arten[zeile.dataset.art] && finde(zeile.dataset.art, zeile.dataset.id))) zeile = null;
  if (auf) {
    const offen = auf, selbe = zeile === offen.el;
    if (!selbe) zu(offen);
    // Wie in iOS: Der Tipp schließt nur, er löst nichts aus.
    geste = { pid: e.pointerId, x: e.clientX, y: e.clientY, w: selbe ? offen : null, von: selbe ? offen.x : 0, nurZu: true };
    return;
  }
  if (zeile) geste = { pid: e.pointerId, x: e.clientX, y: e.clientY, zeile, von: 0 };
}, true);

addEventListener('pointermove', e => {
  if (!geste || e.pointerId !== geste.pid) return;
  if (!geste.an && document.querySelector('.menue')) { geste = null; return; }   // lange gedrückt: Menü ist offen
  const g = geste, dx = e.clientX - g.x, dy = e.clientY - g.y;
  if (!g.an) {
    if (Math.hypot(dx, dy) < 10) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.2 || (dx > 0 && !g.w) || (!g.w && !g.zeile?.isConnected)) { if (g.w) zu(g.w); geste = null; return; }
    g.an = true;
    beginnt();
    g.w ??= beginne(g.zeile, g.zeile.dataset.art, g.zeile.dataset.id, false);
    g.x = e.clientX;                       // ab hier ohne Sprung
    try { g.w.el.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ }
    return;
  }
  ziehe(g.w, g.von + dx);
});

/** Zeile auf x schieben (auch vom Tagesplan benutzt). */
function ziehe(w, x) {
  const voll = -x >= w.durch;
  if (voll !== !!w.voll) { w.voll = voll; vibriere(10); }
  w.soll = klemme(x, -w.ganz, 0);
  w.bild.soll();
}
function lasseLos(w) {
  if (!w.el.isConnected) { weg(w); return; }
  w.bild.aus();
  if (w.soll != null) setze(w, w.soll);
  if (w.voll) return loescheSanft(w);
  if (-w.x < KNOPF * .45) return zu(w);
  auf = w;
  setze(w, -KNOPF, true);
}
const ende = (e, abbruch) => {
  if (!geste || e.pointerId !== geste.pid) return;
  const g = geste;
  geste = null;
  if (g.an) { setTimeout(endet, 260); schluckeKlick(); if (abbruch) zu(g.w); else lasseLos(g.w); } else if (g.nurZu) { schluckeKlick(); if (g.w) zu(g.w); }
};
addEventListener('pointerup', e => ende(e, false));
addEventListener('pointercancel', e => ende(e, true));
// Sobald quer gewischt wird, darf die Seite nicht mehr mitrollen. Muss nicht-passiv sein.
document.addEventListener('touchmove', e => { if (geste?.an && e.cancelable) e.preventDefault(); }, { passive: false });
document.addEventListener('scroll', () => { if (auf) zu(); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape') zu(); });

/** Für den Tagesplan, der seine Gesten selbst verwaltet. */
export const blockWischen = { beginne: (el, id) => beginne(el, 'block', id, true), ziehe, lasseLos, abbruch: zu };
/** Dieser Tipp schließt nur einen offenen Löschen-Knopf. */
export const schliesstNur = () => !!geste?.nurZu;
