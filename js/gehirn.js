// Das Gehirn: eine feine Hülle aus Umriss und Windungslinien. Gefüllt wird sie nur von den echten Notizen der Zentrale.
// Jeder Bereich der Zentrale ist eine Region. Achsen: x = vorn (−) nach hinten (+), y = oben, z = zu den Seiten. Rechnet nur, zeichnet nicht.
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
/** Verschlungenes Rauschen: Seine Nulllinien schlängeln sich wie echte Windungen. */
const falten = (x, y, z) => {
  const f = 5, wx = rauschen(x * 1.8 + 9, y * 1.8, z * 1.8) * .2, wy = rauschen(x * 1.8, y * 1.8 + 5, z * 1.8) * .2;
  return rauschen((x + wx) * f, (y + wy) * f * 1.15, z * f);
};
/** 0 = in der Furche, 1 = oben auf einer Windung */
const windung = v => stufe(0, .34, Math.abs(v));
/**
 * Teile des Gehirns: Richtung d auf der Einheitskugel → r (Ort), n (Normale), k (Linien laufen dort, wo einer dieser Werte 0 ist; null = hier keine).
 */
const TEILE = {
  /** Großhirn, eine Hälfte: z ≥ 0 */
  hirn([dx, dy, dz]) {
    let x = dx, y = dy * (dy > 0 ? .7 : .5), z = .03 + dz * .6;
    y += .06 * Math.exp(-(((x - .12) / .5) ** 2)) * Math.max(dy, 0) - .1 * Math.max(0, -x) ** 2 - .12 * Math.max(0, x) ** 2.4;
    z *= 1 - .26 * Math.max(0, -x) ** 1.6 - .2 * Math.max(0, x) ** 2.2;
    // Zwei große Furchen geben dem Gehirn sein Gesicht: über dem Schläfenlappen und quer über den Scheitel
    const quer = y - (-.2 + .34 * (x + .45)) - .018 * Math.sin(x * 15 + 1), zentral = x - (.1 - .3 * (.6 - y)) - .028 * Math.sin(y * 17);
    const beiQuer = z > .16 && x > -.62 && x < .46, beiZentral = y > -.04 && z > .05, v = falten(x, y, z);
    let w = windung(v);
    w *= 1 - stufe(.12, .24, z) * stufe(-.7, -.5, x) * (1 - stufe(.34, .54, x)) * (1 - stufe(0, .07, Math.abs(quer)));
    w *= 1 - stufe(-.1, .08, y) * stufe(.02, .12, z) * (1 - stufe(0, .06, Math.abs(zentral)));
    const frei = (!beiQuer || Math.abs(quer) > .055) && (!beiZentral || Math.abs(zentral) > .05), s = 1 - .04 * (1 - w) * stufe(0, .22, dz) * (1 - .8 * stufe(.7, .95, Math.abs(dx)));   // an der Mittelspalte und den Enden glatt
    y -= .07 * Math.exp(-((z / .07) ** 2)) * Math.max(dy, 0);                                        // Längsspalte oben
    return { r: [x * s, y * s, .02 + (z - .02) * s], n: [dx, dy / (dy > 0 ? .7 : .5), dz / .6], k: [frei && dz > .06 ? v : null, beiQuer ? quer : null, beiZentral ? zentral : null] };
  },
  schlaefe([dx, dy, dz]) {
    const x = -.14 + dx * .52, z = .33 + dz * .24, y = -.37 + dy * .2 + (x + .14) * .16, v = falten(x + 3, y, z), s = 1 - .05 * (1 - windung(v));
    return { r: [-.14 + (x + .14) * s, -.37 + (y + .37) * s, .33 + (z - .33) * s], n: [dx / .52, dy / .2, dz / .24], k: [v] };
  },
  /** Kleinhirn: feine, fast waagerechte Rillen */
  klein([dx, dy, dz]) {
    const x = .6 + dx * .33, y = -.56 + dy * .23, z = dz * .5;
    return { r: [x, y, z], n: [dx / .33, dy / .23, dz / .5], k: [Math.sin((y + .1 * x + .25 * z * z) * 62)] };
  },
  /** Hirnstamm: läuft nach unten schmaler zu. Hier ist dy die Höhe. */
  stamm([dx, dy, dz]) {
    const u = (1 - dy) / 2, l = Math.hypot(dx, dz) || 1, r = misch(.15, .075, u) + .035 * Math.exp(-(((u - .22) / .13) ** 2)), y = misch(-.42, -.94, u);
    return { r: [.2 + .16 * u + dx / l * r, y, dz / l * r], n: [dx / l, 0, dz / l], k: [Math.sin(u * 40) * (u < .42 ? 1 : NaN)] };
  },
};
const drin = ([x, y, z], [a, b, c], [u, v, w]) => ((x - a) / u) ** 2 + ((y - b) / v) ** 2 + ((z - c) / w) ** 2 < 1;
const verdeckt = {
  hirn: r => drin(r, [-.14, -.37 + (r[0] + .14) * .16, .33], [.5, .19, .23]) || drin(r, [.6, -.56, 0], [.32, .22, .49]),
  schlaefe: ([x, y, z]) => y > -.16 + .34 * (x + .45) - .1 || (z < .2 && y > -.42),
  klein: ([x, y]) => y > -.36 && x < .75,
  stamm: ([x, y]) => y > -.46,
};

