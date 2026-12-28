// Tagesvorlagen aus einstellungen.json: feste Zeiten (Aufstehen, Essen, Training), die schwach im Tagesplan liegen.
// Aufbau: vorlagen: { ferien: { bloecke: [{ start, ende, titel, tage?, schritte?: [{ titel, minuten }] }] }, schultag: …, wochenende: … }. Die App liest sie nur.
import { inMinuten, istTag, datumVon, TAGE } from './zeit.js';
import { schritteAusVorlage } from './routinen.js';

/** Was für ein Tag ist t? Ferien gehen vor Wochenende. */
export function tagesTyp(t, ferien) {
  const f = (ferien ?? []).find(x => istTag(x.von) && istTag(x.bis) && t >= x.von && t <= x.bis);
  if (f) return { id: 'ferien', name: f.name || 'Ferien' };
  return [0, 6].includes(datumVon(t).getDay()) ? { id: 'wochenende', name: 'Wochenende' } : { id: 'schultag', name: 'Schultag' };
}

const ordentlich = (l, vorlagen, id, eigen) => l.map(b => { const titel = String(b.titel ?? ''), S = Array.isArray(b.schritte) && b.schritte.some(s => s?.titel) ? b.schritte.filter(s => s?.titel) : eigen ? schritteAusVorlage(titel, vorlagen, id) : []; return { titel, a: inMinuten(b.start), e: inMinuten(b.ende), ...(b.von && { von: b.von }), ...(S.length && { schritte: S }) }; })
  .filter(b => b.a != null && b.e != null && b.e > b.a).sort((x, y) => x.a - y.a);

/**
 * Feste Zeiten für einen Tag: [{ titel, a, e, schritte? }]. Ohne eigene Wochenend-Vorlage gilt am Wochenende die für Ferien.
 * `tage` = Liste aus plan.json: Steht dort für den Tag eine eigene Fassung (per Sprache geändert), gilt die. `typ` erzwingt eine Vorlage.
 */
let training = (t, basis) => basis;
/** f(tag, feste Zeiten, eigen) setzt das Training aus der Gym-App ein, siehe gymdaten.js. Ohne bleibt die Vorlage, wie sie ist. */
export const setzeTraining = f => { training = f; };
export function vorlageFuer(t, { ferien, vorlagen } = {}, tage = [], typ = '') {
  const eigen = tage.find(x => x.id === t && Array.isArray(x.vorlage));
  if (eigen) return training(t, ordentlich(eigen.vorlage.filter(b => b && typeof b === 'object'), vorlagen, tagesTyp(t, ferien).id, true), eigen);
  const id = typ || tagesTyp(t, ferien).id;
  const v = vorlagen?.[id] ?? (id === 'wochenende' ? vorlagen?.ferien : null), wochentag = TAGE[datumVon(t).getDay()];
  return training(t, ordentlich((Array.isArray(v?.bloecke) ? v.bloecke : [])
    .filter(b => b && typeof b === 'object' && (!Array.isArray(b.tage) || !b.tage.length || b.tage.includes(wochentag)))));
}
