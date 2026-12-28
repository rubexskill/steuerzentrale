// Verteilt Lernaufgaben aus dem Pool auf die freie Zeit. Rechnet nur, ohne Oberfläche und ohne KI.
//
// stand = { bloecke, termine, klausuren, aufgaben, einstellungen, heute: 'JJJJ-MM-TT', jetzt: Minuten seit 0 Uhr }
import { tag, istTag, plusTage, tageBis, inMinuten, alsZeit } from './zeit.js';
import { klemme, zahl } from './hilfe.js';
import { istLernen, laenge } from './lernen.js';
import { tagesTyp } from './vorlage.js';
import { festeZeiten } from './ablaeufe.js';
import { fachSchluessel } from './lernplantext.js';
import { alsLernaufgabe } from './hausaufgabentext.js';

export const BLOCK_MAX = 60, PAUSE = 10;
const FEIN = 5, WEIT = 42;                 // Raster in Minuten; so viele Tage voraus ohne Frist
export const SCHULE_BIS = 17 * 60 + 30;    // ohne Vorlage für Schultage: vorher ist vermutlich Unterricht
const WIEDER_NACH = [1, 3, 7];

export const LERNZEITEN = { von: '09:00', bis: '21:00', maxFerien: 120, maxSchule: 60 };
/** Lernzeiten aus den Einstellungen; Unsinn darin wird durch den Standard ersetzt. */
export function lernzeiten(e) {
  const l = e?.lernzeiten ?? {}, von = inMinuten(l.von) ?? inMinuten(LERNZEITEN.von), bis = inMinuten(l.bis) ?? inMinuten(LERNZEITEN.bis);
  const max = k => { const n = zahl(l[k]); return n == null || n < 0 ? LERNZEITEN[k] : Math.min(n, 720); };
  return { ...(bis > von ? { von, bis } : { von: 540, bis: 1260 }), maxFerien: max('maxFerien'), maxSchule: max('maxSchule') };
}

export const istWiederholung = a => a.wiederholung ?? /wiederhol|repetition|probe(?:klausur|test)|testklausur|abfragen/i.test(a.titel ?? '');
const klausurVon = (a, s) => s.klausuren.find(k => k.id === a.klausur && istTag(k.datum));

/** Minuten einer Aufgabe, die noch in keinem Block stecken. Verpasste Blöcke zählen nicht, sie sind wieder offen. */
export function offeneMinuten(a, s) {
  const k = klausurVon(a, s);
  if (a.erledigt || (k && k.datum <= s.heute)) return 0;
  const drin = s.bloecke.filter(b => b.pool === a.id && (b.erledigt || b.datum >= s.heute)).reduce((n, b) => n + (zahl(b.poolMinuten) ?? laenge(b)), 0);
  const rest = (zahl(a.minuten) ?? 0) - drin;
  return rest >= FEIN ? rest : 0;
}
export const offeneAufgaben = (s, klausur) => s.aufgaben.filter(a => (!klausur || a.klausur === klausur) && offeneMinuten(a, s) > 0);

// ── Freie Zeit ───────────────────────────────────────────
const schneide = (frei, a, e) => frei.flatMap(([x, y]) => (e <= x || a >= y ? [[x, y]] : [[x, a], [e, y]].filter(([p, q]) => q > p)));
const trifft = (a, e, l) => l.some(([x, y]) => a < y && e > x);
const zeiten = b => [inMinuten(b.start), inMinuten(b.ende)];
const gueltig = ([a, e]) => a != null && e != null && e > a;