let form = null;
/**
 * Die Hülle einmal rechnen: { ort, normale, sicht, ecken, grob } (Dreiecksnetz, zeigt nur den leuchtenden Rand; grob = ein Viertel der Dreiecke für die Kachel),
 * falten (Windungen als fertige Listen für die Grafik, 6 Ecken je Strecke), huelle (für den Bildausschnitt).
 * Als Generator, damit das Rechnen in kleinen Häppchen geht und die App dabei nicht hängt.
 */
function* rechne() {
  const ort = [], normale = [], sicht = [], ecken = [], grob = [], teil = [], linien = [], bahnen = [];
  for (const [name, breit, hoch, seiten] of [['hirn', 150, 44, [1, -1]], ['schlaefe', 72, 36, [1, -1]], ['klein', 64, 44, [1]], ['stamm', 28, 16, [1]]]) {
    const halb = seiten.length === 2 && name === 'hirn', gitter = [];
    for (let j = 0; j <= hoch; j++) for (let i = 0; i < breit; i++) {
      const w = i / breit * Math.PI * 2, h = j / hoch * Math.PI * (halb ? .5 : 1), s = Math.sin(h), c = Math.cos(h);
      const d = halb ? [Math.cos(w) * s, Math.sin(w) * s, c] : [Math.cos(w) * s, c, Math.sin(w) * s], p = TEILE[name](name === 'stamm' ? [Math.cos(w), 1 - 2 * j / hoch, Math.sin(w)] : d), l = Math.hypot(...p.n) || 1;
      if (i === breit - 1) yield;
      gitter.push({ r: p.r, n: p.n.map(v => v / l), k: p.k, weg: verdeckt[name](p.r), da: name === 'schlaefe' ? 1 - stufe(-.42, -.24, p.r[1] - .34 * (p.r[0] + .45)) : name === 'stamm' ? stufe(0, .3, j / hoch) * (1 - stufe(.55, 1, j / hoch)) : 1 });
    }
    // Normalen aus der wirklichen Form: So folgt der leuchtende Rand den Windungen
    if (halb || name === 'schlaefe') for (let j = 1; j < hoch; j++) for (let i = 0; i < breit; i++) {
      if (!i) yield;
      const q = (a, b) => gitter[(j + b) * breit + (i + a + breit) % breit].r, [a, b, c, d] = [q(1, 0), q(-1, 0), q(0, 1), q(0, -1)], u = a.map((v, m) => v - b[m]), v = c.map((w, m) => w - d[m]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], g = gitter[j * breit + i], l = Math.hypot(...n), um = l < 1e-9 ? 0 : Math.sign(n[0] * g.n[0] + n[1] * g.n[1] + n[2] * g.n[2]) / l;
      if (um) { const m = g.n.map((w, k) => w + n[k] * um * .8), ml = Math.hypot(...m); g.n = m.map(w => w / ml); }
    }
    const zellen = [];
    for (let j = 0; j < hoch; j++) for (let i = 0; i < breit; i++) { const a = j * breit + i, b = j * breit + (i + 1) % breit; zellen.push([a, b, a + breit], [b, b + breit, a + breit]); }
    for (const seite of seiten) {
      yield;
      let zahl = 0;
      const von = sicht.length, um = v => [v[0], v[1], v[2] * seite];
      for (const g of gitter) { ort.push(...um(g.r)); normale.push(...um(g.n)); sicht.push(g.weg ? 0 : g.da); teil.push(name); }
      for (const z of zellen) if (z.some(i => !gitter[i].weg)) ecken.push(...z.map(i => von + i));
      for (let j = 0; j < hoch; j += 2) for (let i = 0; i < breit; i += 2) { const a = j * breit + i, b = j * breit + (i + 2) % breit, u = 2 * breit; for (const z of [[a, b, a + u], [b, b + u, a + u]]) if (z.some(q => !gitter[q].weg)) grob.push(...z.map(q => von + q)); }
      // Wo ein Linienwert sein Vorzeichen wechselt, läuft eine Furche durch das Dreieck
      for (const z of zellen) for (let m = 0; m < gitter[z[0]].k.length; m++) {
        if (!(++zahl % 600)) yield;
        const g = z.map(i => gitter[i]), k = g.map(q => q.k[m]), treffer = [];
        if (k.some(v => v == null || Number.isNaN(v)) || g.some(q => q.weg || q.da < .3)) continue;
        for (let e = 0; e < 3; e++) { const f = (e + 1) % 3; if ((k[e] < 0) !== (k[f] < 0)) { const u = k[e] / (k[e] - k[f]), auf = n => um(g[e][n].map((v, i) => misch(v, g[f][n][i], u))); treffer.push([auf('r'), auf('n')]); } }
        if (treffer.length === 2) { linien.push([treffer[0][0], treffer[1][0], treffer[0][1], treffer[1][1], m ? 1 : name === 'klein' ? .5 : .62]); bahnen.push(name); }
      }
    }
  }
  yield;
  const n = sicht.length, huelle = [];
  for (let k = 0; k < 120; k++) {
    if (!(k % 10)) yield;
    const y = 1 - 2 * (k + .5) / 120, l = Math.sqrt(1 - y * y), w = k * 2.39996, a = Math.cos(w) * l, c = Math.sin(w) * l;
    let best = 0, b0 = -9;
    for (let i = 0; i < n; i += 5) { if (sicht[i] < .4) continue; const s = ort[i * 3] * a + ort[i * 3 + 1] * y + ort[i * 3 + 2] * c; if (s > b0) { b0 = s; best = i; } }
    huelle.push(ort.slice(best * 3, best * 3 + 3));
  }
  const m = linien.length, falten = { anzahl: m * 6, a: new Float32Array(m * 18), b: new Float32Array(m * 18), n: new Float32Array(m * 18), e: new Float32Array(m * 18) };
  for (let i = 0; i < m; i++) {
    if (!(i % 800)) yield;
    const [a, b, na, nb, hell] = linien[i];
    for (let q = 0; q < 6; q++) { const o = i * 18 + q * 3, [x, y] = ECKEN[q]; falten.a.set(a, o); falten.b.set(b, o); falten.n.set(x ? nb : na, o); falten.e[o] = x; falten.e[o + 1] = y; falten.e[o + 2] = hell; }
  }
  form = { anzahl: n, ort: new Float32Array(ort), normale: new Float32Array(normale), sicht: new Float32Array(sicht), ecken: new Uint16Array(ecken), grob: new Uint16Array(grob), teil, linien, bahnen, falten, huelle };
}
/** Ein Strich ist ein schmales Viereck aus zwei Dreiecken: [Anfang 0 oder Ende 1, Seite −1 oder 1] */
export const ECKEN = [[0, -1], [0, 1], [1, -1], [1, -1], [0, 1], [1, 1]];
const leere = g => { while (!g.next().done); };
export function gehirn() { if (!form) leere(rechne()); return form; }
let fertig = null;
/** Alles in Häppchen von höchstens 6 ms vorbereiten. Danach liefern gehirn() und plaetze() sofort. */
export const bereit = () => (fertig ??= new Promise(ok => {
  const { port1, port2 } = new MessageChannel(), g = (function* () { if (!form) yield* rechne(); if (!reihen) yield* reihe(); })();
  port1.onmessage = () => { const t = performance.now(); let q; do q = g.next(); while (!q.done && performance.now() - t < 6); if (q.done) { port1.close(); ok(); } else port2.postMessage(0); };
  port2.postMessage(0);
}));

