// Tagesplan: zwei Zeilen (iPad) oder ein Tag als senkrechte Zeitleiste (iPhone, schmal.matches).
// Antippen zeigt, was es ist (info.js), bei jedem Eintrag und auch in freier Zeit. Halten und ziehen verschiebt, an den Griffen ändert sich die Länge.
import { html, roh, zeige, $, $$, klemme, vibriere, schmal } from '../hilfe.js';
import { hole, speichere, aendere } from '../speicher.js';
import { tag, plusTage, inMinuten, alsZeit, kurzZeit, jetztMinuten, uhr, istTag, TAGE_LANG, datumVon } from '../zeit.js';
import { flaeche, blockFarbe, punkt } from '../farben.js';
import { aktionen, schluckeKlick, ohneSonst } from '../akt.js';
import { formular } from '../blatt.js';
import { arten, loesche, eintragMenue } from '../eintraege.js';
import { blockWischen, schliesstNur } from '../wischen.js';
import { schrittInfo, blockUm, istLernen } from '../lernen.js';
import { lage as lernLage } from '../pool.js';
import { klausurBlatt } from '../klausur.js';
import { blockBlatt, festBlatt, terminBlatt, freiBlatt } from '../info.js';
import { festeZeiten } from '../ablaeufe.js';
import { planZeichen, planKnopf } from '../planwunsch.js';
import { schiebKnopf } from '../schieben.js';
import { px, proBild, beginnt, endet } from '../geste.js';

export const dateien = ['plan', 'einstellungen', 'termine', 'schule', 'plan-wuensche'];
/** Der Tag geht von 8 bis 23 Uhr. Steht früher etwas im Plan (Morgenroutine vor der Schule), fängt er mit dieser Stunde an. */
export const FRUEHSTENS = 8 * 60, BIS = 23 * 60, RASTER = 15;
export let VON = FRUEHSTENS;
let SPANNE = BIS - VON;
export const anfangVon = zeiten => Math.max(0, Math.floor(Math.min(FRUEHSTENS, ...zeiten) / 60) * 60);
const HALTEN_MS = 480;                  // stillhalten öffnet das Menü

/** Einen Block von Hand verschieben. Lernblöcke merken sich das (`fest`), dann lässt sie das Neuverteilen in Ruhe. */
const verschiebe = (id, teil) => { const b = hole('plan').bloecke.find(x => x.id === id); return b && aendere('plan', 'bloecke', id, { ...teil, ...(istLernen(b) && { fest: true }) }); };
const stossKnopf = n => (n ? html`<button class="wink stoss gross" data-akt="lernNeu">${n}${html`<span class="weit"> ${n === 1 ? 'Lernblock' : 'Lernblöcke'}</span>`} ${n === 1 ? 'überlappt' : 'überlappen'} · Neu verteilen</button>` : '');

let versatz = 0;        // 0 = Heute + Morgen, 1 = Morgen + Übermorgen (iPhone: nur der erste Tag)
let gewaehlt = null;    // id des Blocks mit sichtbaren Griffen
let zug = null;         // laufende Geste
let gezogen = false;    // echte Bewegung läuft → nicht neu zeichnen

const pct = m => (m / SPANNE * 100).toFixed(3) + '%';
const spanne = (a, e) => `${kurzZeit(alsZeit(a))}–${kurzZeit(alsZeit(e))}`;
const raste = m => Math.round(m / RASTER) * RASTER;

/** Blöcke eines Tages mit Lage; was sich zeitlich überschneidet, kommt in eigene Spuren. */
export function anordnen(bloecke, t, von = VON) {
  const liste = bloecke.filter(b => b.datum === t)
    .map(b => ({ b, a: inMinuten(b.start), e: inMinuten(b.ende) }))
    .filter(x => x.a != null && x.e != null && x.e > x.a && x.e > von && x.a < BIS)
    .sort((x, y) => x.a - y.a || y.e - x.e);
  let gruppe = [], ende = -1;
  const schliesse = () => {
    const spuren = [];
    for (const x of gruppe) { let i = spuren.findIndex(e => e <= x.a); if (i < 0) i = spuren.length; spuren[i] = x.e; x.spur = i; }
    gruppe.forEach(x => { x.spuren = spuren.length; });
  };
  for (const x of liste) {
    if (x.a >= ende && gruppe.length) { schliesse(); gruppe = []; }
    gruppe.push(x);
    ende = Math.max(ende, x.e);
  }
  if (gruppe.length) schliesse();
  return liste;
}

const lage = (a, e) => `left:calc(${pct(klemme(a, VON, BIS) - VON)} + 1px);width:calc(${pct(klemme(e, VON, BIS) - klemme(a, VON, BIS))} - 2px)`;

/** Was gerade rollt: auf dem iPhone der ganze Inhalt, sonst der Plan selbst (iPad hochkant, seitlich). */
const rollbox = () => (schmal.matches ? $('#raster') : $('.prollen', feld));
const rollt = () => (schmal.matches ? rollbox().scrollTop : rollbox().scrollLeft);
const rolleUm = v => { if (schmal.matches) rollbox().scrollTop += v; else rollbox().scrollLeft += v; };

const FUELL = /^(?:[+&\/,;:·–-]+|und|mit|für|in|im|am|an|auf|zu|zum|zur|der|die|das|den|dem|ein|eine|vor|nach|bis|oder)$/i;
/** Ganze Wörter, solange `passt(text)`. Nie mitten im Wort, nie mit „und“ am Ende. */
export function gekuerzt(titel, passt) {
  const w = String(titel ?? '').trim().split(/\s+/), alle = w.length;
  const text = () => w.join(' ').replace(/[,;:·–-]+$/, '') + (w.length < alle ? '…' : '');
  while (w.length && !passt(text())) { w.pop(); while (w.length && FUELL.test(w.at(-1))) w.pop(); }
  return w.length ? text() : '';
}

/**
 * Textbreiten in Minuten der Zeitachse. Gerechnet wird mit der echten Schrift und der echten Breite des Plans,
 * damit Namen auf jedem iPad passen. f('Text') = Name, f('8:00', true) = kleine Uhrzeit.
 */
function messer(spur) {
  const c = (messer.c ??= document.createElement('canvas').getContext('2d')), rem = parseFloat(getComputedStyle(document.documentElement).fontSize), pm = SPANNE / spur;
  const gross = Math.max(11, .6875 * rem), klein = Math.max(9.5, .625 * rem), merk = new Map();
  const f = (s, zeit) => { const k = (zeit ? 'z' : 'n') + s; if (!merk.has(k)) { c.font = `${zeit ? 500 : 700} ${zeit ? klein : gross}px Inter, sans-serif`; merk.set(k, (c.measureText(zeit ? s.replace(/\d/g, '0') : s).width + 1) * pm); } return merk.get(k); };
  f.px = v => v * pm; f.rem = v => v * rem * pm;
  f.zeilen = 2.375 * rem >= 2 * gross * 1.14 + klein * 1.14 ? 3 : 2;   // so viele Textzeilen fasst ein Block
  return f;
}

/** Text im Eintrag selbst: { zeilen: [...], zeit, wo: 'innen' } oder null, wenn er nicht hineingeht. */
function innen(x, f) {
  const min = x.e - x.a, W = min - f.rem(min < 35 ? .375 : .875) - f.px(1), name = String(x.titel ?? '').trim(), lang = spanne(x.a, x.e), start = kurzZeit(alsZeit(x.a));
  const passt = s => f(s) <= W, zeit = f(lang, true) <= W ? lang : f(start, true) <= W ? start : '';
  if (x.spuren > 1) {
    const neben = z => gekuerzt(name, s => f(s) + f(z, true) + f.px(6) <= W), n = [lang, start].map(z => [neben(z), z]).find(([s]) => s === name) ?? [neben(start), start];
    return n[0] ? { wo: 'innen', zeilen: [n[0]], zeit: n[1] } : null;
  }
  const z = [];
  for (const w of name.split(/\s+/)) { if (!passt(w)) return null; if (z.length && passt(z.at(-1) + ' ' + w)) z[z.length - 1] += ' ' + w; else z.push(w); }
  if (z.length < f.zeilen && zeit) return { wo: 'innen', zeilen: z, zeit };
  if (z.length <= f.zeilen && f(z.at(-1)) + f(start, true) + f.px(4) <= W) return { wo: 'innen', zeilen: z, zeit: start, dahinter: true };
  if (min <= 75) return null;                        // kurze Einträge zeigen immer Name und Uhrzeit, notfalls daneben
  if (z.length <= f.zeilen) return { wo: 'innen', zeilen: z, zeit: '' };
  const erste = z.slice(0, f.zeilen - 1), rest = z.slice(f.zeilen - 1).join(' ');
  return { wo: 'innen', zeilen: [...erste, gekuerzt(rest, passt)], zeit: '' };
}

