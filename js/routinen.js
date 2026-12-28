// Schritte mit genauen Uhrzeiten: „Morgenroutine“ ab 8:00 mit 3 und 2 Minuten wird zu 8:00 und 8:03. Rechnet nur, ohne Oberfläche.
// Schritte stehen am eigenen Block (plan.json) oder an der Tagesvorlage (einstellungen.json): schritte: [{ titel, minuten, hinweis? }]
// Haken an Schritten der Vorlage liegen in plan.json am Tag: tage: [{ id: '2027-03-10', haken: { morgenroutine: { 'handgriff eins': Zeitpunkt } } }]
import { tag } from './zeit.js';

const klein = s => String(s ?? '').trim().toLowerCase();
/** Zeitpunkt → Minuten an Tag t, sonst null */
export const minutenAm = (zeitpunkt, t) => { const d = new Date(zeitpunkt); return zeitpunkt && !Number.isNaN(+d) && tag(d) === t ? d.getHours() * 60 + d.getMinutes() : null; };

/**
 * Wann welcher Schritt dran ist. S = [{ titel, minuten, fertig, um }] (um = Minuten, wann abgehakt), a–e = der ganze Eintrag.
 * → { genau, schritte: [{ …, nr, a, e }] }. Ohne Minutenangaben ist `genau` falsch und es gibt keine Uhrzeiten.
 * Ein Haken setzt den nächsten Schritt auf diesen Moment: früher fertig zieht den Rest nach vorne. Wer nichts abhakt, wird von der Uhr weitergeschoben.
 */
export function zeiten(S, a, e) {
  const n = S.map(s => (Number(s.minuten) > 0 ? Number(s.minuten) : null)), da = n.filter(x => x != null);
  if (!da.length) return { genau: false, schritte: S.map((s, i) => ({ ...s, nr: i + 1 })) };
  const platz = e - a, ohne = n.length - da.length, summe = da.reduce((x, y) => x + y, 0), anteil = ohne ? Math.max(2, Math.floor((platz - summe) / ohne)) : 0;
  let dauer = n.map(x => x ?? anteil);
  const alles = dauer.reduce((x, y) => x + y, 0);
  if (alles > platz) {                 // der Block ist kürzer als seine Schritte: alle rücken gleichmäßig zusammen
    let bis = 0, von = 0;
    dauer = dauer.map(d => { bis += d; const ende = Math.max(von + 1, Math.round(bis * platz / alles)), l = ende - von; von = ende; return l; });
  }
  let t = S[0].fertig && S[0].um != null && S[0].um < a ? S[0].um : a;
  return { genau: true, schritte: S.map((s, i) => {
    const von = t, plan = t + dauer[i];
    t = s.fertig && s.um != null ? Math.max(t, Math.min(s.um, e)) : plan;
    return { ...s, nr: i + 1, a: von, e: t };
  }) };
}
/** Schritt, der gerade dran ist: { jetzt, dann, offen, genau }. offen = so viele fehlen noch. */
export function dran({ genau, schritte }, min) {
  const L = schritte.filter(s => !s.fertig), jetzt = genau ? L.find(s => s.a <= min && s.e > min) ?? null : L[0] ?? null;
  return { genau, jetzt, dann: jetzt ? L[L.indexOf(jetzt) + 1] ?? null : genau ? L.find(s => s.a > min) ?? null : null, offen: L.length, erster: L[0] ?? null };
}

const passt = l => (Array.isArray(l) ? l.filter(s => s && typeof s === 'object' && s.titel) : []);
/** Schritte eines Eintrags aus den Vorlagen: gleicher Name, erst in der Vorlage des Tages, dann in den anderen. Sonst zählt das erste Wort („Morgenroutine + Beispiel“). */
export function schritteAusVorlage(titel, vorlagen, id = '') {
  const alle = [vorlagen?.[id], ...Object.values(vorlagen ?? {})].flatMap(v => (Array.isArray(v?.bloecke) ? v.bloecke : [])).filter(b => passt(b?.schritte).length), w = klein(titel), erstes = w.split(/[\s+&/,]+/)[0];
  const b = alle.find(b => klein(b.titel) === w) ?? (/routine|bettfertig|aufstehen/.test(erstes) ? alle.find(b => klein(b.titel).split(/[\s+&/,]+/)[0] === erstes) : null);
  return b ? passt(b.schritte) : [];
}

/** Schritte der Vorlage mit den Haken von Tag t */
export function mitHaken(schritte, titel, t, tage) {
  const H = tage?.find(d => d.id === t)?.haken?.[klein(titel)] ?? {};
  return schritte.map(s => { const z = H[klein(s.titel)]; return { titel: s.titel, minuten: s.minuten, hinweis: s.hinweis ?? '', ...(z && { fertig: true, um: minutenAm(z, t) }) }; });
}
/** Haken umlegen → neuer Wert für `haken` am Tag. bis = auch alles davor abhaken (Kachel „Nächster Schritt“) */
export function hakeUm(haken, titel, schritte, i, jetzt = new Date().toISOString(), bis = false) {
  const alt = haken?.[klein(titel)] ?? {}, neu = { ...alt }, k = klein(schritte[i].titel);
  if (bis) schritte.slice(0, i + 1).forEach(s => { neu[klein(s.titel)] ??= jetzt; }); else if (neu[k]) delete neu[k]; else neu[k] = jetzt;
  return { ...haken, [klein(titel)]: neu };
}
/** Schritte eines eigenen Blocks im selben Format */
export const vomBlock = (b, info) => (Array.isArray(b?.schritte) ? b.schritte : []).filter(s => s && typeof s === 'object').map(s => ({ ...info(s), ...((s.erledigt || b.erledigt) && { fertig: true, um: minutenAm(s.um, b.datum) }) }));
/** Beginnt durch frühes Abhaken schon vor der geplanten Zeit */
export const beginn = (Z, a) => (Z?.genau && Z.schritte.length ? Math.min(a, Z.schritte[0].a) : a);
