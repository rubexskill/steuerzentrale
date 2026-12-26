// Das Gehirn: Punktwolke mit zwei Hälften, Windungen, Schläfenlappen, Kleinhirn und Hirnstamm. Jeder Bereich der Zentrale ist eine Region.
// Achsen: x = vorn (−) nach hinten (+), y = oben, z = zu den Seiten. Rechnet nur, zeichnet nicht.
import { klemme } from './hilfe.js';

/** Bereich → Name, Farbe (0–1) und Region im Gehirn: Mitte und Ausdehnung */
export const BEREICHE = {
  projekte: { name: 'Projekte', farbe: [1, .62, .04], ort: [-.62, .08, .3], weit: [.26, .3, .18] },          // Stirnlappen
  schule: { name: 'Schule', farbe: [.25, .56, 1], ort: [.12, .46, .28], weit: [.34, .16, .16] },             // Scheitellappen
  ideen: { name: 'Ideen', farbe: [1, .84, .04], ort: [-.16, -.36, .42], weit: [.36, .12, .1] },              // Schläfenlappen
  gym: { name: 'Gym & Health', farbe: [.19, .82, .35], ort: [.6, -.58, .24], weit: [.2, .1, .18] },          // Kleinhirn: Bewegung
  ich: { name: 'Regeln & Ich', farbe: [.69, .4, 1], ort: [-.1, .06, .2], weit: [.24, .16, .14] },            // Mitte
  archiv: { name: 'Archiv', farbe: [.6, .62, .68], ort: [.62, .06, .3], weit: [.24, .28, .18] },             // Hinterhauptslappen
};
export function bereich(pfad) {
  const p = pfad.toLowerCase();
  if (/(^|\/)archiv\//.test(p)) return 'archiv';
  if (/schul|klausur|abitur|lernplan|hausaufg/.test(p)) return 'schule';
  if (/gym|health|gesund|fitness|training|ernährung|schlaf/.test(p)) return 'gym';
  if (/idee|inbox|prompt|werkzeug/.test(p)) return 'ideen';
  if (/^(projekte|auftraege|video-review)\//.test(p)) return 'projekte';
  return 'ich';
}
/** Von heiß nach ruhig: das Neueste glüht rot */
export const GLUT = [[1, .2, .12], [1, .5, .08], [1, .84, .2], [.3, .92, .4], [.25, .85, .95]];
export const farbeAls = f => `rgb(${f.map(v => Math.round(v * 255)).join(',')})`;

// ── Zufall und Rauschen, immer gleich ────────────────────
const wuerfel = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const eck = (x, y, z, u, v, w) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245); h = (h ^ (h >>> 16)) & 15;
  const a = h < 8 ? u : v, b = h < 4 ? v : h === 12 || h === 14 ? u : w;
  return (h & 1 ? -a : a) + (h & 2 ? -b : b);
};
const weich = t => t * t * t * (t * (t * 6 - 15) + 10), misch = (a, b, t) => a + (b - a) * t;
function rauschen(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = x - X, v = y - Y, w = z - Z, a = weich(u), b = weich(v), c = weich(w);
  const e = (i, j, k) => eck(X + i, Y + j, Z + k, u - i, v - j, w - k);
  return misch(misch(misch(e(0, 0, 0), e(1, 0, 0), a), misch(e(0, 1, 0), e(1, 1, 0), a), b), misch(misch(e(0, 0, 1), e(1, 0, 1), a), misch(e(0, 1, 1), e(1, 1, 1), a), b), c);
}
const stufe = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ── Form ─────────────────────────────────────────────────
/** 0 = tief in einer Furche, 1 = oben auf einer Windung. Die Nulllinien des Rauschens schlängeln sich wie echte Windungen, auf ihnen sammeln sich die Punkte. */
function windung(x, y, z) {
  const f = 5.7, wx = rauschen(x * 2.1 + 9, y * 2.1, z * 2.1) * .28, wy = rauschen(x * 2.1, y * 2.1 + 5, z * 2.1) * .28;
  return 1 - stufe(.035, .14, Math.abs(rauschen((x + wx) * f, (y + wy) * f * 1.15, z * f)));
}
const TEILE = {
  /** Großhirn, eine Hälfte: d = Richtung auf der Einheitskugel mit z ≥ 0 */
  hirn([dx, dy, dz]) {
    let x = dx, y = dy * (dy > 0 ? .7 : .5), z = .03 + dz * .6;
    y += .06 * Math.exp(-(((x - .12) / .5) ** 2)) * Math.max(dy, 0) - .1 * Math.max(0, -x) ** 2 - .12 * Math.max(0, x) ** 2.4;
    z *= 1 - .26 * Math.max(0, -x) ** 1.6 - .2 * Math.max(0, x) ** 2.2;
    y -= .07 * Math.exp(-((z / .07) ** 2)) * Math.max(dy, 0);                                        // Längsspalte oben
    let w = windung(x, y, z);
    if (z > .16) {
      const quer = Math.abs(y - (-.2 + .34 * (x + .45))), hier = stufe(-.68, -.5, x) * (1 - stufe(.34, .52, x));       // Seitenfurche über dem Schläfenlappen
      w *= 1 - .95 * hier * (1 - stufe(.015, .06, quer));
      w *= 1 - .85 * (1 - stufe(.012, .045, Math.abs(x - (.1 - .3 * (.6 - y))))) * stufe(-.05, .05, y);                  // Zentralfurche
    }
    const k = 1 - .075 * (1 - w);
    return { r: [x * k, y * k, .02 + (z - .02) * k], n: [dx, dy / (dy > 0 ? .7 : .5), dz / .6], w };
  },
  schlaefe([dx, dy, dz]) {
    const x = -.14 + dx * .52, z = .33 + dz * .24, y = -.37 + dy * .2 + (x + .14) * .16, w = windung(x + 3, y, z), k = 1 - .1 * (1 - w);
    return { r: [-.14 + (x + .14) * k, -.37 + (y + .37) * k, .33 + (z - .33) * k], n: [dx / .52, dy / .2, dz / .24], w };
  },
  /** Kleinhirn: feine, fast waagerechte Rillen */
  klein([dx, dy, dz]) {
    const x = .6 + dx * .33, y = -.56 + dy * .23, z = dz * .5, w = stufe(-.5, .5, Math.sin((y + .1 * x + .25 * z * z) * 82)) * (1 - .8 * Math.exp(-((z / .05) ** 2))), k = 1 - .05 * (1 - w);
    return { r: [.6 + (x - .6) * k, -.56 + (y + .56) * k, z * k], n: [dx / .33, dy / .23, dz / .5], w };
  },
  /** Hirnstamm: läuft nach unten schmaler zu */
  stamm([dx, dy, dz], u) {
    const l = Math.hypot(dx, dz) || 1, r = misch(.15, .075, u) + .035 * Math.exp(-(((u - .22) / .13) ** 2)), y = misch(-.42, -1.02, u);
    return { r: [.2 + .16 * u + dx / l * r, y, dz / l * r], n: [dx / l, 0, dz / l], w: .75 };
  },
};
const drin = ([x, y, z], [a, b, c], [u, v, w]) => ((x - a) / u) ** 2 + ((y - b) / v) ** 2 + ((z - c) / w) ** 2 < 1;
const verdeckt = {
  hirn: r => drin(r, [-.14, -.37 + (r[0] + .14) * .16, .33], [.5, .19, .23]) || drin(r, [.6, -.56, 0], [.32, .22, .49]),
  schlaefe: ([x, y, z]) => y > -.16 + .34 * (x + .45) - .1 || (z < .2 && y > -.42),
  klein: ([x, y]) => y > -.36 && x < .75,
  stamm: ([x, y]) => y > -.46,
};

