// Ordnet einen Tag neu, wenn sich etwas ändert: länger schlafen, Gym ja/nein, Spiel, frei … Rechnet nur, ohne Oberfläche und ohne KI.
//
// plane(stand, befehle) → { tage: [Vorschau je Tag], hinweise: [Text], aenderung, leer }
//   stand   = wie in verteilen.js, dazu `tage` aus plan.json. befehle = aus planbefehl.js
//   Vorschau = { tag, vorher: [...], nachher: [{ titel, a, e, farbe, art: 'gleich'|'neu'|'verschoben'|'kuerzer'|'laenger'|'fest' }], weg: [{ titel, a, e, ziel? }] }
//   aenderung = { tage, tageWeg, bloecke, bloeckeWeg, termine, termineWeg } → schreibt planwunsch.js
//
// So wird geordnet: Schule, Termine, Training und Vergangenes bleiben. Alles andere sucht sich nach Wichtigkeit den nächsten freien
// Platz bei seiner alten Zeit, wird notfalls kürzer und fällt zuletzt weg. Lernblöcke ziehen auf einen anderen Tag um, statt wegzufallen.
// Ein geänderter Tag steht in plan.json unter `tage`. Er wird jedes Mal vom ursprünglichen Tag aus neu gerechnet (Befehle der Reihe nach),
// Hat Claude einen Tag geschrieben (`vorlage` da, `befehle` leer), ist das der neue Anfang.
// Das alles, damit bei „doch um 8 aufstehen“ zurückkommt, was vorher weggefallen ist.
import { inMinuten, alsZeit, plusTage, kurzZeit, tageBis, datumVon, TAGE_LANG } from './zeit.js';
import { vorlageFuer, tagesTyp } from './vorlage.js';
import { istLernen, laenge } from './lernen.js';
import { brett } from './verteilen.js';
import { neueId, klemme } from './hilfe.js';
import { ablaufAm, mitSchritten, schritteFuer, weicheAus, legeVorabend, direktDavor, mitWeg, belegt } from './ablaeufe.js';

const RE = {
  gym: /\b(?:gym|fitness\w*|krafttraining|kraftraum)\b|^laufen: /i, lernen: /^(?:lern|hausaufgabe)/i, schule: /\b(?:schule|unterricht)\b/i, schulweg: /schulweg|hinweg|heimweg|weg zur schule|busfahrt/i,
  sport: /hockey|training|spiel(?!en)|turnier|match|wettkampf/i, auf: /aufstehen|aufwachen/i, abend: /abendroutine|bettfertig|schlaf|zähne|ins bett/i, schlafen: /^(?:schlafen|schlaf|ins bett|bett)\b/i,
  frueh: /frühstück|morgenroutine|duschen|fertig ?machen|anziehen/i, mittag: /mittagessen|^mittag/i, essen: /abendessen|abendbrot/i,
  frei: /\bfrei|film|lesen|chill|zock|serie|entspann|handy|youtube|pause|spielen|musik/i, fest: /arzt|termin|klausur|nachhilfe|probe\b|kirche/i,
};
const istGym = x => RE.gym.test(x.titel);
const istLern = x => !!x.b && istLernen(x.b) || RE.lernen.test(x.titel);
const istSchule = x => !x.t && (RE.schule.test(x.titel) || RE.schulweg.test(x.titel)) && !istLern(x);
const istTeamSport = x => RE.sport.test(x.titel) && !istGym(x) && !istLern(x);
const istEssen = x => RE.frueh.test(x.titel) || RE.mittag.test(x.titel) || RE.essen.test(x.titel);
const istRoutine = x => RE.auf.test(x.titel) || RE.abend.test(x.titel) || istEssen(x);
const istFrei = x => !x.b && RE.frei.test(x.titel) || RE.frei.test(x.titel) && !istLern(x);
const heisst = (x, name) => (name === 'gym' ? istGym(x) : name === 'lernen' ? istLern(x) : x.titel.toLowerCase() === String(name).toLowerCase());
const auf5 = m => Math.ceil(m / 5) * 5, uhrText = m => (m >= 1440 ? kurzZeit(alsZeit(m - 1440)) : kurzZeit(alsZeit(m))) + ' Uhr';
export const tagText = (t, heute) => ['heute', 'morgen'][tageBis(t, heute)] ?? TAGE_LANG[datumVon(t).getDay()];

// ── Der Tag, wie er ohne Änderungen aussieht ─────────────
const eintragVon = {
  vorlage: v => ({ titel: v.titel, a: v.a, e: v.e, ...(v.von && { von: v.von }), ...(v.schritte && { schritte: v.schritte }) }),
  block: b => ({ titel: b.titel, a: inMinuten(b.start), e: inMinuten(b.ende), b }),
  termin: t => { const a = inMinuten(t.zeit); return { titel: t.titel, a, e: Math.max(a + 15, inMinuten(t.ende) ?? a + 60), t }; },
};
/** Einträge eines Tages, ohne Vorlagen-Einträge, die ein eigener Block oder Termin schon ersetzt. */
function tagesEintraege(t, w, vorlage, abendBleibt, neue = []) {
  const B = w.bloecke.filter(b => b.datum === t).map(eintragVon.block).filter(x => x.a != null && x.e > x.a);
  const T = w.termine.filter(x => x.datum === t && inMinuten(x.zeit) != null).map(eintragVon.termin).filter(x => !B.some(y => y.titel === x.titel && y.a === x.a));
  const K = w.klausuren.filter(k => k.datum === t && inMinuten(k.zeit) != null).map(k => ({ titel: `${k.fach || 'Klausur'}-Klausur`, a: inMinuten(k.zeit), e: inMinuten(k.zeit) + 90, klausur: k }));
  const eigen = [...B, ...T], gleichesDing = (v, x) => x.titel.toLowerCase() === v.titel.toLowerCase() || (istGym(v) && istGym(x)) || (RE.auf.test(v.titel) && RE.auf.test(x.titel));
  // Essen unter einem angesagten Termin (`neue`) fällt nicht weg, es rutscht
  const V = vorlage.map(eintragVon.vorlage).filter(v => !eigen.some(x => gleichesDing(v, x) || (!(neue.includes(x.t?.id) && istEssen(v)) && !istSchule(v) && !(abendBleibt && RE.abend.test(v.titel)) && Math.min(x.e, v.e) - Math.max(x.a, v.a) >= (v.e - v.a) / 2)));
  return [...V, ...eigen, ...K].sort((x, y) => x.a - y.a || x.e - y.e);
}
export function eintraegeAm(t, s) {
  const E = tagesEintraege(t, s, vorlageFuer(t, s.einstellungen, s.tage)), S = ablaufAm(t, s);
  return S.length ? mitSchritten(E, S) : E;
}
const alsListe = l => l.map(x => ({ titel: x.titel, a: x.a, e: x.e, von: x.von, ...(x.t && { id: x.t.id, termin: true }), ...(x.b?.erledigt && { erledigt: true }) }));
/** Für planbefehl.js: Was steht an diesem Tag im Plan? */
export const kontext = (s, hausaufgabe) => ({
  heute: s.heute, jetzt: s.jetzt, hausaufgabe,
  namen: t => [...new Set([...eintraegeAm(t, s).filter(x => !x.klausur && !x.b?.erledigt).map(x => x.titel), ...s.termine.filter(x => x.datum === t).map(x => x.titel)])],
  aufstehen: t => eintraegeAm(t, s).find(x => RE.auf.test(x.titel))?.a ?? 8 * 60,
  schlafen: t => { const x = eintraegeAm(t, s).find(x => RE.schlafen.test(x.titel) && x.a >= 1080); return x?.a ?? 22 * 60 + 30; },
  mitWeg: l => mitWeg(l, s.einstellungen),
});

const ersetzt = { aufstehen: ['aufstehen'], bett: ['bett'], gym: ['gym'], frei: ['frei', 'ruhetag'], ruhetag: ['frei', 'ruhetag', 'gym', 'schulfrei', 'aufstehen'], schulfrei: ['schulfrei', 'schule'], schule: ['schule', 'schulfrei'], unterwegs: ['unterwegs'], lernen: ['lernen'] };

/** Blöcke so, wie sie vor den Änderungen an Tag t lagen. Von Hand Verschobenes bleibt, wo es jetzt ist. */
function urspruenglich(t, w) {
  let alt = w.tage.find(x => x.id === t);
  if (!alt) return;
  const m = new Map((alt.bloecke ?? []).map(x => [x.id, x]));
  w.bloecke = w.bloecke.map(b => { const x = m.get(b.id); return x && x.nach.datum === b.datum && x.nach.start === b.start && x.nach.ende === b.ende && !b.erledigt ? { ...b, ...x.vor } : b; });
  for (const b of alt.weg ?? []) if (!w.bloecke.some(x => x.id === b.id)) {
    const id = neueId();                       // gelöschte Kennungen werden nie wieder benutzt
    w.bloecke.push({ ...b, id });
    if (alt.schub) alt = { ...alt, schub: { ...alt.schub, bloecke: alt.schub.bloecke.map(x => (x.id === b.id ? { ...x, id } : x)) } };
  }
  return alt;
}