/** Was an einem Tag fest liegt: Vorlage samt Abläufen, Termine (ohne Uhrzeit = ganzer Tag), Klausuren und Blöcke, die nichts mit Lernen zu tun haben. */
function fest(t, s) {
  return [
    // „Lernen“ in der Vorlage ist genau dafür gedacht und bleibt frei
    ...festeZeiten(t, s).filter(v => !/^lern/i.test(v.titel)).map(v => [v.a, v.e]),
    ...s.termine.filter(x => x.datum === t && !s.bloecke.some(b => istLernen(b) && b.datum === t && b.start === x.zeit && b.titel === x.titel))
      .map(x => { const a = inMinuten(x.zeit); return a == null ? [0, 1440] : [a, Math.max(a + 15, inMinuten(x.ende) ?? a + 60)]; }),
    ...s.klausuren.filter(k => k.datum === t && inMinuten(k.zeit) != null).map(k => [inMinuten(k.zeit), inMinuten(k.zeit) + 90]),
    ...s.bloecke.filter(b => b.datum === t && !istLernen(b)).map(zeiten).filter(gueltig),
  ];
}
const ohneSchulzeit = (t, s) => tagesTyp(t, s.einstellungen.ferien).id === 'schultag' && !(s.einstellungen.vorlagen?.schultag?.bloecke?.length);

/** Freie Zeit und Rest der erlaubten Lernzeit an einem Tag. ohne = Kennungen von Blöcken, die gerade umziehen. */
function tagesLage(t, s, ohne) {
  const z = lernzeiten(s.einstellungen), schule = tagesTyp(t, s.einstellungen.ferien).id === 'schultag', max = s.tage?.find(x => x.id === t)?.lernen === false ? 0 : schule ? z.maxSchule : z.maxFerien;
  let von = ohneSchulzeit(t, s) ? Math.max(z.von, SCHULE_BIS) : z.von;
  if (t === s.heute) von = Math.max(von, Math.ceil((s.jetzt + 5) / 15) * 15);
  const lernen = s.bloecke.filter(b => istLernen(b) && b.datum === t && !ohne.has(b.id) && gueltig(zeiten(b)));
  let frei = z.bis > von ? [[von, z.bis]] : [];
  for (const [a, e] of fest(t, s)) frei = schneide(frei, a, e);
  for (const b of lernen) { const [a, e] = zeiten(b); frei = schneide(frei, a - PAUSE, e + PAUSE); }
  return { frei, max, rest: max - lernen.reduce((n, b) => n + laenge(b), 0) };
}

// ── Stücke: was gelegt werden soll ───────────────────────
const auf5 = m => Math.ceil(m / FEIN) * FEIN;
/** Aufgabe in möglichst gleich lange Teile von höchstens `max` Minuten schneiden. */
export function teile(minuten, max = BLOCK_MAX) {
  const n = Math.max(1, Math.ceil(minuten / max)), aus = [];
  for (let i = n, rest = minuten; i > 0; i--) { const m = i === 1 ? rest : Math.min(max, auf5(rest / i)); aus.push(m); rest -= m; }
  return aus;
}
/** Schritte einer geteilten Aufgabe der Reihe nach auf die Teile verteilen. */
function schritteAufteilen(schritte, laengen) {
  const l = (Array.isArray(schritte) ? schritte : []).filter(x => x && typeof x === 'object' && !x.erledigt), aus = laengen.map(() => []);
  let i = 0, voll = 0;
  for (const x of l) {
    if (voll >= laengen[i] && i < aus.length - 1) { i++; voll = 0; }
    aus[i].push(x); voll += zahl(x.minuten) || 10;
  }
  return aus;
}
/** Schritte, die schon in einem erledigten oder kommenden Block stehen, nicht noch einmal einplanen. */
const nochOffen = (a, s) => {
  const drin = new Set(s.bloecke.filter(b => b.pool === a.id && (b.erledigt || b.datum >= s.heute)).flatMap(b => (Array.isArray(b.schritte) ? b.schritte : []).map(x => x?.id ?? x?.titel)));
  return (Array.isArray(a.schritte) ? a.schritte : []).filter(x => !drin.has(x?.id ?? x?.titel));
};
const vorKlausur = k => plusTage(k.datum, -1);
/** Letzter erlaubter Tag. Neues muss einen Tag früher fertig sein als Wiederholungen: Der Tag vor der Klausur ist nur zum Wiederholen. */
function frist(a, k, wieder) {
  const l = [istTag(a.bis) && a.bis, k && plusTage(vorKlausur(k), wieder ? 0 : -1)].filter(Boolean).sort();
  return l[0] ?? '';
}
export const blockTitel = (fach, titel) => (fach && fachSchluessel(titel) !== fachSchluessel(fach) ? `${fach}: ${titel}` : titel);