/** Schmalste Beschriftung mit Name und Uhrzeit: { zeilen, zeit, dahinter, breite } */
function knapp(x, name, f) {
  const zeit = kurzZeit(alsZeit(x.a)), rand = f.rem(.875) + f.px(1), hinten = s => f(s) + f(zeit, true) + f.px(5);
  if (x.spuren > 1) return { zeilen: [name], zeit, dahinter: true, breite: hinten(name) + rand };
  const w = name.split(' '), arten = [{ zeilen: [name], zeit, breite: Math.max(f(name), f(zeit, true)) + rand }];
  for (let i = 1; i < w.length; i++) { const [p, q] = [w.slice(0, i).join(' '), w.slice(i).join(' ')]; arten.push({ zeilen: [p, q], zeit, dahinter: true, breite: Math.max(f(p), hinten(q)) + rand }); }
  return arten.sort((p, q) => p.breite - q.breite)[0];
}

/** Kurze Einträge, die um x herum dicht aufeinander folgen und zu dritt übereinander passen */
function ketteUm(x, alle) {
  const l = alle.filter(o => !!o.b === !!x.b && o.e - o.a <= 45).sort((p, q) => p.a - q.a || p.e - q.e), i = l.indexOf(x);
  if (i < 0) return [];
  let v = i, b = i;
  while (v > 0 && l[v].a - l[v - 1].e < 45) v--;
  while (b < l.length - 1 && l[b + 1].a - l[b].e < 45) b++;
  const k = l.slice(v, b + 1);
  // Wer sich mit einem langen Eintrag überschneidet oder schon dreigeteilt ist, bleibt, wie er ist
  return k.some((o, n) => o.spuren > 2 || (k[n + 3] && k[n + 3].a < o.e) || alle.some(z => !k.includes(z) && z.a < o.e && z.e > o.a)) ? [] : k;
}
/** Ganze Wörter vor einer Kürzung. Nur ein einzelnes sehr langes Wort wird notfalls gekappt. */
const vorne = w => [w + '…', ...(w.length > 9 ? Array.from({ length: Math.min(w.length, 18) - 6 }, (_, i) => w.slice(0, Math.min(w.length, 18) - 1 - i) + '…') : [])];

function verteileSchilder(alle, belegt, hoehe, f) {
  const schilder = [], textBreite = n => Math.max(...n.zeilen.map((s, i) => f(s) + (n.dahinter && i === n.zeilen.length - 1 ? f(n.zeit, true) + f.px(5) : 0)), n.dahinter ? 0 : f(n.zeit, true)) + f.rem(.6);
  for (const x of alle) x.name = innen(x, f);
  const hart = belegt.map(x => ({ x, a: x.a, e: x.e, h: hoehe(x) }));
  const weich = hart.map(o => (o.x.name?.wo !== 'innen' ? o : { ...o, e: Math.min(o.e, o.a + textBreite(o.x.name) + (o.x.spuren > 1 ? f(o.x.name.zeit, true) + f.px(6) : 0)) }));
  const stoert = (x, l, a, e) => { const h = hoehe(x); return [...l, ...schilder].filter(o => o.x !== x && !(l === weich && x.b && !o.x.b && !o.x.name?.wo) && o.h[0] < h[1] - .01 && o.h[1] > h[0] + .01 && o.a < e - .01 && o.e > a + .01); };
  /** Schild ragt auf beiden Seiten hinaus: so weit rechts, wie bis zum Nachbarn oder Tagesende Platz ist. */
  const mitte = (x, l, n) => {
    const a = Math.min(BIS, ...stoert(x, l, x.e, BIS).map(o => o.a)) - n.breite;
    if (a < VON || a >= x.a || a + n.breite <= x.e) return '';
    n.vor = x.a - a;
    return 'mitte';
  };
  const suche = (x, l, n) => {
    if (x.a + n.breite <= BIS && !stoert(x, l, x.a, x.a + n.breite).length) return 'rechts';
    if (mitte(x, l, n) && !stoert(x, l, x.a - n.vor, x.a - n.vor + n.breite).length) return 'mitte';
    return x.e - n.breite >= VON && !stoert(x, l, x.e - n.breite, x.e).length ? 'links' : '';
  };
  /** Rückt die Schrift des nächsten langen Eintrags zur Seite, wenn dort genug Platz ist. */
  const schiebe = (x, n) => {
    const ende = x.a + n.breite, s = stoert(x, weich, x.a, ende), o = s[0];
    if (ende > BIS || s.length !== 1 || !weich.includes(o) || o.x.name?.wo !== 'innen' || o.x.spuren > 1 || o.a < x.e - .01) return '';
    const knapper = { ...o.x.name, zeit: o.x.name.zeit && kurzZeit(alsZeit(o.x.a)) };
    if (o.x.e - ende < textBreite(o.x.name)) { if (o.x.e - ende < textBreite(knapper)) return ''; o.x.name = knapper; }
    o.x.name.ab = Math.max(o.x.name.ab ?? 0, ende - o.x.a); o.e = Math.min(o.x.e, ende + textBreite(o.x.name));
    return 'rechts';
  };
  const setze = (x, k, wo) => { x.name = { ...k, wo }; schilder.push({ x, h: hoehe(x), ...(wo === 'mitte' ? { a: x.a - k.vor, e: x.a - k.vor + k.breite } : wo === 'rechts' ? { a: x.a, e: x.a + k.breite } : { a: x.e - k.breite, e: x.e }) }); };
  /** Notlösung: die Seite, auf der am wenigsten verdeckt wird. */
  const eng = (x, n) => [['rechts', x.a, x.a + n.breite], ['links', x.e - n.breite, x.e]].filter(([, a, e]) => a >= VON && e <= BIS)
    .map(([wo, a, e]) => [stoert(x, weich, a, e).reduce((s, o) => s + Math.min(e, o.e) - Math.max(a, o.a), 0), wo]).sort((p, q) => p[0] - q[0])[0] ?? [Infinity, 'rechts'];
  const kurze = alle.filter(x => !x.name).sort((x, y) => (y.b ? 1 : 0) - (x.b ? 1 : 0) || x.a - y.a);
  for (const x of kurze) {
    const w = String(x.titel ?? '').trim().split(/\s+/), k = knapp(x, w.join(' '), f), wo = suche(x, hart, k) || suche(x, weich, k) || schiebe(x, k);
    if (wo) { setze(x, k, wo); continue; }
    const [verdeckt, seite] = eng(x, k);
    if (verdeckt < 6) { setze(x, k, seite); continue; }
    // Kein Platz für den ganzen Namen: mit dem nächstliegenden Nachbarn die Höhe teilen
    const kette = x.spuren === 2 ? ketteUm(x, alle) : [];
    if (kette.length > 2) { kette.forEach((o, i) => Object.assign(o, { spur: i % 3, spuren: 3 })); return { schilder, nochmal: true }; }
    const y = x.spuren > 1 ? null : alle.filter(o => o !== x && !!o.b === !!x.b && o.e - o.a <= 75).map(o => [Math.max(o.a - x.e, x.a - o.e), o]).filter(([d]) => d >= -.01 && d < 45).sort((p, q) => p[0] - q[0])[0]?.[1];
    if (y) {
      if (y.spuren > 1) Object.assign(x, { spur: y.spur ? 0 : 1, spuren: 2 });
      else { const [p, q] = x.a <= y.a ? [x, y] : [y, x]; Object.assign(p, { spur: 0, spuren: 2 }); Object.assign(q, { spur: 1, spuren: 2 }); }
      return { schilder, nochmal: true };
    }
    x.name = { wo: '' };
    const texte = [];
    for (let n = w.length - 1; n > 0; n--) if (!FUELL.test(w[n - 1])) texte.push(w.slice(0, n).join(' ') + '…');
    texte.push(...vorne(w[0]).slice(w.length > 1 && !FUELL.test(w[0]) ? 1 : 0));
    if (!texte.length) texte.push(w[0]);
    for (const [n, text] of texte.entries()) {
      if (x.name.wo) break;
      const kurz = knapp(x, text === w[0] + '…' && w.length === 1 ? w[0] : text, f), ort = suche(x, hart, kurz) || suche(x, weich, kurz) || schiebe(x, kurz);
      if (ort) setze(x, kurz, ort);
      else if (n === texte.length - 1) { const [viel, wo] = eng(x, kurz); if (x.b || viel < 12) setze(x, kurz, wo); }   // Rubens eigene Blöcke haben immer Vorrang vor der Vorlage
    }
    // Ganz ohne Namen bleibt nichts, was dafür breit genug ist: dann eben ohne Uhrzeit und zur Not gekappt
    if (!x.name.wo) { const W = x.e - x.a - f.rem(x.e - x.a < 35 ? .375 : .875) - f.px(1), s = gekuerzt(w.join(' '), t => f(t) <= W) || vorne(w[0]).slice(w.length > 1 ? 0 : 1).find(t => f(t) <= W); if (s) x.name = { wo: 'innen', zeilen: [s], zeit: '' }; }
  }
  // Verdeckt ein späteres Schild trotzdem ein früheres, endet dessen Text sauber davor
  for (const s of schilder) {
    const bis = Math.min(...schilder.filter(o => o !== s && o.a > s.a + .01 && o.a < s.e - 1 && o.h[0] < s.h[1] - .01 && o.h[1] > s.h[0] + .01).map(o => o.a));
    if (!Number.isFinite(bis)) continue;
    const W = bis - s.a - f.rem(.6), n = s.x.name, titel = String(s.x.titel ?? '').trim(), zeit = kurzZeit(alsZeit(s.x.a));
    const text = platz => gekuerzt(titel, t => f(t) <= platz) || (vorne(titel.split(/\s+/)[0]).slice(/\s/.test(titel) ? 0 : 1).find(t => f(t) <= platz) ?? '');
    const woerter = s.x.spuren > 1 ? '' : gekuerzt(titel, t => f(t) <= W), mit = text(W - f(zeit, true) - f.px(5)), ohne = text(W);
    Object.assign(n, woerter && f(zeit, true) <= W ? { zeilen: [woerter], zeit, dahinter: false } : mit ? { zeilen: [mit], zeit, dahinter: true } : { zeilen: [ohne || zeit], zeit: '', dahinter: false }, { breite: Math.max(bis - s.a - f.px(1), s.x.e - (n.wo === 'mitte' ? s.a : s.x.a)) });
    s.e = s.a + n.breite;
  }
  return { schilder, nochmal: false };
}