// ── Plätze suchen ────────────────────────────────────────
const schneide = (frei, a, e) => frei.flatMap(([x, y]) => (e <= x || a >= y ? [[x, y]] : [[x, a], [e, y]].filter(([p, q]) => q - p >= 5)));
function fensterVon(x, auf, bett) {
  if (RE.frueh.test(x.titel)) return [auf, Math.max(auf + 180, x.a + 30)];
  if (RE.mittag.test(x.titel)) return [Math.min(x.a, 11 * 60 + 30), Math.max(x.e, 15 * 60 + 30)];
  if (RE.essen.test(x.titel)) return [Math.min(x.a, 17 * 60), Math.max(x.e, 21 * 60 + 30)];
  return [auf, bett];
}
function wichtig(x) {
  if (x.wunsch) return 95;                        // darum ging es gerade
  if (RE.frueh.test(x.titel)) return 90;
  if (istEssen(x)) return 88;
  if (istGym(x)) return 70;
  if (istLern(x)) return x.b?.klausur ? 66 : 60;
  if (istFrei(x)) return 20;
  return x.b ? 55 : 40;
}
const kleinste = x => { const d = x.e - x.a; return x.b && istLern(x) ? d : istEssen(x) ? Math.min(d, 20) : istGym(x) ? Math.min(d, 45) : istFrei(x) ? Math.min(d, 30) : Math.min(d, Math.max(20, auf5(d / 2))); };

/** Essen, Gym und Lernen werden ungern gekürzt */
const schade = x => (istEssen(x) || istGym(x) || istLern(x) ? 2.2 : 1.3);
/** Bester Platz: nah an der alten Zeit, lieber später als früher, möglichst in voller Länge. */
function platz(x, frei, [von, bis], ab = 0) {
  const d0 = x.e - x.a;
  let best = null;
  for (const [p, q] of frei) {
    const a0 = Math.max(p, von, ab), e0 = Math.min(q, bis);
    for (let d = d0; d >= kleinste(x) && d > 0; d = d > 30 ? Math.max(auf5(d - 15), Math.min(d - 5, kleinste(x))) : d - 5) {
      if (e0 - a0 < d) continue;
      const m = klemme(x.a, a0, e0 - d);
      for (const a of [m, Math.ceil(m / 15) * 15, Math.floor(m / 15) * 15]) {
        if (a < a0 || a > e0 - d) continue;
        const kosten = (a >= x.a ? a - x.a : (x.a - a) * 1.4) + (d0 - d) * schade(x) + (a % 15 && a !== x.a ? 6 : 0);
        if (!best || kosten < best.kosten) best = { a, e: a + d, kosten };
      }
      if (d <= kleinste(x)) break;
    }
  }
  return best;
}

// ── Einen Tag rechnen ────────────────────────────────────
const TEILE = { frueh: 8 * 60, mittag: 12 * 60 + 30, nach: 15 * 60, abend: 18 * 60 + 30 };