/** Offene Aufgaben je Klausur bzw. Fach als Reihen von Stücken, die dringendste zuerst. */
function reihen(aufgaben, s, max) {
  const m = new Map();
  aufgaben.map((a, i) => ({ a, i })).sort((x, y) => (zahl(x.a.folge) ?? x.i) - (zahl(y.a.folge) ?? y.i) || x.i - y.i).forEach(({ a }) => {
    const k = klausurVon(a, s), wieder = istWiederholung(a), gruppe = k ? k.id : 'fach ' + fachSchluessel(a.fach), l = teile(offeneMinuten(a, s), max);
    const schon = s.bloecke.filter(b => b.pool === a.id && (b.erledigt || b.datum >= s.heute)).length, geteilt = schon + l.length > 1, schritte = schritteAufteilen(nochOffen(a, s), l);
    if (!m.has(gruppe)) m.set(gruppe, { k, gruppe, stuecke: [] });
    l.forEach((min, i) => m.get(gruppe).stuecke.push({
      aufgabe: a, k, gruppe, wieder, poolMinuten: min, minuten: auf5(min), bis: frist(a, k, wieder),
      titel: blockTitel(a.fach, a.titel) + (geteilt ? ` (Teil ${schon + i + 1})` : ''), ...(schritte[i].length && { schritte: schritte[i] }),
    }));
  });
  return [...m.values()].sort((x, y) => (x.stuecke.map(p => p.bis).filter(Boolean).sort()[0] ?? '9').localeCompare(y.stuecke.map(p => p.bis).filter(Boolean).sort()[0] ?? '9'));
}

// ── Legen ────────────────────────────────────────────────
export function brett(s, ohne = new Set()) {
  const tage = new Map(), lage = t => { if (!tage.has(t)) tage.set(t, tagesLage(t, s, ohne)); return tage.get(t); };
  const gelegt = [];
  return {
    gelegt,
    /** An diesem Tag so früh wie möglich, aber nicht vor `ab`. Gibt das gelegte Stück zurück oder null. */
    lege(p, t, ab = 0) {
      const L = lage(t), passt = L.rest >= p.minuten || (L.max > 0 && L.rest === L.max && p.minuten > L.max && !p.aufgabe);
      if (!passt) return null;
      for (const [x, y] of L.frei) {
        const a = auf5(Math.max(x, ab));
        if (a + p.minuten > y) continue;
        L.rest -= p.minuten;
        L.frei = schneide(L.frei, a - PAUSE, a + p.minuten + PAUSE);
        const g = { stueck: p, datum: t, start: alsZeit(a), ende: alsZeit(a + p.minuten), e: a + p.minuten };
        gelegt.push(g);
        return g;
      }
      return null;
    },
  };
}

