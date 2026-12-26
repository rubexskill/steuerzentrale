// Termine heute (bis zu 5) – "Kalender ›" öffnet die Wochenansicht
import { html, zeige, $, PFEIL } from '../hilfe.js';
import { hole, speichere } from '../speicher.js';
import { tag, inMinuten, jetztMinuten, kurzZeit, istTag } from '../zeit.js';
import { punkt } from '../farben.js';
import { aktionen } from '../akt.js';
import { formular } from '../blatt.js';
import { arten, loesche, zeile } from '../eintraege.js';

export const dateien = ['termine'];

export const amTag = (termine, t) => termine.filter(x => x.datum === t)
  .sort((a, b) => (inMinuten(a.zeit) ?? -1) - (inMinuten(b.zeit) ?? -1));

/** Die 5 wichtigsten: markierte zuerst, dann was noch kommt, dann was schon war – angezeigt nach Uhrzeit. */
export function wichtigste(termine, t, min, n = 5) {
  const alle = amTag(termine, t).map(x => ({ ...x, vorbei: (inMinuten(x.ende) ?? (inMinuten(x.zeit) ?? 1440) + 60) < min }));
  if (alle.length <= n) return alle;
  const rang = x => (x.wichtig ? 0 : x.vorbei ? 2 : 1);
  const nimm = new Set([...alle].sort((a, b) => rang(a) - rang(b)).slice(0, n).map(x => x.id));
  return alle.filter(x => nimm.has(x.id));
}

export function zeichne() {
  const liste = wichtigste(hole('termine').termine, tag(), jetztMinuten());
  zeige($('#termine'), html`<div class="kopfzeile"><p class="titel">Termine heute</p><button class="neben gross" data-akt="woche">Kalender ${PFEIL}</button></div>
    ${liste.length ? html`<div class="liste" data-passend>${liste.map(t => html`<button class="termin" data-akt="termin" ${zeile('termin', t.id)} ${t.vorbei ? 'data-weg' : ''}>
      <time>${t.zeit ? kurzZeit(t.zeit) : 'ganzt.'}</time><i style="background:${punkt(t.farbe ?? 'grau')}"></i><span class="eine">${t.titel}</span></button>`)}</div>`
    : html`<p class="leer"><b>Heute nichts</b>Sag Claude deine Termine oder sprich sie in die Inbox.</p>`}`);
}

export function terminForm(t = {}) {
  const neu = !t.id;
  formular({
    titel: neu ? 'Neuer Termin' : 'Termin',
    felder: [
      { name: 'titel', text: 'Was?', platz: 'z. B. Zahnarzt' },
      [{ name: 'datum', text: 'Tag', art: 'date' }],
      [{ name: 'zeit', text: 'Von', art: 'time' }, { name: 'ende', text: 'Bis', art: 'time' }],
      { name: 'farbe', text: 'Farbe', art: 'farbe' },
      { name: 'wichtig', text: 'Wichtig?', art: 'wahl', optionen: [['ja', 'Wichtig'], ['', 'Normal']] },
      { name: 'notiz', text: 'Notiz', art: 'lang', zeilen: 2 },
    ],
    werte: { datum: tag(), farbe: 'blau', ...t, wichtig: t.wichtig ? 'ja' : '' },
    speichern(w) {
      if (!w.titel) return 'Wie heißt der Termin?';
      if (!istTag(w.datum)) return 'Welcher Tag?';
      if (w.zeit && w.ende && inMinuten(w.ende) <= inMinuten(w.zeit)) return 'Das Ende liegt vor dem Anfang.';
      speichere('termine', 'termine', { ...t, ...w, wichtig: w.wichtig === 'ja' });
    },
    loeschen: neu ? null : () => loesche([['termin', t.id]]),
  });
}
arten.termin = { datei: 'termine', feld: 'termine', name: 'Termin', titel: t => t.titel, bearbeite: terminForm };
aktionen.termin = el => { const t = hole('termine').termine.find(x => x.id === el.dataset.id); if (t) terminForm(t); };
aktionen.terminNeu = el => terminForm({ datum: el.dataset.tag || tag() });
