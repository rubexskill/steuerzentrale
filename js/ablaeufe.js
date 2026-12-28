// Abläufe: Was zu einem Ereignis gehört, z. B. vor jedem Spiel Haare waschen und fertig machen. Rechnet nur, ohne Oberfläche und ohne KI.
//
// Gespeichert in einstellungen.json: ablaeufe: [{ id: 'spiel', name: 'Spiel', weg?: Minuten, schritte: [{ id, titel, dauer, lage, abstand?, vortag? }] }]
//   lage 'vor' | 'nach'. abstand = Minuten vor Beginn (oder nach Ende). Ohne abstand direkt vor der Abfahrt bzw. nach dem Heimweg.
//   vortag: true = am Abend davor. id = 'spiel' | 'hockey' | 'gym' | 'schule' | 'termin' oder ein eigenes Wort, z. B. 'basketball'
// Die Schritte stehen nie in plan.json. Sie werden bei jedem Zeichnen neu gerechnet: Ändert sich der Ablauf oder der Termin, stimmt der Plan sofort.
import { woerter } from './planbefehl.js';
import { vorlageFuer } from './vorlage.js';
import { inMinuten, plusTage } from './zeit.js';

const um = s => String(s).toLowerCase().replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue').replaceAll('ß', 'ss');
const gross = s => s.charAt(0).toUpperCase() + s.slice(1);
export const ARTEN = { spiel: 'Spiel', hockey: 'Hockeytraining', gym: 'Gym', schule: 'Schule', termin: 'Termin' };
const RE = {
  spiel: /(?:spiel(?:tag)?|turnier|match|wettkampf)\b(?!en)/, keinSpiel: /spielen\b|spielfilm|videospiel|computerspiel|brettspiel|beispiel/, hockey: /\bhockey(?!spiel)|\btraining\b|mannschaftstraining/,
  gym: /\b(?:gym|fitness\w*|krafttraining)\b/, schule: /^(?:schule|unterricht)\b/, fest: /aufstehen|schlaf|ins bett|abendroutine|schule|unterricht|schulweg|hockey|training|spiel(?!en)|anfahrt|heimweg/,
};
/** Welche Art Ereignis ist das? → Kennung oder '' */
export function artVon(x) {
  const t = um(x.titel);
  if (x.spiel || (RE.spiel.test(t) && !RE.keinSpiel.test(t))) return 'spiel';
  if (RE.gym.test(t) || /^laufen: /.test(t)) return 'gym';
  if (RE.schule.test(t)) return 'schule';
  if (RE.hockey.test(t)) return 'hockey';
  return x.termin ? 'termin' : '';
}
/** Ein geleerter Ablauf bleibt gespeichert, damit seine Kennung wieder benutzt werden kann, und gilt als gelöscht. */
export const belegt = a => Array.isArray(a?.schritte) && (a.schritte.length > 0 || Number(a.weg) > 0);
export const leererAblauf = id => ({ id, name: ARTEN[id] ?? gross(id), schritte: [] });
/** Eigenes Wort („basketball“) geht vor der allgemeinen Art */
export function ablaufFuer(x, ablaeufe) {
  const l = (ablaeufe ?? []).filter(belegt), t = um(x.titel), art = artVon(x);
  return l.find(a => !(a.id in ARTEN) && t.includes(um(a.id))) ?? l.find(a => a.id === art) ?? null;
}
const heimweg = (weg, spiel) => (spiel ? Math.max(30, weg - 30) : weg);
const ueber = (a, e, l) => l.filter(x => x.a < e && x.e > a);

/**
 * Schritte zu allem, was an einem Tag steht.
 *   liste = [{ titel, a, e, id?, termin?, spiel? }], auf = Aufstehen (Minuten), wege = { TerminKennung: Anfahrt }, befehle = Änderungen dieses Tages
 * → { heute: [{ titel, a, e, ab, von? }], vorabend: [{ titel, dauer, ab, von? }] }
 */
