// Ausgabe des Modells → Text. Drei Schritte: beste Zeichenfolge lesen, Fachwörter prüfen („Hokai“ → „Hockey“), schön schreiben.
// Fachwörter: Das Modell sagt je 80 ms, wie wahrscheinlich jede Silbe ist. Für jedes Wort aus der Liste wird nachgerechnet, ob es an einer
// Stelle fast genauso gut passt wie das Gehörte. Nur dann wird es ersetzt. Reine Rechnung, ohne Oberfläche.
const LEER = 1024, BREITE = 1025;

/** woerter.txt → { silben: [Text], nach: Map(Text → Nummer), max } */
export function liesSilben(text) {
  const silben = text.trim().split('\n').map(z => z.slice(0, z.lastIndexOf(' ')));
  return { silben, nach: new Map(silben.map((s, i) => [s, i]).filter(([s]) => !/^<.*>$/.test(s))), max: Math.max(...silben.map(s => s.length)) };
}

/** Beste Silbe je Bild → Wörter mit Anfang, Ende (Bilder) */
function lese(L, n, silben) {
  const W = [];
  let vor = -1;
  for (let i = 0; i < n; i++) {
    let m = 0; const o = i * BREITE;
    for (let k = 1; k < BREITE; k++) if (L[o + k] > L[o + m]) m = k;
    if (m !== vor && m !== LEER && m) {
      const s = silben[m];
      if (s.startsWith('▁') || !W.length) W.push({ s: s.replace('▁', ''), a: i, e: i }); else { W.at(-1).s += s; W.at(-1).e = i; }
    } else if (m === vor && m !== LEER && W.length) W.at(-1).e = i;
    vor = m;
  }
  return W.filter(w => w.s);
}

/** Beste Wahrscheinlichkeit, dass in den Bildern a–e genau `wort` gesagt wurde (CTC, alle Silbentrennungen) */
function passt(L, a, e, wort, S) {
  const n = wort.length, N = n + 1, kanten = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j <= Math.min(n, i + S.max); j++) { const k = S.nach.get(wort.slice(i, j)); if (k != null) kanten.push([i, j, k]); }
  // Zustand: an Stelle p nach einer Pause (P) oder mitten in Silbe z (K)
  let P = new Float64Array(N).fill(-Infinity), K = new Float64Array(kanten.length).fill(-Infinity);
  P[0] = 0;
  for (let t = a; t <= e; t++) {
    const o = t * BREITE, P2 = new Float64Array(N).fill(-Infinity), K2 = new Float64Array(kanten.length).fill(-Infinity);
    for (let p = 0; p < N; p++) P2[p] = P[p] + L[o + LEER];
    for (let z = 0; z < kanten.length; z++) { const [, j] = kanten[z]; if (K[z] + L[o + LEER] > P2[j]) P2[j] = K[z] + L[o + LEER]; }
    for (let z = 0; z < kanten.length; z++) {
      const [i, , k] = kanten[z];
      let b = Math.max(K[z], P[i]);
      for (let y = 0; y < kanten.length; y++) if (kanten[y][1] === i && kanten[y][2] !== k && K[y] > b) b = K[y];
      K2[z] = b + L[o + k];
    }
    P = P2; K = K2;
  }
  let b = P[n];
  for (let z = 0; z < kanten.length; z++) if (kanten[z][1] === n) b = Math.max(b, K[z]);
  return b;
}
const klein = s => s.toLowerCase().replaceAll('ä', 'a').replaceAll('ö', 'o').replaceAll('ü', 'u').replaceAll('ß', 'ss').replace(/[^a-z0-9]/g, '');
function abstand(a, b) {
  let v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const z = [i]; for (let j = 1; j <= b.length; j++) z[j] = Math.min(z[j - 1] + 1, v[j] + 1, v[j - 1] + (a[i - 1] !== b[j - 1])); v = z; }
  return v[b.length];
}

/** Kleine Wörter, die nie in einem Fachwort verschwinden dürfen: „Klausur in Geschichte“ */
const KLEINE = /^(?:der|die|das|den|dem|des|ein|eine[nmrs]?|in|im|ins|am|an|auf|um|zu|zum|zur|und|oder|ist|ich|es|mit|nach|vor|von|vom|bis|ab|nur|noch|nicht|kein|früh|spät|heute|morgen|für|bei|beim|wie|uhr)$/i;
/** Fachwörter dort einsetzen, wo sie fast genauso gut passen wie das Gehörte. `mut` = erlaubter Abstand je Buchstabe.
 *  „Gym|Dschim“ = wird Gym geschrieben, auch wenn es wie Dschim klingt. */
