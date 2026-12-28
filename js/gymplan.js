// Der Trainingsplan aus der Gym-App (zentrale/gym-daten/plan.json, stand.json, ziele.json). Nur gelesen, reine Funktionen.
// Auf welchen Tag eine Einheit fällt, rechnet die Gym-App selbst. Hier steht dieselbe Rechnung (gym/js/planer.js), damit beide denselben Tag zeigen.
// Dazu kommt, was nur das Dashboard kann: eine Uhrzeit rund um Schule, Termine, Hockey, Lernen und Essen.
import { plusTage, wochentage, montag, istTag, datumVon, inMinuten, TAGE } from './zeit.js';

// Übungen aus gym/daten/uebungen.json, nur was für Tag und Dauer zählt: Gruppe, z = auf Zeit, Pause, Wiederholungen von–bis, h = hart, e = einseitig
const GRUPPEN = ['Aufwärmen', 'Ausdauer', 'Beine', 'Drücken', 'Explosiv', 'Rumpf', 'Ziehen'];
const UEBUNGEN = Object.fromEntries(`bankdruecken:3,w,150,6,8 kh_bankdruecken:3,w,120,8,10 schraegbankdruecken:3,w,120,8,10 liegestuetze:3,w,90,10,15 dips:3,w,120,6,10 schulterdruecken:3,w,120,8,10 seitheben:3,w,60,12,15 kabelfliegende:3,w,60,12,15 trizepsdruecken:3,w,60,10,12 trizeps_ueberkopf:3,w,60,10,12 klimmzuege:6,w,150,5,8 latzug:6,w,120,8,12 rudern:6,w,120,8,10 kabelrudern:6,w,90,10,12 kh_rudern:6,w,75,8,12,e face_pulls:6,w,60,12,15 reverse_fly:6,w,60,12,15 bizepscurls:6,w,60,10,12 hammercurls:6,w,60,10,12 sz_curls:6,w,75,8,12 kniebeugen:2,w,180,6,8 frontkniebeugen:2,w,180,6,8 goblet_squat:2,w,90,10,12 kreuzheben:2,w,180,5,5 rum_kreuzheben:2,w,120,8,10 beinpresse:2,w,120,8,12 beinstrecker:2,w,75,10,15 beinbeuger:2,w,75,10,12 ausfallschritte:2,w,90,8,10,e bulgarisch:2,w,90,8,10,e hip_thrust:2,w,120,8,12 wadenheben:2,w,60,12,15 nordic_curls:2,w,120,4,6 box_jumps:4,w,120,4,5 sprung_kniebeugen:4,w,120,5,6 kettlebell_swing:4,w,90,12,15 medball_rotation:4,w,75,6,8,e seitspruenge:4,w,90,6,8 plank:5,z,60,30,60 seitstuetz:5,z,45,20,40,e pallof_press:5,w,60,10,12,e beinheben:5,w,75,8,12 dead_bug:5,w,45,8,10,e russian_twist:5,w,60,16,20 holzhacker:5,w,60,10,12,e hampelmann:0,z,0,45,60 armkreisen:0,z,0,30,40 band_auseinander:0,w,0,15,15 katze_kuh:0,w,0,8,8 weltbeste_dehnung:0,w,0,4,5,e beinpendel:0,w,0,12,12,e glute_bridge:0,w,0,12,12 laufen:1,z,0,1200,2400 rad:1,z,0,1200,2400 intervalle_4x4:1,z,180,240,240,h intervalle_15_15:1,z,150,360,360,h sprints:1,z,180,180,180,h`.split(/\s+/).map(z => { const [id, r] = z.split(':'), [g, art, pause, von, bis, ...x] = r.split(','); return [id, { gruppe: GRUPPEN[g], zeit: art === 'z', pause: +pause, wdh: [+von, +bis], hart: x.includes('h'), einseitig: x.includes('e') }]; }));
const uebung = id => UEBUNGEN[id] ?? { gruppe: 'Drücken', zeit: false, pause: 90, wdh: [8, 12] };
const istLauf = x => uebung(x.uebung).gruppe === 'Ausdauer';
export const istAusdauer = e => { const l = (e?.uebungen ?? []).filter(x => uebung(x.uebung).gruppe !== 'Aufwärmen'); return l.length > 0 && l.every(istLauf); };
const istHart = e => (e?.uebungen ?? []).some(x => uebung(x.uebung).hart);