export function schritte(liste, ablaeufe, { auf = 0, wege = {}, befehle = [] } = {}) {
  const heute = [], vorabend = [], weg = new Set(befehle.filter(b => b.art === 'weg' || (b.art === 'um' && b.auf)).map(b => um(b.name))), wann = new Map(befehle.filter(b => b.art === 'um' && b.um != null && !b.auf).map(b => [um(b.name), b.um]));
  if (!ablaeufe?.some(belegt)) return { heute, vorabend };
  const gesehen = new Set(), echte = liste.filter(x => !x.ab && !x.erledigt).sort((x, y) => !!y.termin - !!x.termin || x.a - y.a);
  for (const x of echte) {
    const A = ablaufFuer(x, ablaeufe);
    // Schule steht in mehreren Stücken im Plan, ein Spiel als Termin und in der Vorlage: nur einmal
    if (!A || (!x.termin && gesehen.has(A.id))) continue;
    gesehen.add(A.id);
    const spiel = artVon(x) === 'spiel', hat = wege[x.id] ?? null, W = hat ?? (Number(A.weg) || 0), von = x.id ? { von: x.id } : {};
    const dazu = (s, a) => { const d = Math.max(5, Number(s.dauer) || 15), n = um(s.titel); if (weg.has(n)) return; const z = wann.get(n) ?? a; heute.push({ titel: s.titel, a: Math.max(0, z), e: Math.min(1440, z + d), ab: `${A.id}/${s.id}`, bis: x.a - W, ...(s.lage === 'nach' ? { nach: true } : s.abstand != null && { frei: true }), ...von }); };
    if (hat == null && W) {
      heute.push({ titel: spiel ? 'Anfahrt & Aufwärmen' : 'Anfahrt', a: Math.max(0, x.a - W), e: x.a, ab: `${A.id}/weg`, ...von });
      if (x.e + heimweg(W, spiel) <= 1440) heute.push({ titel: 'Heimweg', a: x.e, e: x.e + heimweg(W, spiel), ab: `${A.id}/heim`, ...von });
    }
    const S = A.schritte.filter(s => s?.titel), abend = s => { if (!weg.has(um(s.titel))) vorabend.push({ titel: s.titel, dauer: Math.max(5, Number(s.dauer) || 15), ab: `${A.id}/${s.id}`, ...von }); };
    let bis = x.a - W, ab = x.e + (W ? heimweg(W, spiel) : 0);
    // Direkt davor: der Reihe nach, das letzte endet mit der Abfahrt
    for (const s of S.filter(s => s.lage !== 'nach' && s.abstand == null && !s.vortag).reverse()) { const d = Math.max(5, Number(s.dauer) || 15); bis -= d; dazu(s, bis); }
    for (const s of S.filter(s => s.lage !== 'nach' && (s.abstand != null || s.vortag))) {
      let a = x.a - s.abstand;
      const d = Math.max(5, Number(s.dauer) || 15);
      if (s.vortag) { abend(s); continue; }
      if (a < bis && a + d > bis) a = bis - d;             // nicht in das Fertigmachen hinein
      if (a < auf || a < 300) abend(s); else dazu(s, a);   // so früh schläft er noch: am Abend davor
    }
    for (const s of S.filter(s => s.lage === 'nach')) { const a = s.abstand != null ? x.e + s.abstand : ab; if (a < 1440 - 10) dazu(s, a); if (s.abstand == null) ab += Math.max(5, Number(s.dauer) || 15); }
  }
  heute.sort((x, y) => x.a - y.a);
  return { heute, vorabend };
}

/** Schritte für den Abend davor in freie Zeit legen: so spät wie möglich vor der Abendroutine, nicht vor 16 Uhr */
export function legeVorabend(vorabend, liste) {
  const bett = liste.filter(x => /abendroutine|schlaf|ins bett/i.test(x.titel) && x.a >= 1080).map(x => x.a), belegt = [...liste], aus = [];
  let bis = Math.min(1350, ...bett);
  for (const s of [...vorabend].reverse()) {
    let a = bis - s.dauer;
    for (let n = 0; n < 40 && a > 960; n++) { const im = ueber(a, a + s.dauer, belegt); if (!im.length) break; a = Math.min(...im.map(x => x.a)) - s.dauer; }
    if (a <= 960) a = bis - s.dauer;
    const { dauer, ...x } = s, y = { ...x, a, e: a + dauer };
    aus.push(y); belegt.push(y);
  }
  return aus;
}