function versuche(aufgaben, s, { wechsel, max }) {
  const B = brett(s), R = reihen(aufgaben, s, max), ohne = [];
  const spaeteste = p => p.bis || plusTage(s.heute, WEIT);
  for (const r of R) {
    // Zuletzt schon geplanter neuer Stoff dieser Reihe: Wiederholt wird erst danach.
    r.neues = s.bloecke.filter(b => istLernen(b) && !istWiederholung(b) && (b.erledigt || b.datum >= s.heute) && (r.k ? b.klausur === r.k.id : !b.klausur && fachSchluessel(b.fach) === fachSchluessel(r.stuecke[0].aufgabe.fach))).map(b => b.datum).sort().at(-1) ?? '';
    let n = r.stuecke.length;
    while (n && r.stuecke[n - 1].wieder) n--;
    r.stuecke.slice(n).forEach((p, i) => { p.nach = WIEDER_NACH[Math.min(i, 2)]; });
    // Die letzte Wiederholung gehört auf den Tag vor der Klausur und bekommt dort zuerst ihren Platz.
    const p = r.stuecke.at(-1);
    if (r.k && p.wieder && spaeteste(p) >= s.heute) { r.schluss = p; r.stuecke.pop(); p.liegt = !!B.lege(p, spaeteste(p)); }
  }
  const folge = [];
  if (wechsel) for (let i = 0; R.some(r => i < r.stuecke.length); i++) R.forEach(r => r.stuecke[i] && folge.push([r, r.stuecke[i]]));
  else R.forEach(r => r.stuecke.forEach(p => folge.push([r, p])));

  const legeAb = (r, p, erster) => {
    for (let t = erster; t <= spaeteste(p); t = plusTage(t, 1)) {
      const g = B.lege(p, t, r.vor?.datum === t ? r.vor.e + PAUSE : 0);
      if (g) return g;
    }
    return null;
  };
  for (const [r, p] of folge) {
    const vorher = r.vor?.datum ?? s.heute, neues = [r.vor?.datum, r.neues].filter(Boolean).sort().at(-1);
    const g = (p.wieder && neues && (legeAb(r, p, [plusTage(neues, p.nach ?? 1), s.heute].sort().at(-1)) ?? legeAb(r, p, [plusTage(neues, 1), s.heute].sort().at(-1)))) || legeAb(r, p, vorher);
    if (g) r.vor = g; else ohne.push(p);
  }
  // Schluss-Wiederholungen, die am letzten Tag keinen Platz hatten: so spät wie möglich davor.
  for (const r of R) if (r.schluss && !r.schluss.liegt) {
    let g = null;
    for (let t = plusTage(spaeteste(r.schluss), -1); !g && t >= (r.vor?.datum ?? s.heute); t = plusTage(t, -1)) g = B.lege(r.schluss, t, r.vor?.datum === t ? r.vor.e + PAUSE : 0);
    if (!g) ohne.push(r.schluss);
  }
  return { neu: B.gelegt, ohne };
}

const grund = (p, s) => {
  if (p.bis && p.bis < s.heute) return !p.k || istTag(p.aufgabe?.bis) && p.aufgabe.bis < s.heute ? 'Die Frist ist vorbei' : p.wieder ? 'Die Klausur ist zu nah' : 'Am Tag vor der Klausur wird nur wiederholt';
  return p.k ? 'Kein Platz mehr vor der Klausur' : p.bis ? 'Kein Platz mehr bis zur Frist' : 'Kein Platz in den nächsten Wochen';
};
const nachZeit = (x, y) => `${x.datum} ${x.start}`.localeCompare(`${y.datum} ${y.start}`);
const fertig = (r, s) => ({
  neu: r.neu.sort(nachZeit), ohne: r.ohne.map(p => ({ stueck: p, grund: grund(p, s) })),
  ohneSchulzeit: r.neu.some(g => ohneSchulzeit(g.datum, s)),
});

/**
 * Offene Aufgaben verteilen (klausur = nur diese). Fächer wechseln sich ab.
 * Bleibt so etwas liegen, geht die nächste Klausur vor, danach werden die Stücke kleiner.
 */
export function verteile(s, klausur) {
  const auf = offeneAufgaben(s, klausur), z = lernzeiten(s.einstellungen), max = klemme(Math.max(z.maxFerien, z.maxSchule), 15, BLOCK_MAX);
  const klein = Math.min(max, 30), kleinster = klemme(Math.min(z.maxFerien || 60, z.maxSchule || 60), 15, max);
  let beste = null;
  for (const wie of [{ wechsel: true, max }, { wechsel: false, max }, { wechsel: false, max: kleinster }, { wechsel: false, max: klein }]) {
    const r = versuche(auf, s, wie), liegt = r.ohne.reduce((n, p) => n + p.poolMinuten, 0);
    if (!beste || liegt < beste.liegt) beste = { ...r, liegt };
    if (!beste.liegt) break;
  }
  return fertig(beste, s);
}