function rechne(t, w, befehle, hinweis) {
  const E = w.einstellungen, typ = tagesTyp(t, E.ferien).id, frei0 = befehle.some(b => b.art === 'schulfrei' || b.art === 'ruhetag') && typ === 'schultag';
  // Schule an einem freien Tag: dann gilt die Vorlage für Schultage
  const schule0 = typ !== 'schultag' && befehle.some(b => b.art === 'schule') && vorlageFuer(t, E, [], 'schultag').some(istSchule);
  // Schulfrei: die Vorlage für freie Tage, dazu festes Training vom Schultag
  const basis = frei0 ? (l => [...l, ...vorlageFuer(t, E).filter(v => istTeamSport(v) && !l.some(x => x.titel === v.titel))])(vorlageFuer(t, E, [], 'ferien')) : schule0 ? vorlageFuer(t, E, [], 'schultag') : vorlageFuer(t, E);
  // Hat Claude den Tag geschrieben (Plan-Wunsch), baut alles Weitere darauf auf
  const vonClaude = befehle.find(b => b.art === 'vorlage'), grund0 = vonClaude ? vorlageFuer(t, E, [{ id: t, vorlage: vonClaude.bloecke }]) : basis;
  const hatVorlage = grund0.length > 0, original = tagesEintraege(t, w, grund0, true, befehle.filter(b => b.art === 'termin').map(b => b.id));
  let L = original.map(x => ({ ...x, alt: [x.a, x.e] }));
  const weg = [], umzug = [], info = { gym: vonClaude?.ohneGym ? false : undefined, lernen: undefined, grund: '' };
  // Steht es nur noch in der Vergangenheit und ist nicht abgehakt, ist es gemeint: „Gym heute um 18 Uhr“, obwohl es um 9 im Plan stand
  const finde = (name, auchVorbei) => { const l = L.filter(x => !x.klausur && heisst(x, name)), da = l.filter(x => !x.vorbei); if (da.length || !auchVorbei) return da; const v = l.filter(x => !x.b?.erledigt && !x.b?.begonnen).slice(-1); v.forEach(x => { x.vorbei = false; }); return v; };
  const raus = (x, ziel) => { L = L.filter(y => y !== x); if (x.b && istLern(x)) umzug.push({ x, ziel }); else if (!x.frisch) weg.push(x); };
  const dazu = x => { const y = { alt: null, frisch: true, wunsch: true, ...x }; L.push(y); return y; };
  let auf = L.find(x => RE.auf.test(x.titel))?.a ?? null, bett = L.find(x => RE.schlafen.test(x.titel))?.a ?? null, jetzt = 0;
  const auf0 = auf ?? Math.min(8 * 60, ...L.map(x => x.a - (istSchule(x) ? 60 : 30))), bett0 = bett ?? klemme(Math.max(22 * 60 + 30, ...L.map(x => x.e)), 0, 1440);
  auf ??= auf0; bett ??= bett0;
  const schichtEnde = () => Math.max(0, ...L.filter(x => istSchule(x) || x.unterwegs).map(x => x.e));

  for (const b of befehle) {
    jetzt = t === w.heute ? b.jetzt ?? w.jetzt : 0;
    const wach = b.art === 'aufstehen' && t === w.heute;
    for (const x of L) { if (!wach) x.vorbei ||= t === w.heute && x.a < jetzt && !x.frisch; if (x.b?.erledigt || x.b?.begonnen) x.vorbei = true; }
    const name = b.name && finde(b.name, b.art === 'um' && b.um != null);
    if (b.name && ['weg', 'um'].includes(b.art) && !name.length && schrittNamen().includes(b.name.toLowerCase())) continue;     // ein Schritt aus einem Ablauf, siehe unten
    // Was gerade läuft, hört dann auf
    if (['unterwegs', 'ruhetag', 'frei'].includes(b.art) && t === w.heute && !b.von) for (const x of L) if (x.vorbei && !fest({ ...x, vorbei: false }) && x.e > jetzt && jetzt - x.a >= 10) x.e = Math.floor(jetzt / 5) * 5;
    if (b.art === 'aufstehen') {
      let um = b.um;
      const schule = L.filter(istSchule).sort((x, y) => x.a - y.a)[0];
      if (schule) { const spaetestens = schule.a - Math.min(30, Math.max(15, schule.a - auf0)); if (um > spaetestens) { um = Math.max(auf0, spaetestens); hinweis(`${schule.titel} geht um ${uhrText(schule.a)} los, später als ${uhrText(um)} geht nicht.`); } }
      const termin = L.filter(x => x.t && x.a < um).sort((x, y) => x.a - y.a)[0];
      if (termin) hinweis(`Da liegt schon „${termin.titel}“ um ${uhrText(termin.a)}.`);
      wecke(um);
    } else if (b.art === 'bett') {
      const um = b.um, kette = L.filter(y => RE.abend.test(y.titel) && !y.vorbei), ende = Math.min(um, 1440), plus = ende - bett;
      kette.forEach(y => { const l = y.e - y.a; y.a = Math.min(y.a + plus, 1440 - Math.min(l, 15)); y.e = Math.min(1440, y.a + l); y.anker = true; });
      if (um >= 1440) L = L.filter(y => !RE.schlafen.test(y.titel));
      else if (!kette.some(y => RE.schlafen.test(y.titel))) L.push({ titel: 'Schlafen', a: ende, e: Math.min(1440, ende + 30), alt: null, frisch: true, anker: true });
      const vorne = kette.filter(y => !RE.schlafen.test(y.titel)).map(y => y.a);
      if (um >= 1440) vorne.length = 0;
      bett = ende; info.bett = Math.min(ende, ...vorne);
      if (t === w.heute && um <= jetzt) hinweis(`${uhrText(um)} ist schon vorbei.`);
    } else if (b.art === 'gym') {
      const da = finde('gym', b.an && b.um != null);
      if (!b.an) { da.forEach(x => raus(x)); info.gym = false; if (!da.length && !b.still) hinweis(`${L.some(x => x.vorbei && istGym(x)) ? 'Gym war schon' : 'Gym steht ' + tagText(t, w.heute) + ' nicht im Plan'}.`); continue; }
      info.gym = true;
      const vor = original.find(istGym) ?? [t, ...[1, 2, 3, 4, 5, 6].map(n => plusTage(t, n))].flatMap(d => vorlageFuer(d, E)).find(istGym);
      const x = da[0] ?? dazu({ titel: vor?.titel ?? 'Gym', a: vor?.a ?? (L.some(istSchule) ? schichtEnde() + 45 : 16 * 60), e: vor?.e ?? (L.some(istSchule) ? schichtEnde() + 135 : 17 * 60 + 30) });
      if (!da.length && original.some(istGym)) { const i = weg.findIndex(istGym); if (i >= 0) { const [y] = weg.splice(i, 1); Object.assign(x, { b: y.b, alt: y.alt, frisch: false }); } }
      stelle(x, b);
    } else if (b.art === 'ruhetag') {
      for (const x of [...L]) if (!x.vorbei && !istRoutine(x) && !istFrei(x) && !x.t && !x.klausur) raus(x);
      const n = L.filter(x => x.t || x.klausur);
      if (n.length) hinweis(`Bleibt im Kalender: ${n.map(x => x.titel).join(', ')}. Sag ab, was nicht geht.`);
      Object.assign(info, { gym: false, lernen: false, grund: 'Ruhetag' });
    } else if (b.art === 'frei') {
      const von = b.von ?? 0, bis = b.bis ?? 1440, bleibt = x => (b.ausser ?? []).some(n => heisst(x, n));
      for (const x of [...L]) if (!x.vorbei && !istRoutine(x) && !istFrei(x) && !x.t && !x.klausur && !istSchule(x) && !istTeamSport(x) && x.e > von && x.a < bis && !bleibt(x)) raus(x);
      if (von <= 9 * 60 && bis >= 1380) { info.grund = b.unterwegs ? 'Unterwegs' : 'Frei'; info.lernen = (b.ausser ?? []).includes('lernen') ? undefined : false; if (!L.some(istGym)) info.gym = false; }
      const n = L.filter(x => !x.vorbei && (istSchule(x) || istTeamSport(x)) && x.a < bis && x.e > von && !bleibt(x));
      if (n.length) hinweis(`${[...new Set(n.map(x => x.titel))].join(', ')} bleibt. Sag dazu, wenn das auch ausfällt.`);
    } else if (b.art === 'schulfrei') {
      if (typ !== 'schultag') hinweis(`${tagText(t, w.heute).replace(/^./, c => c.toUpperCase())} ist sowieso keine Schule.`);
      else info.grund = 'Schulfrei';
      L.filter(istSchule).forEach(x => raus(x));
    } else if (b.art === 'schule') {
      const S = L.filter(x => RE.schule.test(x.titel) && !istLern(x)).sort((x, y) => x.a - y.a), davor = L.filter(x => RE.schulweg.test(x.titel) && S[0] && x.e <= S[0].a), danach = L.filter(x => RE.schulweg.test(x.titel) && S[0] && x.a >= S.at(-1).e);
      const von = b.von ?? S[0]?.a ?? 8 * 60, bis = b.bis ?? (b.dauer ? von + b.dauer : Math.max(S.at(-1)?.e ?? 13 * 60, von + 45));
      if (!S.length) { dazu({ titel: 'Schule', a: von, e: Math.max(bis, von + 45), festZeit: true }); if (auf + 45 > von) wecke(Math.max(240, von - 60)); }
      else {
        const dv = von - S[0].a, db = bis - S.at(-1).e;
        davor.forEach(x => { x.a += dv; x.e += dv; }); danach.forEach(x => { x.a += db; x.e += db; });
        S[0].a = von;
        for (const x of S.slice(1)) if (x.a >= bis) L = L.filter(y => y !== x);
        const letzte = S.filter(x => L.includes(x)).at(-1);
        letzte.e = Math.max(bis, letzte.a + 15);
      }
    } else if (b.art === 'unterwegs') {
      const bis = b.bis ?? (schichtEnde() || Math.max(jetzt, 13 * 60)) + b.plus, vor = b.von ?? (t === w.heute ? Math.max(jetzt, schichtEnde() <= bis ? schichtEnde() : 0, jetzt < auf + 60 ? Math.min(auf + 60, Math.max(auf + 30, bis - 60)) : 0) : schichtEnde() && schichtEnde() < bis ? schichtEnde() : Math.max(auf + 60, 9 * 60));
      let stuecke = bis - vor >= 10 ? [[auf5(vor), bis]] : [];
      for (const x of L.filter(fest)) if (!x.vorbei) stuecke = schneide(stuecke, x.a, x.e);
      stuecke.forEach(([a, e]) => dazu({ titel: 'Unterwegs', a, e, unterwegs: true, festZeit: true }));
      if (t === w.heute && bis <= jetzt) hinweis(`${uhrText(bis)} ist schon vorbei.`);
    } else if (b.art === 'lernen') {
      const da = finde('lernen');
      da.forEach(x => (b.auf && !x.b ? (L = L.filter(y => y !== x), weg.push({ ...x, ziel: b.auf })) : raus(x, b.auf)));
      info.lernen = false;
      if (!da.length) hinweis(`${tagText(t, w.heute).replace(/^./, c => c.toUpperCase())} steht kein Lernen mehr im Plan.`);
    } else if (b.art === 'alles') {
      for (const x of L) if (!fest(x) && !x.anker && !RE.abend.test(x.titel) && !(RE.auf.test(x.titel))) { x.a = Math.max(jetzt, auf, x.a + b.plus); x.e = x.a + (x.alt ? x.alt[1] - x.alt[0] : x.e - x.a); }
      info.schub = true;
    } else if (b.art === 'weg') {
      if (!name.length) hinweis(`„${b.name}“ steht ${tagText(t, w.heute)} nicht im Plan.`);
      name.forEach(x => raus(x));
    } else if (b.art === 'doch') {
      const alt = weg.findIndex(x => heisst(x, b.name));
      if (alt >= 0) { const [x] = weg.splice(alt, 1); L.push({ ...x, wunsch: true }); }
      else if (name.length) hinweis(`„${name[0].titel}“ steht schon um ${uhrText(name[0].a)}.`);
    } else if (b.art === 'laenge') {
      const x = name[0];
      if (x) { const d = Math.max(10, b.dauer ?? x.e - x.a + b.plus); x.e = Math.min(1440, x.a + d); x.wunsch = true; if (b.teil) stelle(x, b); }
      else if (b.anlegen) stelle(dazu({ titel: b.anlegen, a: 16 * 60, e: 16 * 60 + b.dauer, neu: b.id }), b);
      else hinweis(`„${b.name === 'gym' ? 'Gym' : b.name === 'lernen' ? 'Lernen' : b.name}“ steht ${tagText(t, w.heute)} nicht im Plan.`);
    } else if (b.art === 'um') {
      if (b.auf) { name.slice(0, 1).forEach(x => (x.b && istLern(x) ? raus(x, b.auf) : (L = L.filter(y => y !== x), weg.push({ ...x, ziel: b.auf })))); if (!name.length) hinweis(`„${b.name}“ steht ${tagText(t, w.heute)} nicht im Plan.`); continue; }
      const x = name[0] ?? (b.anlegen ? dazu({ titel: b.anlegen, a: b.um ?? 16 * 60, e: (b.um ?? 16 * 60) + (b.dauer ?? 45), neu: b.id }) : null);
      if (x) stelle(x, b); else hinweis(`„${b.name === 'gym' ? 'Gym' : b.name === 'lernen' ? 'Lernen' : b.name}“ steht ${tagText(t, w.heute)} nicht im Plan.`);
    } else if (b.art === 'platz') { const x = L.find(y => y.b?.id === b.id); if (x) { x.wunsch = true; stelle(x, b); } }
    else if (b.art === 'dazu') stelle(dazu({ titel: b.titel, a: b.um ?? b.bei ?? 16 * 60, e: (b.um ?? b.bei ?? 16 * 60) + b.dauer }), b);
    else if (b.art === 'neu') {
      const da = L.find(y => y.b?.id === b.id), um = b.um ?? (b.teil ? TEILE[b.teil] : Math.max(jetzt ? auf5(jetzt) : 0, 15 * 60));
      if (da) { da.wunsch = true; stelle(da, { ...b, dauer: null }); } else if (b.frisch) stelle(dazu({ titel: b.titel, a: um, e: um + b.dauer, neu: b.id }), b);
    } else if (b.art === 'ersetze') {
      const x = name[0];
      if (x) { L = L.filter(y => y !== x); weg.push(x); dazu({ titel: b.titel, a: x.a, e: x.e }); } else hinweis(`„${b.name}“ steht ${tagText(t, w.heute)} nicht im Plan.`);
    } else if (b.art === 'tausche') {
      const x = name[0], y = finde(b.mit)[0];
      if (x && y) { const [p, q] = x.a < y.a ? [x, y] : [y, x], a = p.a, ende = q.e, dp = p.e - p.a; Object.assign(q, { e: a + q.e - q.a, a, wunsch: true }); Object.assign(p, { a: ende - dp, e: ende, wunsch: true }); } else hinweis('Zum Tauschen müssen beide im Plan stehen.');
    } else if (b.art === 'termin') {
      const x = L.find(y => y.t?.id === b.id);
      if (!x) continue;
      const mit = b.frisch && L.find(y => y !== x && !y.b && (y.t || y.klausur || istSchule(y) || istTeamSport(y)) && y.a < x.e && y.e > x.a);
      if (mit) hinweis(`Zur selben Zeit ist „${mit.titel}“.`);
      if (b.anfahrt) {
        L.push({ titel: b.spiel ? 'Anfahrt & Aufwärmen' : 'Anfahrt', a: Math.max(0, x.a - b.anfahrt), e: x.a, alt: null, frisch: true, festZeit: true, von: b.id });
        const heim = b.spiel ? Math.max(30, b.anfahrt - 30) : b.anfahrt;
        if (x.e + heim <= 1440) L.push({ titel: 'Heimweg', a: x.e, e: x.e + heim, alt: null, frisch: true, festZeit: true, von: b.id });
      }
      const los = x.a - (b.anfahrt ?? 0), wach0 = L.find(y => RE.auf.test(y.titel) && !y.vorbei);
      const direkt = direktDavor({ ...x, termin: true, spiel: b.spiel }, E.ablaeufe);
      if (wach0 && los - direkt < wach0.e + 30 && !befehle.some(y => y.art === 'aufstehen')) { wecke(Math.max(240, los - Math.max(60, direkt + 45))); if (b.frisch) hinweis(`Aufstehen um ${uhrText(auf)}, damit du rechtzeitig loskommst.`); }
      if (b.spiel) { const g = finde('gym'); g.forEach(y => raus(y)); finde('lernen').filter(y => y.a < x.a).forEach(y => raus(y)); info.gym = false; info.spiel = x.a; if (g.length && b.frisch) hinweis('Am Spieltag kein Gym, die Kraft brauchst du fürs Spiel.'); }
    }
  }

  /** Alle Schritte aus Abläufen, die an diesem Tag vorkommen können */
  function schrittNamen() { return (E.ablaeufe ?? []).filter(belegt).flatMap(a => a.schritte.map(s => s.titel.toLowerCase())); }
  /** Aufstehen auf eine Uhrzeit legen. Was morgens gleich danach kommt, wandert mit. */
  function wecke(um) {
    const schule = L.filter(istSchule).sort((x, y) => x.a - y.a)[0];
    const x = L.find(y => RE.auf.test(y.titel)), d = x ? x.e - x.a : 30;
    const kette = L.filter(y => y !== x && !fest(y) && y.a >= auf && y.a < auf + 90 && (RE.frueh.test(y.titel) || y.a - (x?.e ?? auf) < 15)), plus = um - auf;
    if (um >= 11 * 60 + 30) for (const y of [...kette]) if (/frühstück/i.test(y.titel)) { raus(y); kette.splice(kette.indexOf(y), 1); }
    kette.forEach(y => { const l = y.e - y.a; y.a = Math.max(um, y.a + plus); y.e = y.a + l; });
    if (x) Object.assign(x, { a: um, e: um + d, anker: true }); else L.push({ titel: 'Aufstehen', a: um, e: Math.min(um + d, schule?.a ?? 1440), alt: null, frisch: true, anker: true });
    auf = um; info.auf = um;
  }
  function fest(x) { return x.vorbei || x.festZeit || x.klausur || x.t || istSchule(x) || istTeamSport(x) || (!istLern(x) && !istGym(x) && RE.fest.test(x.titel)); }
  /** Zeit, Dauer oder Bezug aus einem Befehl an einen Eintrag schreiben */
  function stelle(x, b) {
    const d = b.dauer ?? x.e - x.a;
    x.wunsch = true;
    if (b.um != null) { x.a = b.um; x.genau = true; } else if (b.teil) x.a = TEILE[b.teil]; else if (b.plus) x.a = klemme(x.a + b.plus, 0, 1435 - d);
    x.e = Math.min(1440, x.a + d);
    if (b.nach) x.nach = b.nach;
    if (b.vor) x.vor = b.vor;
  }

  // Abläufe: was vor und nach einem Spiel, Training oder Termin dazugehört. Steht fest, der Rest ordnet sich darum.
  if (E.ablaeufe?.some(belegt)) {
    const S = weicheAus(schritteFuer(alsListe(L), E.ablaeufe, befehle).heute, L.filter(fest), L.find(x => RE.auf.test(x.titel))?.e ?? 360, befehle), ohne = befehle.filter(b => b.art === 'weg').map(b => b.name.toLowerCase());
    const morgen = plusTage(t, 1), vor = schritteFuer(alsListe(eintraegeAm(morgen, { ...w, einstellungen: { ...E, ablaeufe: [] } })), E.ablaeufe, w.tage.find(d => d.id === morgen)?.befehle ?? []).vorabend.filter(x => !ohne.includes(x.titel.toLowerCase()));
    for (const x of [...S, ...legeVorabend(vor, [...alsListe(L.filter(y => fest(y) || y.genau || RE.abend.test(y.titel) || RE.essen.test(y.titel))), ...S])]) if (t !== w.heute || x.e > w.jetzt) L.push({ titel: x.titel, a: x.a, e: x.e, ab: x.ab, ...(x.von && { von: x.von }), alt: null, frisch: true, festZeit: true });
  }

  // Etwas mit fester Uhrzeit früh am Morgen („um 7 ins Gym“): dann früher aufstehen
  const weckt = L.find(y => RE.auf.test(y.titel) && !y.vorbei), frueh = L.filter(x => x.genau && !x.vorbei && x.a >= 240 && weckt && x.a < weckt.e && x.e > 300).sort((x, y) => x.a - y.a)[0];
  if (frueh && !befehle.some(b => b.art === 'aufstehen')) {
    const h = t === w.heute ? jetzt : 0, um = Math.max(240, Math.min(weckt.a, Math.max(h, frueh.a - 45)));
    if (um < frueh.a) { wecke(um); weckt.e = Math.min(weckt.e, frueh.a); hinweis(`Aufstehen um ${uhrText(um)}, damit „${frueh.titel}“ passt.`); } else L = L.filter(y => y !== weckt);
  }

  // Geht abends etwas länger, rutschen Abendroutine und Schlafen dahinter. Passt es nicht mehr vor Mitternacht, steht es einfach nicht da.
  const abends = L.filter(x => RE.abend.test(x.titel) && !x.vorbei).sort((x, y) => x.a - y.a);
  if (abends.length && !befehle.some(b => b.art === 'bett')) {
    const lang = abends.at(-1).e - abends[0].a, spaetBis = bis => Math.max(0, ...L.filter(x => !abends.includes(x) && (fest(x) || x.genau) && x.a < bis && x.e > abends[0].a && x.e > 1080).map(x => x.e));
    // Auch was erst nach dem Rutschen im Weg wäre, z. B. der Heimweg
    let spaet = spaetBis(abends.at(-1).e);
    for (let n = 0; n < 4 && spaet; n++) spaet = Math.max(spaet, spaetBis(spaet + lang));
    const plus = spaet - abends[0].a;
    if (plus > 0) for (const y of abends) { const l = y.e - y.a; y.a += plus; y.e = Math.min(1440, y.a + l); if (y.a > 1425) L = L.filter(z => z !== y); }
  }

  // Ordnen
  const start = Math.max(auf, t === w.heute ? auf5(jetzt) : 0), schluss = info.bett ?? Math.min(...L.filter(x => RE.abend.test(x.titel)).map(x => x.a), bett);
  let frei = [[start, Math.max(start, schluss)]];
  const liegt = [], lege = x => { liegt.push(x); frei = schneide(frei, x.a, x.e); };
  for (const x of L.filter(x => fest(x) || RE.auf.test(x.titel) || RE.abend.test(x.titel))) lege(x);
  // Exakt genannte Uhrzeiten zuerst, dann nach Wichtigkeit, zuletzt was sich auf anderes bezieht
  const rest = L.filter(x => !liegt.includes(x)).sort((x, y) => !!(x.nach || x.vor) - !!(y.nach || y.vor) || !!y.genau - !!x.genau || wichtig(y) - wichtig(x) || x.a - y.a);
  for (const x of rest) {
    const bezug = (x.nach || x.vor) && liegt.find(y => heisst(y, x.nach ?? x.vor));
    let ab = 0, F = x.wunsch ? [x.genau ? Math.min(x.a, start) : start, 1440] : fensterVon(x, auf, schluss);
    if (bezug && x.nach) { const d = x.e - x.a; ab = bezug.e; x.a = bezug.e; x.e = x.a + d; }
    if (bezug && x.vor) { const d = x.e - x.a; x.a = Math.max(start, bezug.a - d); x.e = x.a + d; F = [F[0], bezug.a]; }
    // Eigene Uhrzeit gilt auch vor dem Aufstehen oder nach der Abendroutine
    if (x.genau && !liegt.some(y => y.a < x.e && y.e > x.a && (fest(y) || y.genau || RE.auf.test(y.titel)))) { lege(x); continue; }
    if (x.genau) hinweis(`Um ${uhrText(x.a)} ist schon „${liegt.find(y => y.a < x.e && y.e > x.a).titel}“, deshalb der nächste freie Platz.`);
    // Bezieht sich etwas auf einen Eintrag, darf es Unwichtigeres dahinter verdrängen
    if (bezug || x.genau) for (const y of [...liegt]) if (!fest(y) && !y.wunsch && !RE.auf.test(y.titel) && !RE.abend.test(y.titel) && !istEssen(y) && y !== bezug && y.a < x.e && y.e > x.a) { liegt.splice(liegt.indexOf(y), 1); frei = freiNeu(); rest.push(y); }
    const p = platz(x, frei, F, ab) ?? (x.wunsch ? platz(x, frei, [start, 1440]) : null);
    if (p) { x.a = p.a; x.e = p.e; lege(x); } else { L = L.filter(y => y !== x); if (x.b && istLern(x)) umzug.push({ x }); else if (x.wunsch && x.frisch) { hinweis(`Für „${x.titel}“ ist ${tagText(t, w.heute)} kein Platz mehr.`); if (x.neu) info.ohne = [...(info.ohne ?? []), x.neu]; if (istGym(x)) info.gym = false; } else weg.push(x); }
  }
  function freiNeu() { let f = [[start, Math.max(start, schluss)]]; for (const y of liegt) f = schneide(f, y.a, y.e); return f; }
  L.sort((x, y) => x.a - y.a || x.e - y.e);
  if (!hatVorlage && !original.length && !L.length) hinweis(`Für ${tagText(t, w.heute)} steht noch nichts im Plan.`);
  return { L, weg, umzug, info, original };
}