/** Nur anzeigen, ohne umzuplanen: Was schwach im Plan liegt, macht den Schritten Platz */
export function mitSchritten(liste, neu) {
  const aus = [];
  for (const v of liste) {
    const im = v.b || v.t || v.klausur || RE.fest.test(um(v.titel)) ? [] : ueber(v.a, v.e, neu);
    let st = [[v.a, v.e]];
    for (const x of im) st = st.flatMap(([a, e]) => (x.e <= a || x.a >= e ? [[a, e]] : [[a, x.a], [x.e, e]].filter(([p, q]) => q - p >= 15)));
    const b = st.sort((p, q) => q[1] - q[0] - p[1] + p[0])[0];
    if (b) aus.push({ ...v, a: b[0], e: b[1] });
  }
  return [...aus, ...neu].sort((x, y) => x.a - y.a || x.e - y.e);
}

/**
 * Schritte, die an Tag t im Plan stehen: die zu den Ereignissen des Tages und die vom Abend vor dem nächsten Tag.
 *   s = { einstellungen, tage, termine, bloecke }. V = feste Zeiten von t, falls schon gerechnet.
 */
export function ablaufAm(t, s, V = vorlageFuer(t, s.einstellungen, s.tage)) {
  const A = s.einstellungen?.ablaeufe;
  if (!A?.some(belegt)) return [];
  const L = listeAm(t, s, V), m = plusTage(t, 1), M = listeAm(m, s), B = befehleAm(t, s), heute = weicheAus(schritteFuer(L, A, B).heute, L.filter(x => x.block || x.termin || istFest(x)), L.find(x => /aufstehen/i.test(x.titel))?.e ?? 360, B);
  const weg = B.filter(b => b.art === 'weg').map(b => um(b.name)), abend = schritteFuer(M, A, befehleAm(m, s)).vorabend.filter(x => !weg.includes(um(x.titel)));
  return [...heute, ...legeVorabend(abend, [...L, ...heute])].sort((x, y) => x.a - y.a);
}
const istFest = x => /schule|unterricht|schulweg|hockey|training|spiel(?!en)|anfahrt|heimweg|unterwegs/.test(um(x.titel)) && !/kraft/.test(um(x.titel));
/** Liegt schon ein eigener Block oder Termin auf der Zeit, rückt ein Schritt in die nächste freie Lücke, sonst stünde er unsichtbar dahinter. Angesagte Uhrzeiten bleiben. */
export function weicheAus(S, fest, auf, befehle) {
  const genau = befehle.filter(b => b.art === 'um' && b.um != null).map(b => um(b.name)), aus = S.filter(x => /\/(?:weg|heim)$/.test(x.ab));
  for (const x of S.filter(x => !aus.includes(x)).sort((p, q) => q.a - p.a)) {
    const d = x.e - x.a, im = a => ueber(a, a + d, [...fest, ...aus]).length || a < auf || a + d > 1440, W = [];
    if (!genau.includes(um(x.titel)) && im(x.a)) for (let n = 5; n <= 180 && !W.length; n += 5) for (const a of x.nach ? [x.a + n] : x.frei ? [x.a - n, x.a + n] : [x.a - n]) if (!W.length && !im(a) && (x.nach || a + d <= x.bis)) W.push(a);
    const { bis, frei, nach, ...y } = x;
    aus.push(W.length ? { ...y, a: W[0], e: W[0] + d } : y);
  }
  return aus;
}
const befehleAm = (t, s) => (s.tage ?? []).find(d => d.id === t)?.befehle ?? [];
function listeAm(t, s, V = vorlageFuer(t, s.einstellungen, s.tage)) {
  const T = (s.termine ?? []).filter(x => x.datum === t && inMinuten(x.zeit) != null).map(x => { const a = inMinuten(x.zeit); return { id: x.id, titel: x.titel, a, e: Math.max(a + 15, inMinuten(x.ende) ?? a + 60), termin: true }; });
  const B = (s.bloecke ?? []).filter(b => b.datum === t).map(b => ({ titel: b.titel, a: inMinuten(b.start), e: inMinuten(b.ende), erledigt: !!b.erledigt, block: true })).filter(x => x.a != null && x.e > x.a);
  // Ein eigener Block oder Termin ersetzt den Eintrag der Vorlage
  const eigen = [...T, ...B].map(artVon).filter(a => a && a !== 'termin');
  return [...V.filter(v => !eigen.includes(artVon(v))), ...T, ...B];
}
/** wie schritte(), Aufstehen und schon geplante Wege aus der Liste gelesen */
export function schritteFuer(L, ablaeufe, befehle = []) {
  const wege = {};
  for (const x of L) if (x.id && x.termin) { const v = L.find(y => y.von === x.id && !y.ab && /^anfahrt/i.test(y.titel)); if (v) wege[x.id] = Math.max(0, x.a - v.a); }
  return schritte(L.filter(x => !(x.von && /^(?:anfahrt|heimweg)/i.test(x.titel))), ablaeufe, { auf: L.find(x => /aufstehen/i.test(x.titel))?.a ?? 0, wege, befehle });
}
/** Feste Zeiten eines Tages samt Abläufen, für alles, was den Plan zeigt */
export function festeZeiten(t, s) {
  const V = vorlageFuer(t, s.einstellungen, s.tage), S = ablaufAm(t, s, V);
  return S.length ? mitSchritten(V, S) : V;
}
/** Minuten, die direkt vor der Abfahrt gebraucht werden */
export const direktDavor = (x, ablaeufe) => (ablaufFuer(x, ablaeufe)?.schritte ?? []).filter(s => s.lage !== 'nach' && s.abstand == null && !s.vortag).reduce((n, s) => n + Math.max(5, Number(s.dauer) || 15), 0);