/** Dauer in Minuten mit Aufwärmen, wie in der Gym-App (gym/js/logik.js). leicht = Woche mit einem Satz weniger */
export function dauer(uebungen, leicht = false) {
  let s = 6 * 60;
  for (const x of uebungen ?? []) {
    const u = uebung(x.uebung), z = Array.isArray(x.wdh) ? x.wdh : u.wdh, saetze = Math.max(1, (x.saetze || 3) - (leicht ? 1 : 0)), pause = x.pause ?? u.pause;
    if (u.gruppe === 'Ausdauer') { s += saetze * (z[0] + z[1]) / 2 + (saetze - 1) * pause; continue; }
    s += saetze * ((u.zeit ? z[1] : z[1] * 3.2 + 8) * (u.einseitig ? 1.8 : 1) + (x.super ? pause * .55 : pause)) + 70;
  }
  return Math.round(s / 60 / 5) * 5;
}

// ── Wochenplan: dieselbe Rechnung wie in der Gym-App ──────
const SPIEL = /\b(punkt|heim|auswärts|freundschafts|pokal|hockey|fu(ß|ss)ball|basketball|handball|volleyball|tennis)?-?spiel(tag)?\b|\bturnier\b|\bmatch\b|\bwettkampf\b/i, KEIN = /spiele?abend|videospiel|schauspiel|brettspiel|kartenspiel|hörspiel|spielplatz/i;
const SPORT = /hockey|fu(ß|ss)ball|basketball|handball|volleyball|leichtathletik|schwimmtraining|tennis/i;
const HOCKEYART = t => /hockey/i.exec(t) ? 'Hockey' : /basketball/i.test(t) ? 'Basketball' : /fu(ß|ss)ball/i.test(t) ? 'Fußball' : /handball/i.test(t) ? 'Handball' : /volleyball/i.test(t) ? 'Volleyball' : /tennis/i.test(t) ? 'Tennis' : null;
const min = (a, e, sonst) => { const x = inMinuten(a), y = inMinuten(e); return x != null && y > x ? y - x : sonst; };

/** Vorlage im Dashboard: Ferien, Wochenende oder Schultag (gleiche Regeln wie dort). */
function vorlage(t, e) {
  const v = e?.vorlagen ?? {}, frei = (e?.ferien ?? []).some(x => istTag(x.von) && istTag(x.bis) && t >= x.von && t <= x.bis), we = [0, 6].includes(datumVon(t).getDay());
  const id = frei ? 'ferien' : we ? 'wochenende' : 'schultag', bl = v[id]?.bloecke ?? (id === 'wochenende' ? v.ferien?.bloecke : null) ?? [];
  const wt = TAGE[datumVon(t).getDay()];
  return bl.filter(b => b?.titel && (!Array.isArray(b.tage) || !b.tage.length || b.tage.includes(wt)));
}

/**
 * Sport an einem Tag: [{ art, titel, spiel, zeit, min, quelle, id }]. Aus dem Dashboard (Vorlage, Tagesplan, Termine) und den eigenen Spielen.
 * dash = { plan, termine, einstellungen }
 */
export function sportAm(t, { spiele = [], dash = {} } = {}) {
  const l = [];
  const dazu = (titel, zeit, ende, quelle, id) => {
    if (typeof titel !== 'string' || KEIN.test(titel)) return;
    const spiel = SPIEL.test(titel);
    if (!spiel && !SPORT.test(titel)) return;
    const art = HOCKEYART(titel) ?? 'Spiel';
    if (l.some(x => x.spiel === spiel && (x.art === art || x.zeit === zeit))) return;
    l.push({ art, titel, spiel, zeit: zeit || '', min: min(zeit, ende, spiel ? 90 : 90), quelle, id });
  };
  for (const s of spiele) if (s.datum === t) l.push({ art: s.art || 'Spiel', titel: s.titel || (s.art ? `${s.art}-Spiel` : 'Spiel'), spiel: s.spiel !== false, zeit: s.zeit || '', min: s.min || 90, quelle: 'app', id: s.id });
  for (const s of dash.termine?.termine ?? []) if (s.datum === t) dazu(s.titel, s.zeit, s.ende, 'termin', s.id);
  for (const s of dash.plan?.bloecke ?? []) if (s.datum === t) dazu(s.titel, s.start, s.ende, 'plan', s.id);
  for (const s of vorlage(t, dash.einstellungen)) dazu(s.titel, s.start, s.ende, 'vorlage');
  // Spiel und Training derselben Sportart am selben Tag: Das Spiel steht für beides, wenn es zur gleichen Zeit ist
  return l.sort((a, b) => a.zeit.localeCompare(b.zeit));
}

