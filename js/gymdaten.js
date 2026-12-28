// Der Stand der Gym-App im Dashboard: holen, merken, in den Tagesplan geben. Quelle bleibt die Gym-App.
// Gelesen werden nur die offenen Dateien plan, stand und ziele. Verschlüsseltes (Trainings, Athlytic, Trainer) rührt das Dashboard nicht an.
import { hole, geraet, beiAenderung } from './speicher.js';
import { frage, inBase64, zentrale, zweig } from './github.js';
import { setzeTraining } from './vorlage.js';
import { trainingstage, mitTraining, hatPlan, abgleich, WEG } from './gymplan.js';
import { tag, plusTage } from './zeit.js';

const ORDNER = 'gym-daten', NAMEN = ['plan', 'stand', 'ziele'], pfad = n => `/repos/${zentrale()}/contents/${ORDNER}${n ? `/${n}.json` : ''}`;
let daten = geraet.hole('gymdaten') ?? {}, frageTag = null, fuer = '';
const hoerer = new Set();
export const beiGym = f => hoerer.add(f);
/** { plan, stand, ziele }, soweit es sie schon gibt */
export const gymDaten = () => daten;
/** Schon einmal nachgesehen, ob die Gym-App etwas abgelegt hat? */
export const gymGelesen = () => !!daten.gelesen;
export const wegZumGym = () => { const w = Number(hole('einstellungen').gym?.weg ?? WEG); return w >= 0 && w <= 120 ? w : WEG; };

function tagFrage(t) {
  const heute = tag();
  if (!frageTag || fuer !== heute) { fuer = heute; frageTag = trainingstage(daten, { plan: hole('plan'), termine: hole('termine'), einstellungen: hole('einstellungen') }, heute); }
  return frageTag(t);
}
const vergiss = () => { frageTag = null; };
beiAenderung(n => { if (['plan', 'termine', 'einstellungen'].includes(n)) vergiss(); });
setzeTraining((t, basis, eigen) => {
  if (!hatPlan(daten) || t < tag() || t > plusTage(tag(), 55)) return basis;
  return mitTraining(t, basis, { tagFrage, bloecke: hole('plan').bloecke, termine: hole('termine').termine, weg: wegZumGym(), eigen });
});
/** Das nächste Training ab heute: { datum, name, minuten, lauf } oder null */
export function naechstes() {
  if (!hatPlan(daten)) return null;
  for (let i = 0; i < 14; i++) { const x = tagFrage(plusTage(tag(), i)); if (x) return x; }
  return null;
}
export const trainingAm = t => (hatPlan(daten) ? tagFrage(t) : null);

const gueltig = x => x && typeof x === 'object' && !Array.isArray(x);
/** Läuft bei jedem Abgleich mit. Schreibt nur, wenn „nicht ins Gym“ in der Gym-App noch fehlt oder zurückgenommen wurde. */
export async function gleicheGym() {
  let l;
  try { l = await frage(pfad('') + '?ref=' + encodeURIComponent(zweig())); } catch (e) { if (e.status !== 404) throw e; l = []; }
  const sha = Object.fromEntries(l.filter(d => NAMEN.some(n => d.name === n + '.json')).map(d => [d.name.slice(0, -5), d.sha])), alt = daten.sha ?? {}, neu = { ...daten, gelesen: true, sha: { ...alt } };
  for (const n of NAMEN) {
    if (sha[n] === alt[n]) continue;
    if (!sha[n]) { delete neu[n]; delete neu.sha[n]; continue; }
    const text = await frage(`/repos/${zentrale()}/git/blobs/${sha[n]}`, { art: 'application/vnd.github.raw+json' });
    let x; try { x = JSON.parse(text); } catch { throw new Error(`gym-daten/${n}.json ist kein gültiges JSON`); }
    if (gueltig(x)) { neu[n] = x; neu.sha[n] = sha[n]; }
  }
  const plan = abgleich(neu.plan, hole('plan').tage, tag());
  if (plan) try {
    const a = await frage(pfad('plan'), { methode: 'PUT', daten: { message: 'Dashboard-Sync: Trainingstag', content: inBase64(JSON.stringify(plan, null, 2) + '\n'), branch: zweig(), ...(sha.plan && { sha: sha.plan }) } });
    neu.plan = plan; neu.sha.plan = a.content.sha;
  } catch (e) { if (![409, 422].includes(e.status)) throw e; }     // die Gym-App war schneller, beim nächsten Abgleich noch mal
  if (JSON.stringify(neu) === JSON.stringify(daten)) return;
  daten = neu; vergiss(); geraet.setze('gymdaten', daten);
  hoerer.forEach(f => f());
}
