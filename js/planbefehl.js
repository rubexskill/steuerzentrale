// Versteht gesprochene Änderungen am Tagesplan: „bis 10 schlafen“, „heute doch nicht ins Gym“, „Samstag Spiel um 14 Uhr“.
// Nur feste Regeln, ohne KI, ohne Netz, ohne Oberfläche. Was der Plan daraus macht, steht in planer.js.
//
// versteh(text, k) → { befehle, rest, wunsch, frage? }
//   k = { heute: 'JJJJ-MM-TT', jetzt: Minuten seit 0 Uhr, namen(tag) → [Titel im Plan], aufstehen(tag) → Minuten, hausaufgabe: text → bool,
//         schlafen?(tag) → Minuten, mitWeg?(befehle) → befehle mit Weg zu Terminen }
//   befehle = [{ art, tag, … }], alle Zeiten in Minuten. `annahme` = Text, wenn die App etwas selbst festgelegt hat.
//   rest = Satzteile, die nicht verstanden wurden. wunsch = klingt nach dem Plan, aber die Regeln reichen nicht: Das übernimmt Claude.
//   frage = { text, wahl: [{ text, satz }] }: eine Angabe fehlt oder klingt verhört („um 30“). satz = der ganze Satz mit dieser Antwort.
import { plusTage, datumVon, montag, TAGE_LANG, istTag } from './zeit.js';
import { datumAus } from './lernplantext.js';

// ── Vorbereiten ──────────────────────────────────────────
const EINER = { null: 0, eins: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zehne: 10, elf: 11, zwoelf: 12, dreizehn: 13, vierzehn: 14, fuenfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, zwanzig: 20, dreissig: 30, vierzig: 40, fuenfzig: 50, sechzig: 60, neunzig: 90 };
const ZAHLWORT = { ...EINER };
for (const [z, n] of [['zwanzig', 20], ['dreissig', 30], ['vierzig', 40], ['fuenfzig', 50]]) for (const [e, m] of [['ein', 1], ['zwei', 2], ['drei', 3], ['vier', 4], ['fuenf', 5], ['sechs', 6], ['sieben', 7], ['acht', 8], ['neun', 9]]) ZAHLWORT[`${e}und${z}`] = n + m;
/** Was die Spracherkennung gern falsch schreibt. Immer Wort gegen Wort, damit der Titel aus dem Originaltext stimmt. */
const VERHOERT = {
  heut: 'heute', heude: 'heute', hoite: 'heute', morgn: 'morgen', mogen: 'morgen', moregn: 'morgen', uebermorgn: 'uebermorgen', samstach: 'samstag', sonnabend: 'samstag', sonntach: 'sonntag', donerstag: 'donnerstag', mitwoch: 'mittwoch', dienstach: 'dienstag', freitach: 'freitag', montach: 'montag',
  aufstehn: 'aufstehen', aufzustehen: 'aufstehen', aufgestehen: 'aufstehen', schlafn: 'schlafen', schlaffen: 'schlafen', auszuschlafen: 'ausschlafen', ausschlaffen: 'ausschlafen', gehn: 'gehen', geh: 'gehe', nich: 'nicht', nischt: 'nicht', net: 'nicht', ned: 'nicht', nit: 'nicht', kei: 'kein', keine: 'kein', keinen: 'kein', keiner: 'kein',
  gimm: 'gym', gim: 'gym', gymn: 'gym', gymmi: 'gym', tschym: 'gym', gymm: 'gym', jym: 'gym', dschim: 'gym', dschimm: 'gym', chim: 'gym', gyn: 'gym', jimm: 'gym', gums: 'gym', fitnessstudio: 'gym', 'fitness-studio': 'gym', fitnesstudio: 'gym', fitness: 'gym', krafttraining: 'gym', mcfit: 'gym', fitx: 'gym',
  hokey: 'hockey', hocke: 'hockey', hoki: 'hockey', hockei: 'hockey', hockay: 'hockey', okey: 'okey', ur: 'uhr', uhrs: 'uhr', urh: 'uhr', h: 'stunde', std: 'stunde', stunden: 'stunde', stuendchen: 'stunde', stuendle: 'stunde', min: 'minuten', minute: 'minuten', mins: 'minuten', minuetchen: 'minuten',
  spaetr: 'spaeter', speter: 'spaeter', spaehter: 'spaeter', frueer: 'frueher', langer: 'laenger', laenge: 'laenger', kuerzr: 'kuerzer', daheim: 'zuhause', zuhaus: 'zuhause', heimkommen: 'heim', ne: 'eine', ner: 'einer', nen: 'einen', n: 'ein', lern: 'lernen', lernn: 'lernen', leren: 'lernen', lerne: 'lernen',
  guem: 'gym', guehm: 'gym', guemm: 'gym', desshalb: 'deshalb', deshalbt: 'deshalb', bed: 'bett', bet: 'bett', baet: 'bett', frueeh: 'frueh', fruh: 'frueh', frisoertermin: 'friseurtermin', frisoehrtermin: 'friseurtermin', friseuer: 'friseur', baskettball: 'basketball', basketbal: 'basketball', basketballl: 'basketball',
};
const VOR_GYM = new Set(['ins', 'in', 'im', 'ims', 'zum', 'kein', 'das', 'dem', 'den', 'vom', 'fuers', 'aufs', 'auf', 'heute', 'morgen', 'doch', 'nicht', 'mit', 'noch', 'abend', 'mein', 'der', 'die', 'statt']);
const NAMEN_GYM = new Set(['jim', 'gin', 'tim', 'dim', 'john', 'chin', 'gemm', 'gem', 'gam', 'schim', 'jam', 'gm', 'tschim', 'team', 'gum']);
const um = s => s.toLowerCase().replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue').replaceAll('ß', 'ss');
const TRENNT = new Set(['dann', 'danach', 'aber', 'ausserdem', 'deswegen', 'deshalb', 'weil', 'denn', 'sondern', 'dafuer', 'stattdessen', 'anschliessend', 'darum', 'daher', 'drum']);
const MONAT = /^(?:jan|feb|maerz|april|mai|juni|juli|aug|sep|okt|nov|dez)/;

