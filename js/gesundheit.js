// Gesundheitswerte vom iPhone-Kurzbefehl: lesen (entschlüsselt nur auf dem Gerät), einordnen, Fehlendes schätzen.
import { geraet, hole } from './speicher.js';
import { schluessel, zentrale, zweig } from './github.js';
import { tresor, entschluessle, istHuelle } from './tresor.js';
import { tag, plusTage, tageBis } from './zeit.js';
import { klemme } from './hilfe.js';

const hoerer = new Set();
export const beiGesundheit = f => hoerer.add(f);
export const neuZeigen = () => hoerer.forEach(f => f());
let daten = geraet.hole('gesundheit', { tage: {} });
export const tage = () => daten.tage ?? {};
/** Feldnamen aus dem letzten Athlytic-Export, ohne Werte: { stand, namen, genutzt: { erholung, schlaf, schlafMin, belastung } } */
export const felder = () => daten.felder ?? null;

/** Vom Abgleich aufgerufen. lies() holt die Datei nur, wenn sie neu ist. */
export async function uebernimmGesundheit(sha, lies) {
  if (!tresor() || !sha || sha === geraet.hole('gesundheitSha')) return;
  const h = await lies();
  if (!istHuelle(h)) return;
  daten = await entschluessle('gesundheit', h);
  geraet.setze('gesundheit', daten);
  geraet.setze('gesundheitSha', sha);
  hoerer.forEach(f => f());
}
export function vergissGesundheit() {
  for (const k of ['tresor', 'gesundheit', 'gesundheitSha']) geraet.setze(k, null);
  daten = { tage: {} };
  hoerer.forEach(f => f());
}

