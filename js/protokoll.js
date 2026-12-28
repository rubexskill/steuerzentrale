// Fehlerprotokoll: die letzten 30 Fehler, nur auf diesem Gerät. Steht in den Einstellungen, damit Ruben es abfotografieren oder kopieren kann.
// Nur technische Angaben, nie Gesagtes oder Getipptes.
import { geraet } from './speicher.js';
import { VERSION } from './version.js';

export const protokoll = () => geraet.hole('protokoll') ?? [];
export function notiere(was) {
  const text = String(was).slice(0, 200), l = protokoll(), alt = l[0];
  // Dasselbe mehrmals hintereinander zählt nur hoch
  if (alt?.text === text && alt.v === VERSION) return geraet.setze('protokoll', [{ ...alt, zeit: new Date().toISOString(), mal: (alt.mal ?? 1) + 1 }, ...l.slice(1)]);
  geraet.setze('protokoll', [{ zeit: new Date().toISOString(), v: VERSION, text }, ...l].slice(0, 30));
}
export const leereProtokoll = () => geraet.setze('protokoll', []);
const wo = u => String(u ?? '').split(/[?#]/)[0].split('/').pop();
addEventListener('error', e => { if (e.message) notiere(`${e.message} (${wo(e.filename)}:${e.lineno})`); });
addEventListener('unhandledrejection', e => notiere(`${e.reason?.name ?? 'Fehler'}: ${e.reason?.message ?? e.reason}`));