// ── Weg zu Terminen ──────────────────────────────────────
export const WEG = 15;
const AUSSER_HAUS = /arzt|aerztin|friseu|frisoer|kiefer|orthopaed|physio|impf|treffen|kino|konzert|theater|party|stadion|kirche|gottesdienst|unterricht|nachhilfe|probe|fahrschule|fahrstunde|praktikum|gespraech|sprechstunde|vorstellung|basketball|fussball|tennis|volleyball|handball|badminton|bowling|kletter|boulder|schwimm|padel|squash|eislauf|termin\b/;
const DAHEIM = /online|telefon|anruf|call|video|zuhause|zu hause|bei mir|kommt/;
/** Termine außer Haus bekommen einen Weg, wenn keiner genannt ist: aus dem Ablauf, sonst angenommen */
export function mitWeg(befehle, E) {
  return befehle.map(b => {
    if (b.art !== 'termin' || b.um == null) return b;
    const A = ablaufFuer({ titel: b.titel, termin: true, spiel: b.spiel }, E?.ablaeufe), eigen = Number(A?.weg) || 0;
    if (b.spiel) return eigen && /1 Std Anfahrt/.test(b.annahme ?? '') ? { ...b, anfahrt: eigen, annahme: b.annahme.replace(/, 1 Std Anfahrt.*/, `, ${eigen} Min Weg`) } : b;
    if (b.anfahrt != null || (!eigen && (!AUSSER_HAUS.test(um(b.titel)) || DAHEIM.test(um(b.titel))))) return b;
    const m = eigen || WEG;
    return { ...b, anfahrt: m, annahme: [b.annahme, `${m} Min Weg`].filter(Boolean).join(', ') };
  });
}