/** Adresse für den Kurzbefehl. Enthält Schlüssel, deshalb nur kopieren, nie anzeigen. */
export function kurzbefehlAdresse() {
  const code = btoa(JSON.stringify({ t: schluessel(), s: tresor().gesundheit, r: zentrale(), z: zweig() })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return new URL('kurzbefehl.html', location.href.split(/[?#]/)[0]).href + '#' + code + '~';
}

const SCHLAFZIEL = 8 * 60;
const n = x => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const schnitt = l => (l.length ? l.reduce((a, b) => a + b) / l.length : null);

/** Schlaf in Prozent: Wert aus Athlytic, sonst Dauer im Vergleich zu 8 Stunden. */
export const schlafProzent = x => n(x?.schlaf) ?? n(x?.schlafQualitaet) ?? (n(x?.schlafMin) == null ? null : Math.round(klemme(x.schlafMin / SCHLAFZIEL * 100, 0, 100)));

/**
 * Belastung 0–10. Geschätzt aus Trainingsminuten, sonst aus aktiver Energie über dem normalen Alltag (400 kcal).
 * 30 Min ≈ 3, 60 Min ≈ 5,5, 90 Min ≈ 7. Die Kurve wird oben flacher, weil 10 kaum erreichbar sein soll.
 */
export function belastungVon(x) {
  if (!x) return null;
  if (n(x.belastung) != null) return { wert: x.belastung, geschaetzt: false };
  const min = n(x.trainingsMin) ?? (x.trainings?.length ? x.trainings.reduce((s, t) => s + (n(t.min) ?? 0), 0) : null), kcal = n(x.energie) ?? n(x.energieAktiv);
  if (min == null && kcal == null) return null;
  const last = Math.max(min ?? 0, kcal == null ? 0 : (kcal - 400) / 9);
  return { wert: Math.round(klemme(10 * (1 - Math.exp(-Math.max(0, last) / 75)), 0, 10) * 10) / 10, geschaetzt: true };
}

/**
 * Erholung 0–100 %. Geschätzt: Mitte 65, dazu Schlaf der Nacht, Belastung der zwei Tage davor
 * und – falls da – HRV und Ruhepuls im Vergleich zum eigenen Schnitt der letzten 14 Tage.
 * `vonAthlytic`: Der Export hat ein Feld für die Erholung. Steht dort 0 oder nichts, hat Athlytic noch nicht gerechnet (`offen`), dann wird nicht geschätzt.
 */
export function erholungVon(alle, d, vonAthlytic = false) {
  const x = alle[d];
  if (!x) return null;
  if (n(x.erholung)) return { wert: x.erholung, geschaetzt: false };
  if (x.erholung === 0 || vonAthlytic) return { wert: 0, geschaetzt: false, offen: true };
  const s = schlafProzent(x), davor = Array.from({ length: 14 }, (_, i) => alle[plusTage(d, -i - 1)]).filter(Boolean);
  const gegen = k => { const m = schnitt(davor.map(y => n(y[k])).filter(v => v != null)); return n(x[k]) == null || !m || davor.length < 4 ? null : x[k] / m - 1; };
  const hrv = gegen('hrv'), puls = gegen('ruhepuls');
  if (s == null && hrv == null) return null;
  const last = i => belastungVon(alle[plusTage(d, -i)])?.wert ?? 4;
  const p = 65 + (s == null ? 0 : (s - 80) * .7) - (last(1) - 4) * 4 - (last(2) - 4) * 1.5 + (hrv ?? 0) * 60 - (puls ?? 0) * 120;
  return { wert: Math.round(klemme(p, 5, 99)), geschaetzt: true };
}

/**
 * Energie: immer zuerst aus Athlytic. Liefert es gesamt und aktiv, gilt `art` ('gesamt' | 'aktiv', wählbar unter „Erkannte Felder“).
 * Apple Health (nur aktive Energie) ist der Ersatz. Ergebnis: { wert, feld, name } – `feld` für den Vergleich mit anderen Tagen.
 */
export const energieArt = () => (hole('einstellungen').anzeige?.energie === 'aktiv' ? 'aktiv' : 'gesamt');
export function energieVon(x, art = energieArt()) {
  const l = [['energieGesamt', 'Energie gesamt (Athlytic)'], ['energieAktiv', 'Aktive Energie (Athlytic)']];
  const [feld, name] = [...(art === 'aktiv' ? l.reverse() : l), ['energie', 'Aktive Energie (Apple Health)']].find(([k]) => n(x?.[k]) != null) ?? [];
  return feld ? { wert: x[feld], feld, name } : null;
}

/** Der neueste Tag mit Werten, höchstens eine Woche alt. */
export function aktuell(heute = tag(), alle = tage(), vonAthlytic = !!felder()?.genutzt?.erholung) {
  const d = Object.keys(alle).filter(t => t <= heute && tageBis(heute, t) < 7).sort().at(-1);
  if (!d) return null;
  const x = alle[d], b = belastungVon(x), e = erholungVon(alle, d, vonAthlytic), kcal = energieVon(x);
  // Morgens gibt es noch keinen Schlaf von heute, wenn die Uhr noch nicht abgeglichen hat: dann nichts von gestern zeigen
  const energien = Object.entries(alle).filter(([t]) => t < d).slice(-14).map(([, y]) => n(y[kcal?.feld])).filter(v => v != null);
  return {
    datum: d, stand: x.stand, schlaf: schlafProzent(x), schlafGeschaetzt: n(x.schlaf) == null && n(x.schlafQualitaet) == null, schlafMin: n(x.schlafMin), schritte: n(x.schritte), energie: kcal?.wert ?? null, energieName: kcal?.name ?? '',
    energieZiel: Math.max(300, Math.round(schnitt(energien) ?? (kcal?.feld === 'energieGesamt' ? 2600 : 600))),
    belastung: b?.wert ?? null, belastungGeschaetzt: !!b?.geschaetzt, ziel: Array.isArray(x.ziel) ? x.ziel : null,
    erholung: e?.wert ?? null, erholungGeschaetzt: !!e?.geschaetzt, erholungOffen: !!e?.offen, hrv: n(x.hrv), ruhepuls: n(x.ruhepuls),
  };
}

const ARTEN = [[/hockey/i, 'Hockey'], [/core|bauch|rumpf/i, 'Bauch'], [/kraft|strength|gewicht|weight|hiit|functional|funktion|cross/i, 'Ganzkörper'], [/lauf|run|jog|rad|cycl|bike|geh|walk|wander|hik|treppe|stair|fuß|fuss|soccer|football/i, 'Laufen'], [/yoga|mobil|stretch|dehn|flex|cool/i, 'Mobility']];
/** Trainings aus Athlytic für die Körperkarte. Welche Muskeln beim Krafttraining dran waren, weiß die Uhr nicht: „Ganzkörper“. */
export const trainingsAus = (alle = tage()) => Object.entries(alle).flatMap(([datum, x]) => (Array.isArray(x.trainings) ? x.trainings : [])
  .map((t, i) => ({ id: `g-${datum}-${i}`, datum, art: ARTEN.find(([re]) => re.test(t.art))?.[1] ?? 'Training', name: t.art, min: n(t.min), auto: true })));
