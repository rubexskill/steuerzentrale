// Getipptes überlebt auch, wenn iOS die App im Hintergrund beendet: Jeder Buchstabe wird auf diesem Gerät gesichert,
// beim nächsten Start geht dasselbe Fenster mit demselben Text wieder auf. Beim Schließen des Fensters ist der Entwurf weg.
import { geraet } from './speicher.js';

const GUELTIG = 24 * 60 * 60e3;
/** art → f(daten): öffnet das passende Fenster wieder. Jedes Fenster meldet sich hier selbst an. */
export const oeffner = {};
export const sichere = (art, daten) => geraet.setze('entwurf', { art, daten, zeit: Date.now() });
export const verwirf = () => { if (geraet.hole('entwurf')) geraet.setze('entwurf', null); };
export function stelleWiederHer() {
  const e = geraet.hole('entwurf');
  verwirf();      // Geht beim Öffnen etwas schief, startet die App beim nächsten Mal trotzdem normal
  if (!e || !(Date.now() - e.zeit < GUELTIG) || document.querySelector('.schleier')) return;
  try {
    oeffner[e.art]?.(e.daten);
    if (document.querySelector('.schleier')) sichere(e.art, e.daten);
  } catch (x) { console.warn('Entwurf', x); }
}