// ── Befehle anwenden ─────────────────────────────────────
/** Umgangssprachliche Befehle in gespeicherte übersetzen: relative Zeiten fest machen, Umzüge auf beide Tage verteilen. */
function uebersetze(b, w, hinweis) {
  const E = eintraegeAm(b.tag, w), jetzt = b.tag === w.heute ? { jetzt: w.jetzt } : {}, fuer = (x, tag = b.tag) => [tag, { ...x, ...(tag === w.heute && { jetzt: w.jetzt }) }];
  const { tag, annahme, ...rest } = b, auf = E.find(x => RE.auf.test(x.titel))?.a ?? Math.min(8 * 60, ...E.map(x => x.a)), bett = E.find(x => RE.schlafen.test(x.titel))?.a ?? klemme(Math.max(22 * 60 + 30, ...E.map(x => x.e)), 0, 1439);
  switch (b.art) {
    // Schon wach und „noch eine Stunde schlafen“: ab jetzt gerechnet
    case 'aufstehen': return [fuer({ art: 'aufstehen', um: klemme(b.um ?? (tag === w.heute && b.plus > 0 && w.jetzt > auf + 15 ? auf5(w.jetzt) : auf) + b.plus, 240, 1200) })];
    case 'bett': return [fuer({ art: 'bett', um: klemme(b.um ?? bett + b.plus, 1080, 1680) })];
    case 'krank': return [fuer({ art: 'ruhetag' })];            // Der Grund ist privat und wird nicht gespeichert
    case 'weg-von-zuhause': return [fuer({ ...rest, art: 'unterwegs' })];
    case 'lernen': return [fuer({ art: 'lernen', ...(b.auf && { auf: b.auf }) })];
    case 'neu': { const id = neueId(); return [fuer({ ...rest, id, frisch: true })]; }
    case 'laenge': case 'um': {
      if (b.auf) {
        const x = E.find(y => heisst(y, b.name) && !y.klausur);
        if (!x) { hinweis(`„${b.name}“ steht ${tagText(tag, w.heute)} nicht im Plan.`); return []; }
        if (x.t) { w.termine = w.termine.map(y => (y.id === x.t.id ? { ...y, datum: b.auf, ...(b.um != null && { zeit: alsZeit(b.um), ende: alsZeit(Math.min(1439, b.um + x.e - x.a)) }) } : y)); const c = w.tage.find(d => d.id === tag)?.befehle?.find(c => c.id === x.t.id); return [fuer({ art: 'stand' }), fuer(c ? { ...c } : { art: 'termin', id: x.t.id }, b.auf)]; }
        if (x.b) { w.bloecke = w.bloecke.map(y => (y.id === x.b.id ? { ...y, datum: b.auf } : y)); return [fuer({ art: 'stand' }), fuer({ art: 'platz', id: x.b.id, ...(b.um != null && { um: b.um }) }, b.auf)]; }
        return [fuer({ art: 'um', name: b.name, auf: b.auf }), fuer({ art: 'dazu', titel: x.titel, dauer: x.e - x.a, ...(b.um != null ? { um: b.um } : { bei: x.a }) }, b.auf)];
      }
      const x = E.find(y => heisst(y, b.name) && y.t);
      if (x && b.art === 'um' && (b.um != null || b.plus)) { const a = b.um ?? x.a + b.plus, d = b.dauer ?? x.e - x.a; w.termine = w.termine.map(y => (y.id === x.t.id ? { ...y, zeit: alsZeit(a), ende: alsZeit(Math.min(1439, a + d)) } : y)); return [fuer({ art: 'termin', id: x.t.id, ...w.tage.find(d => d.id === tag)?.befehle?.find(c => c.id === x.t.id) })]; }
      if (b.art === 'um' && b.plus) { const y = E.find(z => heisst(z, b.name) && !z.b?.erledigt && !(tag === w.heute && z.e <= w.jetzt)); if (y) { const { plus, ...r } = rest; return [fuer({ ...r, um: klemme(y.a + plus, 0, 1425) })]; } }
      if (b.art === 'laenge' && b.plus) { const y = E.find(z => heisst(z, b.name)); if (y) { const { plus, ...r } = rest; return [fuer({ ...r, dauer: Math.max(10, y.e - y.a + plus) })]; } }
      return [fuer({ ...rest, ...(b.anlegen && { id: neueId(), frisch: true }) })];
    }
    case 'weg': {
      const T = w.termine.find(x => x.datum === tag && x.titel === b.name);
      if (T) { w.termine = w.termine.filter(x => x !== T); return [fuer({ art: 'ohne', id: T.id })]; }
      return [fuer(rest)];
    }
    case 'termin': {
      if (b.um == null) { w.termine = [...w.termine, { id: neueId(), titel: b.titel, datum: tag, zeit: '', ende: '', farbe: 'blau', wichtig: !!b.spiel, notiz: '' }]; hinweis(`„${b.titel}“ steht jetzt im Kalender. Sag noch die Uhrzeit, dann ordne ich den Tag drumherum.`); return b.spiel ? [fuer({ art: 'gym', an: false, still: true })] : []; }
      // Dasselbe Spiel mit neuer Uhrzeit ist kein zweites Spiel
      const da = w.termine.find(x => x.datum === tag && (x.titel.toLowerCase() === b.titel.toLowerCase() || (b.spiel && RE.sport.test(x.titel) && /spiel|turnier|match|wettkampf/i.test(x.titel)))), id = da?.id ?? neueId();
      const T = { ...(da ?? { farbe: b.spiel ? 'rot' : 'blau', wichtig: !!b.spiel, notiz: '' }), id, titel: da?.titel ?? b.titel, datum: tag, zeit: alsZeit(b.um), ende: alsZeit(Math.min(1439, b.um + b.dauer)) };
      w.termine = [...w.termine.filter(x => x.id !== id), T];
      return [fuer({ art: 'termin', id, ...(b.spiel && { spiel: true }), ...(b.anfahrt && { anfahrt: b.anfahrt }), ...(!da && { frisch: true }) })];
    }
    case 'gym': {
      const x = E.find(y => istGym(y) && !y.b?.erledigt);
      if (b.an && x && b.um == null && !b.dauer && !b.nach && !b.vor && !b.teil) { hinweis(`Gym steht ${tagText(tag, w.heute)} schon um ${uhrText(x.a)}.`); return [fuer({ art: 'stand' })]; }
      return [fuer(rest)];
    }
    case 'zurueck': return [[tag, null]];
    default: return [fuer({ ...rest, ...jetzt })];
  }
}