// ── Sprache → Ablauf ─────────────────────────────────────
const TAGWORT = /\b(?:heute|morgen|uebermorgen|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|gestern|diese[nsmr]?|naechste[nsmr]?)\b/;
const IMMER = /\b(?:immer|jede[nsmr]?|jedesmal|grundsaetzlich|generell|allen?|normalerweise)\b/;
const EREIGNIS = '(\\w*(?:spiele?n?|turnier\\w*|match|training|gym|schule|termin\\w*|arzttermin|friseur\\w*|basketball|fussball|tennis|schwimmen|klettern|klavierunterricht|unterricht|nachhilfe|probe|party|klausur\\w*|wettkampf|hockey))';
const VOR = new RegExp(`\\b(vor|nach|fuer|zu|zum|zur|bei|beim) (?:(einem|einer|ein|eine|jedem|jeder|jedes|jede|allen|meinen|meinem|meiner|den|dem|der|das) )?${EREIGNIS}\\b(?: (?:immer|jedes mal))?`);
const WENN = new RegExp(`\\b(?:immer )?wenn (?:ich |wir )?(?:(?:ein|eine|einen|mein|das|den|zum|zur|ins|ich) )*${EREIGNIS}(?: (?:habe|haben|ist|gehe|gehen|muss|spiele))?`);
const FUELL = /^(?:ich|wir|mir|mich|muss|muessen|will|moechte|soll|sollte|brauche?|brauchen|braucht|noch|dann|danach|vorher|davor|nachher|dafuer|immer|jedes|jedesmal|mal|auch|so|ca|circa|etwa|ungefaehr|mindestens|spaetestens|um|zum|zur|zu|fuer|bitte|lang|lange|dauert|zeit|gerne?|mein|meine|meinen|die|der|das|den|es|also|und|erst|schon|direkt|kurz|gehen?|machen?|mache|damit|weil|jeweils|vor|nach|am|stunde|minuten|eine?n?|abend|tag|vortag|vorabend|zuvor|spaeter|bevor|beginn|start|anfang|losgeht|geht|los|x|nur|jetzt|ab|sofort|merk|dir|grundsaetzlich|generell|normalerweise|soll|sollst|plane?|einplanen|rechnen|rechne|mit|puffer)$/;
const DAUER = [[/haare/, 20], [/dusch|baden/, 15], [/pack|tasche/, 10], [/umzieh|anzieh/, 10], [/fertig/, 15], [/essen|snack|nudel/, 30], [/aufwaerm|dehn/, 15], [/schlaf|ausruh/, 30]];
const kennung = wort => { const w = um(wort); if (RE.keinSpiel.test(w) && !/^spielen$/.test(w)) return w; if (/spiele?n?$|turnier|match|wettkampf/.test(w)) return 'spiel'; if (/hockey|^training$|mannschaft/.test(w)) return 'hockey'; if (/gym|kraft|fitness/.test(w)) return 'gym'; if (/^schule$/.test(w)) return 'schule'; return /^termine?n?$/.test(w) ? 'termin' : w.replace(/termin$/, ''); };
const name = (id, wort) => ARTEN[id] ?? gross(wort);
const ZAHLWORT = { eine: 1, einer: 1, ein: 1, halbe: .5, halben: .5, anderthalb: 1.5, eineinhalb: 1.5, zweieinhalb: 2.5, paar: 2 };
const RE_ABSTAND = /\b(?:(?:eine[rn]? )?(halbe[n]?|anderthalb|eineinhalb|zweieinhalb|paar|eine[r]?|ein|x|\d{1,3}(?:[.,]\d)?)) (stunde|minuten) (vorher|davor|zuvor|vor (?:dem |der |einem |jedem )?(?:beginn|start|anfang|spiel\w*|training|\w*termin|gym)|bevor|danach|nachher|spaeter)\b/;
const RE_DAUER = /\b(?:(?:eine[rn]? )?(viertelstunde|dreiviertelstunde)|(?:eine[rn]? )?(halbe[n]?|anderthalb|eineinhalb|zweieinhalb|eine[r]?|\d{1,3}(?:[.,]\d)?) (stunde|minuten))\b/;
const inMin = (z, e) => Math.round((ZAHLWORT[z] ?? Number(String(z).replace(',', '.'))) * (e === 'stunde' ? 60 : 1));
export const neueSchrittId = l => { let n = l.length + 1; while (l.some(s => s.id === 's' + n)) n++; return 's' + n; };
export const abstandText = m => (m % 60 === 0 || m > 90 ? `${String(Math.round(m / 6) / 10).replace('.', ',')} Std` : `${m} Min`);

