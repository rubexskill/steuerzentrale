// Gemeinsam für alle Einträge: langes Drücken = Menü, Löschen mit „Rückgängig“, Beispieldaten finden.
// Jede Kachel meldet ihre Art hier an: arten.todo = { datei, feld, titel(e), bearbeite(e), mehr?(e) → [{ text, tu }], wieder?(alteId, neueId) }
import { html } from './hilfe.js';
import { hole, entferne } from './speicher.js';
import { gehalten } from './akt.js';
import { menue, meldung, setzeFort } from './blatt.js';
import { oeffner } from './entwurf.js';

export const arten = {};
export const finde = (art, id) => hole(arten[art].datei)[arten[art].feld].find(e => e.id === id);

oeffner.formular = d => setzeFort((art, e) => arten[art].bearbeite(e.id ? finde(art, e.id) ?? { ...e, id: undefined } : e), d);

/** Attribute für eine Zeile: langes Drücken und (außer wischen = false) nach links wischen. */
export const zeile = (art, id, wischen = true) => html`data-halten="eintrag" data-art="${art}" data-id="${id}" ${wischen ? 'data-wisch' : ''}`;

const FUENF = 5000;
/** liste: [[art, id], …] – alles auf einmal weg, ein „Rückgängig“ holt alles zurück. */
export function loesche(liste) {
  const n = liste.length;
  liste = liste.flatMap(([art, id]) => [...(arten[art].mit?.(id) ?? []), [art, id]]);   // was daran hängt, geht mit
  const zurueck = liste.map(([art, id]) => {
    const f = entferne(arten[art].datei, arten[art].feld, id);
    return f && (() => { const neu = f(); arten[art].wieder?.(id, neu.id); });
  }).filter(Boolean);
  if (!zurueck.length) return;
  meldung(n > 1 ? `${n} gelöscht` : 'Gelöscht', { text: 'Rückgängig', tu: () => zurueck.reverse().forEach(f => f()) }, FUENF);
}

export function eintragMenue(art, id, x, y, beiZu) {
  const e = finde(art, id), a = arten[art];
  if (!e) return null;
  return menue(x, y, a.titel(e), [
    { text: 'Bearbeiten', tu: () => { const jetzt = finde(art, id); if (jetzt) a.bearbeite(jetzt); } },
    ...(a.mehr?.(e) ?? []),
    { text: 'Löschen', rot: true, tu: () => loesche([[art, id]]) },
  ], beiZu);
}
gehalten.eintrag = (el, x, y) => eintragMenue(el.dataset.art, el.dataset.id, x, y);

// ── Beispiel- und Testdaten ──────────────────────────────
const NUR = /^(?:(?:hallo|hi|hey|test(?:en|ing|eintrag)?|beispiel|platzhalter|dummy|asdf\w*|abc|bla|eins|zwei|drei|\d+)[\s.,!?-]*)+$/i;
const WORT = /^(?:test|beispiel|platzhalter|dummy)[- ]?(?:eintr[aä]g|termin|aufgabe|idee|block|projekt|gewohnheit|daten|to-?do|notiz|text|hausaufgabe|klausur|schritt)/i;
const ANLEITUNG = /^treffen (?:am )?sonntag,? (?:um )?(?:14|vierzehn)(?::00)? uhr\.?$/i;   // Satz aus der Testliste in FORTSCHRITT.md
/** `beispiel: true` zählt immer. Sonst nur, was eindeutig nach Test klingt – „Mathe-Test“ ist echt. */
export function istBeispiel(e) {
  if (e.beispiel === true) return true;
  const texte = [e.titel, e.text, e.name, e.fach, e.aufgabe].filter(t => typeof t === 'string' && t.trim()).map(t => t.trim());
  return texte.length > 0 && texte.every(t => NUR.test(t) || WORT.test(t) || ANLEITUNG.test(t));
}
export const beispiele = () => Object.entries(arten).flatMap(([art, a]) => hole(a.datei)[a.feld].filter(istBeispiel).map(e => ({ art, id: e.id, titel: a.titel(e), name: a.name })));