const alsVorlage = x => ({ start: alsZeit(x.a), ende: alsZeit(x.e), titel: x.titel, ...(x.von && { von: x.von }) });
const lageVon = b => ({ datum: b.datum, start: b.start, ende: b.ende });
const gleicheLage = (a, b) => a.datum === b.datum && a.start === b.start && a.ende === b.ende;

/** Tag aus seinen Befehlen rechnen und in die Arbeitskopie w schreiben. */
function baue(t, w, befehle, hinweis) {
  const alt = urspruenglich(t, w);
  w.tage = w.tage.filter(x => x.id !== t);
  if (!befehle.length) {
    // Der Tag war geschoben: auch das zurück, samt dem, was dafür auf morgen kam
    if (alt?.schub) { w.bloecke = w.bloecke.filter(b => !alt.schub.neu.includes(b.id) || b.erledigt); w.tage.push({ id: t, ...alt.schub }); urspruenglich(t, w); w.tage.pop(); }
    return;
  }
  const vorher = new Map(w.bloecke.map(b => [b.id, b])), { L, weg, umzug, info, original } = rechne(t, w, befehle, hinweis);
  const eintrag = { id: t, befehle: befehle.filter(b => b.art !== 'stand' && b.art !== 'ohne').map(({ frisch, still, ...b }) => b), vorlage: L.filter(x => !x.b && !x.t && !x.klausur && !x.neu && !x.ab).map(alsVorlage), bloecke: [], weg: [],
    ...(info.gym != null && { gym: info.gym }), ...(info.lernen === false && { lernen: false }), ...(info.grund && { grund: info.grund }), ...(alt?.schub && { schub: alt.schub }) };
  for (const x of L) {
    if (x.neu && !x.b) w.bloecke.push({ id: x.neu, datum: t, start: alsZeit(x.a), ende: alsZeit(x.e), titel: x.titel, farbe: istLern(x) ? 'tuerkis' : 'blau', schritte: [], notiz: '', erledigt: null });
    else if (x.b) { const neu = { ...vorher.get(x.b.id), datum: t, start: alsZeit(x.a), ende: alsZeit(x.e) }; w.bloecke = w.bloecke.map(b => (b.id === neu.id ? neu : b)); }
  }
  for (const x of weg) if (x.b) { w.bloecke = w.bloecke.filter(b => b.id !== x.b.id); eintrag.weg.push(vorher.get(x.b.id)); }
  w.tage.push(eintrag);
  // Lernblöcke suchen sich einen anderen Tag. Finden sie keinen, gehen ihre Minuten zurück in den Lern-Pool.
  if (umzug.length) {
    const ids = new Set(umzug.map(u => u.x.b.id)), B = brett({ ...w, bloecke: w.bloecke.filter(b => !ids.has(b.id)) });
    for (const { x, ziel } of umzug) {
      const b = vorher.get(x.b.id), k = w.klausuren.find(k => k.id === b.klausur), ende = k ? plusTage(k.datum, -1) : plusTage(t, 14), p = { block: b, minuten: laenge(b), titel: b.titel };
      const tage = [...(ziel ? [ziel] : []), ...Array.from({ length: 14 }, (_, i) => plusTage(t, i + 1))].filter(d => d <= ende && d >= w.heute);
      const g = tage.map(d => B.lege(p, d)).find(Boolean) ?? null;
      w.bloecke = w.bloecke.filter(y => y.id !== b.id);
      if (g) w.bloecke.push({ ...b, datum: g.datum, start: g.start, ende: g.ende }); else { eintrag.weg.push(b); if (!b.pool) hinweis(`Für „${b.titel}“ finde ich keinen anderen Tag.`); }
      weg.push({ ...x, ...(g && { ziel: g.datum }) });
    }
  }
  for (const b of w.bloecke) { const v = vorher.get(b.id); if (v && !gleicheLage(v, b)) eintrag.bloecke.push({ id: b.id, vor: lageVon(v), nach: lageVon(b) }); }
  w.schau.set(t, { L, weg, original });
}

