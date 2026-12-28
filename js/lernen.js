// Rechnen rund ums Lernen: Lernblöcke einer Klausur, Lernstand, Schritte mit Thema und Aufgabe. Ohne Oberfläche.
import { inMinuten, tag, jetztMinuten } from './zeit.js';
import { klemme, zahl, sichererLink } from './hilfe.js';

export const ARTEN = { klausur: 'Klausur', test: 'Test' };
export const istLernen = b => b?.art === 'lernen';

/** Schritte aus dem Tagesplan ({ titel, hinweis }) und aus dem Lernplan ({ thema, aufgabe }) sehen danach gleich aus. */
export const schrittInfo = s => ({
  titel: s.titel || s.aufgabe || s.thema || 'Schritt',
  hinweis: s.hinweis || (s.thema && s.thema !== (s.titel || s.aufgabe) && (s.titel || s.aufgabe) ? s.thema : ''),
  minuten: zahl(s.minuten),
});
export const schritteVon = b => (Array.isArray(b?.schritte) ? b.schritte : []).filter(s => s && typeof s === 'object');

export const lernBloecke = (bloecke, id) => bloecke.filter(b => istLernen(b) && b.klausur === id)
  .sort((a, b) => `${a.datum} ${a.start}`.localeCompare(`${b.datum} ${b.start}`));
export const laenge = b => Math.max(0, (inMinuten(b.ende) ?? 0) - (inMinuten(b.start) ?? 0));
export const verpasst = (b, heute = tag(), min = jetztMinuten()) => !b.erledigt && (b.datum < heute || (b.datum === heute && (inMinuten(b.ende) ?? 1440) < min));

/** Wie viel eines Blocks geschafft ist (0–1): nach Minuten der abgehakten Schritte. */
export function anteil(b) {
  if (b.erledigt) return 1;
  const l = schritteVon(b);
  if (!l.length) return 0;
  const gewicht = s => zahl(s.minuten) || 10, alles = l.reduce((n, s) => n + gewicht(s), 0);
  return l.filter(s => s.erledigt).reduce((n, s) => n + gewicht(s), 0) / alles;
}

/**
 * Lernstand einer Klausur. `lernstand` in schule.json ist das, was Ruben vor dem Lernplan schon kann.
 * Der Rest füllt sich mit den Lernblöcken, gewichtet nach ihrer Länge. `poolOffen` = Minuten, die noch im Lern-Pool warten.
 * 100 gibt es erst, wenn alles abgehakt und der Pool leer ist.
 */
export function lernstand(k, bloecke, poolOffen = 0) {
  const l = lernBloecke(bloecke, k.id), start = klemme(zahl(k.lernstand) ?? 0, 0, 100);
  const alles = l.reduce((n, b) => n + laenge(b), 0) + poolOffen, da = l.reduce((n, b) => n + laenge(b) * anteil(b), 0);
  const fertig = l.filter(b => b.erledigt).length, voll = l.length > 0 && fertig === l.length && !poolOffen;
  const p = Math.round(start + (100 - start) * (alles ? da / alles : 0));
  return { prozent: voll || !alles ? p : Math.min(p, Math.max(99, start)), fertig, gesamt: l.length, minuten: alles - poolOffen, bloecke: l };
}

const gleichesThema = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Themen als [{ titel, fertig, gesamt }]: wie viele Schritte es dazu gibt und wie viele geschafft sind. */
export function themen(k, bloecke) {
  const schritte = lernBloecke(bloecke, k.id).flatMap(b => schritteVon(b).map(s => ({ thema: String(s.thema ?? ''), erledigt: s.erledigt || b.erledigt })));
  return (Array.isArray(k.themen) ? k.themen : []).map(t => String(t?.titel ?? t ?? '')).filter(t => t.trim()).map(titel => {
    const l = schritte.filter(s => gleichesThema(s.thema, titel));
    return { titel, gesamt: l.length, fertig: l.filter(s => s.erledigt).length };
  });
}

/** Material: [{ titel, link }]; einzelne Texte oder Links gehen auch. */
export const material = k => (Array.isArray(k.material) ? k.material : []).map(m => {
  const { titel, link } = typeof m === 'object' && m ? m : { titel: String(m ?? ''), link: sichererLink(String(m ?? '')) && String(m) };
  return { titel: String(titel || link || '').replace(/^https:\/\/(www\.)?/, ''), link: sichererLink(link) };
}).filter(m => m.titel);
export const materialText = k => material(k).map(m => (m.link && !m.link.endsWith(m.titel) ? `${m.titel} ${m.link}` : m.link || m.titel)).join('\n');
/** Eine Zeile je Material: „Lernzettel https://…“ */
export const materialAus = text => text.split('\n').map(z => z.trim()).filter(Boolean).map(z => {
  const teile = z.split(/\s+/), link = sichererLink(teile.at(-1));
  return link ? { titel: teile.slice(0, -1).join(' '), link } : { titel: z };
});

/** Haken an einem Schritt umlegen. Sind alle weg, ist der Block erledigt. */
export function schrittUm(b, i, jetzt = new Date().toISOString()) {
  const alt = schritteVon(b).map(s => (b.erledigt ? { ...s, erledigt: true } : s));
  const schritte = alt.map((s, j) => (j === i ? (({ um, ...r }) => ({ ...r, erledigt: !s.erledigt, ...(!s.erledigt && { um: jetzt }) }))(s) : s));
  return { schritte, erledigt: schritte.every(s => s.erledigt) ? jetzt : null, begonnen: null };
}
/** Ganzen Block abhaken oder wieder öffnen. Waren alle Schritte fertig, fangen sie beim Öffnen neu an. */
export function blockUm(b, jetzt = new Date().toISOString()) {
  if (!b.erledigt) return { erledigt: jetzt, begonnen: null };
  const l = schritteVon(b);
  return { erledigt: null, begonnen: null, ...(l.length && l.every(s => s.erledigt) && { schritte: l.map(({ um, ...s }) => ({ ...s, erledigt: false })) }) };
}