// ── Notizen einsetzen ────────────────────────────────────
/** Zu welcher Region gehört ein Ort im Großhirn? */
const region = r => {
  let nah = 'ich', d0 = 1e9;
  for (const k of ['projekte', 'schule', 'ich', 'archiv']) { const b = BEREICHE[k], d = Math.hypot((r[0] - b.ort[0]) / b.weit[0], (r[1] - b.ort[1]) / b.weit[1], (Math.abs(r[2]) - b.ort[2]) / b.weit[2] * .4); if (d < d0) { d0 = d; nah = k; } }
  return nah;
};
const REIHE = 160;
let reihen = null;
/** Feste Plätze je Region. Jeder nächste liegt da, wo noch am meisten frei ist: So füllt sich das Gehirn gleichmäßig, egal wie viele Notizen es gibt. */
export function plaetze() { if (!reihen) leere(reihe()); return reihen; }
function* reihe() {
  const z = wuerfel(11), auswahl = Object.fromEntries(Object.keys(BEREICHE).map(k => [k, []]));
  const innen = (name, mitte, eng) => {
    const h = z() * 2 - 1, w = z() * Math.PI * 2, l = Math.sqrt(1 - h * h), d = [Math.cos(w) * l, h, Math.sin(w) * l], t = Math.cbrt(.04 + .96 * z()) * eng;
    if (name === 'hirn') d[2] = Math.abs(d[2]);
    const r = TEILE[name](d).r.map((v, i) => mitte[i] + (v - mitte[i]) * t);
    if (name !== 'klein' && z() < .5) r[2] *= -1;
    return r;
  };
  for (let k = 0; k < 4000; k++) { if (!(k % 200)) yield; const r = innen('hirn', [0, .04, .2], .9); if (!verdeckt.hirn([r[0], r[1], Math.abs(r[2])])) auswahl[region(r)].push(r); }
  for (let k = 0; k < 900; k++) { const r = innen('schlaefe', [-.14, -.37, .33], .84); if (r[1] < -.26 + .34 * (r[0] + .45)) auswahl.ideen.push(r); auswahl.gym.push(innen('klein', [.6, -.56, 0], .86)); }
  const alle = {};
  for (const [k, l] of Object.entries(auswahl)) {
    const m = BEREICHE[k].ort, liste = l.slice(0, 700), weit = liste.map(r => 9 + Math.hypot(r[0] - m[0], r[1] - m[1], Math.abs(r[2]) - m[2])), aus = [];
    let i = weit.indexOf(Math.min(...weit));
    while (aus.length < Math.min(REIHE, liste.length)) {
      const p = liste[i]; aus.push(p);
      if (!(aus.length % 20)) yield;
      // Von der Seite gesehen zählt der Abstand mehr als in die Tiefe
      let best = 0;
      for (let j = 0; j < liste.length; j++) { const q = liste[j], d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (Math.abs(q[2]) - Math.abs(p[2])) ** 2 * .3 + (q[2] * p[2] < 0 ? .0025 : 0); if (d < weit[j]) weit[j] = d; if (weit[j] > weit[best]) best = j; }
      i = best;
    }
    alle[k] = aus;
  }
  reihen = alle;
}