// ── Tag schieben („Verschlafen“, siehe schieben.js) ──────
// Feste Dinge, Essen und Schlaf bleiben. Alles andere rutscht der Reihe nach ab `um` nach hinten, Lücken werden dabei kleiner.
// Passt nicht alles in den Tag, bleibt das Wichtigste. Der Rest kommt morgen in freie Zeit, bei seiner alten Uhrzeit.
const RE2 = { ausdauer: /\b(?:laufen|joggen|rad(?:fahren|tour)?|ausdauer|intervall\w*|cardio|schwimmen|workout|sport)\b/i, projekt: /\b(?:cod\w*|projekt\w*|programmier\w*|bast\w*|bauen|app|video\w*|zeichnen|malen)\b/i };
export const schiebName = x => x.b?.id ?? `${x.titel}@${x.a}`;
/** Klausur bald > Hausaufgabe fällig > Gym und Ausdauer > Lernen ohne Eile > Gewohnheiten > Übriges > Projekte > Freizeit */
export function rang(x, s, t = s.heute) {
  if (istLern(x)) {
    const k = s.klausuren.find(k => k.id === x.b?.klausur), n = k ? tageBis(k.datum, t) : 99;
    const bis = s.hausaufgaben?.find(h => h.id === x.b?.hausaufgabe)?.bis || s.aufgaben.find(a => a.id === x.b?.pool)?.bis, m = bis ? tageBis(bis, t) : 99;
    return Math.max(n <= 3 ? 100 : n <= 7 ? 95 : n <= 14 ? 80 : 62, m <= 1 ? 92 : m <= 3 ? 84 : 62);
  }
  if (istGym(x) || RE2.ausdauer.test(x.titel)) return 70;
  if ((s.gewohnheiten ?? []).some(g => g.name && x.titel.toLowerCase().includes(String(g.name).toLowerCase())) || /\büben\b/i.test(x.titel)) return 50;
  return RE2.projekt.test(x.titel) ? 30 : istFrei(x) ? 20 : 40;
}
const dauerVon = x => x.e - x.a;
const packe = (items, frei) => { const aus = []; for (const x of items) { const l = frei.find(([p, q]) => q - p >= dauerVon(x)); if (!l) return null; aus.push([x, l[0]]); frei = schneide(frei, l[0], l[0] + dauerVon(x)); } return aus; };
/** Passen alle hintereinander, ohne dass einer den anderen überholt? */
const inFolge = (items, frei, ab) => { for (const x of items) { const l = frei.find(([p, q]) => q - Math.max(p, ab) >= dauerVon(x)); if (!l) return false; ab = Math.max(l[0], ab) + dauerVon(x); } return true; };
const packeIrgendwie = (items, frei) => packe(items, frei) ?? packe([...items].sort((x, y) => dauerVon(y) - dauerVon(x)), frei);