/** Anteil schwerer Beinarbeit einer Einheit (0…1). */
function beinAnteil(e) {
  let b = 0, g = 0;
  for (const x of e?.uebungen ?? []) { const u = uebung(x.uebung); if (['Aufwärmen', 'Ausdauer'].includes(u.gruppe)) continue; g += x.saetze; if (['Beine', 'Explosiv'].includes(u.gruppe) && u.id !== 'wadenheben') b += x.saetze; }
  return g ? b / g : 0;
}
const istBeine = e => beinAnteil(e) >= .34;

function* auswahl(l, k, ab = 0, hier = []) { if (hier.length === k) { yield hier; return; } for (let i = ab; i < l.length; i++) yield* auswahl(l, k, i + 1, [...hier, l[i]]); }
function* folgen(l) { if (l.length < 2) { yield l; return; } for (let i = 0; i < l.length; i++) for (const r of folgen([...l.slice(0, i), ...l.slice(i + 1)])) yield [l[i], ...r]; }

/**
 * Wie viele Ausdauer-Einheiten in eine Woche passen. Hockey ist selbst schon viel Laufen: Je mehr davon, desto weniger extra.
 * fest: eigene Einstellung (0–3), wichtig: steht Ausdauer in den Prioritäten?
 */
function ausdauerSoll({ sportTage = 0, fest = null, wichtig = true, viel = false }) {
  if (fest != null) return Math.max(0, Math.min(3, fest));
  return Math.max(0, (sportTage >= 3 ? 1 : 2) - (wichtig ? 0 : 1) - (viel ? 1 : 0));
}

/** Bewertet eine Verteilung. Höher ist besser. info[i] = Sport an Wochentag i (mit Nachbartagen). */
function punkte(belegt, info, reihenfolge) {
  let p = 0, amStueck = 0, laengste = 0, nr = 0, vorher = null, trainingstage = 0;
  for (let i = 0; i < 7; i++) {
    const a = belegt[i], x = info[i];
    if (a || x.heute) { laengste = Math.max(laengste, ++amStueck); trainingstage++; } else amStueck = 0;
    if (!a) { vorher = null; continue; }
    if (a.lauf) {
      if (x.heute) p -= x.heuteSpiel ? 70 : 40;
      if (a.hart) { if (x.morgenSpiel) p -= 40; else if (x.morgen) p -= 6; if (x.gestern) p -= x.gesternSpiel ? 7 : 4; if (vorher?.beine) p -= 4; } else if (x.gesternSpiel) p += 2;
      if (vorher?.lauf) p -= 10;
    } else {
      if (a.beine && x.morgen) p -= x.morgenSpiel ? 140 : 100;
      if (x.heute) p -= a.beine ? 60 : x.heuteSpiel ? 60 : 30;
      if (a.beine && x.gestern) p -= x.gesternSpiel ? 14 : 7;
      if (a.beine && x.inZweiSpiel) p -= 9;
      if (!a.beine && x.morgenSpiel) p -= 11;
      if (a.beine && vorher?.hart) p -= 9;     // Sprünge brauchen frische Beine
      const soll = reihenfolge.indexOf(a.id);
      if (soll >= 0) { p -= Math.abs(soll - nr) * 1.5; nr++; }
    }
    if (vorher) p -= 6;
    p -= i * .35;
    vorher = a;
  }
  if (laengste >= 7) p -= 20;
  if (laengste >= 5) p -= 6;
  if (trainingstage >= 7) p -= 60;     // ein Tag in der Woche bleibt ganz frei
  return p;
}