let wolke = null;
/** Punktwolke einmal rechnen: { anzahl, ort, normale, w, teil, netz (feine Linien), huelle (für den Bildausschnitt) } */
export function gehirn() {
  if (wolke) return wolke;
  const z = wuerfel(7), ort = [], normale = [], hell = [], teil = [];
  const mengen = [['hirn', 29000], ['schlaefe', 7000], ['klein', 6000], ['stamm', 900]];
  for (const [name, soll] of mengen) for (let da = 0, versuch = 0; da < soll && versuch < soll * 6; versuch++) {
    const y = z() * 2 - 1, w = z() * Math.PI * 2, l = Math.sqrt(1 - y * y), d = [Math.cos(w) * l, y, Math.sin(w) * l];
    if (name !== 'klein' && name !== 'stamm') d[2] = Math.abs(d[2]);
    const p = TEILE[name](d, z());
    if (verdeckt[name](p.r) || z() > (name === 'klein' ? .05 : .17) + .83 * p.w) continue;                  // in den Furchen liegen wenige Punkte
    const seite = name === 'klein' || name === 'stamm' || z() < .5 ? 1 : -1, nl = Math.hypot(...p.n), s = (z() - .5) * .014;
    ort.push(...p.r.map((v, i) => (i === 2 ? seite : 1) * (v + p.n[i] / nl * s)));
    normale.push(...p.n.map((v, i) => (i === 2 ? seite : 1) * v / nl));
    hell.push(p.w); teil.push(name);
    da++;
  }
  // Gut gemischt: Die Kachel zeichnet nur den Anfang der Liste und hat trotzdem ein ganzes Gehirn
  for (let i = hell.length - 1; i > 0; i--) {
    const j = Math.floor(z() * (i + 1));
    for (const l of [hell, teil]) [l[i], l[j]] = [l[j], l[i]];
    for (const l of [ort, normale]) for (let m = 0; m < 3; m++) [l[i * 3 + m], l[j * 3 + m]] = [l[j * 3 + m], l[i * 3 + m]];
  }
  const n = hell.length, bei = i => ort.slice(i * 3, i * 3 + 3), netz = [];
  for (let k = 0; k < 330; k++) {                                                      // feine Nervenbahnen von Punkt zu Punkt
    let i = Math.floor(z() * n), p = bei(i);
    for (let m = 0; m < 3; m++) {
      let best = null, d0 = 1;
      for (let v = 0; v < 90; v++) { const q = bei(Math.floor(z() * n)), d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (d > .1 && d < .26 && d < d0) { d0 = d; best = q; } }
      if (!best) break;
      netz.push([p, best]); p = best;
    }
  }
  const huelle = [];
  for (let k = 0; k < 90; k++) { const y = 1 - 2 * (k + .5) / 90, l = Math.sqrt(1 - y * y), w = k * 2.39996, d = [Math.cos(w) * l, y, Math.sin(w) * l]; let best = 0, b0 = -9; for (let i = 0; i < n; i += 5) { const s = ort[i * 3] * d[0] + ort[i * 3 + 1] * d[1] + ort[i * 3 + 2] * d[2]; if (s > b0) { b0 = s; best = i; } } huelle.push(bei(best)); }
  return (wolke = { anzahl: n, ort: new Float32Array(ort), normale: new Float32Array(normale), w: hell, teil, netz, huelle });
}