/** Von gestern hierher geschoben: steht dabei, wenn es ganz hineinpasst, sonst als Pfeil. */
const vonText = b => (!b.von || b.von >= b.datum ? '' : b.von === tag() ? 'von heute' : b.von === plusTage(b.datum, -1) ? 'von gestern' : 'verschoben');
const mitVon = (x, f) => { const v = vonText(x.b); if (!v || x.b.erledigt) return x.b.titel; const lang = `${x.b.titel} · ${v}`; return innen({ ...x, titel: lang }, f)?.zeilen.join(' ') === lang ? lang : `↪ ${x.b.titel}`; };

/**
 * Beschriftung einer Zeile auf dem iPad. Jeder Eintrag zeigt Name und Uhrzeit. Ist er dafür zu kurz, wird sein Schild breiter:
 * zuerst dorthin, wo der Plan leer ist, dann über das leere Ende eines langen Nachbarn, dann rückt dessen Schrift nach rechts (`ab`).
 * Liegen kurze Einträge dicht hintereinander, stehen sie halb hoch übereinander (spur/spuren).
 * name = { wo: 'innen' | 'rechts' | 'links' | 'mitte' (dorthin ragt das Schild hinaus, bei 'mitte' um `vor` nach links) | '', zeilen, zeit, dahinter, breite }.
 * Danach füllen `frei` die Lücken ab 30 Minuten: { a, e, von, bis } (von–bis = Platz für die Schrift).
 */
export function benenne(liste, vorlagen, f) {
  const B = liste.map(x => Object.assign(x, { titel: mitVon(x, f) })), alle = [...B, ...vorlagen.filter(v => { v.name = { wo: '' }; return !B.some(x => x.a < v.e && x.e > v.a); })];
  const hoehe = x => (x.spuren > 1 ? [x.spur / x.spuren, (x.spur + 1) / x.spuren] : [0, 1]);
  let schilder;
  for (let runde = 0, nochmal = true; nochmal && runde < 12; runde++) ({ schilder, nochmal } = verteileSchilder(alle, [...B, ...vorlagen], hoehe, f));
  const frei = luecken([...B, ...vorlagen]).map(l => {
    // Schrift ins größte Stück, in das kein Schild ragt
    let best = [l.a, l.a], von = l.a;
    for (const { a, e } of [...schilder.filter(o => o.a < l.e && o.e > l.a).sort((x, y) => x.a - y.a), { a: l.e, e: l.e }]) { if (a - von > best[1] - best[0]) best = [von, a]; von = Math.max(von, e); }
    return { ...l, von: best[0], bis: best[1] };
  });
  return { liste, vorlagen, frei };
}
/** Leere Zeit zwischen Einträgen, ab 30 Minuten. Früh vor 8 zählt sie erst ab dem Aufstehen, davor schläft Ruben. */
export function luecken(eintraege, ab = 30) {
  const aus = [];
  const l = [...eintraege].sort((p, q) => p.a - q.a);
  let bis = VON < FRUEHSTENS && l.length ? Math.max(VON, Math.min(FRUEHSTENS, l[0].a)) : VON;
  for (const x of l) { if (x.a - bis >= ab) aus.push({ a: bis, e: x.a }); bis = Math.max(bis, x.e); }
  if (BIS - bis >= ab) aus.push({ a: bis, e: BIS });
  return aus;
}
const freiText = m => (m < 60 ? `${m} Min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + m % 60 : ''}`);
const zeigtFrei = () => hole('einstellungen').anzeige?.freizeit !== false;
function freizeit(l, f) {
  const lang = `Freizeit · ${freiText(l.e - l.a)}`, W = l.bis - l.von - f.rem(.75), text = f(lang) <= W ? lang : f('Freizeit') <= W ? 'Freizeit' : '';
  return html`<span class="freizeit" ${merkeFlaeche({ frei: l })} style="${lage(l.a, l.e)}">${text ? html`<b style="margin-left:${((l.von - l.a) / (l.e - l.a) * 100).toFixed(2)}%">${text}</b>` : ''}</span>`;
}

