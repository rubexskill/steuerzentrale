// Inbox, die sich selbst aufräumt: Der geplante Auftrag „Dashboard-Helfer“ sortiert nachts ein und schreibt an jeden Eintrag, wohin er kam.
// Hier: was zu welchem Durchgang gehört, der kurze Satz dazu und das Rückgängigmachen. Format: zentrale/dashboard-daten/README.md
import { DATEIEN, hole, speichere, entferne } from './speicher.js';

export const istNeu = e => !e.status || e.status === 'neu';
/** Wartet auf Rubens Antwort */
export const istFrage = e => istNeu(e) && !!e.frage && !e.antwort;
export const istEinsortiert = e => e.status === 'einsortiert' && !!e.aufgeraeumt;
const neueZuerst = (a, b) => String(b.erstellt ?? '').localeCompare(String(a.erstellt ?? ''));

/** Durchgänge, neuester zuerst: [{ id: Zeitpunkt, eintraege }] */
export function durchgaenge(eintraege) {
  const m = new Map();
  for (const e of eintraege.filter(istEinsortiert)) m.set(e.aufgeraeumt, [...(m.get(e.aufgeraeumt) ?? []), e]);
  return [...m].map(([id, l]) => ({ id, eintraege: l.sort(neueZuerst) })).sort((a, b) => b.id.localeCompare(a.id));
}

const SATZ = {
  idee: n => `${n} Idee${n > 1 ? 'n' : ''} einsortiert`, todo: n => `${n} To-do${n > 1 ? 's' : ''} verschoben`, termin: n => `${n} Termin${n > 1 ? 'e' : ''} eingetragen`,
  hausaufgabe: n => `${n} Hausaufgabe${n > 1 ? 'n' : ''} eingetragen`, doppelt: n => `${n} Doppelte${n > 1 ? '' : 's'} zusammengelegt`, archiv: n => `${n} abgelegt`,
};
/** „5 Ideen einsortiert, 2 To-dos verschoben“ */
export function satz(eintraege) {
  const n = {};
  for (const e of eintraege) { const z = e.ziel in SATZ ? e.ziel : 'idee'; n[z] = (n[z] ?? 0) + 1; }
  return Object.keys(SATZ).filter(z => n[z]).map(z => SATZ[z](n[z])).join(', ');
}

const hier = s => DATEIEN.includes(s?.datei) && Array.isArray(hole(s.datei)[s.liste]);
/** Was der Schritt im Dashboard angelegt hat und noch da ist: { datei, liste, id, eintrag } */
export const ziele = e => (e.schritte ?? []).filter(hier).map(s => ({ ...s, eintrag: hole(s.datei)[s.liste].find(x => x.id === s.id) })).filter(s => s.eintrag);

/**
 * Einen Schritt zurücknehmen: Angelegtes verschwindet, der Eintrag liegt wieder in der Inbox und bleibt dort (`bleibt`).
 * Zeilen in Notizen nimmt der Helfer beim nächsten Lauf heraus (`zurueck`).
 */
export function zurueck(e) {
  for (const s of ziele(e)) entferne(s.datei, s.liste, s.id);
  const { aufgeraeumt, ziel, schritte = [], ergebnis, frage, antwort, ...rest } = e, notizen = schritte.filter(s => s?.zeile);
  return speichere('inbox', 'eintraege', { ...rest, status: 'neu', bleibt: true, ...(notizen.length && { zurueck: [...(rest.zurueck ?? []), ...notizen] }) });
}