/** Kurze Ausdauer hinter einer Krafteinheit, wenn für einen eigenen Tag kein Platz ist. Erst Kraft, dann Laufen. */
const anhang = lauf => (istHart(lauf) ? { id: 'intervalle_15_15', uebung: 'intervalle_15_15', saetze: 2, wdh: [360, 360], pause: 120 } : { id: 'rad', uebung: 'rad', saetze: 1, wdh: [900, 1200], pause: 0 });

export function wochenplan({ tag, heute, einheiten, tage = [], getan = [], sport, proWoche, letzte, ausdauer = {} }) {
  const w = wochentage(tag), inWoche = getan.filter(e => e.datum >= w[0] && e.datum <= w[6]), fest = new Map(tage.filter(x => x.einheit).map(x => [x.id, x.einheit]));
  const nach = id => einheiten.find(e => e.id === id), kraft = einheiten.filter(e => !istAusdauer(e)), lauf = einheiten.filter(istAusdauer).sort((a, b) => istHart(b) - istHart(a));
  const n = kraft.length ? Math.min(proWoche ?? kraft.length, 6) : 0;
  // Reihenfolge: nach der zuletzt gemachten Einheit geht es weiter
  const zuletzt = letzte ?? [...getan].filter(e => kraft.some(k => k.id === e.einheit) && e.datum < w[0]).sort((a, b) => a.datum.localeCompare(b.datum)).at(-1)?.einheit;
  const start = (kraft.findIndex(e => e.id === zuletzt) + 1) % Math.max(1, kraft.length), offen = Array.from({ length: n }, (_, i) => kraft[(start + i) % kraft.length]);
  const spTage = w.map(t => sport(t)), soll = lauf.length ? ausdauerSoll({ sportTage: spTage.filter(l => l.length).length, ...ausdauer }) : 0, laeufe = Array.from({ length: soll }, (_, i) => lauf[i % lauf.length]);
  const nimm = id => { const l = lauf.some(e => e.id === id) ? laeufe : offen, i = l.findIndex(e => e.id === id); if (i >= 0) l.splice(i, 1); else l.pop(); };
  for (const e of inWoche) {
    if (nach(e.einheit)) nimm(e.einheit);
  }
  const belegt = new Map();
  for (const t of w) { const f = fest.get(t); if (f && f !== 'frei' && nach(f) && t >= heute && !inWoche.some(e => e.datum === t)) { belegt.set(t, nach(f)); nimm(f); } }
  const erledigtAm = new Map(inWoche.map(e => [e.datum, nach(e.einheit) ?? { id: '?', uebungen: (e.uebungen ?? []).map(x => ({ uebung: x.uebung, saetze: x.saetze.length })) }]));
  const frei = w.map((t, i) => i).filter(i => { const t = w[i]; return t >= heute && !belegt.has(t) && !erledigtAm.has(t) && !fest.has(t) && !spTage[i].length; });
  const art = e => ({ id: e.id, lauf: istAusdauer(e), hart: istAusdauer(e) && istHart(e), beine: istBeine(e) }), spiel = l => l.some(s => s.spiel), vor = sport(plusTage(w[0], -1)), nach1 = sport(plusTage(w[6], 1)), nach2 = sport(plusTage(w[6], 2)), bei = i => (i < 0 ? vor : i > 7 ? nach2 : i > 6 ? nach1 : spTage[i]);
  const info = w.map((_, i) => ({ heute: bei(i).length > 0, heuteSpiel: spiel(bei(i)), morgen: bei(i + 1).length > 0, morgenSpiel: spiel(bei(i + 1)), gestern: bei(i - 1).length > 0, gesternSpiel: spiel(bei(i - 1)), inZweiSpiel: spiel(bei(i + 2)) }));
  const steht = w.map(t => { const e = erledigtAm.get(t) ?? belegt.get(t); return e ? art(e) : null; }), alle = [...offen, ...laeufe], arten = new Map(alle.map(e => [e, art(e)])), folge = offen.map(e => e.id);
  // Was wegfällt, kostet: Kraft viel (Beine und Sprünge am meisten), Ausdauer wenig, weil sie hinten an eine Krafteinheit passt
  const fehlt = l => alle.reduce((s, e, i) => s + (l.includes(i) ? 0 : i < offen.length ? 30 + offen.length - i + (arten.get(e).beine ? 8 : 0) : arten.get(e).hart ? 18 : 14), 0);
  let beste = null;
  for (let k = Math.min(alle.length, frei.length); k >= 0; k--) for (const wahl of auswahl([...alle.keys()], k)) {
    const abzug = fehlt(wahl);
    for (const f of folgen(wahl)) for (const d of auswahl(frei, k)) {
      if (d.some((t, i) => arten.get(alle[f[i]]).beine && info[t].morgen)) continue;
      const b = [...steht]; d.forEach((t, i) => { b[t] = arten.get(alle[f[i]]); });
      const p = punkte(b, info, folge) - abzug;
      if (!beste || p > beste.p + 1e-9) beste = { p, d, f };
    }
  }
  beste?.d.forEach((t, i) => belegt.set(w[t], alle[beste.f[i]]));
  const drin = new Set(beste?.f), rest = alle.filter((_, i) => !drin.has(i)), ueber = [];
  for (const e of rest) {
    if (!istAusdauer(e)) { ueber.push(e); continue; }
    // Bester Platz hinten an einer Krafteinheit: Oberkörper, nicht vor einem Spiel, möglichst nicht vor Hockey oder schweren Beinen
    const platz = w.map((t, i) => i).filter(i => { const x = belegt.get(w[i]); return x && w[i] >= heute && !istAusdauer(x) && !istBeine(x) && !x.dazu && !info[i].morgenSpiel && !fest.has(w[i]); })
      .sort((a, b) => (info[a].morgen * 2 + (belegt.has(w[a + 1]) && istBeine(belegt.get(w[a + 1])) ? 1 : 0)) - (info[b].morgen * 2 + (belegt.has(w[b + 1]) && istBeine(belegt.get(w[b + 1])) ? 1 : 0)) || a - b)[0];
    const x = platz != null && belegt.get(w[platz]), y = anhang(e);
    if (x && !x.uebungen.some(z => z.uebung === y.uebung)) belegt.set(w[platz], { ...x, uebungen: [...x.uebungen, y], dazu: e.id });
  }
  const plan = w.map((t, i) => ({ datum: t, sport: spTage[i], einheit: belegt.get(t) ?? null, erledigt: inWoche.filter(e => e.datum === t), fest: fest.has(t), frei: fest.get(t) === 'frei', vorbei: t < heute }));
  plan.ausgelassen = ueber;
  return plan;
}