// ── Notizen einsetzen ────────────────────────────────────
/** Jede Notiz bekommt ihren Platz in der Region ihres Bereichs (p.r) und ihre Farbe (p.farbe). Die zuletzt bearbeiteten liegen vorn außen. */
export function setzeEin(netz, aktuell = []) {
  const rang = new Map(aktuell.map((a, i) => [a.pfad, i])), zahl = {};
  for (const p of netz.punkte) {
    p.bereich = bereich(p.pfad);
    const b = BEREICHE[p.bereich], k = zahl[p.bereich] = (zahl[p.bereich] ?? -1) + 1, z = wuerfel([...p.pfad].reduce((s, c) => (s * 31 + c.charCodeAt(0)) | 0, 7));
    p.farbe = b.farbe; p.aktuell = rang.get(p.pfad) ?? -1;
    const w = k * 2.39996 + z() * .6, h = z() * 2 - 1, l = Math.sqrt(1 - h * h), weit = Math.cbrt(.15 + .85 * z());
    p.r = [Math.cos(w) * l, h, Math.sin(w) * l].map((v, i) => b.ort[i] + v * weit * b.weit[i]);
    if (p.aktuell < 0) { if (k % 2) p.r[2] *= -1; } else p.r[2] = b.ort[2] + Math.abs(p.r[2] - b.ort[2]) + b.weit[2] * .5;
  }
  // Was zuletzt dran war, soll nicht aufeinander kleben: Schilder und Lichtspur brauchen Platz
  const A = netz.punkte.filter(p => p.aktuell >= 0);
  for (let k = 0; k < 40; k++) for (const p of A) for (const q of A) {
    if (p === q) continue;
    const dx = p.r[0] - q.r[0], dy = p.r[1] - q.r[1], d = Math.hypot(dx, dy) || .01;
    if (d < .34) { const f = (.34 - d) / d * .25; p.r[0] = klemme(p.r[0] + (dx || .01) * f, -.8, .8); p.r[1] = klemme(p.r[1] + dy * f, -.66, .56); q.r[0] = klemme(q.r[0] - dx * f, -.8, .8); q.r[1] = klemme(q.r[1] - dy * f, -.66, .56); }
  }
  // Nichts schwebt neben dem Gehirn
  for (const p of netz.punkte) if (p.bereich !== 'gym') { const [x, y, q] = p.r, d = Math.hypot(x / .84, y / (y > 0 ? .6 : .52), q / (.52 - .16 * Math.abs(x))); if (d > 1) p.r = [x / d, y / d, q / d]; }
  return netz;
}

