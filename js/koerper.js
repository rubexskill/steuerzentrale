// Körpermodell: welche Muskeln diese Woche wie stark trainiert wurden, als SVG von vorne und hinten.
import { roh } from './hilfe.js';
import { PFADE } from './koerper-pfade.js';

/** Muskelgruppe → Name und Flächen in der Zeichnung */
export const MUSKELN = {
  schultern: { name: 'Schultern', teile: ['deltoids'] },
  brust: { name: 'Brust', teile: ['chest'] },
  bizeps: { name: 'Bizeps', teile: ['biceps'] },
  trizeps: { name: 'Trizeps', teile: ['triceps'] },
  unterarme: { name: 'Unterarme', teile: ['forearm'] },
  bauch: { name: 'Bauch', teile: ['abs'] },
  seite: { name: 'seitl. Bauch', teile: ['obliques'] },
  ruecken: { name: 'Rücken', teile: ['trapezius', 'upper-back', 'lower-back'] },
  oberschenkel: { name: 'Beine', teile: ['quadriceps', 'adductors', 'hamstring'] },
  po: { name: 'Po', teile: ['gluteal'] },
  waden: { name: 'Waden', teile: ['calves', 'tibialis'] },
};

/** Was ein Training trifft: 2 = Hauptmuskel, 1 = hilft mit */
export const TRAININGS = {
  Push: { brust: 2, schultern: 2, trizeps: 2 },
  Pull: { ruecken: 2, bizeps: 2, unterarme: 1 },
  Beine: { oberschenkel: 2, po: 2, waden: 1 },
  Oberkörper: { brust: 2, ruecken: 2, schultern: 1, bizeps: 1, trizeps: 1 },
  Unterkörper: { oberschenkel: 2, po: 2, waden: 2 },
  Ganzkörper: { brust: 1, ruecken: 1, schultern: 1, oberschenkel: 1, bauch: 1, po: 1 },
  Bauch: { bauch: 2, seite: 2 },
  Hockey: { oberschenkel: 1, waden: 1, unterarme: 1 },
  Laufen: { oberschenkel: 1, waden: 1 },
  Mobility: {},
};

/** Punkte je Muskel in einer Woche. Ab 2 = stark, 1 = mittel. */
export function belastet(trainings, von, bis) {
  const p = {};
  for (const t of trainings) {
    if (!(t.datum >= von && t.datum <= bis)) continue;
    const m = t.muskeln && typeof t.muskeln === 'object' ? t.muskeln : TRAININGS[t.art] ?? {};
    for (const [k, n] of Object.entries(m)) if (k in MUSKELN) p[k] = (p[k] ?? 0) + (Number(n) || 0);
  }
  return p;
}
const FEHLT_AUS = ['brust', 'schultern', 'ruecken', 'bizeps', 'bauch', 'oberschenkel', 'waden'];
export const fehlend = p => FEHLT_AUS.filter(k => !p[k]).map(k => MUSKELN[k].name);

const VON = Object.fromEntries(Object.entries(MUSKELN).flatMap(([k, m]) => m.teile.map(t => [t, k])));
const REIHE = { vorne: '45 80 634 1272', hinten: '769 80 634 1272' };

/** SVG des Körpers. seite: 'vorne' | 'hinten' */
export function koerper(p = {}, seite = 'vorne') {
  const id = 'k' + seite + JSON.stringify(p).replace(/\W/g, ''), teile = PFADE[seite];
  const stark = [], rest = [];
  for (const [slug, d] of Object.entries(teile)) {
    if (slug === 'umriss') continue;
    const n = p[VON[slug]] ?? 0, muskel = slug in VON;
    if (n >= 2) stark.push(d);
    else rest.push(`<path d="${d}" fill="url(#${id}${n >= 1 ? 'm' : muskel ? 'g' : 'h'})"/>`);
  }
  const text = Object.entries(MUSKELN).filter(([k]) => p[k]).map(([k, m]) => `${m.name} ${p[k] >= 2 ? 'stark' : 'mittel'}`).join(', ') || 'noch nichts trainiert';
  const v = (n, a, b) => `<linearGradient id="${id}${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  return roh(`<svg viewBox="${REIHE[seite]}" role="img" aria-label="Muskelkarte ${seite}: ${text}"><defs>${v('s', '#A4FFC0', '#25C255')}${v('m', '#2BA458', '#17703A')}${v('g', '#505057', '#36363C')}${v('h', '#46464C', '#37373C')}${v('u', '#26262A', '#19191C')}
<filter id="${id}f" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="17"/></filter></defs>
<path d="${teile.umriss}" fill="url(#${id}u)" stroke="rgba(255,255,255,.13)" stroke-width="3"/>${rest.join('')}
${stark.length ? `<g fill="#30D158" opacity=".85" filter="url(#${id}f)">${stark.map(d => `<path d="${d}"/>`).join('')}</g><g fill="url(#${id}s)">${stark.map(d => `<path d="${d}"/>`).join('')}</g>` : ''}</svg>`);
}