// ── Was das Dashboard daraus macht ───────────────────────
export const WEG = 15;   // Minuten je Richtung, bis Ruben es in den Einstellungen ändert
const text = x => String(x ?? '').trim();
/** Echter Plan? Der Beispielplan der Gym-App zählt nicht. */
export const hatPlan = g => !!g?.plan && Array.isArray(g.plan.einheiten) && g.plan.einheiten.some(e => e?.id && e.name && Array.isArray(e.uebungen)) && !g.plan.beispiel;

/**
 * Fragt für einen Tag nach der Einheit. g = { plan, stand, ziele }, dash = { plan, termine, einstellungen }.
 * Rückgabe: f(tag) → { datum, einheit, name, minuten, lauf } | null. Rechnet jede Woche nur einmal.
 */
export function trainingstage(g, dash, heute) {
  if (!hatPlan(g)) return () => null;
  const einheiten = g.plan.einheiten.filter(e => e?.id && e.name && Array.isArray(e.uebungen)), R = g.plan.regeln ?? {}, wochen = new Map();
  const nachName = n => einheiten.find(e => text(e.name).toLowerCase() === text(n).toLowerCase())?.id;
  const getan = (Array.isArray(g.stand?.letzteEinheiten) ? g.stand.letzteEinheiten : []).filter(x => istTag(x?.datum)).map(x => ({ datum: x.datum, einheit: x.einheit ?? nachName(x.name) ?? '?', uebungen: [] }));
  // „Nicht ins Gym“ aus beiden Apps, das Neuere gilt
  const tage = new Map((g.plan.tage ?? []).filter(x => istTag(x?.id)).map(x => [x.id, x]));
  for (const d of dash.plan?.tage ?? []) { const w = gymTag(d, tage.get(d.id), (g.plan.geloescht ?? []).find(x => x.id === d.id && x.liste === 'tage'), einheiten); if (w) tage.set(d.id, { id: d.id, einheit: w === 'offen' ? '' : w }); }
  const sport = t => sportAm(t, { spiele: g.plan.spiele ?? [], dash });
  const wichtig = !g.ziele?.prioritaeten?.length || g.ziele.prioritaeten.some(p => /ausdauer|kondition|lauf/i.test(p?.name ?? ''));
  const woche = t => {
    const m = montag(t);
    if (!wochen.has(m)) {
      wochen.set(m, null);
      const letzte = m > montag(heute) ? woche(plusTage(m, -7))?.filter(x => x.einheit && !istAusdauer(x.einheit)).at(-1)?.einheit.id : undefined;
      wochen.set(m, wochenplan({ tag: t, heute, einheiten, tage: [...tage.values()], getan, sport, proWoche: R.proWoche, letzte, ausdauer: { fest: R.ausdauer ?? null, wichtig } }));
    }
    return wochen.get(m);
  };
  const frage = t => {
    const x = t < heute ? null : woche(t).find(x => x.datum === t), e = x?.einheit;
    if (!e || x.erledigt.length) return null;
    return { datum: t, einheit: e.id, name: text(e.name), minuten: dauer(e.uebungen, (g.plan.entlastungen ?? []).some(x => x.id === montag(t))), lauf: istAusdauer(e) };
  };
  frage.frei = t => tage.get(t)?.einheit === 'frei';
  return frage;
}