const inhalt = n => html`<b class="${n.zeilen.length > 1 || n.dahinter ? 'zwei' : ''}">${n.zeilen.map((z, i) => html`${i ? roh(' <br>') : ''}${z}`)}${n.dahinter ? html` <small>${n.zeit}</small>` : ''}</b>${n.zeit && !n.dahinter ? html`<small>${n.zeit}</small>` : ''}`;
/** Schild eines kurzen Eintrags: breiter als seine Zeit, der kräftige Teil zeigt die echte Länge. */
const schild = (n, min) => html`<span class="schild ${n.wo}" style="width:calc(${(n.breite / min * 100).toFixed(1)}% + ${((n.breite / min - 1) * 2).toFixed(1)}px)${n.wo === 'mitte' ? `;left:calc(${(-n.vor / min * 100).toFixed(1)}% - ${(n.vor / min * 2).toFixed(1)}px)` : ''}">${inhalt(n)}</span>`;
/** Schrift hinter einem fremden Schild: Prozente beim Innenabstand zählen ab der ganzen Spur. */
const einzugAussen = n => (n.wo === 'innen' && n.ab ? `;padding-left:calc(${(n.ab / SPANNE * 100).toFixed(2)}% + .4375rem);padding-right:0` : '');
const beschriftet = (n, min) => (n.wo === 'innen' ? inhalt(n) : n.wo ? schild(n, min) : '');

/** Alles, was kein eigener Block ist, lässt sich auch antippen: { t, fest | termin | frei } je Nummer. Wird bei jedem Zeichnen neu gefüllt. */
let flaechen = [], zeichneTag = '';
const merkeFlaeche = x => { flaechen.push({ t: zeichneTag, ...x }); return html`data-flaeche="${flaechen.length - 1}" role="button" tabindex="0"`; };
const nameV = v => `${v.titel}, ${spanne(v.a, v.e)}`;
const vMerk = v => html`${merkeFlaeche(v.termin ? { termin: v.id } : { fest: v.roh })} aria-label="${nameV(v)}"`;

/** Feste Zeiten aus der Tagesvorlage und Termine ohne eigenen Block, schwach hinter den Blöcken. */
let merk = new Map();
const rohe = (t, bloecke) => { if (!merk.has(t)) merk.set(t, roheVon(t, bloecke)); return merk.get(t); };
const vorlagen = (t, bloecke) => rohe(t, bloecke).filter(v => v.e > VON && v.a < BIS).map(v => ({ ...v, a: Math.max(v.a, VON), e: Math.min(v.e, BIS) })).sort((x, y) => x.a - y.a);
const roheVon = (t, bloecke) => {
  const V = festeZeiten(t, { einstellungen: hole('einstellungen'), tage: hole('plan').tage, termine: hole('termine').termine, bloecke }), B = bloecke.filter(b => b.datum === t).map(b => [inMinuten(b.start), inMinuten(b.ende)]);
  const T = hole('termine').termine.filter(x => x.datum === t && inMinuten(x.zeit) != null).map(x => { const a = inMinuten(x.zeit); return { id: x.id, titel: x.titel, a, e: Math.max(a + 15, inMinuten(x.ende) ?? a + 30), farbe: x.farbe ?? 'grau', termin: true }; })
    .filter(x => !B.some(([a, e]) => a < x.e && e > x.a) && !V.some(v => v.titel === x.titel && v.a < x.e && v.e > x.a));
  return [...V.filter(v => !T.some(x => Math.min(x.e, v.e) - Math.max(x.a, v.a) >= (v.e - v.a) / 2)).map(v => ({ ...v, roh: v })), ...T];
};
/** Mit welcher Stunde der Plan für diese Tage anfängt */
function stelleAnfang(tage, bloecke) {
  VON = anfangVon([...bloecke.filter(b => tage.includes(b.datum)).map(b => inMinuten(b.start)).filter(a => a != null), ...tage.flatMap(t => rohe(t, bloecke).map(v => v.a))]);
  SPANNE = BIS - VON;
}
/** Überschneiden sich feste Zeiten, teilen sie sich die Höhe wie Blöcke. */
const inSpuren = V => anordnen(V.map(v => ({ v, datum: 'x', start: alsZeit(v.a), ende: alsZeit(v.e) })), 'x').map(({ b, spur, spuren }) => ({ ...b.v, spur, spuren }));
const klasseV = v => `vorlage ${v.termin ? 'vtermin' : v.schritte?.length ? 'vroutine' : ''}`, farbeV = v => (v.termin ? `;--f:${punkt(v.farbe)}` : '');
const spurHoehe = (spur, spuren) => (spuren > 1 ? `;top:calc(2px + (100% - 4px) * ${spur} / ${spuren});bottom:auto;height:calc((100% - 4px) / ${spuren} - 1px)` : '');
const vorlage = v => html`<span ${vMerk(v)} class="${klasseV(v)} ${v.spuren > 1 ? 'lane' : ''} ${v.name.wo && v.name.wo !== 'innen' ? 'mitschild' : ''}" style="${lage(v.a, v.e)}${spurHoehe(v.spur, v.spuren)}${farbeV(v)}${roh(einzugAussen(v.name))}">${beschriftet(v.name, v.e - v.a)}</span>`;
/** Zwei ganz kurze Einträge direkt nacheinander: Der zweite schreibt seinen Namen rechts */
const wechsle = V => { let vor = null; for (const v of V) { const mitte = (v.a + v.e) / 2; v.rechts = !!vor && v.e - v.a < 25 && v.spuren < 2 && vor.spuren < 2 && !vor.rechts && mitte - (vor.a + vor.e) / 2 < 18; vor = v.e - v.a < 25 ? v : null; } return V; };
const vorlageHoch = l => v => html`<span ${vMerk(v)} class="${klasseV(v)} ${v.rechts ? 'rechts' : ''} ${v.e - v.a < 50 ? 'kurz' : v.e - v.a >= 90 ? 'lang' : ''} ${v.e - v.a < 25 ? 'winzig' : v.spuren > 1 && v.e - v.a < 60 ? 'schmal2' : ''}" style="${lageHoch(v.a, v.e)}${v.spuren > 1 ? roh(`;left:calc(${v.spur / v.spuren * 100}% + 1px);right:auto;width:calc(${100 / v.spuren}% - 3px)`) : ''}${farbeV(v)}">${l.some(x => x.a < v.e && x.e > v.a) ? '' : html`<b>${v.titel}</b><small>${v.e - v.a < (v.spuren > 1 ? 60 : 45) ? kurzZeit(alsZeit(v.a)) : spanne(v.a, v.e)}</small>`}</span>`;
const freizeitHoch = l => html`<span class="freizeit" ${merkeFlaeche({ frei: l })} style="${lageHoch(l.a, l.e)}"><b>Freizeit · ${freiText(l.e - l.a)}</b></span>`;
const zeilen = (tage, bloecke, f) => {
  flaechen = [];
  const nenne = (t, f) => benenne(anordnen(bloecke, t), inSpuren(vorlagen(t, bloecke)), f), alle = tage.map(t => nenne(t, f)), dicht = alle.map(({ liste, vorlagen: V }) => [...liste, ...V].some(x => x.spuren > 2));
  // Braucht nur ein Tag drei Reihen, bekommt er etwas Höhe vom anderen
  const klasse = i => (dicht[0] === dicht[1] ? '' : dicht[i] ? 'hoeher' : 'flacher');
  return tage.map((t, i) => { const k = klasse(i); zeichneTag = t; return { t, k, inhalt: zeileVon(k === 'flacher' ? nenne(t, Object.assign((...a) => f(...a), f, { zeilen: 2 })) : alle[i], f) }; });
};
const zeileVon = ({ liste, vorlagen: V, frei }, f) => { return html`${zeigtFrei() ? frei.map(l => freizeit(l, f)) : ''}${V.map(vorlage)}${liste.map(block)}`; };