/** Was heute wo liegt, wenn der Tag bei `um` weitergeht. behalte/morgen = Namen (schiebName), die Ruben selbst eingeteilt hat. zeiten = { Name: Wunschzeit } */
function schiebePlan(t, w, { jetzt, um, plus = 0, verschlafen = false, behalte = [], morgen = [], zeiten = {} }) {
  const T = auf5(jetzt), E = eintraegeAm(t, w).filter(x => !x.ab || x.von).map(x => ({ ...x, alt: [x.a, x.e], name: schiebName(x) }));
  const abends = E.filter(x => RE.abend.test(x.titel) && x.e > jetzt), schluss = Math.min(1440, abends.length ? Math.min(...abends.map(x => x.a)) : Math.max(22 * 60 + 30, ...E.map(x => x.e)));
  const fest = x => x.t || x.klausur || x.von || x.b?.fest || istSchule(x) || istTeamSport(x) || RE.abend.test(x.titel) || /^unterwegs$/i.test(x.titel) || (!istLern(x) && !istGym(x) && RE.fest.test(x.titel));
  const offen = E.filter(x => !fest(x) && !x.b?.erledigt && !x.b?.begonnen && (x.e > jetzt || verschlafen || (x.b && istLern(x))));
  const laeuft = offen.filter(x => x.a <= jetzt && x.e > jetzt), kommt = offen.filter(x => x.a > jetzt), erster = (verschlafen ? offen : laeuft.length ? laeuft : kommt)[0];
  const start = Math.max(T, um ?? (plus && erster ? erster.a + plus : !erster || verschlafen || laeuft.length ? T : erster.a + 30)), schub = erster ? start - erster.a : 0;
  let frei = schluss > start ? [[start, schluss]] : [];
  for (const x of E) if (fest(x) && x.e > start) frei = schneide(frei, x.a, x.e);
  const liegt = E.filter(x => !offen.includes(x)), raus = [], entfaellt = [], lege = (x, a, e = a + dauerVon(x)) => { liegt.push({ ...x, a, e }); frei = schneide(frei, a, e); };
  // Morgens der Reihe nach: Aufstehen, Duschen, Frühstück. Wer erst mittags aufsteht, isst gleich Mittag.
  const frueh = offen.filter(x => RE.auf.test(x.titel) || RE.frueh.test(x.titel)), flex = offen.filter(x => !frueh.includes(x) && !istEssen(x)), mahl = offen.filter(x => !frueh.includes(x) && istEssen(x));
  let ab = start;
  for (const x of frueh) {
    const p = /frühstück/i.test(x.titel) && start >= 11 * 60 + 30 && mahl.some(y => RE.mittag.test(y.titel)) ? null : frei.find(([p, q]) => q > ab && q - Math.max(p, ab) >= Math.min(15, dauerVon(x)));
    if (!p || Math.max(p[0], ab) - ab > 90) { entfaellt.push(x); continue; }
    const a = Math.max(p[0], ab), e = Math.min(p[1], a + dauerVon(x));
    lege(x, a, e); ab = e;
  }
  for (const x of mahl) {
    const d = dauerVon(x), ziel = !RE.mittag.test(x.titel) ? x.a : entfaellt.some(y => /frühstück/i.test(y.titel)) ? ab : Math.max(x.a, Math.min(x.a + Math.max(0, schub), 15 * 60 + 30 - d)), p = platz({ ...x, a: Math.max(ab, ziel), e: Math.max(ab, ziel) + d }, frei, [ab, schluss]);
    if (p) lege(x, p.a, p.e); else entfaellt.push(x);
  }
  // Selbst Hingezogenes liegt dort, wo Ruben es haben will
  const gelegt = new Set();
  for (const x of flex) if (zeiten[x.name] != null && !morgen.includes(x.name)) {
    const z = zeiten[x.name], d = dauerVon(x), p = frei.filter(([p, q]) => q - p >= d).map(([p, q]) => klemme(z, p, q - d)).sort((p, q) => Math.abs(p - z) - Math.abs(q - z))[0];
    if (p != null) { lege(x, p); gelegt.add(x.name); }
  }
  // Wichtigstes zuerst auswählen, solange alles zusammen passt
  const wert = x => { const i = behalte.indexOf(x.name); return i >= 0 ? 1000 + i : rang(x, w, t); }, zeit = (x, y) => x.a - y.a;
  let bleibt = [];
  for (const x of flex.filter(x => !morgen.includes(x.name) && !gelegt.has(x.name)).sort((x, y) => wert(y) - wert(x) || dauerVon(x) - dauerVon(y) || x.a - y.a)) { const l = [...bleibt, x].sort(zeit); if (packeIrgendwie(l, frei)) bleibt = l; }
  raus.push(...flex.filter(x => !bleibt.includes(x) && !gelegt.has(x.name)));
  // Dann jeden so nah wie möglich an seine geschobene Zeit, aber nur, wenn der Rest danach noch passt. Die Reihenfolge bleibt, sonst springt es beim Ziehen.
  const ziel = x => (!verschlafen && x.e <= jetzt ? start : Math.max(start, x.a + schub));
  bleibt.sort((x, y) => ziel(x) - ziel(y) || x.a - y.a);
  const reihe = (items, F) => {                // { Eintrag → Anfang } der Reihe nach, oder null
    const aus = [];
    let ab = start;
    for (const [i, x] of items.entries()) {
      const d = dauerVon(x), z = ziel(x), orte = F.filter(([p, q]) => q - d >= Math.max(p, ab)).flatMap(([p, q]) => { const p0 = Math.max(p, ab), l = []; for (let a = q - d; a >= p0; a -= 5) l.push(a); l.push(p0, klemme(z, p0, q - d)); return l; }).sort((p, q) => Math.abs(p - z) - Math.abs(q - z));
      const rest = items.slice(i + 1), a = orte.find(a => inFolge(rest, F, a + d));
      if (a == null) return null;
      aus.push([x, a]); ab = a + d;
    }
    return aus;
  };
  let folge = reihe(bleibt, frei);
  // Passt es nur, wenn einer aus der Reihe tanzt: den unwichtigsten nehmen
  if (!folge) for (const y of [...bleibt].sort((p, q) => wert(p) - wert(q))) {
    const d = dauerVon(y), rest = bleibt.filter(x => x !== y);
    for (const [p, q] of frei.filter(([p, q]) => q - p >= d).sort((p, q) => Math.abs(p[0] - ziel(y)) - Math.abs(q[0] - ziel(y)))) { const l = reihe(rest, schneide(frei, p, p + d)); if (l) { folge = [[y, p], ...l]; break; } }
    if (folge) break;
  }
  if (folge) { folge.forEach(([x, a]) => lege(x, a)); bleibt = []; }
  while (bleibt.length) {
    const x = bleibt.shift(), d = dauerVon(x), z = ziel(x), vorher = Math.max(0, ...liegt.filter(y => !gelegt.has(y.name) && flex.some(f => f.name === y.name)).map(y => y.e));
    const plaetze = frei.filter(([p, q]) => q - p >= d).flatMap(([p, q]) => [klemme(z, p, q - d), p, q - d]).map(a => ({ a, k: (a >= z ? a - z : (z - a) * 1.4) + (a < vorher ? 45 : 0) })).sort((p, q) => p.k - q.k);
    const p = plaetze.find(p => packeIrgendwie(bleibt, schneide(frei, p.a, p.a + d)));
    if (p) { lege(x, p.a); continue; }
    for (const [y, a] of packeIrgendwie([x, ...bleibt], frei) ?? []) lege(y, a);
    break;
  }
  return { E, liegt: liegt.sort((x, y) => x.a - y.a || x.e - y.e), raus, entfaellt, start, schub, frueheste: T, schluss, erster, beweglich: new Set(flex.map(x => x.name)) };
}

/** Tag schieben und in die Arbeitskopie schreiben. Gibt die anderen Tage zurück, auf denen jetzt etwas liegt. */
function schiebeTag(t, w, b, hinweis) {
  const P = schiebePlan(t, w, b), alt = w.tage.find(x => x.id === t), vorher = new Map(w.bloecke.map(x => [x.id, x])), ziele = new Set(), weg = [], neu = [], fort = [];
  const lege = (x, d, start, ende) => { ziele.add(d); if (x.b) w.bloecke = w.bloecke.map(y => (y.id === x.b.id ? { ...y, datum: d, start, ende, von: t } : y)); else { const id = neueId(); neu.push(id); w.bloecke.push({ id, datum: d, start, ende, titel: x.titel, farbe: 'blau', schritte: x.schritte ?? [], notiz: '', erledigt: null, von: t }); } };
  for (const x of P.liegt) if (x.b) w.bloecke = w.bloecke.map(y => (y.id === x.b.id ? { ...y, start: alsZeit(x.a), ende: alsZeit(x.e) } : y));
  w.tage = w.tage.filter(x => x.id !== t);
  const gymWeg = P.raus.some(istGym);
  const eintrag = { id: t, befehle: [], vorlage: P.liegt.filter(x => !x.b && !x.t && !x.klausur && !x.ab).map(alsVorlage), bloecke: [], weg: [], ...(gymWeg ? { gym: false } : alt?.gym != null && { gym: alt.gym }), ...(alt?.lernen === false && { lernen: false }), ...(alt?.grund && { grund: alt.grund }) };
  w.tage.push(eintrag);
  const ids = new Set(P.raus.filter(x => x.b).map(x => x.b.id));
  for (const x of P.raus.sort((x, y) => istLern(y) - istLern(x) || rang(y, w, t) - rang(x, w, t))) {
    let ziel = null;
    if (x.b && istLern(x)) {
      const k = w.klausuren.find(k => k.id === x.b.klausur), h = w.hausaufgaben?.find(h => h.id === x.b.hausaufgabe), ende = [k && plusTage(k.datum, -1), h?.bis && plusTage(h.bis, -1), plusTage(t, 14)].filter(Boolean).sort()[0];
      const B = brett({ ...w, bloecke: w.bloecke.filter(y => !ids.has(y.id)) }), p = { block: x.b, minuten: laenge(x.b), titel: x.titel };
      const g = Array.from({ length: 14 }, (_, i) => plusTage(t, i + 1)).filter(d => d <= ende).map(d => B.lege(p, d)).find(Boolean);
      if (g) { lege(x, g.datum, g.start, g.ende); ziel = { ziel: g.datum, um: g.start }; }
    } else for (let n = 1; n <= (x.b ? 7 : 3) && !ziel; n++) {
      const d = plusTage(t, n), D = eintraegeAm(d, { ...w, bloecke: w.bloecke.filter(y => !ids.has(y.id)) });
      if (!x.b && D.some(y => (istGym(x) ? istGym(y) : y.titel.toLowerCase() === x.titel.toLowerCase()))) { ziel = { ziel: d, schon: true }; break; }
      if (istGym(x) && (w.tage.find(y => y.id === d)?.gym === false || D.some(y => istGym(y) || /\b(?:spiel|turnier|match|wettkampf)\b/i.test(y.titel)))) continue;
      const auf = D.filter(y => RE.auf.test(y.titel) || RE.frueh.test(y.titel)).map(y => y.e), von = Math.max(480, ...auf), bis = Math.min(1380, ...D.filter(y => RE.abend.test(y.titel) && y.a > 1000).map(y => y.a), D.some(y => RE.abend.test(y.titel)) ? 1380 : 1320);
      let f = bis > von ? [[von, bis]] : [];
      for (const y of D) f = schneide(f, y.a, y.e);
      const p = platz(x, f, [von, bis]);
      if (p) { lege(x, d, alsZeit(p.a), alsZeit(p.e)); ziel = { ziel: d, um: alsZeit(p.a) }; }
    }
    if (x.b) ids.delete(x.b.id);
    if (!ziel && x.b) { fort.push(vorher.get(x.b.id)); w.bloecke = w.bloecke.filter(y => y.id !== x.b.id); if (!x.b.pool) hinweis(`Für „${x.titel}“ finde ich keinen anderen Tag.`); }
    weg.push({ ...x, ...ziel });
  }
  // Für „Wieder wie immer“: was vor dem ersten Schieben war
  const a = alt?.schub, wo = new Map((a?.bloecke ?? []).map(x => [x.id, x]));
  for (const x of alt?.bloecke ?? []) wo.set(x.id, { id: x.id, vor: wo.get(x.id)?.vor ?? x.vor, nach: x.nach });
  for (const x of w.bloecke) { const v = vorher.get(x.id); if (v && !gleicheLage(v, x)) wo.set(x.id, { id: x.id, vor: wo.get(x.id)?.vor ?? lageVon(v), nach: lageVon(x) }); }
  eintrag.schub = { bloecke: [...wo.values()], neu: [...(a?.neu ?? []), ...neu], weg: [...(a?.weg ?? []), ...(alt?.weg ?? []), ...fort] };
  weg.push(...P.entfaellt);
  if (P.raus.length || P.liegt.length) w.schau.set(t, { L: P.liegt, weg, original: P.E });
  w.schub = { ...P, weg };
  return [...ziele];
}