/** „15 Min Fertigmachen, direkt davor“ */
export const wannText = s => (s.vortag ? 'am Abend davor' : s.abstand != null ? `${abstandText(s.abstand)} ${s.lage === 'nach' ? 'danach' : 'vorher'}` : s.lage === 'nach' ? 'direkt danach' : 'direkt davor');

/** Schritt, der mit diesen Wörtern gemeint ist. Alle Wörter seines Namens müssen vorkommen. */
function bekannt(s, ablaeufe) {
  for (const A of ablaeufe) for (const x of A.schritte ?? []) { const W = um(x.titel).split(/[^a-z]+/).filter(w => w.length > 3); if (W.length && W.every(w => s.includes(w.replace(/(?:en|n)$/, '')))) return { A, x }; }
  return null;
}

/**
 * Versteht Regeln für alle nächsten Male. → null, wenn es keine ist, sonst
 *   { art: 'merken', ablauf, neu: [Schritt], weg?, rest } | { art: 'weg', ablauf, schritt } | { art: 'frage', text, wahl: [{ text, satz }] }
 * rest = Satzteil davor, der etwas anderes sagt („Samstag Spiel um 14 Uhr. Vor einem Spiel …“)
 */
export function versteheAblauf(text, ablaeufe = []) {
  const W = woerter(text), s = W.map(x => x.n).join(' ');
  if (!W.length || /^(?:wann|was|wie|warum|wieso|wer|wo)\b/.test(s)) return null;
  const da = bekannt(s, ablaeufe), tagWort = TAGWORT.test(s.replace(/\bmorgen(?= (?:vorher|davor))/g, ''));
  if (da && !tagWort) {
    if (/\b(?:nicht|kein|nie) (?:\w+ ){0,3}?mehr\b|\bbrauche? ich (?:\w+ ){0,3}?nicht\b|\bfaellt (?:\w+ ){0,3}?weg\b|\b(?:streich\w*|loesch\w*|vergiss)\b/.test(s)) return { art: 'weg', ablauf: da.A, schritt: da.x };
    // „Fertigmachen dauert nur noch 10 Minuten“, „Haare waschen schon 4 Stunden vorher“
    if (!VOR.test(s) && !WENN.test(s)) {
      const ab = RE_ABSTAND.exec(s), d = RE_DAUER.exec(ab ? s.replace(ab[0], '') : s);
      if (ab?.[1] !== 'x' && (ab || d)) { const neu = { ...da.x, ...(ab && { abstand: inMin(ab[1], ab[2]) }), ...(d && { dauer: d[1] ? (d[1] === 'viertelstunde' ? 15 : 45) : inMin(d[2], d[3]) }) }; return { art: 'merken', ablauf: { ...da.A, schritte: da.A.schritte.map(x => (x === da.x ? neu : x)) }, neu: [neu], rest: '' }; }
    }
  }
  const wenn = WENN.exec(s), m = wenn ?? VOR.exec(s);
  if (!m) return null;
  const vorwort = wenn ? 'vor' : m[1], artikel = wenn ? 'jedem' : m[2] ?? '', wort = wenn ? m[1] : m[3], immer = IMMER.test(s);
  // Allgemein gemeint? „vor einem Spiel“, „vor dem Training brauche ich …“, aber nicht „heute nach dem Gym“
  const allgemein = immer || !!wenn || /^(?:einem|einer|ein|eine|jede[mrs]?|allen)$/.test(artikel) || /spiele[n]?$/.test(wort) || (/\b(?:brauche?|muss|dauert)\b/.test(s) && /^(?:dem|der|den|meinem|meiner|meinen|)$/.test(artikel) && !/^(?:bei|beim)$/.test(vorwort));
  if (!allgemein) return null;
  const an = W.findIndex((_, i) => W.slice(i).map(x => x.n).join(' ').startsWith(m[0])), davor = W.slice(0, an).filter(x => !/^(?:ich|brauche?|muss|will|und|also|immer|merk|dir|bitte|jedes|mal|grundsaetzlich|ab|sofort|noch|weil|denn)$/.test(x.n));
  const satzVorn = davor.length && W[an].bruch === 'hart' ? W.slice(0, an) : [], vorn = satzVorn.map(x => x.n).join(' ');
  const hinten = satzVorn.length ? W.slice(an) : W, h = hinten.map(x => x.n).join(' ');
  if (TAGWORT.test(h) && !immer) return null;
  if (/\b\d{1,2} uhr\b|\b(?:um|ab) (?:halb )?\d{1,2}\b/.test(h)) return null;
  const id = kennung(wort), alt = ablaeufe.find(a => a.id === id), ablauf = { ...(alt ?? { id, name: name(id, wort) }), schritte: [...(alt?.schritte ?? [])] }, neu = [], nach0 = vorwort === 'nach';
  const kopf = m[0].split(' ').length, start = hinten.findIndex((_, i) => hinten.slice(i).map(x => x.n).join(' ').startsWith(m[0]));
  const rest = hinten.filter((_, i) => i < start || i >= start + kopf), stuecke = [];
  for (const x of rest) if (!stuecke.length || (x.bruch && stuecke.at(-1).some(y => !FUELL.test(y.n)))) stuecke.push([x]); else stuecke.at(-1).push(x);
  if (hinten[start + kopf]?.bruch === '' && !stuecke.length) return null;
  let weg = null;
  for (const st of stuecke) {
    let t = st.map(x => x.n).join(' ');
    const abst = RE_ABSTAND.exec(t);
    if (abst) t = t.replace(abst[0], ' ');
    const vortag = /\b(?:am )?(?:vortag|vorabend|(?:abend|tag) (?:vorher|davor|zuvor))\b/.test(t), d = RE_DAUER.exec(t), dauer = d && (d[1] ? (d[1] === 'viertelstunde' ? 15 : 45) : inMin(d[2], d[3]));
    if (dauer && /\b(?:weg|fahrt|anfahrt|hinfahrt|fahren?|hin|hinfahren|hinkommen|hinzukommen)\b/.test(t)) { weg = dauer; continue; }
    if (abst?.[1] === 'x') return { art: 'frage', text: 'Wie viele Stunden vorher?', wahl: [2, 3, 4, 5].map(n => ({ text: `${n} Std`, satz: text.replace(/\bx(?=\s+stunden?)/i, String(n)) })) };
    let titel = st.filter(x => !FUELL.test(x.n) && !/^\d/.test(x.n) && !(x.n in ZAHLWORT) && !/^(?:viertelstunde|dreiviertelstunde)$/.test(x.n)).map(x => x.o).join(' ');
    if (!titel) { if (!dauer) continue; titel = nach0 ? 'Ausruhen' : 'Fertigmachen'; }
    titel = gross(titel);
    if (/^fertig$/i.test(titel)) titel = 'Fertigmachen';
    if (titel.length > 40) continue;
    const std = DAUER.find(([re]) => re.test(um(titel)))?.[1] ?? 15, nach = abst ? /danach|nachher|spaeter/.test(abst[3]) : nach0 || /\b(?:danach|nachher)\b/.test(t);
    const x = { titel, dauer: dauer || std, lage: nach ? 'nach' : 'vor', ...(abst && { abstand: inMin(abst[1], abst[2]) }), ...(vortag && { vortag: true }), ...(!dauer && { angenommen: true }) };
    const i = ablauf.schritte.findIndex(y => um(y.titel) === um(titel));
    x.id = i >= 0 ? ablauf.schritte[i].id : neueSchrittId([...ablauf.schritte]);
    if (i >= 0) ablauf.schritte[i] = x; else ablauf.schritte.push(x);
    neu.push(x);
  }
  if (!neu.length && !weg) return null;
  if (weg) ablauf.weg = weg;
  ablauf.schritte = ablauf.schritte.map(({ angenommen, ...x }) => x);
  return { art: 'merken', ablauf, neu, ...(weg && { weg }), rest: vorn ? satzVorn.map(x => x.o).join(' ') : '' };
}