/** iPhone: Block in der senkrechten Zeitleiste */
const lageHoch = (a, e) => `top:calc(${pct(klemme(a, VON, BIS) - VON)} + 1px);height:calc(${pct(klemme(e, VON, BIS) - klemme(a, VON, BIS))} - 2px)`;
function blockHoch({ b, a, e, spur, spuren }) {
  const f = flaeche(blockFarbe(b)), min = klemme(e, VON, BIS) - klemme(a, VON, BIS);
  const breite = `;left:calc(100% * ${spur} / ${spuren});width:calc(100% / ${spuren} - 2px)`;
  const klasse = ['block', 'hoch', spuren > 1 && 'lane', min < 45 && 'eng', min < 30 && 'mini', min >= 90 && 'lang', spuren > 1 && min >= 30 && min < 60 && 'schmal2', b.erledigt && 'erledigt', gewaehlt === b.id && 'gewaehlt'].filter(Boolean).join(' ');
  const zeit = html`<small>${min >= (spuren > 1 ? 60 : 30) ? spanne(a, e) : kurzZeit(alsZeit(a))}${vonText(b) && !b.erledigt ? (spuren > 1 ? ' ↪' : ` · ${vonText(b)}`) : ''}</small>`;
  return html`<div class="${klasse}" role="button" tabindex="0" data-block="${b.id}" aria-label="${b.titel}, ${spanne(a, e)}" style="${lageHoch(a, e)}${roh(breite)};--f:${punkt(blockFarbe(b))};--hof:${f.voll ?? f.f};--p:${punkt(blockFarbe(b))};background:${f.f};color:${f.t}"><b>${b.titel}</b>${zeit}<span class="griff u" data-griff="r"></span></div>`;
}

function block({ b, a, e, spur, spuren, name }) {
  const f = flaeche(blockFarbe(b)), min = klemme(e, VON, BIS) - klemme(a, VON, BIS), breiter = name.wo && name.wo !== 'innen';
  const klasse = ['block', spuren > 1 && 'lane', min < 60 && 'eng', min < 35 && 'mini', breiter && 'mitschild', b.erledigt && 'erledigt', gewaehlt === b.id && 'gewaehlt'].filter(Boolean).join(' ');
  return html`<div class="${klasse}" role="button" tabindex="0" data-block="${b.id}" aria-label="${b.titel}, ${spanne(a, e)}" style="${lage(a, e)}${roh(spurHoehe(spur, spuren) + einzugAussen(name))};--f:${f.voll ?? f.f};--p:${punkt(blockFarbe(b))};background:${f.f};color:${f.t}">${beschriftet(name, min)}<span class="griff l" data-griff="l"></span><span class="griff r" data-griff="r"></span></div>`;
}

const zeilenName = t => {
  const n = [0, 1, 2].find(i => plusTage(tag(), i) === t);
  return ['Heute', 'Morgen'][n] ?? TAGE_LANG[datumVon(t).getDay()].slice(0, 2);
};

let breiteZuletzt = 0;
export function zeichne() {
  if (gezogen) return;
  const { bloecke } = hole('plan'), tage = [versatz, versatz + 1].map(n => plusTage(tag(), n));
  if (gewaehlt && !bloecke.some(b => b.id === gewaehlt)) gewaehlt = null;
  const { stoss } = lernLage();
  merk = new Map();
  stelleAnfang(schmal.matches ? tage.slice(0, 1) : tage, bloecke);
  if (schmal.matches) return zeichneHoch(bloecke, stoss);
  const el = $('#plan'), rollen = $('.prollen', el)?.scrollLeft;
  const stunden = Array.from({ length: SPANNE / 60 + 1 }, (_, i) => i);
  const spur = $('.pspur', el)?.clientWidth || breiteZuletzt || 1000, f = messer(spur);
  const neu = zeige(el, html`<div class="kopfzeile"><div class="reihe" style="gap:.75rem"><p class="titel">Tagesplan</p>${stoss.length ? stossKnopf(stoss.length) : ''}${planZeichen(tage)}${stoss.length || planZeichen(tage) ? '' : html`<span class="tipps eine">Antippen = Infos · Halten und ziehen = verschieben</span>`}</div>
    <div class="reiter">${versatz === 0 ? schiebKnopf() : ''}${planKnopf()}<button data-akt="planTag" data-n="0" aria-pressed="${String(versatz === 0)}">Heute</button><button data-akt="planTag" data-n="1" aria-pressed="${String(versatz === 1)}">Morgen</button><button data-akt="woche" aria-pressed="false">Woche</button></div></div>
    <div class="prollen"><div class="pfeld" style="--std:${SPANNE / 60}">
      <div class="pstunden" aria-hidden="true">${stunden.slice(0, -1).map(i => html`<span style="left:${pct(i * 60)}">${i + VON / 60}:00</span>`)}</div>
      <div class="plinien" aria-hidden="true">${stunden.map(i => html`<i style="left:${pct(i * 60)}"></i>${i * 60 < SPANNE ? html`<i class="halb" style="left:${pct(i * 60 + 30)}"></i>` : ''}`)}</div>
      ${zeilen(tage, bloecke, f).map(({ t, k, inhalt }) => html`<div class="pzeile ${k}"><b>${zeilenName(t)}</b><div class="pspur" data-tag="${t}">${inhalt}</div></div>`)}
      <span class="jetzt" hidden></span>
    </div></div>`);
  if (neu && rollen != null) $('.prollen', el).scrollLeft = rollen;
  // Beim ersten Mal steht die Breite erst jetzt fest
  const echt = $('.pspur', el).clientWidth;
  if (echt && Math.abs(echt - spur) > 1 && Math.abs(echt - breiteZuletzt) > 1) { breiteZuletzt = echt; return zeichne(); }
  breiteZuletzt = echt;
  jetztLinie();
}

function zeichneHoch(bloecke, stoss) {
  // Der Griff hängt an der Jetzt-Linie. Vor dem ersten Eintrag gibt es sie nicht, dann steht er oben.
  const m = jetztMinuten(), schiebe = versatz === 0 ? schiebKnopf() : '', linie = m >= VON && m <= BIS;
  const t = plusTage(tag(), versatz), stunden = Array.from({ length: SPANNE / 60 + 1 }, (_, i) => i), l = anordnen(bloecke, t), V = inSpuren(vorlagen(t, bloecke)), d = datumVon(t);
  flaechen = []; zeichneTag = t;
  zeige($('#plan'), html`<div class="kopfzeile phoch"><div><p class="titel">Tagesplan</p><small>${TAGE_LANG[d.getDay()].slice(0, 2)}, ${d.getDate()}.${d.getMonth() + 1}.</small></div>
    <div class="reiter">${planKnopf()}<button data-akt="planTag" data-n="0" aria-pressed="${String(versatz === 0)}">Heute</button><button data-akt="planTag" data-n="1" aria-pressed="${String(versatz === 1)}">Morgen</button><button data-akt="woche" aria-pressed="false">Woche</button></div></div>
    ${stoss.length || planZeichen([t]) || (schiebe && !linie) ? html`<div class="stosszeile">${linie ? '' : schiebe}${stoss.length ? stossKnopf(stoss.length) : ''}${planZeichen([t])}</div>` : ''}
    <div class="pfeld hoch" style="--std:${SPANNE / 60}">
      <div class="plinien" aria-hidden="true">${stunden.map(i => html`<i style="top:${pct(i * 60)}"><span>${i + VON / 60}:00</span></i>`)}</div>
      <div class="pspur" data-tag="${t}">${zeigtFrei() ? luecken([...l, ...V]).map(freizeitHoch) : ''}${wechsle(V).map(vorlageHoch(l))}${l.map(blockHoch)}</div>
      <span class="jetzt" hidden><b></b>${linie ? schiebe : ''}</span>
    </div>${l.length || V.length || zeigtFrei() ? '' : html`<p class="pleer leer">Noch nichts geplant. Tipp auf eine Uhrzeit.</p>`}`);
  jetztLinie();
}

