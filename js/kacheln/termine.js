// Termine heute (bis zu 5) – "Kalender ›" öffnet die Wochenansicht
import { html, zeige, $, PFEIL } from '../hilfe.js';
import { hole, speichere } from '../speicher.js';
import { tag, inMinuten, jetztMinuten, kurzZeit, istTag, tageBis, datumVon, TAGE, kurzesDatum, dauerText } from '../zeit.js';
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

/** Der Termin, um den es gerade geht: läuft oder kommt als Nächstes. { id, text } */
export function dran(liste, min) {
  for (const x of liste) {
    const a = inMinuten(x.zeit), e = inMinuten(x.ende) ?? (a == null ? null : a + 60);
    if (a == null || e <= min) continue;
    return { id: x.id, laeuft: a <= min, text: a > min ? `in ${dauerText(Math.ceil(a - min))}` : inMinuten(x.ende) == null ? 'läuft' : `noch ${dauerText(Math.ceil(e - min))}` };
  }
  return null;
}
const vonBis = t => (!t.zeit ? 'ganztägig' : t.ende ? `${kurzZeit(t.zeit)}–${kurzZeit(t.ende)}` : kurzZeit(t.zeit));

export function zeichne() {
  const { termine } = hole('termine'), heute = tag(), min = jetztMinuten(), liste = wichtigste(termine, heute, min), jetzt = dran(liste, min);
  // Heute frei (oder alles vorbei): zeigen, was als Nächstes kommt
  const bald = jetzt || liste.some(x => !x.zeit) ? null : termine.filter(x => istTag(x.datum) && x.datum > heute).sort((x, y) => x.datum.localeCompare(y.datum) || (inMinuten(x.zeit) ?? -1) - (inMinuten(y.zeit) ?? -1))[0];
  const wann = b => { const n = tageBis(b.datum, heute); return n === 1 ? 'Morgen' : n < 7 ? TAGE[datumVon(b.datum).getDay()] : kurzesDatum(b.datum); };
  const gross = (t, rechts) => html`<button class="termin dran" data-akt="termin" data-bleibt ${zeile('termin', t.id)} style="--f:${punkt(t.farbe ?? 'grau')}"><i></i><span class="tt"><b class="eine">${t.titel}</b><small>${vonBis(t)}</small></span><em>${rechts}</em></button>`;
  zeige($('#termine'), html`<div class="kopfzeile"><p class="titel">Termine heute</p><button class="neben gross" data-akt="woche">Kalender ${PFEIL}</button></div>
    ${liste.length || bald ? html`<div class="liste" data-passend>${liste.map(t => (t.id === jetzt?.id ? gross(t, jetzt.text) : html`<button class="termin ${t.vorbei ? 'vorbei' : ''}" data-akt="termin" ${zeile('termin', t.id)} ${t.vorbei ? 'data-weg' : ''} style="--f:${punkt(t.farbe ?? 'grau')}">
      <i></i><span class="eine">${t.titel}</span><time>${t.zeit ? kurzZeit(t.zeit) : 'ganzt.'}</time></button>`))}
      ${bald ? html`<p class="tbald" data-bleibt>${liste.length ? 'Als Nächstes' : 'Heute frei · als Nächstes'}</p>${gross(bald, wann(bald))}` : ''}</div>`
    : html`<p class="leer"><b>Heute nichts</b>Sprich Termine einfach in die Inbox.</p>`}`);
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