/** Offene Lernblöcke, die mit etwas zusammenstoßen oder erst am Klausurtag liegen. Von Hand verschobene (`fest`) bleiben, wo sie sind. */
export function betroffene(s) {
  const l = s.bloecke.filter(b => istLernen(b) && istTag(b.datum) && b.datum >= s.heute && gueltig(zeiten(b))).sort(nachZeit), aus = [];
  const kommt = b => !b.erledigt && !b.fest && !b.begonnen && (b.datum > s.heute || inMinuten(b.start) > s.jetzt);
  const liegt = new Map(), dazu = b => liegt.set(b.datum, [...(liegt.get(b.datum) ?? []), zeiten(b)]);
  l.filter(b => !kommt(b)).forEach(dazu);
  for (const b of l.filter(kommt)) {
    const [a, e] = zeiten(b), k = klausurVon(b, s);
    if ((k && b.datum >= k.datum && k.datum >= s.heute) || trifft(a, e, fest(b.datum, s)) || trifft(a, e, liegt.get(b.datum) ?? [])) aus.push(b); else dazu(b);
  }
  return aus;
}
/** Nur die betroffenen Blöcke neu legen, möglichst nah am alten Tag. Alles andere bleibt. */
export function verteileNeu(s) {
  const l = betroffene(s), B = brett(s, new Set(l.map(b => b.id))), ohne = [];
  for (const b of l) {
    const k = klausurVon(b, s), a = s.aufgaben.find(x => x.id === b.pool), wieder = istWiederholung(b);
    const p = { block: b, k, wieder, minuten: laenge(b), poolMinuten: laenge(b), titel: b.titel, bis: frist({ bis: a?.bis }, k, wieder) }, ende = p.bis || plusTage(s.heute, WEIT);
    const tage = Array.from({ length: Math.max(0, tageBis(ende, s.heute) + 1) }, (_, i) => plusTage(s.heute, i));
    if (![...tage.filter(t => t >= b.datum), ...tage.filter(t => t < b.datum).reverse()].some(t => B.lege(p, t))) ohne.push(p);
  }
  return fertig({ neu: B.gelegt, ohne }, s);
}

/** Aus einem gelegten Stück den fertigen Eintrag für plan.json machen. */
export const alsBlock = ({ stueck: p, datum, start, ende }) => (p.block ? { ...p.block, datum, start, ende } : {
  datum, start, ende, titel: p.titel, art: 'lernen', fach: p.aufgabe.fach ?? '', ...(p.k && { klausur: p.k.id }), pool: p.aufgabe.id, poolMinuten: p.poolMinuten,
  ...(p.aufgabe.hausaufgabe && { hausaufgabe: p.aufgabe.hausaufgabe }), ...(p.wieder && { wiederholung: true }), ...(p.schritte && { schritte: p.schritte }), ...(p.aufgabe.notiz && { notiz: p.aufgabe.notiz }), erledigt: null,
});
export const jetztStand = (hole, d = new Date()) => ({
  bloecke: hole('plan').bloecke, tage: hole('plan').tage, termine: hole('termine').termine, klausuren: hole('schule').klausuren, 
  // Hausaufgaben mit Minuten werden genauso verteilt wie Lernaufgaben
  aufgaben: [...hole('lernpool').aufgaben, ...hole('schule').hausaufgaben.filter(h => !h.erledigt && zahl(h.minuten) >= FEIN).map(h => alsLernaufgabe(h, tag(d)))],
  hausaufgaben: hole('schule').hausaufgaben, gewohnheiten: hole('gewohnheiten').gewohnheiten,
  einstellungen: hole('einstellungen'), heute: tag(d), jetzt: d.getHours() * 60 + d.getMinutes(),
});