function jetztLinie() {
  const j = $('#plan .jetzt');
  if (!j) return;
  const m = jetztMinuten();
  j.hidden = versatz !== 0 || m < VON || m > BIS;
  if (schmal.matches) { j.style.top = pct(m - VON); $('b', j).textContent = uhr(new Date()); }
  // Die Uhrzeit neben der roten Linie verdeckt sonst die volle Stunde
  if (schmal.matches) return $$('#plan .plinien span').forEach((s, i) => { s.hidden = !j.hidden && Math.abs(i * 60 + VON - m) < 18; });
  const links = 'var(--links)';
  j.style.left = `calc(${links} + (100% - ${links}) * ${((m - VON) / SPANNE).toFixed(5)})`;
}
/** Auf schmalen Bildschirmen zur aktuellen Zeit rollen. */
export function zuJetzt() {
  if (schmal.matches) return;   // iPhone startet oben bei „Nächster Schritt“
  const r = $('#plan .prollen'), j = $('#plan .jetzt');
  if (r && j && !j.hidden && r.scrollWidth > r.clientWidth + 4) {
    // Immer an einer vollen Stunde anfangen, sonst sind links Namen angeschnitten
    const std = $('.pspur', r).clientWidth / (SPANNE / 60);
    r.scrollLeft = Math.max(0, Math.floor((j.offsetLeft - r.clientWidth * .35 - $('.pspur', r).offsetLeft) / std)) * std;
  }
}

/** iPhone: Bildschirm-Höhe der Jetzt-Linie; ohne Linie der Anfang des Plans. */
export function jetztImPlan() {
  const j = $('#plan .jetzt');
  return (j && !j.hidden ? j : $('#plan')).getBoundingClientRect().top;
}
document.fonts?.ready.then(() => zeichne());   // Breiten stimmen erst mit der richtigen Schrift
schmal.addEventListener?.('change', () => { if (zug) ende(null, true); gewaehlt = null; zeichne(); });

// Wer den Griff an der Jetzt-Linie zieht statt tippt, landet genauso im Fenster zum Schieben
$('#plan').addEventListener('pointerdown', e => {
  const k = e.target.closest('.jetzt .tschiebe'), y = e.clientY;
  if (!k) return;
  const zu = () => { removeEventListener('pointermove', zieht); removeEventListener('pointerup', zu); removeEventListener('pointercancel', zu); };
  const zieht = m => { if (Math.abs(m.clientY - y) > 10) { zu(); schluckeKlick(); aktionen.tagSchieben(); } };
  addEventListener('pointermove', zieht); addEventListener('pointerup', zu); addEventListener('pointercancel', zu);
});

aktionen.planTag = el => { versatz = Number(el.dataset.n); gewaehlt = null; zeichne(); };

// ── Gesten ───────────────────────────────────────────────
// Antippen öffnet das Info-Fenster. Halten hebt den Block an: loslassen = Menü, ziehen = verschieben. Danach bleibt er ausgewählt (leuchtet),
// lässt sich gleich weiterziehen und hat Griffe für die Länge. Daneben tippen hebt das auf.
// Während des Ziehens ändern sich nur transform und die Zahl in der Blase. Gemessen wird einmal am Anfang, gespeichert beim Loslassen.
const feld = $('#plan');
const el = id => $(`[data-block="${CSS.escape(id)}"]`, feld);

function waehle(id) {
  gewaehlt = id;
  $$('.block', feld).forEach(b => b.classList.toggle('gewaehlt', b.dataset.block === id));
}

feld.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button || zug || schliesstNur() || e.target.closest('.wischweg')) return;
  const b = e.target.closest('[data-block]'), spur = e.target.closest('.pspur');
  if (!b && !spur) { if (gewaehlt && !e.target.closest('button')) { waehle(null); ohneSonst(); } return; }
  if (!b) { zug = { art: 'tippen', x: e.clientX, y: e.clientY, spur, pid: e.pointerId, ziel: e.target }; return; }
  const daten = hole('plan').bloecke.find(x => x.id === b.dataset.block);
  if (!daten) return;
  const frei = gewaehlt === daten.id;
  zug = {
    art: frei ? 'frei' : 'warten', griff: frei ? e.target.closest('[data-griff]')?.dataset.griff : null,
    x: e.clientX, y: e.clientY, pid: e.pointerId, b: daten, el: b, start: b.parentElement, spur: b.parentElement,
    a0: inMinuten(daten.start), e0: inMinuten(daten.ende), hoch: schmal.matches, roll0: rollt(),
  };
  zug.menueUhr = setTimeout(zeigeMenue, HALTEN_MS);
});

/** Stillgehalten: Menü an der Stelle des Fingers. */
function zeigeMenue() {
  if (!zug?.el || zug.aktiv) return;
  vibriere(15);
  schluckeKlick();
  waehle(zug.b.id);
  zug.menue = eintragMenue('block', zug.b.id, zug.x, zug.y);
}

/** Losziehen: alles einmal messen, danach wird nur noch verschoben. */
function hebeAn() {
  const z = zug, { hoch } = z, b = z.el;
  clearTimeout(z.menueUhr);
  z.menue?.();
  gezogen = true;
  beginnt();
  z.aktiv = z.griff ? 'laenge' : 'ziehen';
  Object.assign(z, { a: z.a0, e: z.e0, lx: z.x, ly: z.y });
  const pf = $('.pfeld', feld).getBoundingClientRect(), box = rollbox().getBoundingClientRect(), r = b.getBoundingClientRect(), sp = z.start.getBoundingClientRect();
  z.pf = pf; z.box = box; z.r0 = r;
  z.rollbar = hoch || rollbox().scrollWidth > rollbox().clientWidth + 4;
  z.spuren = hoch ? [{ s: z.start, r: sp }] : $$('.pspur', feld).map(s => ({ s, r: s.getBoundingClientRect() }));
  z.proPixel = SPANNE / (hoch ? sp.height : sp.width);
  z.masse = hoch ? r.height : r.width;
  z.blase = Object.assign(document.createElement('div'), { className: 'pblase' });
  z.landung = Object.assign(document.createElement('div'), { className: 'landung' });
  z.text = '';
  $('.pfeld', feld).append(z.landung, z.blase);
  z.landung.style.cssText = hoch ? `left:${r.left - pf.left}px;width:${r.width}px;top:0;height:${SPANNE}px` : `top:0;height:${sp.height}px;left:0;width:${SPANNE}px`;
  if (z.aktiv === 'laenge') dehnbar(z);
  b.classList.add('zieht');
  try { feld.setPointerCapture(z.pid); } catch { /* Zeiger schon weg */ }
  bildSchleife();
}

/** Beim Längenändern besteht der Block aus zwei festen Enden und einer Mitte, die per scale wächst. So bleibt alles scharf und nichts wird neu gesetzt. */
function dehnbar(z) {
  const d = document.createElement('span'), rund = Math.min(9, RASTER / z.proPixel / 2 - .5);
  d.className = 'dehn' + (z.hoch ? ' senkrecht' : '');
  d.style.cssText = `--e:${rund}px;--v:${flaeche(blockFarbe(z.b)).voll ?? flaeche(blockFarbe(z.b)).f}`;
  d.innerHTML = '<i></i><i></i><i></i>';
  z.el.prepend(d);
  z.el.classList.add('laenge');
  z.dehn = [...d.children]; z.rund = rund;
  z.mit = [$('[data-griff=r]', z.el)].filter(Boolean);   // was am Ende hängt, wandert mit
  z.textBreite = z.hoch ? 0 : Math.max(0, ...$$(':scope>b,:scope>small', z.el).map(x => x.scrollWidth)) + 14;
}

const bild = proBild(() => {
  const z = zug;
  if (!z?.aktiv) return;
  // Am Rand rollt der Plan mit
  if (z.rollbar && z.bewegt) {
    const v = z.hoch ? (z.ly < z.box.top + 80 ? -6 : z.ly > z.box.bottom - 60 ? 6 : 0) : z.lx < z.box.left + 46 ? -7 : z.lx > z.box.right - 46 ? 7 : 0;
    if (v) rolleUm(v);
  }
  const roll = z.rollbar ? rollt() - z.roll0 : 0, dx = z.lx - z.x + (z.hoch ? 0 : roll), dy = z.ly - z.y + (z.hoch ? roll : 0), stand = dx + '|' + dy;
  if (stand !== z.stand) { z.stand = stand; z.bewegt = true; bewege(z, dx, dy); }
  bild.soll();
});
const bildSchleife = () => bild.soll();