export function plane(s, befehle) {
  const w = { ...s, bloecke: [...s.bloecke], termine: [...s.termine], tage: (s.tage ?? []).filter(d => d.befehle?.length || Array.isArray(d.vorlage)), schau: new Map() }, hinweise = [], hinweis = h => { if (!hinweise.includes(h)) hinweise.push(h); };
  const tage = new Set();
  for (const b of befehle) {
    if (b.tag < s.heute) { hinweis('Vergangene Tage ändere ich nicht.'); continue; }
    for (const [t, c] of uebersetze(b, w, hinweis)) {
      tage.add(t);
      if (c?.art === 'schieb') { schiebeTag(t, w, { jetzt: s.jetzt, ...c }, hinweis).forEach(d => tage.add(d)); continue; }
      const d0 = w.tage.find(x => x.id === t), da = d0?.befehle?.length ? d0.befehle : Array.isArray(d0?.vorlage) ? [{ art: 'vorlage', bloecke: d0.vorlage, ...(d0.gym === false && { ohneGym: true }) }] : [];
      if (!c) { if (!w.tage.some(x => x.id === t)) hinweis(`${tagText(t, s.heute).replace(/^./, x => x.toUpperCase())} ist schon wie immer.`); baue(t, w, [], hinweis); continue; }
      const alt = [...(ersetzt[c.art] ?? []), ...(c.art === 'gym' ? ['ohne-gym'] : [])];
      const bleibt = da.filter(x => !alt.includes(x.art) && !(c.id && x.id === c.id) && !(['um', 'laenge', 'weg', 'doch'].includes(c.art) && ['um', 'weg', 'doch', 'laenge'].includes(x.art) && x.name === c.name && !(c.art === 'laenge' && x.art === 'um') && !(c.art === 'um' && x.art === 'laenge')));
      baue(t, w, [...bleibt, c], hinweis);
    }
  }
  // Unterschied zum jetzigen Stand
  const m = l => new Map(l.map(x => [x.id, x])), gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b), roh = ({ geaendert, ...x }) => x;
  const [vb, nb, vt, nt, vd, nd] = [s.bloecke, w.bloecke, s.termine, w.termine, (s.tage ?? []).filter(d => d.befehle?.length || Array.isArray(d.vorlage)), w.tage].map(m);
  const neu = (v, n) => [...n.values()].filter(x => !v.has(x.id) || !gleich(roh(v.get(x.id)), roh(x))), fehlt = (v, n) => [...v.keys()].filter(id => !n.has(id));
  const aenderung = { bloecke: neu(vb, nb), bloeckeWeg: fehlt(vb, nb), termine: neu(vt, nt), termineWeg: fehlt(vt, nt), tage: neu(vd, nd), tageWeg: fehlt(vd, nd) };
  // Umgezogene Lernblöcke: auch der Zieltag gehört in die Vorschau
  if (s.einstellungen?.ablaeufe?.some(belegt)) for (const t of [...tage]) { const v = plusTage(t, -1); if (v >= s.heute && !tage.has(v) && vorschau(v, s, w).anders) tage.add(v); }     // „am Abend davor“
  const alle = [...tage].sort(), schau = alle.map(t => vorschau(t, s, w));
  return { tage: schau, hinweise, aenderung, ...(w.schub && { schub: w.schub }), leer: !Object.values(aenderung).some(l => l.length) || schau.every(x => !x.anders) && !aenderung.termine.length && !aenderung.termineWeg.length };
}

/** Vorher und nachher nebeneinander, so wie es jetzt im Plan steht (nicht gegen den ursprünglichen Tag). */
function vorschau(t, s, w) {
  const V = eintraegeAm(t, s), N = eintraegeAm(t, w), offen = [...V];
  const nimm = x => { const l = offen.map((y, i) => ({ y, i })).filter(({ y }) => (x.b && y.b ? x.b.id === y.b.id : x.t && y.t ? x.t.id === y.t.id : y.titel === x.titel)).sort((p, q) => Math.abs(p.y.a - x.a) - Math.abs(q.y.a - x.a))[0]; return l ? offen.splice(l.i, 1)[0] : null; };
  const nachher = N.map(x => {
    const v = nimm(x), d = x.e - x.a, d0 = v && v.e - v.a;
    return { titel: x.titel, a: x.a, e: x.e, farbe: x.b?.farbe || (istLern(x) ? 'tuerkis' : x.t?.farbe) || '', art: !v ? 'neu' : d < d0 ? 'kuerzer' : d > d0 ? 'laenger' : v.a !== x.a ? 'verschoben' : 'gleich', ...(v && (v.a !== x.a || v.e !== x.e) && { altA: v.a, altE: v.e }), fest: !!(x.t || x.klausur || x.ab || (x.von && !x.b) || istSchule(x) || istTeamSport(x)), ...(x.b?.von && !v && { von: x.b.von }) };
  });
  // Schlafen nach Mitternacht steht nicht mehr im Tag, „fällt weg“ wäre aber Unsinn
  const weg = offen.filter(x => !RE.schlafen.test(x.titel)).map(x => ({ titel: x.titel, a: x.a, e: x.e, ...(x.b && (n => n && { ziel: n.datum, um: n.start })(w.bloecke.find(b => b.id === x.b.id && b.datum !== t))), ...(!x.b && (z => z && { ziel: z.ziel, ...(z.um && { um: z.um }), ...(z.schon && { schon: true }) })(w.schau.get(t)?.weg.find(y => y.ziel && y.titel === x.titel))) }));
  return { tag: t, vorher: V, nachher, weg, anders: weg.length > 0 || nachher.some(x => x.art !== 'gleich') };
}

/** Termine, die im Kalender gelöscht oder verschoben wurden: Anfahrt und Heimweg dazu stimmen dann nicht mehr. → aenderung oder null */
export function pruefe(s) {
  const befehle = (s.tage ?? []).filter(d => d.id >= s.heute && (d.befehle ?? []).some(b => b.art === 'termin' && (T => !T || T.datum !== d.id || (b.anfahrt && !(d.vorlage ?? []).some(v => v.von === b.id && v.ende === T.zeit)))(s.termine.find(x => x.id === b.id))));
  if (!befehle.length) return null;
  const w = { ...s, bloecke: [...s.bloecke], termine: [...s.termine], tage: [...s.tage], schau: new Map() };
  for (const d of befehle) baue(d.id, w, d.befehle.filter(b => b.art !== 'termin' || w.termine.some(x => x.id === b.id && x.datum === d.id)), () => {});
  const alt = new Map(s.bloecke.map(b => [b.id, b])), da = new Set(w.bloecke.map(b => b.id)), ids = new Set(befehle.map(d => d.id));
  return { bloecke: w.bloecke.filter(b => !alt.has(b.id) || !gleicheLage(alt.get(b.id), b)), bloeckeWeg: s.bloecke.filter(b => !da.has(b.id)).map(b => b.id), termine: [], termineWeg: [], tage: w.tage.filter(d => ids.has(d.id)), tageWeg: [...ids].filter(id => !w.tage.some(d => d.id === id)) };
}