function fachwoerter(L, n, W, S, roheListe, mut) {
  const liste = roheListe.flatMap(z => { const [wort, ...anders] = z.split('|'); return [wort, ...anders].map(a => [wort, a]); });
  const ist = i => /[\p{L}\d]/u.test(W[i].s), bekannt = new Set(liste.map(([w]) => klein(w))), tausch = [];
  for (let i = 0; i < W.length; i++) for (let j = i; j < Math.min(W.length, i + 3); j++) {
    if (!ist(i) || !ist(j)) continue;
    const teil = W.slice(i, j + 1), roh = klein(teil.map(w => w.s).join(''));
    if (!roh || teil.some(w => bekannt.has(klein(w.s))) || (j > i && teil.some(w => KLEINE.test(w.s)))) continue;
    // Ein Bild Luft an jeder Seite, aber nie in das Nachbarwort hinein
    const a = Math.max(0, i ? W[i - 1].e + 1 : 0, W[i].a - 1), e = Math.min(n - 1, j + 1 < W.length ? W[j + 1].a - 1 : n - 1, W[j].e + 2);
    let gut = 0;
    for (let t = a; t <= e; t++) { let m = -Infinity; for (let k = t * BREITE, z = k + BREITE; k < z; k++) if (L[k] > m) m = L[k]; gut += m; }
    for (const [wort, gesagt] of liste) {
      const w = klein(gesagt);
      if (Math.abs(w.length - roh.length) > Math.max(2, w.length * .4) || abstand(w, roh) > Math.max(1, Math.ceil(w.length * .55))) continue;
      const verlust = gut - Math.max(passt(L, a, e, '▁' + gesagt, S), passt(L, a, e, '▁' + gesagt.toLowerCase(), S));
      if (verlust < mut * w.length) tausch.push({ i, j, wort, wert: verlust / w.length - (j - i) * .2 });
    }
  }
  tausch.sort((x, y) => x.wert - y.wert);
  const belegt = new Set(), neu = new Map();
  for (const t of tausch) { let frei = true; for (let i = t.i; i <= t.j; i++) if (belegt.has(i)) frei = false; if (!frei) continue; for (let i = t.i; i <= t.j; i++) belegt.add(i); neu.set(t.i, t); }
  const aus = [];
  for (let i = 0; i < W.length; i++) { const t = neu.get(i); if (t) { aus.push({ ...W[i], s: t.wort, e: W[t.j].e }); i = t.j; } else aus.push(W[i]); }
  return aus;
}

// ── Schön schreiben ──────────────────────────────────────
const EINER = ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
const ZEHNER = { zwanzig: 20, dreißig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 };
export const ZAHLEN = new Map([...EINER.map((w, i) => [w, i]), ['eins', 1], ['zwo', 2], ...Object.entries(ZEHNER)]);
for (const [z, n] of Object.entries(ZEHNER)) for (let i = 1; i < 10; i++) ZAHLEN.set(`${EINER[i]}und${z}`, n + i);
for (let h = 1; h < 10; h++) { const s = `${EINER[h]}hundert`; for (const [w, n] of [...ZAHLEN].filter(([, n]) => n < 100)) ZAHLEN.set(n ? s + w : s, h * 100 + n); if (h === 1) for (const [w, n] of [...ZAHLEN].filter(([, n]) => n < 100)) ZAHLEN.set(n ? 'hundert' + w : 'hundert', 100 + n); }
const ORDNUNG = new Map([['ersten', 1], ['dritten', 3], ['siebten', 7], ['achten', 8]]);
for (const [w, n] of ZAHLEN) if (n > 1 && n < 32 && ![3, 7, 8].includes(n)) ORDNUNG.set(w + (n < 20 ? 'ten' : 'sten'), n);
const MONAT = 'Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember';
const zahl = w => ZAHLEN.get(w.toLowerCase()), Z = '([a-zäöüß]+)';
const EINHEIT = 'Minuten?|Stunden?|Seiten?|Euro|Kilometer|Kilo|Gramm|Prozent|Mal|Tage|Wochen|Liter';

/** „achtzehn Uhr dreißig“ → „18:30 Uhr“, „zwölften Januar“ → „12. Januar“, Satzzeichen ohne Lücke, neue Rechtschreibung */
export function schoen(roh) {
  let s = ` ${roh} `.replace(/\s+/g, ' ').replace(/ ([.,?!])/g, '$1').replace(/([.,?!])[.,?!]+/g, '$1');
  s = s.replace(/(?<!\p{L})(m)uß(te[nt]?|t)?(?!\p{L})/giu, '$1uss$2').replace(/(?<!\p{L})(d)aß(?!\p{L})/giu, '$1ass').replace(/(?<!\p{L})(d)esshalb/gi, '$1eshalb').replace(/(\p{L})'(?!\p{L})/gu, '$1');
  s = s.replace(new RegExp(`${Z} (${MONAT})(?!\\p{L})`, 'giu'), (m, w, mo) => { const n = ORDNUNG.get(w.toLowerCase()); return n ? `${n}. ${mo}` : m; });
  s = s.replace(new RegExp(`(?<!\\p{L})${Z} Uhr(?: ${Z})?(?!\\p{L})`, 'giu'), (m, h, min) => { const a = zahl(h), b = min && zahl(min); return a == null || a > 24 ? m : b != null && b < 60 && b > 1 ? `${a}:${String(b).padStart(2, '0')} Uhr` : `${a} Uhr${min ? ' ' + min : ''}`; });
  s = s.replace(new RegExp(`(?<!\\p{L})${Z}(?= (?:${EINHEIT})(?!\\p{L}))`, 'giu'), (m, w) => { const n = zahl(w); return n != null && n > 1 ? String(n) : m; });
  s = s.replace(new RegExp(`(Seiten?|Nummer|Aufgaben?|Kapitel|Übung|Lektion|Klasse) ${Z}(?!\\p{L})`, 'giu'), (m, v, w) => { const n = zahl(w); return n != null && w !== 'ein' ? `${v} ${n}` : m; });
  s = s.replace(/(?<![\p{L}\d])\p{L}+(?!\p{L})/gu, w => { const n = zahl(w); return n != null && n > 12 ? String(n) : w; });
  s = s.trim().replace(/[.,]$/, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Modell-Ausgabe (bilder × 1025) → Text */
export function zuText(L, bilder, S, liste = [], mut = 1) {
  const W = lese(L, bilder, S.silben);
  return schoen((liste.length ? fachwoerter(L, bilder, W, S, liste, mut) : W).map(w => w.s).join(' '));
}