function bewege(z, dx, dy) {
  const { a0, e0, proPixel: pp, hoch } = z, weg = hoch ? dy : dx;
  let a = a0, e = e0, w = z.masse, tx = 0, ty = 0, mitte;
  if (z.aktiv === 'ziehen') {
    const lang = klemme(weg, (Math.min(VON, a0) - a0) / pp, (Math.max(BIS, e0) - e0) / pp);
    a = klemme(raste(a0 + lang * pp), VON, Math.max(VON, BIS - (e0 - a0)));
    e = a + e0 - a0;
    if (hoch) ty = lang;
    else {
      const [oben, unten] = [z.spuren[0].r, z.spuren.at(-1).r], eigen = z.spuren.find(s => s.s === z.start).r;
      tx = lang; ty = klemme(dy, oben.top - eigen.top, unten.top - eigen.top);
      const ziel = z.spuren.reduce((n, s) => { const d = Math.abs(z.ly - (s.r.top + s.r.height / 2)); return d < n.d ? { d, s: s.s } : n; }, { d: Infinity }).s;
      if (ziel !== z.spur) { z.spur = ziel; vibriere(8); z.spuren.forEach(({ s }) => s.classList.toggle('ziel', s === ziel && ziel !== z.start)); }
    }
    mitte = tx + w / 2;
  } else {
    const kurz = RASTER / pp;
    if (z.griff === 'l') {
      const l = klemme(dx, (Math.min(VON, a0) - a0) / pp, w - kurz);
      tx = l; w -= l; a = klemme(raste(a0 + l * pp), Math.min(VON, a0), e0 - RASTER);
    } else {
      const l = klemme(weg, kurz - w, (Math.max(BIS, e0) - e0) / pp);
      w += l; e = klemme(raste(e0 + l * pp), a0 + RASTER, Math.max(BIS, e0));
    }
    const mehr = px(w - z.masse), schieb = hoch ? `translate3d(0,${mehr}px,0)` : `translate3d(${mehr}px,0,0)`, faktor = Math.max(0, (w - 2 * z.rund + 1) / 100);
    z.dehn[1].style.transform = hoch ? `scaleY(${faktor})` : `scaleX(${faktor})`;
    z.dehn[2].style.transform = schieb;
    z.mit.forEach(x => { x.style.transform = schieb; });
    const ohne = w < z.textBreite && w < z.masse;
    if (ohne !== !!z.ohne) { z.ohne = ohne; z.el.classList.toggle('ohne', ohne); }
    mitte = tx + w / 2;
  }
  z.tx = tx; z.ty = ty; z.w = w;
  z.el.style.transform = `translate3d(${px(tx)}px,${px(ty)}px,0)`;
  if (a !== z.a || e !== z.e || !z.text || z.spur !== z.landeSpur) {
    if (a !== z.a || e !== z.e) vibriere(4);
    z.a = a; z.e = e; z.landeSpur = z.spur;
    z.text = z.blase.textContent = spanne(a, e);
    // Umriss dort, wo der Block nach dem Loslassen liegt
    const sr = z.spuren.find(s => s.s === z.spur).r, von = (a - VON) / pp, gross = (e - a) / SPANNE / pp;
    z.landung.style.transform = hoch ? `translate3d(0,${sr.top - z.pf.top + von}px,0) scaleY(${gross})` : `translate3d(${sr.left - z.pf.left + von}px,${sr.top - z.pf.top}px,0) scaleX(${gross})`;
    z.landung.style.opacity = 1;
  }
  const bx = hoch ? z.r0.left - z.pf.left + z.r0.width / 2 : klemme(z.r0.left - z.pf.left + mitte, 60, z.pf.width - 60), by = z.r0.top - z.pf.top + ty - 10;
  z.blase.style.transform = `translate3d(${px(bx)}px,${px(by)}px,0) translate(-50%,-100%)`;
}

addEventListener('pointermove', e => {
  if (!zug || e.pointerId !== zug.pid) return;
  const z = zug, dx = e.clientX - z.x, dy = e.clientY - z.y;
  if (z.aktiv) { z.lx = e.clientX; z.ly = e.clientY; return; }
  if (z.wisch) return blockWischen.ziehe(z.wisch, dx + 9);
  if (z.rollt) { $('.prollen', feld).scrollLeft = z.roll0 - dx; return; }
  const weit = Math.hypot(dx, dy);
  if (z.art === 'frei' || z.menue) { if (weit > (z.menue ? 9 : 4)) { hebeAn(); z.lx = e.clientX; z.ly = e.clientY; } return; }
  if (weit <= 9) return;
  clearTimeout(z.menueUhr);
  // Nicht ausgewählt: verschiebt sich nie. Nach links wischen löscht, nach rechts rollt der Plan (iPad hochkant).
  if (z.art !== 'warten' || Math.abs(dx) < Math.abs(dy) * 1.2 || (z.hoch && dx > 0)) { zug = null; return; }
  gezogen = true;
  waehle(null);
  if (dx < 0) { beginnt(); z.wisch = blockWischen.beginne(z.el, z.b.id); } else z.rollt = true;
  try { feld.setPointerCapture(z.pid); } catch { /* Zeiger schon weg */ }
});