/** Was gilt an einem Tag, wenn beide Apps etwas sagen? 'frei', Kennung der Einheit, 'offen' (Gym-App rechnet selbst) oder null (nichts zu tun) */
export function gymTag(d, gym, weg, einheiten = []) {
  const wann = x => Date.parse(x?.geaendert) || 0;
  if (typeof d.gym !== 'boolean' || (d.gym && !Array.isArray(d.vorlage))) return gym?.einheit === 'frei' && gym.von === 'dashboard' ? 'offen' : null;       // hier zurückgenommen
  if (Math.max(wann(gym), wann(weg)) > wann(d)) return null;                                                         // in der Gym-App danach geändert
  if (!d.gym) return 'frei';
  const eigene = (d.vorlage ?? []).map(b => /^(?:gym|laufen): (.+)$/i.exec(b?.titel ?? '')?.[1]).find(Boolean), e = eigene && einheiten.find(e => text(e.name).toLowerCase() === eigene.toLowerCase());
  return e ? e.id : gym?.einheit === 'frei' ? 'offen' : null;
}

/**
 * Was in gym-daten/plan.json anzupassen ist, damit „nicht ins Gym“ in beiden Apps gleich gilt. Gibt den neuen Plan zurück oder null.
 * Angefasst werden nur einzelne Tage, nie Einheiten oder Ziele.
 */
export function abgleich(plan, dashTage, heute, jetzt = new Date().toISOString()) {
  const p = plan ?? { einheiten: [], tage: [], spiele: [], entlastungen: [], regeln: {} };
  let tage = [...(p.tage ?? [])], weg = [...(p.geloescht ?? [])], anders = false;
  for (const d of dashTage) {
    if (!istTag(d.id) || d.id < heute) continue;
    const da = tage.find(x => x.id === d.id), v = weg.find(x => x.id === d.id && x.liste === 'tage'), soll = gymTag(d, da, v, p.einheiten);
    if (!soll) continue;
    if (soll === 'offen') { if (!da) continue; tage = tage.filter(x => x !== da); weg = [...weg.filter(x => x !== v), { id: d.id, liste: 'tage', geaendert: jetzt }]; anders = true; continue; }
    if (da?.einheit === soll) continue;
    tage = [...tage.filter(x => x !== da), { ...da, id: d.id, einheit: soll, von: 'dashboard', geaendert: jetzt }]; weg = weg.filter(x => x !== v); anders = true;
  }
  return anders ? { ...p, tage, ...((weg.length || p.geloescht) && { geloescht: weg }) } : null;
}