/** Text → Wörter mit Original und bereinigter Form. `bruch`: davor beginnt ein neuer Satzteil ('hart' oder 'und'). */
export function woerter(text) {
  const roh = String(text ?? '').replace(/[„“”"»«()]/g, ' ').replace(/[’`´]/g, "'").replace(/(\d)\s*uhr/gi, '$1 Uhr').replace(/\bUhr(?=\d)/g, 'Uhr ').replace(/(\d)(min|h|std)\b/gi, '$1 $2').replace(/\s[–-]\s/g, ' , ').replace(/\bkiefer[ -]orthop/gi, 'Kieferorthop').replace(/\b(basket|fuß|fuss|volley|hand)[ -]ball/gi, '$1ball').replace(/\bhalb(eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf)\b/gi, 'halb $1').split(/\s+/).filter(Boolean);
  const aus = [];
  let bruch = 'hart';
  roh.forEach((o, i) => {
    const datum = /^\d{1,2}\.(?:\d{1,2}\.?)?(?:\d{2,4})?$/.test(o) && (/^\d{1,2}\.\d/.test(o) || MONAT.test(um(roh[i + 1] ?? '')) || /^\d{1,2}\.?$/.test(roh[i + 1] ?? ''));
    const ende = !datum && /[,;.!?:]+$/.test(o), w = ende ? o.replace(/[,;.!?:]+$/, '') : o;
    if (!w || w === ',') { bruch = 'hart'; return; }
    let n = um(w).replace(/^'|'$/g, '');
    n = VERHOERT[n] ?? n;
    if (n in ZAHLWORT) n = String(ZAHLWORT[n]);
    const vor = aus.at(-1)?.n;
    if (NAMEN_GYM.has(n) && vor && VOR_GYM.has(vor) && !(vor === 'mit' && n !== 'gym')) n = 'gym';
    if (n === 'und' || n === 'plus' || n === '&' || n === '+') { bruch = bruch || 'und'; aus.und = true; if (ende) bruch = 'hart'; else bruch = 'und'; return; }
    if (TRENNT.has(n) && !(n === 'dann' && !aus.length)) bruch = 'hart';
    if (n === 'also' && aus.length > 2 && /^(?:muss|will|ich|heute|morgen|gehe|frueh|frueher)$/.test(um(roh[i + 1] ?? ''))) bruch = 'hart';
    // „Weil ich morgen früh ein Spiel habe will ich …“: ohne Komma gesprochen
    if (!bruch && aus.length > 3 && /^(?:will|muss|moechte|gehe|sollte)$/.test(n) && /^(?:ich|wir)$/.test(um(roh[i + 1] ?? '')) && /^(?:weil|wenn|da)$/.test(aus.findLast(x => x.bruch === 'hart')?.n)) bruch = 'hart';
    aus.push({ o: w, n, bruch: bruch || '' });
    bruch = ende ? 'hart' : '';
  });
  return aus;
}

// ── Bausteine: Tage, Dauer, Uhrzeit ──────────────────────
const TAGWORT = TAGE_LANG.map(um);
const RE_TAG = new RegExp(`\\b(?:(auf|von|statt|nicht|lieber|erst) )?(?:(?:am|an|der|den|dem|diesen|dieser|kommenden|kommender|naechsten|naechster|fuer) )*(heute|morgen|uebermorgen|(?:${TAGWORT.join('|')})s?(?=abend|morgen|nachmittag|mittag|vormittag|frueh|\\b))(abend|morgen|nachmittag|mittag|vormittag|frueh)?(?: (abend|frueh|nachmittag|mittag|vormittag|morgen|nacht)\\b)?`, 'g');
const RE_DATUM = /\b(?:(auf) )?(?:am |den |dem )*(\d{1,2}\.\s?(?:\d{1,2}\.(?:\d{2,4})?|(?:jan|feb|maerz|april|mai|juni|juli|aug|sep|okt|nov|dez)[a-z]*))/g;
const STUNDEN = { ein: 1, eine: 1, einer: 1, einen: 1, anderthalb: 1.5, eineinhalb: 1.5, einenhalb: 1.5, zweieinhalb: 2.5, dreieinhalb: 3.5, halbe: .5, halben: .5, halbes: .5, viertel: .25, viertelstunde: .25, dreiviertel: .75, dreiviertelstunde: .75, paar: 2 };
const RE_DAUER = /\b(?:(?:um|fuer|noch|nur|so|ca|circa|etwa|ungefaehr) )*(?:(?:eine[rn]? )?(viertelstunde|dreiviertelstunde)|(?:eine[rnms]? )?(anderthalb|eineinhalb|einenhalb|zweieinhalb|dreieinhalb|halbe|halben|halbes|viertel|dreiviertel|paar|eine[rn]?|ein|\d{1,3}(?:[.,]\d)?) (stunde|minuten)(?: (\d{1,2}) minuten)?)\b/g;
const ZEITTEXT = '(?:(\\d{1,2})[:.](\\d{2})(?: uhr)?|(\\d{1,2}) uhr(?: ([0-5]\\d|5)(?! (?:minuten|stunde|uhr)))?|(halb|viertel|dreiviertel) (\\d{1,2})(?: uhr)?|(\\d{1,2}|viertel) (?:minuten )?(vor|nach) (halb )?(\\d{1,2})(?: uhr)?|(mitternacht|mittags?))';
const NACKT = '(?:(\\d{1,2}) ([0-5]\\d)(?! (?:minuten|stunde|uhr))|(\\d{4})|(\\d{1,2}))(?! ?(?:minuten|stunde|kilo|kg|km|seiten|mal|x|prozent)\\b)';
const WEG_DAUER = '(?:eine[rn]? )?(?:(viertelstunde|dreiviertelstunde)|(anderthalb|eineinhalb|halbe|halben|dreiviertel|eine[rn]?|ein|\\d{1,3}(?:[.,]\\d)?) (stunde|minuten))';
const RE_WEG = [new RegExp(`\\b(?:(?:ich|wir|mit|brauche?|brauchen|fahre|fahren|laufe|sind|es|etwa|ca|circa|ungefaehr|so|noch|muss|dahin|dorthin|hin|bis|je) )*${WEG_DAUER} (?:zum |zur |bis )?(?:weg|fahrt|anfahrt|hinfahrt|fahrtzeit|fahrzeit|hinweg|fahren|hinfahren|hin|dahin|dorthin|hinzukommen|hinkommen|entfernt|busfahrt|zugfahrt|zum bahnhof|zur haltestelle|zur bushaltestelle|zum flughafen|zur halle|zum platz|in die stadt)\\b(?: (?:dahin|dorthin|hin|fahren|entfernt))?`, 'g'),
  new RegExp(`\\b(?:der |die |mit )?(?:weg|fahrt|anfahrt|hinfahrt|fahrtzeit|fahrzeit|hinweg|dahin|dorthin|hin)(?: (?:dahin|dorthin|hin|ist|sind|dauert|brauche?|fahre|ich|wir|man|etwa|ca|circa|ungefaehr|so|von))* ${WEG_DAUER}`, 'g')];
const VORWORT = '(um|bis|ab|von|gegen|zwischen|auf|vor|nach|seit)';
const FUELLT = '(?:erst|schon|so|ungefaehr|circa|ca|etwa|spaetestens|fruehestens|genau|punkt|kurz|zirka|nur|um|gegen) ';
const RE_ZEIT = new RegExp(`\\b(?:${VORWORT} )?(?:${FUELLT})*${ZEITTEXT}(?: (morgens|frueh|vormittags|nachmittags|mittags|abends|nachts))?\\b`, 'g');
const RE_NACKT = new RegExp(`\\b${VORWORT} (?:${FUELLT})*${NACKT}(?: (morgens|frueh|vormittags|nachmittags|mittags|abends|nachts))?(?![\\w:.])`, 'g');
const TEIL = { morgen: 'frueh', frueh: 'frueh', morgens: 'frueh', vormittag: 'frueh', vormittags: 'frueh', mittag: 'mittag', mittags: 'mittag', nachmittag: 'nach', nachmittags: 'nach', abend: 'abend', abends: 'abend', nacht: 'nacht', nachts: 'nacht' };

/** Ein Satzteil. nimm() streicht Gefundenes heraus und merkt sich, welche Wörter schon verbraucht sind. */
class Teil {
  constructor(w) { this.w = w; this.s = w.map(x => x.n).join(' '); this.rest = this.s; this.ab = []; let p = 0; for (const x of w) { this.ab.push(p); p += x.n.length + 1; } this.weg = new Set(); }
  streiche(a, e) { this.rest = this.rest.slice(0, a) + '·'.repeat(e - a) + this.rest.slice(e); this.ab.forEach((p, i) => { if (p < e && p + this.w[i].n.length > a) this.weg.add(i); }); }
  alle(re) { const l = []; for (const m of this.rest.matchAll(re)) { l.push(m); } l.forEach(m => this.streiche(m.index, m.index + m[0].length)); return l; }
  streicheWoerter(re) { this.w.forEach((x, i) => { if (re.test(x.n)) this.weg.add(i); }); }
  hat(re) { return re.test(this.s); }
  uebrig() { return this.w.filter((_, i) => !this.weg.has(i)); }
}

function zeitAus(g, teil) {
  // g: [h:mm] h,m | uhr h,m | halb/viertel h | min vor/nach (halb) h | mittag
  let h, m = 0, sicher = false;
  const [a, b, c, d, e, f, i, j, k, l, w] = g;
  if (a != null) { h = +a; m = +b; sicher = h > 12 || a.length === 2 && a[0] === '0'; }
  else if (c != null) { h = +c; m = +(d ?? 0); }
  else if (e != null) { h = +f - 1; m = { halb: 30, viertel: 15, dreiviertel: 45 }[e]; }
  else if (l != null) { const x = i === 'viertel' ? 15 : +i, basis = +l * 60 - (k ? 30 : 0), t = basis + (j === 'vor' ? -x : x); h = Math.floor(t / 60); m = t % 60; }
  else if (w) return { min: w.startsWith('mitter') ? 1440 : 720, sicher: true };
  if (h == null || h > 24 || m > 59 || h < 0) return null;
  let min = h * 60 + m;
  if (teil && h <= 12) { sicher = true; if ((teil === 'nach' || teil === 'abend') && h < 12) min += 720; if (teil === 'mittag' && h < 6) min += 720; if (teil === 'nacht' && h >= 8 && h < 12) min += 720; if (teil === 'nacht' && h === 12) min = 1440; if (teil === 'frueh' && h === 12) min = 0; }
  return { min, sicher: sicher || h > 12 };
}

function bausteine(t, k) {
  const b = { tage: [], ziel: '', weg: '', teil: '', dauer: null, zeiten: [] };
  t.alle(/\b(?:an)?statt (?:am |dem )?(?:frueh|vormittags?|mittags?|nachmittags?|abends?)\b/g);     // „vormittags statt nachmittags“
  const setzeTeil = x => { if (x) b.teil = TEIL[x] ?? b.teil; };
  for (const m of t.alle(RE_DATUM)) { const d = datumAus(m[2].replace('maerz', 'März'), k.heute); if (d) { if (m[1]) b.ziel = d; else b.tage.push(d); } }
  for (const m of t.alle(RE_TAG)) {
    let [, vor, tag, an, danach] = m;
    if (tag === 'morgen' && /\b(?:am|jeden|guten) morgen$/.test(m[0]) && !danach) { b.teil = 'frueh'; continue; }
    if (tag === 'heute' && danach === 'morgen') danach = 'frueh';
    const n = TAGWORT.findIndex(x => tag.startsWith(x)), woche = /naechste woche/.test(t.s);
    const wd = n < 0 ? 0 : (n - datumVon(k.heute).getDay() + 7) % 7;
    const d = tag === 'heute' ? k.heute : tag === 'morgen' ? plusTage(k.heute, 1) : tag === 'uebermorgen' ? plusTage(k.heute, 2) : woche ? plusTage(montag(plusTage(k.heute, 7)), (n + 6) % 7) : plusTage(k.heute, wd || 7);
    setzeTeil(an); setzeTeil(danach);
    if (vor === 'auf' || vor === 'lieber' || (vor === 'erst' && !/schlaf|aufsteh/.test(t.s))) b.ziel = d;
    else if (vor === 'nicht' || vor === 'statt') { b.weg = d; b.tage.push(d); }
    else if (!b.tage.includes(d)) b.tage.push(d);
  }
  const ganze = !b.tage.length && t.alle(/\b(?:(?:die )?(?:ganze|restliche) woche|diese woche)\b/g).length;
  if (ganze || (!b.tage.length && /\bnaechste woche\b/.test(t.s))) { const ab = ganze ? k.heute : plusTage(montag(k.heute), 7), bis = plusTage(montag(ab), 6); b.woche = true; for (let d = ab; d <= bis; d = plusTage(d, 1)) b.tage.push(d); }
  t.alle(/\bnaechste woche\b/g);
  for (const m of t.alle(/\b(?:am )?(morgens|frueh|vormittags?|mittags|nachmittags?|abends?|nachts)\b(?! (?:ins|zu) bett)/g)) if (!/frueh/.test(m[1]) || !/bett|schlafen/.test(t.s)) setzeTeil(m[1]);
  // „20 Minuten Weg“, „brauche 30 Minuten hin“, „Fahrt dauert 25 Minuten“: der Weg, nicht die Dauer
  if (!(/\bbin\b/.test(t.s) && /\bweg\b/.test(t.s)) || TERMIN.test(t.s)) for (const re of RE_WEG) for (const m of t.alle(re)) b.weit ??= Math.round(m[1] ? STUNDEN[m[1]] * 60 : (STUNDEN[m[2]] ?? +m[2].replace(',', '.')) * (m[3] === 'stunde' ? 60 : 1));
  const inZeit = t.alle(/\bin (?=(?:einer |eine |einem )?(?:halben |viertel |dreiviertel )?(?:stunde|\d+ (?:stunde|minuten)|viertelstunde|dreiviertelstunde|paar minuten))/g).length > 0;
  for (const m of t.alle(RE_DAUER)) {
    const min = m[1] ? STUNDEN[m[1]] * 60 : (STUNDEN[m[2]] ?? +m[2].replace(',', '.')) * (m[3] === 'stunde' ? 60 : 1) * (m[2] === 'paar' && m[3] === 'minuten' ? 5 : 1) + +(m[4] ?? 0);
    if (min >= 5 && min <= 720) { if (inZeit && !b.zeiten.length) b.zeiten.push({ vor: 'um', min: Math.ceil((k.jetzt + min) / 5) * 5, sicher: true }); else b.dauer ??= Math.round(min); }
  }
  const dazu = (m, z, vor) => { if (z) b.zeiten.push({ ...z, vor: vor ?? '', ort: m.index }); };
  for (const m of t.alle(RE_ZEIT)) dazu(m, zeitAus(m.slice(2, 13), TEIL[m[13]] ?? b.teil), m[1]);
  for (const m of t.alle(RE_NACKT)) { const g = Array(11).fill(null); if (m[2] != null) { g[0] = m[2]; g[1] = m[3]; } else if (m[4]) { g[0] = m[4].slice(0, 2); g[1] = m[4].slice(2); } else g[2] = m[5]; dazu(m, zeitAus(g, TEIL[m[6]] ?? b.teil), m[1]); }
  b.zeiten.sort((x, y) => (x.ort ?? 0) - (y.ort ?? 0));
  // „17 bis 18 Uhr“, „von 17 bis 18“, „zwischen 17 und 18“: Der Anfang richtet sich nach dem Ende
  const e = b.zeiten.findIndex((z, i) => i && (z.vor === 'bis' || b.zeiten[i - 1].vor === 'zwischen'));
  if (e > 0) b.spanne = [b.zeiten[e - 1], b.zeiten[e]];
  else { const m = /\b(\d{1,2})(?= ·*$| ·)/.exec(t.rest), z = b.zeiten.find(x => x.vor === 'bis'); if (m && z && m.index < z.ort) { t.streiche(m.index, m.index + m[0].length); b.spanne = [{ min: +m[1] * 60, sicher: +m[1] > 12, vor: 'von' }, z]; } }
  return b;
}
/** Tageszeit für etwas, das man tagsüber macht: „um 2“ ist 14 Uhr, „um 9“ ist morgens, außer es ist schon vorbei. */
function tagsueber(z, b, k, tag, frueh = false) {
  if (!z) return null;
  if (z.sicher) return z.min;
  let m = z.min;
  if (m < 8 * 60 && !((frueh || (k.frueh && tag !== k.heute)) && m >= 5 * 60)) m += 720;
  if (tag === k.heute && m <= k.jetzt && m + 720 <= 23 * 60) m += 720;
  return m;
}

// ── Regeln ───────────────────────────────────────────────
const NEIN = /\b(?:nicht|nichts|kein|ohne|faellt? (?:heute |morgen |leider )?(?:aus|flach|weg)|ausfall\w*|ausgefallen|auslassen|weglassen|absagen|abgesagt|absage|streich\w*|skipp?\w*|cancel\w*|gecancelt|loesch\w*|entfern\w*|sparen|spar|lass\w* (?:ich |wir |es )?(?:\w+ ){0,3}?(?:aus|weg|sein|bleiben)|schwaenz\w*|keine lust|zu muede|weg damit|geht nicht|klappt nicht|schaffe? (?:ich )?(?:\w+ ){0,3}?nicht)\b/;
const LUSTLOS = /\b(?:zu muede|kein (?:lust|bock|zeit|kraft)|pause vom|pause von)\b/;
const SPAETER = /\b(?:spaeter|nach hinten|laenger|verschieben? .*hinten)\b/, FRUEHER = /\b(?:frueher|nach vorne?|eher|vorziehen|zieh\w* .*vor)\b/;
const SCHON = /\b(?:war(?:en)?|schon (?:gemacht|fertig|erledigt|hinter mir|gewesen|geschafft)|war (?:schon|heute|gerade|gestern)|bin fertig|hab\w* .*(?:gemacht|erledigt|geschafft))\b/;
const FRAGE = /^(?:wann|was|wie|warum|wieso|weshalb|wer|wo|welche\w*|wieviel|kannst du mir sagen|gibt es)\b/;
const TEAMSPIEL = /\bspielen wir\b|\bwir spielen\b|\bspielen\b.*\bgegen\b/;
const SPIEL = /\b(?:\w*spiel(?:tag)?|match|turnier|wettkampf|punktspiel)\b/, KEIN_SPIEL = /\b(?:spielen|spiele|videospiel\w*|computerspiel\w*|brettspiel\w*|beispiel\w*|spielfilm)\b/;
const TERMIN = /\b(?:\w*termin|\w*arzt|\w*aerztin|zahnarzt|kiefer\w*|orthopaed\w*|physio\w*|friseur|frisoer|treffen|treffe|verabred\w*|geburtstag\w*|party|feier|konzert|kino|theater|\w+unterricht|stadion|essen gehen|besuch\w*|nachhilfe|probe|fahrschule|fahrstunde|fahrpruefung|gespraech|interview|meeting|call|telefonat|abholen|flug|zug|bus|kommt|kommen|elternabend|gottesdienst|kirche|impf\w*|sprechstunde|vorstellung|praktikum|besprechung|ausflug|dinner|date)\b/;
const VEREINT = /\b(?:basketball|fussball|volleyball|handball|tennis|tischtennis|badminton|federball|padel|squash|schwimmen|schwimmbad|freibad|hallenbad|klettern|bouldern|bowling|bowlen|minigolf|eislaufen|schlittschuh\w*|skaten|reiten|ski)(?:spielen)?\b/;
/** Macht man auch ohne Uhrzeit: „morgen früh joggen gehen“ */
const AKTIV = /\b(?:joggen|laufen gehen|spazieren|radfahren|rad fahren|fahrrad fahren|wandern|yoga|dehnen|einkaufen|\w+en gehen)\b/;
const FRUEHKETTE = /\b(?:frueher|frueh|zeitig|rechtzeitig) (?:\w+ ){0,2}?(?:schlafen|bett|aufstehen|raus)\b/;
const TEILZEIT = { frueh: 540, mittag: 750, nach: 900, abend: 1140 };
const TERMIN_DAUER = [[/spiel|match|turnier|wettkampf/, 120], [/basketball|fussball|volleyball|handball|tennis|badminton|federball|padel|squash|schwimm|freibad|hallenbad|kletter|boulder|bowl|eislauf|skaten|reiten/, 90], [/kino|konzert|party|feier|geburtstag|stadion|theater|ausflug|treff|verabred|besuch/, 150], [/arzt|friseur|physio|impf|orthopaed/, 60]];
const HEIM = /\b(?:wieder da|bin (?:\w+ ){1,4}fertig|heim|zuhause|zu hause|nach hause|zurueck)\b/, WEG = /\b(?:weg|unterwegs|nicht da|ausser haus|nicht zuhause|beschaeftigt|in der stadt|verplant)\b/;
const BETT = /\b(?:ins bett|in bett|zu bett|bettzeit|schlafen (?:gehen|gehe|legen)|geh\w* .*schlafen|einschlafen|schlafenszeit|pennen gehen|hinlegen|(?:ins|im) nest|im bett(?! bleib| lieg)|bett$)\b/;
const WACH = /\b(?:wach (?:bleiben|bleibe|sein)|bleib\w* .*wach|aufbleiben|bleib\w* .*auf|aufbleibe)\b/;
const AUF = /\b(?:(?:frueher|frueh|spaeter|zeitig) raus|(?:muss|muessen|will|soll)(?: (?:ich|wir|morgen|uebermorgen|heute|um|schon|sehr|frueh|dafuer|also|gegen|uhr|halb|viertel|nach|vor|am|spaetestens|\w+tag|\d{1,2}|zu|punkt))* raus$|aufstehen|aufwachen|aufgewacht|weck|wecke|wecker|geweckt|wecken|steh\w* .*auf|raus aus dem bett|aus dem bett|aufgestanden)\b/, SCHLAF = /\b(?:schlaf\w*|ausschlaf\w*|pennen|penne|ausgeschlafen|liegen bleiben|liegenbleiben|liegen|im bett bleiben|weiterschlafen|durchschlafen|doesen)\b/;
const LERNEN = /\b(?:lernen|lernblock\w*|lernbloecke\w*|lernzeit\w*|lernsachen|gelernt|schulsachen|lernplan|fuer die schule|pauken|bueffeln)\b/;
const VERSCHIEB = /\b(?:verschieb\w*|verleg\w*|schieb\w*|leg\w*|pack\w*|setz\w*|mach\w*|aender\w*|zieh\w*|tausch\w*)\b/;
const PLANIG = /\b(?:tagesplan|plan|plane|planen|einplanen|umplanen|verschieb\w*|verleg\w*|mein\w* tag|den tag|der tag|tagesablauf|entspannter|lockerer|voller tag|nach hinten|nach vorne|umstellen|einbauen|unterbringen|aufteilen|block|bloecke|zeitplan|freizeit|mehr zeit|weniger|pausen|durchziehen|produktiv\w*|(?:zweite|dritte|vierte|fuenfte|ersten?)[nr]? stunde|zur \d stunde|alles .*(?:auf|morgen|hinten|spaeter|verschieb\w*)|faellt .*aus|kein \w+ (?:heute|morgen)|(?:heute|morgen) kein \w+)\b/;
const FLOSKEL = /^(?:ich|wir|du|es|mir|mich|uns|will|moechte|wuerde|gerne?|bitte|mal|also|ja|nein|nee|ne|aehm?|aeh|hm+|halt|eben|okay|ok|hey|hallo|so|einfach|dass?|ist|bin|habe?|hat|haben|muss|muessen|kann|koennen|koennte|soll|sollte|werde|wird|noch|auch|doch|heute|gehe?n?|jetzt|eigentlich|wahrscheinlich|vielleicht|glaube|denke|damit|deswegen|deshalb|dann|danach|aber|danke|siri|claude|kannst|mach|machen|mache|trag|eintragen|ein|eine|einen|einer|der|die|das|den|dem|zu|zum|zur|um|am|im|in|an|auf|fuer|von|ab|bis|gegen|dafuer|stattdessen|ausserdem|anschliessend|lieber|wieder|leider|nur|schon|erst|uhr|plane?|einplanen|einbauen|fest|steht|gibts?|naechste[nrs]?|diese[nrms]?|kommende[nrs]?|sondern|weil|denn|statt|sogar|ganz|naemlich|sein|waere)$/;
/** Nur eine Begründung oder ein Füllsatz, darf wegfallen */
const GRUND = /\b(?:muede|kaputt|erschoepft|fertig|kein lust|kein bock|kein zeit|kein kraft|stress\w*|anstrengend|viel zu tun|passt|danke|bitte|okay|gut|muskelkater|wetter|regnet|ferien|zu viel|egal|schaffe ich|wegen|lust|sonst|besser|ausruhen|erholen)\b|\bwird (?:es |das )?(?:\w+ ){0,3}?(?:spaet|spaeter|lang)\b/;

const wortstamm = t => um(t).split(/[^a-z0-9]+/).filter(w => w.length > 3 && !/^(?:und|oder|mit|noch|fuer|eine[nr]?|zeit|heute|morgen|machen|uhr|teil|dann)$/.test(w));
function abstand(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const z = [i]; for (let j = 1; j <= b.length; j++) z[j] = Math.min(z[j - 1] + 1, v[j] + 1, v[j - 1] + (a[i - 1] !== b[j - 1])); v = z; }
  return v[b.length];
}
const GLEICH = [['coden', /^(?:cod\w+|kod\w+|programmier\w*|vibe\w*|weib\w*|wipe\w*|waib\w*|bauen)$/], ['mittagessen', /^(?:mittagessen|mittagsessen|mittag|lunch)$/], ['abendessen', /^(?:abendessen|abendbrot|abendmahl|znacht|dinner)$/], ['fruehstueck', /^fruehstuecke?n?$/], ['aufraeumen', /^(?:aufraeumen|raeume?n?|putzen)$/], ['joggen', /^(?:joggen|laufen|lauf|jogge|rennen)$/], ['lauf', /^(?:joggen|laufen|lauf|jogge)$/], ['film', /^(?:film|filme|movie|filmabend|netflix)$/], ['essen', /^essen$/], ['hockeytraining', /^(?:hockey|training|hockeytraining)$/], ['training', /^training$/], ['spaziergang', /^(?:spaziergang|spazieren)$/], ['abendroutine', /^(?:abendroutine|abendsroutine)$/]];
/** Welcher Eintrag im Plan ist gemeint? Kleine Hörfehler sind erlaubt. */
function eintrag(t, titel, um0 = null) {
  let best = null;
  for (const name of new Set(titel)) {
    const S = wortstamm(name), treffer = new Set();
    let punkte = 0;
    for (const st of S) {
      let gut = 0;
      t.w.forEach((x, i) => {
        if (t.weg.has(i)) return;
        const w = x.n, g = w === st ? 3 : GLEICH.some(([n, re]) => st.includes(n) && re.test(w)) ? 2.5 : w.length > 4 && (st.startsWith(w) || (w.startsWith(st) && /^(?:.{0,3}|training|block|zeit|stunde|einheit|session)$/.test(w.slice(st.length))) || st.endsWith(w)) ? 2 : w.length > 4 && st.length > 4 && w !== 'schauen' && w[0] === st[0] && abstand(w, st) <= (st.length > 7 ? 2 : 1) ? 1.5 : 0;
        if (g) { treffer.add(i); gut = Math.max(gut, g); }
      });
      punkte += gut;
    }
    if (punkte && (!best || punkte / Math.sqrt(S.length) > best.p)) best = { name, p: punkte / Math.sqrt(S.length), treffer };
  }
  if (!best) return null;
  // „um 7 ist Essen“: Welches Essen gemeint ist, sagt die Uhrzeit
  if ([...best.treffer].every(i => t.w[i].n === 'essen')) {
    const l = [...new Set(titel)].filter(n => /essen|fruehstueck/.test(um(n))), art = um0 == null ? null : um0 < 11 * 60 ? /fruehstueck/ : um0 < 16 * 60 ? /mittag/ : /abend/;
    best.name = l.find(n => art?.test(um(n))) ?? best.name;
  }
  return best;
}
/** Alle Einträge, die im Satzteil genannt sind: „Klavier und Lesen heute nicht“ */
function eintraege(t, titel) {
  const aus = [], kopie = Object.assign(Object.create(Teil.prototype), t, { weg: new Set(t.weg) });
  for (let e, n = 0; n < 5 && (e = eintrag(kopie, titel.filter(x => !aus.includes(x)))); n++) { aus.push(e.name); e.treffer.forEach(i => kopie.weg.add(i)); }
  return aus;
}

/** Was vom Satzteil als Titel übrig bleibt: „ich gehe mit Max ins Kino“ → „Mit Max ins Kino“ */
function titelAus(t) {
  let l = t.w.filter((x, i) => !t.weg.has(i));
  const weg = x => FLOSKEL.test(x.n) || /^(?:habe?|treffe|dauert|lang|findet|statt|bis|kommt|kommen|geplant|insgesamt)$/.test(x.n);
  const hinten = l.filter(x => /^(?:kommt|kommen)$/.test(x.n));
  while (l.length && weg(l[0]) && !/^(?:mit|bei|zu|zum|zur|ins|in|gegen)$/.test(l[0].n)) l.shift();
  while (l.length && weg(l.at(-1))) l.pop();
  if (/^(?:zu|zum|zur|in|ins|beim)$/.test(l[0]?.n ?? '')) l.shift();
  l = l.filter(x => !/^(?:noch|mal|halt|aehm?|aeh|bitte|eben|einfach|gerne?|will|moechte|heute|ich|mir)$/.test(x.n));
  if (hinten.length && l.length && !l.some(x => /^komm/.test(x.n))) l.push(hinten[0]);
  const s = l.map(x => x.o).join(' ').replace(/^(?:ein|eine|einen|der|die|das|den)\s+/i, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Ein Satzteil → { befehle, tage } oder null. `erbt` = Tag aus dem Satzteil davor. */
function satzteil(w, k, erbt) {
  const t = new Teil(w);
  if (FRAGE.test(t.s)) return null;
  const b = bausteine(t, k), { s } = t, z = b.zeiten[0], tag = b.tage[0] ?? erbt ?? k.heute, tage = b.tage.length ? b.tage : [tag], ausdruecklich = b.tage.length > 0 || !!erbt;
  const aus = (...befehle) => ({ befehle, tage: b.tage });
  const jeTag = f => aus(...tage.flatMap(f));
  const nein = NEIN.test(s) || LUSTLOS.test(s), nachGym = /\b(nach|vor) (?:dem |mein(?:em)? )?gym\b/.exec(s), gym = /\bgym\b/.test(nachGym ? s.replace(nachGym[0], '') : s);
  const zuerst = b.zeiten.find(x => x.vor !== 'bis') ?? null;
  const name = d => eintrag(t, k.namen(d), tagsueber(zuerst, b, k, ''));
  /** Nächster Tag, an dem etwas mit diesem Namen steht (ohne Tag im Satz) */
  const finde = re => Array.from({ length: 15 }, (_, i) => plusTage(k.heute, i)).map(d => ({ d, name: re ? k.namen(d).find(n => re.test(um(n))) : name(d)?.name })).find(x => x.name);

  if (/\b(?:rueckgaengig|zuruecksetzen|setz\w* .*zurueck|wieder (?:normal\w*|wie vorher|wie immer)|wie (?:vorher|sonst|immer)|wie geplant|normaler? (?:tag|plan|tagesplan)|original\w* plan|vergiss (?:das|es))\b/.test(s)) return aus({ art: 'zurueck', tag, ...(/\brueckgaengig\b|\bvergiss\b/.test(s) && !b.tage.length && { letzte: true }) });
  if (SCHON.test(s) && !AUF.test(s)) return null;

  // krank, frei, schulfrei
  if (/\b(?:erste|zweite|dritte|vierte|fuenfte|sechste|siebte|letzte)[nr]? stunde\b/.test(s)) return null;    // Welche Uhrzeit das ist, weiß nur Claude
  if (/\bwieder (?:gesund|fit)\b|\bnicht (?:mehr )?krank\b/.test(s)) return aus({ art: 'zurueck', tag });
  if (/\bmir ist (?:\w+ )?(?:schlecht|uebel)\b/.test(s)) return jeTag(d => ({ art: 'krank', tag: d }));
  if (/\b(?:krank|fieber|grippe|erkaeltet|erkaeltung|kopfschmerzen|bauchschmerzen|kopfweh|bauchweh|magen darm|flachliege|liege flach|kotz\w*|uebergeb\w*)\b|\b(?:geht(?: es|'?s)? mir|mir geht(?: es|'?s)?) (?:\w+ )?(?:nicht (?:so )?gut|schlecht|beschissen|dreckig)\b/.test(s) && !/\b(?:arzt|krankenhaus)\b/.test(s)) return jeTag(d => ({ art: 'krank', tag: d }));
  if (/\b(?:schulfrei|hitzefrei)\b/.test(s) && z && /^(?:ab|um)$/.test(z.vor)) return aus({ art: 'schule', tag, bis: tagsueber(z, b, k, '', true) });
  if (/\b(?:schulfrei|hitzefrei|unterrichtsfrei)\b/.test(s) || (/\b(?:schule|unterricht)\b/.test(s) && NEIN.test(s) && !/\bfuer die schule\b/.test(s) && !b.zeiten.length)) return jeTag(d => ({ art: 'schulfrei', tag: d }));
  if (/\b(?:schule|unterricht)\b/.test(s) && b.dauer && !z && !LERNEN.test(s) && !gym && !/\b(?:nach|vor|fuer) (?:der|die) schule\b/.test(s)) return aus({ art: 'schule', tag, dauer: b.dauer });
  if (/\b(?:schule|unterricht)\b/.test(s) && z && !LERNEN.test(s) && !gym && !/\b(?:nach|vor|fuer) (?:der|die) schule\b/.test(s)) {
    const bis = b.zeiten.find(x => x.vor === 'bis') ?? (/\b(?:aus|schluss|ende|fertig)\b/.test(s) ? z : null), um0 = b.zeiten.find(x => x !== bis);
    return aus({ art: 'schule', tag, ...(bis && { bis: tagsueber(bis, b, k, '', true) }), ...(um0 && { von: um0.min }) });
  }

  // Aufstehen und Bett. „bis 10 schlafen“ = Aufstehen, „um 10 schlafen“ = Bett.
  const wann = f => (b.tage[0] ?? erbt ?? f());
  const vorSpiel = !b.tage.length && /\bvor (?:dem |mein(?:em)? |einem )?\w*spiel\b/.test(s) ? finde(/spiel|turnier|match/)?.d : null;
  const aufTag = um => vorSpiel ?? wann(() => (um != null && um <= k.jetzt - 5 ? plusTage(k.heute, 1) : um != null ? (k.jetzt < 14 * 60 ? k.heute : plusTage(k.heute, 1)) : k.jetzt < Math.max(11 * 60, k.aufstehen(k.heute) + 90) ? k.heute : plusTage(k.heute, 1)));
  const wachUm = x => (x.sicher && x.min <= 15 * 60 ? x.min : x.min < 4 * 60 ? x.min + 720 : x.min);
  const bettUm = x => { const h = x.min / 60; return h >= 18 ? x.min : h >= 6 && h < 12 ? x.min + 720 : h >= 12 && h < 13 ? x.min + 720 : h < 6 ? x.min + 1440 : x.min; };
  if (/\b(?:mittagsschlaf|nickerchen|powernap|power nap|mittagspause)\b/.test(s) && !nein) { const d = b.dauer ?? 30; return aus({ art: 'neu', tag, titel: /pause/.test(s) ? 'Mittagspause' : 'Powernap', um: z ? tagsueber(z, b, k, tag) : null, dauer: d, ...(!b.dauer && { annahme: `${d} Minuten` }) }); }
  if (SCHLAF.test(s) && b.dauer && !AUF.test(s) && /\b(?:nach (?:dem|der)|nachmittags?|mittags?)\b/.test(s) && !SPAETER.test(s)) { const m = /\bnach (?:dem |der )(\w+)/.exec(s), n = m && k.namen(tag).find(x => um(x).includes(m[1])); return aus({ art: 'neu', tag, titel: 'Nickerchen', um: null, dauer: b.dauer, ...(n ? { nach: n } : /^gym$/.test(m?.[1] ?? '') ? { nach: 'gym' } : { teil: 'nach' }) }); }
  if (/\bkein wecker\b|\bohne wecker\b/.test(s)) return jeTag(d => ({ art: 'aufstehen', tag: d, plus: 60, annahme: '1 Stunde länger' }));
  // Verschlafen: Der ganze Rest rutscht, Unwichtiges auf morgen. Mit genannter Uhrzeit gilt die.
  if (/\bverschlafen\b/.test(s) && nein) return null;
  if (/\bverschlafen\b/.test(s) && tag === k.heute) return aus({ art: 'schieb', tag: k.heute, verschlafen: true, ...(z && { um: Math.max(wachUm(z), Math.ceil(k.jetzt / 5) * 5) }) });
  if (/\bverschlafen\b|\b(?:gerade|jetzt|eben) (?:erst )?(?:aufgestanden|aufgewacht)\b/.test(s)) return aus({ art: 'aufstehen', tag: k.heute, um: z ? wachUm(z) : Math.ceil(k.jetzt / 5) * 5 });
  const bis = b.zeiten.find(x => x.vor === 'bis');
  const abends = BETT.test(s) || WACH.test(s) || (SCHLAF.test(s) && z && !bis && !AUF.test(s) && /^(?:um|ab|gegen|vor|)$/.test(z.vor)) || (/\b(?:frueher|frueh|spaeter) schlafen\b/.test(s) && !/\baus/.test(s));
  // „… Spiel, will ich heute früher schlafen“: Der Tag aus der Begründung gehört nicht dazu
  const zweiTage = b.tage.length > 1 && w.some((x, i) => i && x.bruch === 'hart');
  if ((AUF.test(s) || SCHLAF.test(s)) && !(abends && !AUF.test(s)) && !gym) {
    if (zweiTage || /\b(?:treffpunkt|abfahrt)\b/.test(s)) return null;
    const x = AUF.test(s) ? z : bis, nichtFrueh = /\bnicht (?:so |zu )?frueh/.test(s), frueher = !nichtFrueh && (FRUEHER.test(s) || /\bfrueh (?:aufstehen|raus)\b/.test(s)), sehr = /\b(?:sehr|ganz|richtig|viel|extra) frueh/.test(s);
    if (x) { const u = wachUm(x); return aus({ art: 'aufstehen', tag: aufTag(u), um: u }); }
    if (nein && !nichtFrueh) return null;
    if (!frueher && !nichtFrueh && !b.dauer && !SPAETER.test(s) && !/\b(?:ausschlaf\w*|ausgeschlafen|ausgeschlaf\w*|liegen ?bleiben|im bett bleiben|weiterschlafen|durchschlafen|lange? (?:schlaf\w*|pennen?))\b/.test(s)) return null;
    const plus = b.dauer ?? (frueher && !sehr ? 30 : 60), d = aufTag(null);
    return aus({ art: 'aufstehen', tag: d, plus: frueher ? -plus : plus, ...(!b.dauer && { annahme: frueher ? (sehr ? '1 Stunde früher' : '30 Minuten früher') : '1 Stunde länger' }) });
  }
  if (abends) {
    if (zweiTage) return null;
    if (z) return aus({ art: 'bett', tag, um: bettUm(z) });
    const spaet = (SPAETER.test(s) || WACH.test(s)) && !/\bnicht (?:so |zu )?(?:spaet\w*|lange?)\b/.test(s), plus = b.dauer ?? 60;
    if (!spaet && !FRUEHER.test(s) && !/\b(?:frueh|rechtzeitig|puenktlich|zeitig|nicht (?:so |zu )?(?:spaet\w*|lange?))\b/.test(s)) return null;
    return aus({ art: 'bett', tag, plus: spaet ? plus : -plus, ...(!b.dauer && { annahme: spaet ? '1 Stunde später' : '1 Stunde früher' }) });
  }

  // Alles verschieben, Verspätung, Pause
  if (/\b(?:alles|alle|(?:der|den|das) (?:ganze\w* |restliche\w* )?(?:rest|plan|tag|tagesplan|ganze)|rest)\b/.test(s) && (SPAETER.test(s) || FRUEHER.test(s) || (b.dauer && VERSCHIEB.test(s)))) { const p = b.dauer ?? 30; if (!b.dauer && tag === k.heute && !FRUEHER.test(s)) return aus({ art: 'schieb', tag }); return aus({ art: 'alles', tag, plus: FRUEHER.test(s) ? -p : p, ...(!b.dauer && { annahme: '30 Minuten' }) }); }
  if (/\b(?:zu spaet dran|spaet dran|im verzug|haenge? hinterher|hinterher|verspaet\w*|in verzug|hinten dran)\b/.test(s) && !(HEIM.test(s) && z)) { const p = b.dauer ?? 30; return aus({ art: 'alles', tag: k.heute, plus: p, ...(!b.dauer && { annahme: '30 Minuten' }) }); }
  if (/\b(?:brauche?|mache?|will|nehme?)\b.*\bpause\b|\bpause (?:machen|einlegen|einbauen)\b|^(?:jetzt |erstmal )?(?:·+ )?pause$/.test(t.rest) && !nein) { const p = b.dauer ?? 30; return aus({ art: 'neu', tag, titel: 'Pause', um: z ? tagsueber(z, b, k, tag) : tag === k.heute ? Math.ceil(k.jetzt / 5) * 5 : null, dauer: p, ...(!b.dauer && { annahme: '30 Minuten' }) }); }

  // Frei. „nur Gym, sonst nichts“, „frei außer Gym“
  if ((/\bnur\b/.test(s) && /\bsonst nichts\b/.test(s)) || /\b(?:frei|nichts|alles)\b.*\b(?:ausser|bis auf)\b/.test(s)) {
    const l = [...(gym ? ['gym'] : []), ...(LERNEN.test(s) ? ['lernen'] : []), ...eintraege(t, k.namen(tag).filter(n => !/\bgym\b/i.test(n)))];
    if (l.length) return jeTag(d => ({ art: 'frei', tag: d, ausser: l }));
  }
  if ((HEIM.test(s) || WEG.test(s)) && !z && !b.dauer && (/\b(?:ganzen tag|nicht (?:da|zuhause|zu hause|daheim)|bis abends|bis (?:zum )?abend)\b/.test(s) || (b.teil === 'abend' && /\bbis\b/.test(s))) && !gym && !LERNEN.test(s)) return jeTag(d => (/\bbis\b/.test(s) ? { art: 'weg-von-zuhause', tag: d, bis: 19 * 60, annahme: 'bis 19 Uhr' } : { art: 'frei', tag: d, unterwegs: true }));
  if (/\b(?:frei|freien|freier|freimachen|frei machen|chill\w*|gechillt\w*|faulenz\w*|ruhetag|pausentag|entspannungstag|auszeit)\b|\b(?:mache?|mach|tue?|will) (?:\w+ ){0,3}?(?:gar )?nichts\b|\bnichts (?:machen|tun|vor)\b|\balles (?:absagen|streichen|weg|loeschen)\b|\bkein (?:plan|bloecke|programm)\b/.test(s) && !gym && !/\bfreizeit\b/.test(s) && !(TERMIN.test(s) && z)) {
    const ab = z && z.vor !== 'bis' ? tagsueber(z, b, k, tag) : null, bis1 = z && z.vor === 'bis' ? tagsueber(z, b, k, tag) : null, T = !z && !/\bganzen tag\b/.test(s) && { frueh: [0, 720], mittag: [720, 840], nach: [780, 1080], abend: [1080, 1440] }[b.teil];
    if (T) return jeTag(d => ({ art: 'frei', tag: d, von: T[0], bis: T[1] }));
    return jeTag(d => ({ art: 'frei', tag: d, ...(ab != null && { von: ab }), ...(bis1 != null && { bis: bis1 }) }));
  }

  // Spiel und Termine (vor dem Gym: „Spiel um 14 Uhr, danach kein Gym“ sind zwei Teile)
  const wir = TEAMSPIEL.test(s) && !!z, spiel = wir || (SPIEL.test(s) && !KEIN_SPIEL.test(s)), vorhanden = name(b.ziel && !b.tage.length ? k.heute : tag);
  if ((spiel || TERMIN.test(s) || VEREINT.test(s)) && NEIN.test(s) && !gym) { const e = vorhanden ? { d: tag, name: vorhanden.name } : b.tage.length ? null : finde(); return e ? aus({ art: 'weg', tag: e.d, name: e.name }) : null; }
  if ((spiel || TERMIN.test(s)) && !gym && /\b(?:verschoben|verlegt|verschieb\w*|verleg\w*|doch erst|jetzt erst)\b/.test(s)) { const e = vorhanden && !b.ziel ? { d: tag, name: vorhanden.name } : finde(), u = tagsueber(zuerst, b, k, b.ziel || tag); if (e && (b.ziel || u != null)) return aus({ art: 'um', tag: e.d, name: e.name, ...(b.ziel && b.ziel !== e.d && { auf: b.ziel }), ...(u != null && { um: u }) }); if (!e) return null; }
  const verschiebt = b.ziel || (VERSCHIEB.test(s) && vorhanden) || (vorhanden && (z || b.dauer) && (SPAETER.test(s) || FRUEHER.test(s)));
  let anfahrt = b.weit ?? null;
  if (anfahrt == null && t.hat(/\b(?:anfahrt|fahrt|hinfahrt|weg dahin|fahren)\b/) && b.dauer) anfahrt = b.dauer;
  const TREFF = x => TERMIN.test(x) || VEREINT.test(x), begruendet = /^(?:weil|denn)$/.test(w[0].n);
  // „Weil ich morgen ein Spiel habe“, und es steht schon da: nur die Begründung
  if (begruendet && !zuerst && vorhanden && (spiel || TREFF(s))) return null;
  // „Spiel um elf, muss um halb zehn los“: Die zweite Uhrzeit ist die Abfahrt
  if (spiel && b.zeiten.length === 2 && !b.spanne && /\b(?:los|abfahrt|treffpunkt)\b/.test(s)) { const l = b.zeiten.map(x => tagsueber(x, b, k, tag, true)), d = Math.abs(l[0] - l[1]) % 720; if (d >= 15 && d <= 300) { anfahrt = d; b.zeiten.splice(l[0] > l[1] ? 1 : 0, 1); t.streicheWoerter(/^(?:muss|muessen|abfahrt|treffpunkt)$/); } }
  if ((spiel || ((TREFF(s) || (b.weit && z)) && !gym && !LERNEN.test(s) && !(HEIM.test(s) && !b.weit))) && !verschiebt && !(vorhanden && !spiel && !TERMIN.test(um(vorhanden.name)) && !/\b(?:treff\w*|mit)\b/.test(s))) {
    const [von, ende] = b.spanne ?? [b.zeiten.find(x => x.vor !== 'bis'), bis && z !== bis ? bis : null];
    // „Morgen früh Basketball“: eine übliche Uhrzeit annehmen, das Fenster fragt nach der genauen
    const angenommen = !von && ausdruecklich && TEILZEIT[b.teil] ? TEILZEIT[b.teil] - (b.teil === 'frueh' && /\bsehr frueh\b/.test(s) ? 60 : 0) : null;
    if (!von && angenommen == null && (begruendet || (!ausdruecklich && !spiel))) return null;      // „weil morgen Spiel ist“ ist nur der Grund
    if (!von && !spiel && /\b(?:schuhe|sachen|karten|tickets?|video|gucken|schauen|im fernsehen)\b/.test(s)) return null;
    if (!von && !spiel && /\b(?:muss|noch|nicht vergessen|kaufen|besorgen|anrufen)\b/.test(s)) return null;
    let d = tag, u = von ? tagsueber(von, b, k, d) : angenommen;
    if (angenommen != null && d === k.heute && u < k.jetzt) return null;
    if (von && d === k.heute && !b.tage.length && !erbt && u < k.jetzt - 30) { d = plusTage(k.heute, 1); u = tagsueber(von, b, k, d); }
    t.streicheWoerter(/^(?:anfahrt|fahrt|hinfahrt|findet|statt|dauert|beginnt|anstoss|anpfiff|los|geht|auch)$/);
    if (wir) t.streicheWoerter(/^(?:spielen|wir)$/);
    if (VEREINT.test(s)) t.streicheWoerter(/^(?:spielen|spiele|gehen|gehe|sehr)$/);
    t.streicheWoerter(/^(?:weil|denn|faehrt)$/);
    if (nachGym) nachGym[0].split(' ').forEach(x => t.streicheWoerter(new RegExp(`^${x}$`)));
    let titel = titelAus(t).replace(/^(\w*ball)spielen\b/i, '$1') || (spiel ? 'Spiel' : 'Termin');
    if (wir && titel !== 'Spiel') titel = `Spiel ${titel.charAt(0).toLowerCase()}${titel.slice(1)}`;
    if (/^Treffen?\b/.test(titel) === false && /\btreffe?\b/.test(s)) titel = `Treffen ${titel.charAt(0).toLowerCase() === 'm' ? titel.charAt(0).toLowerCase() + titel.slice(1) : titel}`;
    const e = ende ? (x => (u != null && x <= u ? x + 720 : x))(tagsueber(ende, b, k, d)) : null, dauer = e != null && u != null ? Math.max(15, e - u) : !anfahrt && b.dauer ? b.dauer : (TERMIN_DAUER.find(([re]) => re.test(um(titel)))?.[1] ?? 60);
    const annahme = [angenommen != null && `${angenommen / 60 | 0}${angenommen % 60 ? ':30' : ''} Uhr`, e == null && (anfahrt || !b.dauer) && `dauert ${dauer / 60 >= 1 ? String(dauer / 60).replace('.', ',') + ' Std' : dauer + ' Min'}`, e == null && spiel && !anfahrt && '1 Std Anfahrt und Aufwärmen'].filter(Boolean).join(', ');
    return aus({ art: 'termin', tag: d, titel, um: u, dauer, ...(spiel && { spiel: true, anfahrt: anfahrt ?? 60 }), ...(!spiel && anfahrt && { anfahrt }), ...(annahme && { annahme }), ...(angenommen != null && { ungefaehr: b.teil }) });
  }

  // Unterwegs, später heim
  if (/\bunterwegs\b|\bbin (?:ich )?(?:\w+ )?weg\b/.test(s) && !z && !b.dauer && b.teil && !gym) { const T = { frueh: [8, 12], mittag: [12, 14], nach: [13, 18], abend: [18, 22] }[b.teil]; if (T) return jeTag(d => ({ art: 'weg-von-zuhause', tag: d, von: T[0] * 60, bis: T[1] * 60, annahme: `${T[0]} bis ${T[1]} Uhr` })); }
  if (z && z.vor !== 'bis' && !b.spanne && !gym && !LERNEN.test(s) && ((z.vor === 'ab' && /\bbin\b.*\b(?:bei|beim|im|in)\b/.test(s)) || /\b(?:fahre|fahren)\b.*\b(?:zu|zum|zur|nach|in)\b/.test(s) || /\b(?:muss|gehe|fahre)\b.*\blos$/.test(s))) { const a = tagsueber(z, b, k, tag, true); return aus({ art: 'weg-von-zuhause', tag, von: a, bis: a + (b.dauer ?? 180), ...(!b.dauer && { annahme: '3 Stunden' }) }); }
  if (z?.vor === 'bis' && !b.spanne && /\bbin\b.*\b(?:bei|beim|im|in|auf)\b/.test(s) && !gym && !LERNEN.test(s) && !SCHLAF.test(s)) return aus({ art: 'weg-von-zuhause', tag, bis: tagsueber(z, b, k, tag) });
  if ((HEIM.test(s) || WEG.test(s)) && (z || b.dauer) && !gym && !LERNEN.test(s) && !(WEG.test(s) && vorhanden && !HEIM.test(s) && !/\b(?:bin|unterwegs)\b/.test(s))) {
    if (!z) return SPAETER.test(s) ? aus({ art: 'weg-von-zuhause', tag, plus: b.dauer }) : null;
    if (b.spanne) { const e = tagsueber(b.spanne[1], b, k, tag); let a = tagsueber(b.spanne[0], b, k, ''); if (!b.spanne[0].sicher && a < 720 && a + 720 < e && b.spanne[0].min < 8 * 60) a += 720; return aus({ art: 'weg-von-zuhause', tag, von: Math.min(a, e - 15), bis: e }); }
    if (/^(?:ab|von)$/.test(z.vor) && !HEIM.test(s)) { const a = tagsueber(z, b, k, tag); return aus({ art: 'weg-von-zuhause', tag, von: a, bis: a + (b.dauer ?? 180), ...(!b.dauer && { annahme: '3 Stunden' }) }); }
    return aus({ art: 'weg-von-zuhause', tag, bis: tagsueber(z, b, k, tag) });
  }

  // Tauschen und ersetzen
  const listeVon = () => [...(gym || nachGym ? ['gym'] : []), ...(LERNEN.test(s) ? ['lernen'] : []), ...eintraege(t, k.namen(tag).filter(n => !(gym || nachGym) || !/\bgym\b/i.test(n)))];
  if (/\btausch\w*\b/.test(s)) { const l = listeVon(); if (l.length === 2) return aus({ art: 'tausche', tag, name: l[0], mit: l[1] }); }
  const statt = /\b(?:an)?statt (?:dem |des |der |das )?(\w+)/.exec(t.rest);
  if (statt && !b.weg) {
    const T = new Teil(w), alt = statt[1] === 'gym' ? 'gym' : statt[1] === 'lernen' ? 'lernen' : eintrag(new Teil([{ n: statt[1], o: statt[1] }]), k.namen(tag))?.name;
    if (alt) { T.w.forEach((x, i) => { if (/^(?:an)?statt$/.test(x.n) || x.n === statt[1] || t.weg.has(i)) T.weg.add(i); }); const neu = titelAus(T); return neu && !/^gym$/i.test(um(neu)) ? aus({ art: 'ersetze', tag, name: alt, titel: neu }) : gym ? aus({ art: 'ersetze', tag, name: alt, titel: 'Gym', gym: true }) : null; }
  }
  // „Training fällt aus“: das Mannschaftstraining, sonst das Gym
  if (nein && !gym && !b.ziel && !vorhanden && /\b(?:\w*training|sport)\b/.test(s)) return (l => (l.length ? aus(...l) : null))(tage.map(d => { const n = k.namen(d).find(x => /training|sport|hockey|fu(?:ß|ss)ball/i.test(x) && !/kraft/i.test(x)); return n ? { art: 'weg', tag: d, name: n } : k.namen(d).some(x => /\bgym\b/i.test(x)) ? { art: 'gym', tag: d, an: false } : null; }).filter(Boolean));
  // Mehreres auf einmal streichen
  if (nein && /\b(?:sondern|stattdessen)\b/.test(s) && !gym && !b.ziel) return null;
  if (nein && !b.ziel && !b.weg && !z) { const l = listeVon(); if (l.length > 1) return jeTag(d => l.map(n => (n === 'gym' ? { art: 'gym', tag: d, an: false } : n === 'lernen' ? { art: 'lernen', tag: d, an: false } : { art: 'weg', tag: d, name: n }))); }
  const danach = /^(?:dann|danach|anschliessend)$/.test(w[0].n) && { danach: true };

  // Gym
  if (gym) {
    const u = tagsueber(b.zeiten.find(x => x.vor !== 'bis') ?? null, b, k, b.ziel || tag, /\b(?:vor der schule|morgens|frueh)\b/.test(s)), d = b.dauer;
    if (b.ziel && b.ziel !== tag) return aus({ art: 'gym', tag, an: false }, { art: 'gym', tag: b.ziel, an: true, ...(u != null && { um: u }) });
    if (b.weg && b.tage[1]) return aus({ art: 'gym', tag: b.weg, an: false }, { art: 'gym', tag: b.tage.find(x => x !== b.weg), an: true, ...(u != null && { um: u }) });
    if (nein && b.tage.length === 2 && /\b(?:sondern|dafuer|stattdessen)\b/.test(s)) return aus({ art: 'gym', tag, an: false }, { art: 'gym', tag: b.tage[1], an: true, ...(u != null && { um: u }) });
    if (nein) return jeTag(x => ({ art: 'gym', tag: x, an: false }));
    if (/\b(?:kuerzer|weniger lang)\b/.test(s) || (/\bnur\b/.test(s) && d)) return aus({ art: 'laenge', tag, name: 'gym', ...(/\bnur\b/.test(s) && d ? { dauer: d } : { plus: -(d ?? 30), ...(!d && { annahme: '30 Minuten kürzer' }) }) });
    if (/\blaenger\b/.test(s)) return aus({ art: 'laenge', tag, name: 'gym', plus: d ?? 30, ...(!d && { annahme: '30 Minuten länger' }) });
    if (SPAETER.test(s) || FRUEHER.test(s)) return aus(u != null ? { art: 'gym', tag, an: true, um: u } : { art: 'um', tag, name: 'gym', plus: (SPAETER.test(s) ? 1 : -1) * (d ?? 60), ...(!d && { annahme: SPAETER.test(s) ? '1 Stunde später' : '1 Stunde früher' }) });
    const nach = /\b(nach|vor) (?:dem |der |den )?(\w+)/.exec(t.rest), bezug = nach && !/^gym$/.test(nach[2]) && u == null ? name(tag) : null;
    return jeTag(x => ({ art: 'gym', tag: x, an: true, ...(u != null && { um: u }), ...(d && { dauer: d }), ...(bezug && { [nach[1]]: bezug.name }), ...(u == null && !bezug && b.teil && { teil: b.teil }), ...(u == null && !bezug && danach) }));
  }

  // Lernen
  if (LERNEN.test(s) || /\bhausaufgaben\b/.test(s)) {
    const u = tagsueber(b.zeiten.find(x => x.vor !== 'bis') ?? null, b, k, b.ziel || tag);
    if (b.ziel && b.ziel !== tag) return aus({ art: 'lernen', tag, auf: b.ziel });
    if (nein) return jeTag(x => ({ art: 'lernen', tag: x, an: false }));
    if (/\bmorgen\b/.test(s) && b.tage.length > 1) return null;
    const mit = /\b(nach|vor) (?:dem |der |den )?(\w+)/.exec(t.rest), bezug = nachGym ? 'gym' : mit && u == null ? eintrag(new Teil([{ n: mit[2], o: mit[2] }]), k.namen(tag))?.name : null, wo = bezug && { [(nachGym ?? mit)[1]]: bezug };
    if (wo) {
      const m = nachGym ?? mit, weg = m[0].split(' ');
      t.w.forEach((_, i) => { if (weg.every((x, j) => t.w[i + j]?.n === x)) weg.forEach((_, j) => t.weg.add(i + j)); });
    }
    const eigen = eintrag(t, k.namen(tag).filter(n => n !== bezug));
    if (wo) return aus(b.dauer ? { art: 'neu', tag, titel: titelAus(t) || 'Lernen', um: null, dauer: b.dauer, ...wo } : { art: 'um', tag, name: eigen?.name ?? 'lernen', ...wo, anlegen: 'Lernen' });
    if (danach && u == null) return aus({ art: 'um', tag, name: 'lernen', danach: true, ...(b.dauer && { dauer: b.dauer }), anlegen: 'Lernen' });
    if (u != null) { const e = b.spanne && tagsueber(b.spanne[1], b, k, tag); return aus({ art: 'um', tag, name: 'lernen', um: u, ...(e && { dauer: Math.max(15, e - u) }), ...(!e && b.dauer && { dauer: b.dauer }), anlegen: 'Lernen' }); }
    if (b.teil && !b.dauer && !SPAETER.test(s) && !/\b(?:mehr|kuerzer|weniger)\b/.test(s)) return aus({ art: 'um', tag, name: 'lernen', teil: b.teil, anlegen: 'Lernen' });
    if (/\b(?:kuerzer|weniger)\b/.test(s) || (/\bnur\b/.test(s) && b.dauer)) return aus({ art: 'laenge', tag, name: 'lernen', ...(/\bnur\b/.test(s) && b.dauer ? { dauer: b.dauer } : { plus: -(b.dauer ?? 15), ...(!b.dauer && { annahme: '15 Minuten kürzer' }) }) });
    if (/\b(?:laenger|mehr)\b/.test(s)) return aus({ art: 'laenge', tag, name: 'lernen', plus: b.dauer ?? 30, ...(!b.dauer && { annahme: '30 Minuten länger' }) });
    if (SPAETER.test(s) || FRUEHER.test(s)) return aus({ art: 'um', tag, name: 'lernen', plus: (SPAETER.test(s) ? 1 : -1) * (b.dauer ?? 60), ...(!b.dauer && { annahme: '1 Stunde' }) });
    if (b.dauer && !/\bhausaufgaben\b/.test(s)) { const T = titelAus(t) || 'Lernen'; return aus({ art: 'laenge', tag, name: /^lernen$/i.test(T) ? 'lernen' : eigen?.name ?? T, dauer: b.dauer, anlegen: T, ...(b.teil && { teil: b.teil }) }); }
    return null;
  }

  // Einträge, die schon im Plan stehen
  if (vorhanden) {
    const n = vorhanden.name, bn = um(n), u = tagsueber(b.zeiten.find(x => x.vor !== 'bis') ?? null, b, k, b.ziel || tag, /morgen|frueh|jogg/.test(bn)), d = b.dauer;
    if (b.ziel && b.ziel !== tag) return aus({ art: 'um', tag, name: n, auf: b.ziel, ...(u != null && { um: u }) });
    if (nein || /\bweg$/.test(s)) return jeTag(d => eintraege(t, k.namen(d)).map(x => ({ art: 'weg', tag: d, name: x })));
    const bezug = /\b(nach|vor) (?:dem |der |den )?(\w+)/.exec(t.rest);
    if (bezug && u == null) { const T2 = new Teil(w.slice(t.ab.findIndex(p => p >= bezug.index))), T1 = new Teil(w.slice(0, t.ab.findIndex(p => p >= bezug.index))), zweiter = /^gym$/.test(bezug[2]) ? { name: 'gym' } : eintrag(T2, k.namen(tag)), erster = eintrag(T1, k.namen(tag)) ?? (/\blernen\b/.test(T1.s) ? { name: 'lernen' } : null); if (zweiter && erster && zweiter.name !== erster.name) return aus({ art: 'um', tag, name: erster.name, [bezug[1]]: zweiter.name }); }
    if (b.spanne) { const a = tagsueber(b.spanne[0], b, k, tag), e = tagsueber(b.spanne[1], b, k, tag); return aus({ art: 'um', tag, name: n, um: a, dauer: Math.max(15, e - a) }); }
    if (u != null) return aus({ art: 'um', tag, name: n, um: u, ...(d && { dauer: d }) });
    if (/\bkuerzer\b/.test(s) || (/\bnur\b/.test(s) && d)) return aus({ art: 'laenge', tag, name: n, ...(/\bnur\b/.test(s) && d ? { dauer: d } : { plus: -(d ?? 30), ...(!d && { annahme: '30 Minuten kürzer' }) }) });
    if (/\bweniger\b/.test(s)) return aus({ art: 'laenge', tag, name: n, plus: -(d ?? 30), ...(!d && { annahme: '30 Minuten kürzer' }) });
    if (/\b(?:laenger|mehr)\b/.test(s)) return aus({ art: 'laenge', tag, name: n, plus: d ?? 30, ...(!d && { annahme: '30 Minuten länger' }) });
    if (SPAETER.test(s) || FRUEHER.test(s)) return aus({ art: 'um', tag, name: n, plus: (SPAETER.test(s) ? 1 : -1) * (d ?? 60), ...(!d && { annahme: SPAETER.test(s) ? '1 Stunde später' : '1 Stunde früher' }) });
    if (d) return aus({ art: 'laenge', tag, name: n, dauer: d });
    if (b.teil && /\b(?:lieber|erst|verschieb\w*|leg\w*|schieb\w*)\b/.test(s)) return aus({ art: 'um', tag, name: n, teil: b.teil });
    if (danach) return aus({ art: 'um', tag, name: n, danach: true });
    if (b.teil && (ausdruecklich || w.length < 4) && !/\bgut\b/.test(s) && t.uebrig().every(x => FLOSKEL.test(x.n) || bn.includes(x.n))) return aus({ art: 'um', tag, name: n, teil: b.teil });
    if (/\b(?:doch|wieder)\b/.test(s) || (b.teil && /\b(?:will|moechte|mache|gehe|gucke?n?|schauen)\b/.test(s))) return aus({ art: 'doch', tag, name: n });
    return null;
  }

  // Etwas Neues mit Uhrzeit, Spanne oder Dauer
  if (nein || /\berinner\w*\b/.test(s)) return null;
  const von = b.spanne?.[0] ?? b.zeiten.find(x => x.vor !== 'bis' && x.vor !== 'vor' && x.vor !== 'nach'), einplanen = !!nachGym || /\b(?:einplanen|einbauen|plane?|unterbringen|eintragen|in den plan)\b/.test(s);
  if (nachGym) t.w.forEach((x, i) => { if (x.n === 'gym' || (t.w[i + 1]?.n === 'gym') || (t.w[i + 2]?.n === 'gym' && /^(?:nach|vor)$/.test(x.n))) t.weg.add(i); });
  const einfach = !von && ausdruecklich && !b.dauer && ((b.teil && AKTIV.test(s)) || (danach && !b.tage.length && /(?:[bcdfghklmnprstvwz]en|eln|ern)$/.test(w.at(-1).n) && !/\b(?:bin|ist|wird|war|kann|koennen|muessen)\b/.test(s)));
  if (!von && !einfach && !((b.dauer || einplanen) && (ausdruecklich || einplanen || /\bnoch\b/.test(s)))) return null;
  if (einfach && AKTIV.test(s)) t.streicheWoerter(/^gehen$/);
  t.streicheWoerter(/^(?:einplanen|einbauen|plane?|unterbringen|eintragen|lang|dauert|tagesplan|zeit|pack|packe|rein|dazu|setz|setze|mach|leg)$/);
  const titel = titelAus(t);
  if (titel.length < 2 || !/[a-zäöü]{2}/i.test(titel) || /\b(?:tag|plan|tagesplan|mehr|weniger|irgendwie|irgendwas|sinnvoll|freizeit|pausen|besser|dass|damit)\b|^(?:an|hin|rueck)?fahrt$|^(?:treffpunkt|abfahrt|treffen wir uns)\b/.test(um(titel))) return null;
  let u = von ? tagsueber(von, b, k, tag, /^(?:joggen|laufen|fruehstueck)/i.test(um(titel))) : null, d = tag;
  if (u != null && d === k.heute && !b.tage.length && !erbt && u < k.jetzt - 30) d = plusTage(k.heute, 1);
  const e = b.spanne ? tagsueber(b.spanne[1], b, k, d) : null, dauer = e != null && e > u ? e - u : b.dauer ?? 60;
  return aus({ art: 'neu', tag: d, titel, um: u, dauer, ...(e == null && !b.dauer && { annahme: '1 Stunde' }), ...(b.teil && u == null && { teil: b.teil }), ...(nachGym && u == null && { [nachGym[1]]: 'gym' }), ...(u == null && !nachGym && !b.teil && danach) });
}

/**
 * Die Spracherkennung setzt oft keine Satzzeichen: „bis 9 schlafen Gym um 10“. Stehen zwei verschiedene Themen in einem Teil,
 * wird dazwischen getrennt: Steht die Uhrzeit vor dem ersten Stichwort, gleich danach, sonst erst vor dem zweiten.
 */
const THEMEN = [['auf', AUF], ['auf', /^(?:schlafe?n?|ausschlafen|pennen)$/], ['bett', /^(?:bett|aufbleiben)$/], ['gym', /^gym$/], ['lernen', LERNEN], ['krank', /^(?:krank|fieber|erkaeltet)$/], ['frei', /^(?:frei|schulfrei)$/], ['schule', /^schule$/], ['heim', /^(?:heim|zuhause|unterwegs)$/], ['spiel', /^\w*(?:spiel|turnier|wettkampf)$/]];
function teile(w, k, erbt) {
  const s = w.map(x => x.n).join(' ');
  if (w.length < 5 || /\b(?:nach|vor|statt|anstatt|tausch\w*|ausser|sonst|nur|wegen|wenn|weil|fuer|sondern)\b/.test(s)) return null;
  const tag = bausteine(new Teil(w), k).tage[0] ?? erbt ?? k.heute, namen = k.namen(tag);
  const ort = w.map((x, i) => [i, THEMEN.find(([, re]) => re.test(x.n))?.[0] ?? (x.n.length > 4 && !/^(?:morgen|abend|abends)$/.test(x.n) ? eintrag(new Teil([x]), namen)?.name : null)]).filter(([, a]) => a);
  const i = ort.findIndex(([, a], n) => n && a !== ort[n - 1][1]);
  if (i < 1) return null;
  const a = ort[i - 1][0], e = ort[i][0], vorne = bausteine(new Teil(w.slice(0, a)), k).zeiten.length > 0, stellen = Array.from({ length: e - a }, (_, n) => a + 1 + n);
  // „… kein Gym“: Das Vorwort gehört zum zweiten Thema
  let vor = e;
  while (vor > a + 1 && /^(?:kein|nicht|doch|ins|in|im|das|den|dem|zum|heute|morgen|auch|noch|lieber|frueher|spaeter|abends|ich|will|gehe|und|dann)$/.test(w[vor - 1].n)) vor--;
  for (const n of [vorne ? a + 1 : vor, ...stellen.reverse()]) {
    if (/^(?:kein|nicht|doch|ins|in|um|bis|ab|von|gegen|erst)$/.test(w[n - 1].n)) continue;
    const l = satzteil(w.slice(0, n), k, erbt), r = l?.befehle.length && (teile(w.slice(n), k, l.befehle.at(-1).tag) ?? satzteil(w.slice(n), k, l.befehle.at(-1).tag));
    if (r?.befehle.length && ![...l.befehle, ...r.befehle].some(b => b.art === 'neu')) return { befehle: [...l.befehle, ...r.befehle], tage: l.tage };
  }
  return null;
}

/** Nur ein Tag und Füllwörter: „Also, morgen …“ */
function nurTag(w, k) {
  const t = new Teil(w), b = bausteine(t, k);
  return b.tage.length && !b.zeiten.length && !b.dauer && t.uebrig().every(x => FLOSKEL.test(x.n)) ? b : null;
}

const HART = /^\s*(?:idee|notiz|todo|to-do|to do|merk dir|merke|erinner\w* mich)\b/i;
/** „um 30“ ist eine verhörte Uhrzeit. „halb vier“ kommt oft so an: 15:30 zuerst vorschlagen. */
const HALBE = /\bum\s+(30|dreißig|dreissig|45|fünfundvierzig)\b(?!\s*(?:uhr|min|sek|std|stunde|[:.]\d))/i;
function halbeStunde(text, k) {
  const m = HALBE.exec(text);
  if (!m || /\b(?:später|früher|länger|kürzer|verschieb|nach hinten|nach vorne)/i.test(text)) return null;
  const min = /45|fünfund/i.test(m[1]) ? 45 : 30, T = bausteine(new Teil(woerter(text.replace(HALBE, ' '))), k), heute = !T.tage.some(t => t !== k.heute);
  const ab = heute ? k.jetzt : 0, h = [15, 14, 16, 17, 18, 19, 20, 21].filter(h => h * 60 + min > ab).slice(0, 4);
  if (T.zeiten.length || !h.length) return null;
  return { text: `„${m[0]}“ ist wohl falsch angekommen. Wann genau?`, wahl: h.map(x => ({ text: `${x}:${min}`, satz: text.replace(HALBE, `um ${x}:${min} Uhr`) })) };
}
const TEILWORT = { frueh: /\b(?:sehr\s+)?(?:früh|vormittags?)\b/i, mittag: /\bmittags?\b/i, nach: /\bnachmittags?\b/i, abend: /\babends?\b/i };
/** Uhrzeit nur angenommen: genaue zur Wahl stellen */
function genauer(text, b) {
  const re = TEILWORT[b.ungefaehr];
  if (!re?.test(text)) return null;
  return { text: `Wann genau ist „${b.titel}“?`, wahl: [-60, -30, 0, 60].map(x => b.um + x).map(m => { const z = `${m / 60 | 0}:${String(m % 60).padStart(2, '0')}`; return { text: z, satz: text.replace(re, `um ${z} Uhr`) }; }) };
}

const VORLAUF = 60, NACHT = 540;      // so lange vor dem Losgehen aufstehen; mehr als 9 Stunden Schlaf braucht die Rechnung nicht
/**
 * Ereignis und Folge zusammen rechnen: „morgen früh Basketball, deshalb sehr früh aufstehen, deshalb heute früher ins Bett“.
 * Ohne genannte Uhrzeit richtet sich das Aufstehen nach dem Losgehen und das Bett nach dem Aufstehen.
 */
function kette(befehle, k) {
  const wach = new Map(), rund = m => Math.floor(m / 15) * 15, alt = d => k.aufstehen(d);
  for (const d of new Set(befehle.map(b => b.tag))) {
    const l = befehle.filter(b => b.tag === d && b.um != null && (b.art === 'termin' || (b.art === 'gym' && b.an) || b.art === 'neu')).map(b => b.um - (b.anfahrt ?? 0) - (b.art === 'termin' ? VORLAUF : 45));
    if (l.length) wach.set(d, rund(Math.max(240, Math.min(...l))));
  }
  befehle = befehle.map(b => {
    if (b.art !== 'aufstehen') return b;
    const w = wach.get(b.tag);
    const eigen = b.um ?? alt(b.tag) + b.plus;
    if (b.um != null || !(b.plus < 0) || !b.annahme || w == null) { wach.set(b.tag, eigen); return b; }
    const { plus, annahme, ...r } = b;
    wach.set(b.tag, Math.min(w, eigen));
    return { ...r, um: Math.min(w, eigen), annahme: w < eigen ? '1 Std vor dem Losgehen' : annahme };
  });
  // Aufstehen vor dem Termin rechnen, sonst legt der Termin es noch einmal fest
  const auf = befehle.filter(b => b.art === 'aufstehen' && b.um != null && b.annahme && befehle.some(x => x.art === 'termin' && x.tag === b.tag && befehle.indexOf(x) < befehle.indexOf(b)));
  if (auf.length) befehle = [...auf, ...befehle.filter(b => !auf.includes(b))];
  return befehle.map(b => {
    if (b.art !== 'bett' || b.um != null || !(b.plus < 0) || !b.annahme || !k.schlafen) return b;
    const d = plusTage(b.tag, 1), w = wach.get(d), bett = k.schlafen(b.tag);
    if (w == null || w >= alt(d)) return b;
    const { plus, annahme, ...r } = b, um = Math.max(1200, Math.min(bett - 30, rund(1440 + w - Math.min(NACHT, 1440 - bett + alt(d)))));
    return { ...r, um, annahme: `${String(Math.round((1440 + w - um) / 6) / 10).replace('.', ',')} Std Schlaf` };
  });
}

export function versteh(text, k) {
  const frage = halbeStunde(String(text ?? ''), k);
  if (frage) return { befehle: [], rest: [], wunsch: true, frage };
  const r = verstehe(text, FRUEHKETTE.test(woerter(text).map(x => x.n).join(' ')) ? { ...k, frueh: true } : k);
  if (!r.befehle.length) return r;
  const l = kette(k.mitWeg?.(r.befehle) ?? r.befehle, k), u = l.find(b => b.ungefaehr), ohne = l.length === 1 && l[0].art === 'termin' && l[0].um == null && !r.rest.length;
  const f = u ? genauer(text, u) : ohne ? { text: `Um wie viel Uhr ist „${l[0].titel}“?`, wahl: [10, 15, 17, 19].map(h => ({ text: `${h}:00`, satz: `${text.trim().replace(/[.!]+$/, '')} um ${h} Uhr` })) } : null;
  return { ...r, befehle: l.map(({ ungefaehr, ...b }) => b), ...(f && { frage: f }) };
}
function verstehe(text, k) {
  const leer = { befehle: [], rest: [], wunsch: false };
  const w = woerter(text);
  if (!w.length || HART.test(text)) return leer;
  const ganz = w.map(x => x.n).join(' ');
  if (k.hausaufgabe?.(text) && !(VERSCHIEB.test(ganz) || NEIN.test(ganz))) return leer;
  const stuecke = [];
  for (const x of w) { if (x.bruch && stuecke.length) stuecke.push([x]); else if (!stuecke.length) stuecke.push([x]); else stuecke.at(-1).push(x); }
  if (stuecke.length > 12) return { befehle: [], rest: [text], wunsch: PLANIG.test(ganz) };

  // Beste Zerlegung: möglichst viele verstandene Teile, möglichst wenig Rest. Zusammengehöriges („Film und Abendessen um 8“) wird wieder verbunden.
  const merk = new Map(), besser = (a, b) => !b || a.punkte > b.punkte;
  const loese = (i, erbt) => {
    if (i >= stuecke.length) return { punkte: 0, befehle: [], rest: [] };
    const m = i + '|' + (erbt ?? '');
    if (merk.has(m)) return merk.get(m);
    let best = null;
    for (let j = i + 1; j <= Math.min(stuecke.length, i + 3); j++) {
      const teil = stuecke.slice(i, j).flat(), r = (j === i + 1 && teile(teil, k, erbt)) || satzteil(teil, k, erbt), naht = j - i - 1 && (1.5 * (j - i - 1) + (/^(?:dann|danach|anschliessend)$/.test(stuecke[j - 1][0].n) ? 8 : 0));
      if (r?.befehle.length) { const g = loese(j, r.befehle.at(-1).tag); const x = { punkte: 20 * (r.befehle.length > 1 ? 1.2 : 1) - naht + g.punkte, befehle: [...r.befehle, ...g.befehle], rest: g.rest }; if (besser(x, best)) best = x; }
    }
    const s = stuecke[i], tagAllein = nurTag(s, k), worte = s.filter(x => !FLOSKEL.test(x.n)).length;
    // „Heute und morgen kein Gym“: Der erste Tag gilt für den nächsten Teil mit
    if (tagAllein) { const g = loese(i + 1, tagAllein.tage.at(-1)), n = g.befehle[0], dazu = n && stuecke[i + 1]?.[0]?.bruch && n.tag !== tagAllein.tage[0] && !/^(?:sondern|dafuer|stattdessen)$/.test(stuecke[i + 1][0].n) ? [{ ...n, tag: tagAllein.tage[0] }] : []; const x = { punkte: g.punkte - .1, befehle: [...dazu, ...g.befehle], rest: g.rest }; if (besser(x, best)) best = x; }
    const grund = !worte || GRUND.test(s.map(x => x.n).join(' ')), g = loese(i + 1, erbt), x = { punkte: g.punkte - (grund ? .5 : 2 + worte), befehle: g.befehle, rest: grund ? g.rest : [s.map(y => y.o).join(' '), ...g.rest] };
    if (besser(x, best)) best = x;
    merk.set(m, best);
    return best;
  };
  let { befehle, rest } = loese(0);

  // „Heute kein Gym, sondern morgen“ / „Gym lieber morgen“
  const g = befehle.length === 1 && befehle[0], s2 = stuecke.length > 1 && /^(?:sondern|dafuer|stattdessen|aber)$/.test(stuecke.at(-1)[0].n) ? nurTag(stuecke.at(-1), k) : null, ziel = s2 && (s2.ziel || s2.tage[0]);
  if (g && ziel && ziel !== g.tag) {
    if (g.art === 'gym' && !g.an) befehle = [g, { art: 'gym', tag: ziel, an: true }];
    else if (g.art === 'lernen' && g.an === false) befehle = [{ art: 'lernen', tag: g.tag, auf: ziel }];
    else if (g.art === 'weg') befehle = [{ art: 'um', tag: g.tag, name: g.name, auf: ziel }];
  }
  // „Heute kein Coden, sondern Lesen“
  if (g?.art === 'weg' && !ziel && stuecke.length > 1 && /^(?:sondern|dafuer|stattdessen)$/.test(stuecke.at(-1)[0].n) && rest.length) { const T = new Teil(stuecke.at(-1).slice(1)), titel = titelAus(T); if (titel) { befehle = [{ art: 'ersetze', tag: g.tag, name: g.name, titel }]; rest = []; } }
  // „Morgen Gym und danach lernen“
  befehle = befehle.map((b, i) => {
    if (!b.danach) return b;
    const { danach: _, ...rest0 } = b, v = befehle[i - 1], n = v && v.tag === b.tag && (v.art === 'gym' && v.an ? 'gym' : ['um', 'laenge', 'doch', 'ersetze'].includes(v.art) ? v.titel ?? v.name : ['neu', 'termin'].includes(v.art) ? v.titel : '');
    return n ? { ...rest0, nach: n } : rest0;
  });
  befehle = befehle.filter((b, i) => !befehle.slice(0, i).some(a => JSON.stringify(a) === JSON.stringify(b)));
  // „Ich will jeden Tag um 9 aufstehen“ ändert die Vorlage, nicht einen Tag: Das macht Claude
  if (befehle.length && /\b(?:immer|dauerhaft|grundsaetzlich|jeden (?:tag|abend|morgen|\w+tag|mittwoch)|jede woche|ab sofort)\b/.test(ganz) && !/\bwie immer\b|\bimmer noch\b|\b(?:diese|naechste|ganze) woche\b/.test(ganz)) return { befehle: [], rest: [], wunsch: true };
  const alle = [...k.namen(k.heute), ...k.namen(plusTage(k.heute, 1))];
  const wunsch = !befehle.length && !FRAGE.test(ganz) && !SCHON.test(ganz) && (PLANIG.test(ganz) || (SPIEL.test(ganz) && !KEIN_SPIEL.test(ganz) && (NEIN.test(ganz) || /\bver(?:schoben|legt)\b/.test(ganz))) || (/\b(?:heute|morgen|gleich|jetzt)\b/.test(ganz) && (/\b(?:gym|lernen|aufstehen|schlafen|bett)\b/.test(ganz) || !!eintrag(new Teil(w), alle)) && !/\b(?:kaufen|besorgen)\b/.test(ganz)));
  return { befehle, rest, wunsch };
}
export const gueltigerBefehl = b => !!b && typeof b.art === 'string' && istTag(b.tag);