function ende(e, abbruch) {
  if (!zug || (e && e.pointerId !== zug.pid)) return;
  const z = zug;
  clearTimeout(z.menueUhr);
  if (z.aktiv) {
    // Der letzte Weg zählt auch, wenn das nächste Bild noch nicht gezeichnet war
    const roll = z.rollbar ? rollt() - z.roll0 : 0;
    if (e && !abbruch) { z.lx = e.clientX; z.ly = e.clientY; }
    bewege(z, z.lx - z.x + (z.hoch ? 0 : roll), z.ly - z.y + (z.hoch ? roll : 0));
    bild.aus();
  }
  zug = null;
  if (z.wisch || z.rollt) {
    gezogen = false;
    setTimeout(endet, 260);
    schluckeKlick();
    if (z.wisch) { if (abbruch) blockWischen.abbruch(z.wisch); else blockWischen.lasseLos(z.wisch); }
    return;
  }
  if (!z.aktiv) {
    if (abbruch) return z.menue?.();
    if (z.menue) return schluckeKlick();   // Loslassen schließt das Menü nicht
    if (z.art === 'tippen') return tippe(z);
    schluckeKlick();
    waehle(null);
    return oeffne(z.b.id);
  }
  gezogen = false;
  schluckeKlick();
  const alt = z.el.getBoundingClientRect(), altB = z.aktiv === 'laenge' ? z.w : z.masse, datum = z.spur.dataset.tag;
  const neu = !abbruch && (z.a !== z.a0 || z.e !== z.e0 || datum !== z.b.datum);
  const rollen = rollt();
  if (neu) verschiebe(z.b.id, { datum, start: alsZeit(z.a), ende: alsZeit(z.e) });
  zeige(feld, '');                       // Knoten wurden verschoben: Kachel einmal sauber neu aufbauen
  zeichne();
  rolleUm(rollen - rollt());
  endet();
  gleiteEin(el(z.b.id), alt, altB, z.hoch);
}
/** Vom Finger weich in die endgültige Lage. */
function gleiteEin(b, alt, altB, hoch) {
  if (!b?.animate || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const n = b.getBoundingClientRect(), dx = alt.left - n.left, dy = alt.top - n.top, k = altB / ((hoch ? n.height : n.width) || 1);
  if (Math.abs(dx) + Math.abs(dy) < 1 && Math.abs(k - 1) < .01) return;
  b.animate([{ transform: `translate3d(${dx}px,${dy}px,0) ${hoch ? 'scaleY' : 'scaleX'}(${k})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 240, easing: 'cubic-bezier(.32,.72,0,1)' });
}
feld.addEventListener('contextmenu', e => {
  const b = e.target.closest('[data-block]');
  if (b && e.pointerType === 'mouse') eintragMenue('block', b.dataset.block, e.clientX, e.clientY);
});
addEventListener('pointerup', e => ende(e, false));
addEventListener('pointercancel', e => ende(e, true));
addEventListener('blur', () => zug && ende(null, true));
addEventListener('keydown', e => { if (e.key === 'Escape') { if (zug?.aktiv) ende(null, true); else if (gewaehlt) waehle(null); } });
// Während des Ziehens darf iOS nicht scrollen. Muss nicht-passiv sein.
document.addEventListener('touchmove', e => { if ((zug?.aktiv || zug?.menue || zug?.art === 'frei' || zug?.wisch || zug?.rollt) && e.cancelable) e.preventDefault(); }, { passive: false });
document.addEventListener('pointerdown', e => { if (gewaehlt && !e.target.closest('#plan,.menue,.menuefang')) waehle(null); });

// Tastatur: Enter öffnet, Pfeile verschieben, Umschalt+Pfeile ändern die Länge
feld.addEventListener('keydown', e => {
  if (['Enter', ' '].includes(e.key) && e.target.dataset?.flaeche) { e.preventDefault(); return oeffneFlaeche(flaechen[e.target.dataset.flaeche]); }
  const id = e.target.dataset?.block, b = id && hole('plan').bloecke.find(x => x.id === id);
  if (!b) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return oeffne(id); }
  const r = (schmal.matches ? { ArrowUp: -RASTER, ArrowDown: RASTER } : { ArrowLeft: -RASTER, ArrowRight: RASTER })[e.key];
  if (!r) return;
  e.preventDefault();
  let a = inMinuten(b.start), z = inMinuten(b.ende);
  if (e.shiftKey) z = klemme(z + r, a + RASTER, BIS);
  else { const d = z - a; a = klemme(a + r, VON, BIS - d); z = a + d; }
  verschiebe(id, { start: alsZeit(a), ende: alsZeit(z) });
  el(id)?.focus();
});

// ── Anlegen und Bearbeiten ───────────────────────────────
const oeffne = id => blockBlatt(id, { waehle });
/** f = Eintrag aus `flaechen`. um = wo in der freien Zeit getippt wurde */
function oeffneFlaeche(f, um) {
  if (!f) return;
  if (f.termin) return terminBlatt(f.termin);
  if (f.fest) return festBlatt(f.t, f.fest);
  freiBlatt(f.t, f.frei, () => freierBlock(f.t, klemme(um ?? f.frei.a, f.frei.a, f.frei.e - RASTER)));
}
/** Tipp auf alles, was kein eigener Block ist. Ist noch ein Block ausgewählt, hebt ein Tipp ins Freie das nur auf. */
function tippe(z) {
  const f = flaechen[z.ziel.closest?.('[data-flaeche]')?.dataset.flaeche];
  if (gewaehlt) { waehle(null); if (!f || f.frei) return; }
  const r = z.spur.getBoundingClientRect(), datum = z.spur.dataset.tag;
  const m = VON + klemme(schmal.matches ? (z.y - r.top) / r.height : (z.x - r.left) / r.width, 0, 1) * SPANNE;
  const a = klemme(Math.floor(m / 30) * 30, VON, BIS - RASTER);
  schluckeKlick();
  if (f) return oeffneFlaeche(f, a);
  freierBlock(datum, a);
}
/** Neuer Block ab a, höchstens bis zum nächsten Block. */
function freierBlock(datum, a) {
  const danach = anordnen(hole('plan').bloecke, datum).map(x => x.a).filter(x => x > a);
  const vorher = anordnen(hole('plan').bloecke, datum).filter(x => x.a <= a && x.e > a).map(x => x.e);
  if (vorher.length) a = Math.max(...vorher);
  a = klemme(a, VON, BIS - RASTER);
  blockForm({ datum, start: alsZeit(a), ende: alsZeit(Math.max(a + RASTER, Math.min(a + 60, BIS, ...danach.filter(x => x > a)))), farbe: 'blau' });
}
aktionen.blockNeu = () => {
  const m = jetztMinuten();
  if (m > BIS - 30) return freierBlock(plusTage(tag(), 1), 10 * 60);
  freierBlock(tag(), Math.max(VON, Math.ceil(m / RASTER) * RASTER));
};

const schritteText = l => (l ?? []).map(s => (s.erledigt ? '✓ ' : '') + schrittInfo(s).titel + (s.minuten ? ` (${s.minuten})` : '')).join('\n');
export function schritteAus(text, alt = []) {
  return text.split('\n').map(z => z.trim()).filter(Boolean).map(z => {
    const erledigt = z.startsWith('✓'), m = /^(.*?)(?:\s*\((\d+)\s*(?:min\.?)?\))?$/i.exec(z.replace(/^✓\s*/, ''));
    // Was im Textfeld nicht steht (Hinweis, Thema, Aufgabe), bleibt am Schritt mit demselben Namen hängen.
    const { minuten: _, erledigt: __, ...rest } = alt.find(s => schrittInfo(s).titel === m[1]) ?? { titel: m[1] };
    return { ...rest, ...(m[2] && { minuten: +m[2] }), ...(erledigt && { erledigt: true }) };
  });
}

arten.block = { datei: 'plan', feld: 'bloecke', name: 'Block', titel: b => b.titel, bearbeite: blockForm,
  // Auf dem iPhone ist nur ein Tag zu sehen, dort geht der Tageswechsel über das Menü.
  mehr: b => { const n = b.datum === tag() ? 1 : 0; return [
    { text: b.erledigt ? 'Wieder offen' : 'Erledigt ✓', tu: () => aendere('plan', 'bloecke', b.id, blockUm(b)) },
    ...(b.art === 'lernen' && hole('schule').klausuren.some(k => k.id === b.klausur) ? [{ text: 'Zur Klausur', tu: () => klausurBlatt(b.klausur) }] : []),
    ...(schmal.matches ? [{ text: n ? 'Auf morgen verschieben' : 'Auf heute verschieben', tu: () => verschiebe(b.id, { datum: plusTage(tag(), n) }) }] : []),
    ...(istLernen(b) && b.fest && !b.erledigt ? [{ text: 'Darf wieder umziehen', tu: () => aendere('plan', 'bloecke', b.id, { fest: false }) }] : [])]; } };
export function blockForm(b) {
  const neu = !b.id;
  formular({
    titel: neu ? 'Neuer Block' : 'Block', entwurf: ['block', b],
    felder: [
      { name: 'titel', text: 'Was?', platz: 'z. B. Mathe lernen' },
      { name: 'datum', text: 'Tag', art: 'date' },
      [{ name: 'start', text: 'Von', art: 'time' }, { name: 'ende', text: 'Bis', art: 'time' }],
      { name: 'farbe', text: 'Farbe', art: 'farbe' },
      { name: 'schritte', text: 'Schritte (einer pro Zeile, Minuten in Klammern)', art: 'lang', zeilen: 3, platz: 'Heft rausholen (5)\nAufgabe 1 (20)' },
      { name: 'notiz', text: 'Notiz', art: 'lang', zeilen: 2 },
    ],
    werte: { ...b, farbe: blockFarbe(b), schritte: schritteText(b.schritte) },
    extra: neu ? [] : [{ text: b.erledigt ? 'Wieder offen' : 'Erledigt ✓', tu: () => aendere('plan', 'bloecke', b.id, blockUm(b)) }],
    speichern(w) {
      const [a, e] = [inMinuten(w.start), inMinuten(w.ende)];
      if (!w.titel) return 'Wie heißt der Block?';
      if (!istTag(w.datum)) return 'Welcher Tag?';
      if (a == null || e == null || e <= a) return 'Das Ende muss nach dem Anfang liegen.';
      const { schritte: _, ...rest } = b;
      const schritte = schritteAus(w.schritte, b.schritte);
      const verlegt = istLernen(b) && ['datum', 'start', 'ende'].some(k => b[k] !== w[k]);
      speichere('plan', 'bloecke', { ...rest, ...w, schritte, ...(verlegt && { fest: true }) });
    },
    loeschen: neu ? null : () => loesche([['block', b.id]]),
  });
}