const GYM = /\b(?:gym|fitness\w*|krafttraining|kraftraum)\b|^laufen: /i, ESSEN = /mittagessen|^mittag|abendessen|abendbrot|\bessen\b|snack/i, FRUEH = /frühstück|morgenroutine|aufstehen/i, NACHT = /abendroutine|bettfertig|schlaf|zähne|ins bett/i;
export const istGymTitel = t => GYM.test(t);
/**
 * Beste Uhrzeit für ein Training: { a, e } in Minuten oder null. belegt = [{ titel, a, e }], wunsch = Uhrzeit, zu der sonst Gym war.
 * Weg hin und zurück ist dabei. Nicht gleich nach dem Essen, nicht kurz vor dem Schlafen.
 */
export function uhrzeit(minuten, belegt, { weg = WEG, wunsch = 16 * 60, von = 9 * 60, bis = 21 * 60 } = {}) {
  const d = Math.ceil((minuten + 2 * weg) / 5) * 5, L = belegt.filter(x => x.e > x.a), nacht = Math.min(...L.filter(x => NACHT.test(x.titel) && x.a >= 15 * 60).map(x => x.a), 24 * 60);
  // Erst mit viel Abstand, dann etwas knapper. Überlappt wird nie.
  for (const [satt, ruhe, spaet] of [[75, 75, bis], [45, 45, bis + 30], [30, 15, bis + 75]]) {
    let beste = null;
    for (let a = von; a + d <= Math.min(spaet, nacht - ruhe); a += 15) {
      if (L.some(x => a < x.e && a + d > x.a)) continue;
      // Das Training beginnt erst nach dem Hinweg
      if (L.some(x => ESSEN.test(x.titel) && x.e <= a + weg && a + weg - x.e < satt) || L.some(x => FRUEH.test(x.titel) && x.e <= a + weg && a + weg - x.e < 45)) continue;
      const p = Math.abs(a - wunsch) + (a < 11 * 60 ? 45 : 0);
      if (!beste || p < beste.p) beste = { a, e: a + d, p };
    }
    if (beste) return { a: beste.a, e: beste.e };
  }
  return null;
}

/**
 * Feste Zeiten eines Tages mit dem Training aus der Gym-App statt der groben Gym-Zeiten aus der Vorlage.
 * eigen = Eintrag aus plan.json `tage`: Ruben hat den Tag per Sprache geändert, dann bleibt die Uhrzeit, wie er sie gesagt hat.
 */
export function mitTraining(t, basis, { tagFrage, bloecke = [], termine = [], weg = WEG, eigen = null }) {
  const x = tagFrage(t), ohne = basis.filter(v => !GYM.test(v.titel)), alt = basis.find(v => GYM.test(v.titel)), name = x && `${x.lauf ? 'Laufen' : 'Gym'}: ${x.name}`;
  if (!x && eigen?.gym === true && alt && !tagFrage.frei?.(t)) return basis;     // Ruben will ausdrücklich hin, auch ohne geplante Einheit
  if (!x || bloecke.some(b => b.datum === t && GYM.test(b.titel ?? ''))) return ohne;
  if (eigen && alt) return basis.map(v => (v === alt ? { ...v, titel: name, training: x } : v)).filter(v => v.training || !GYM.test(v.titel));
  if (eigen?.gym === false) return ohne;
  const eigene = [...bloecke.filter(b => b.datum === t).map(b => ({ titel: b.titel ?? '', a: inMinuten(b.start), e: inMinuten(b.ende) })), ...termine.filter(y => y.datum === t && inMinuten(y.zeit) != null).map(y => { const a = inMinuten(y.zeit); return { titel: y.titel ?? '', a, e: Math.max(a + 15, inMinuten(y.ende) ?? a + 60) }; })].filter(y => y.a != null && y.e != null);
  const z = uhrzeit(x.minuten, [...ohne, ...eigene], { weg: x.lauf ? 0 : weg, ...(alt && { wunsch: alt.a }) });
  if (!z) return ohne;
  return [...ohne, { titel: name, a: z.a, e: z.e, training: x }].sort((p, q) => p.a - q.a);
}