/** Farbe und Größe je Wolkenpunkt: außen bläulich, ein Hauch Bereichsfarbe, und wo gerade etwas passiert, glüht es. glut: [{ r, farbe, kraft, weit }] */
export function faerbe(glut) {
  const G = gehirn(), aus = new Float32Array(G.anzahl * 4), z = wuerfel(21), B = Object.values(BEREICHE);
  for (let i = 0; i < G.anzahl; i++) {
    const x = G.ort[i * 3], y = G.ort[i * 3 + 1], q = Math.abs(G.ort[i * 3 + 2]), w = G.w[i], klein = G.teil[i] === 'klein', zufall = z();
    let f = klein ? [.16, .74, .86] : [misch(.13, .3, w * zufall), misch(.34, .62, w * zufall), 1];
    let nah = B[0], d0 = 9;
    for (const b of B) { const d = Math.hypot((x - b.ort[0]) / b.weit[0], (y - b.ort[1]) / b.weit[1]) / 2; if (d < d0) { d0 = d; nah = b; } }
    const hauch = .2 * (1 - stufe(.4, 1.1, d0));
    f = f.map((v, k) => misch(v, nah.farbe[k], hauch));
    let hell = (.2 + .8 * w) * (.3 + .7 * zufall);
    for (const g of glut) {
      const k = Math.exp(-((x - g.r[0]) ** 2 + (y - g.r[1]) ** 2 + ((q - Math.abs(g.r[2])) * .6) ** 2) / (g.weit * g.weit)) * g.kraft;
      f = f.map((v, m) => misch(v, g.farbe[m], Math.min(1, k * 1.25)));
      hell *= 1 + 1.5 * k;
    }
    const gross = 1 + (zufall > .97 ? 1.1 : zufall * .5);
    aus.set([f[0] * hell, f[1] * hell, f[2] * hell, gross], i * 4);
  }
  return aus;
}
