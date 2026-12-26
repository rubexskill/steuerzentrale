// Nach links wischen wie in iOS-Mail: kurz = roter Löschen-Knopf bleibt stehen, ganz durch = löscht direkt.
// Gilt für alles mit data-wisch (siehe zeile() in eintraege.js) und für die Blöcke im Tagesplan.
import { vibriere, klemme } from './hilfe.js';
import { schluckeKlick } from './akt.js';
import { loesche, arten, finde } from './eintraege.js';

const KNOPF = 84;                        // Breite des Knopfs, wenn er stehen bleibt
let geste = null, auf = null;            // laufendes Wischen; Zeile, deren Knopf gerade zu sehen ist

const setze = (w, x, sanft) => {
  const { el, knopf } = w;
  w.x = x;
  for (const e of [el, knopf]) e.classList.toggle('gleitet', !!sanft);
  el.style.transform = x ? `translateX(${x}px)` : '';
  // Nur nach links abschneiden, damit nichts aus der Kachel ragt
  el.style.clipPath = x && !w.block ? `inset(-1rem -1rem -1rem ${-x}px)` : '';
  knopf.style.width = Math.max(0, -x - 4) + 'px';
};
const weg = w => { w.knopf.remove(); w.el.classList.remove('gleitet', 'gewischt'); w.el.style.transform = w.el.style.clipPath = ''; };

function zu(w = auf) {
  if (!w) return;
  if (auf === w) auf = null;
  setze(w, 0, true);
  setTimeout(() => weg(w), 240);
}

function beginne(el, art, id, block) {
  const feld = el.parentElement, knopf = Object.assign(document.createElement('button'), { className: 'wischweg', textContent: 'Löschen', type: 'button' });
  if (getComputedStyle(feld).position === 'static') feld.style.position = 'relative';
  Object.assign(knopf.style, { top: el.offsetTop + 'px', height: el.offsetHeight + 'px', right: feld.clientWidth - el.offsetLeft - el.offsetWidth + 'px' });
  const w = { el, knopf, art, id, block, x: 0, breite: el.offsetWidth };
  // Bei kurzen Blöcken wäre „ganz durch“ sonst schon ein Zucken.
  w.durch = block ? klemme(w.breite * .55, 170, 240) : Math.max(w.breite * .55, KNOPF + 50);
  knopf.addEventListener('click', () => loescheSanft(w));
  el.classList.add('gewischt');
  feld.append(knopf);
  return w;
}

function loescheSanft(w) {
  if (auf === w) auf = null;
  if (!w.el.isConnected) return loesche([[w.art, w.id]]);
  vibriere(12);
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
  if (voll !== !!w.voll) { w.voll = voll; w.knopf.classList.toggle('voll', voll); vibriere(10); }
  setze(w, klemme(x, -Math.max(w.breite, w.durch + 40), 0));
}
function lasseLos(w) {
  if (!w.el.isConnected) { weg(w); return; }
  if (w.voll) return loescheSanft(w);
  if (-w.x < KNOPF * .45) return zu(w);
  auf = w;
  setze(w, -KNOPF, true);
}
const ende = (e, abbruch) => {
  if (!geste || e.pointerId !== geste.pid) return;
  const g = geste;
  geste = null;
  if (g.an) { schluckeKlick(); if (abbruch) zu(g.w); else lasseLos(g.w); } else if (g.nurZu) { schluckeKlick(); if (g.w) zu(g.w); }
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