/**
 * Jede Notiz behält ihren Platz, neue bekommen den nächsten freien in ihrer Region.
 * gemerkt = { pfad: nummer } vom letzten Mal. Ergebnis: { platz: { pfad: nummer }, neu: [pfad] }
 */
export function verteile(pfade, gemerkt = {}) {
  const platz = {}, belegt = {}, neu = [];
  for (const p of pfade) { const n = Object.hasOwn(gemerkt, p) ? gemerkt[p] : null, b = belegt[bereich(p)] ??= new Set(); if (Number.isInteger(n) && n >= 0 && !b.has(n)) { b.add(n); platz[p] = n; } else neu.push(p); }
  for (const p of neu) { const b = belegt[bereich(p)]; let n = 0; while (b.has(n)) n++; b.add(n); platz[p] = n; }
  return { platz, neu };
}

/** Setzt die Notizen ein: Bereich, Farbe, Ort (p.r) und Rang unter den zuletzt bearbeiteten (p.aktuell, −1 = keiner). Die zuletzt bearbeiteten liegen auf der Seite, die man sieht. */
export function setzeEin(netz, aktuell = [], platz = verteile(netz.punkte.map(p => p.pfad)).platz) {
  const rang = new Map(aktuell.map((a, i) => [a.pfad, i])), R = plaetze();
  for (const p of netz.punkte) {
    p.bereich = bereich(p.pfad); p.farbe = BEREICHE[p.bereich].farbe; p.aktuell = rang.get(p.pfad) ?? -1;
    const l = R[p.bereich], n = platz[p.pfad] ?? 0, runde = Math.floor(n / l.length);
    p.r = [...l[n % l.length]];
    if (runde) { const z = wuerfel(n * 97 + 5); p.r = p.r.map(v => v + (z() - .5) * .07); }     // mehr Notizen als Plätze: knapp daneben
    if (p.aktuell >= 0) p.r[2] = Math.abs(p.r[2]);
  }
  return netz;
}
