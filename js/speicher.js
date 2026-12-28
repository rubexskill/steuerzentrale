// Alle Daten des Dashboards. Liegen im Gerät (localStorage) und werden von sync.js abgeglichen.
import { neueId } from './hilfe.js';
import { gleich, mische, istGeloescht } from './mischen.js';

/** Aufbau jeder Datei – dokumentiert in zentrale/dashboard-daten/README.md */
export const LEER = {
  plan: { bloecke: [], tage: [] },          // tage: per Sprache geänderte Tage, siehe planer.js
  'plan-wuensche': { wuensche: [] },        // was die Regeln nicht verstehen, setzt der geplante Claude-Auftrag um
  termine: { termine: [] },
  todos: { todos: [] },
  inbox: { eintraege: [] },
  gewohnheiten: {
    gewohnheiten: [
      { id: 'duolingo', name: 'Duolingo', farbe: 'gruen', ziel: '', erledigt: [] },
      { id: 'klavier', name: 'Klavier', farbe: 'lila', ziel: '15 Min', erledigt: [] },
      { id: 'lesen', name: 'Lesen', farbe: 'hellblau', ziel: '10 Seiten', erledigt: [] },
    ],
  },
  schule: { lehrer: {}, hausaufgaben: [], klausuren: [] },
  lernpool: { aufgaben: [] },
  gym: { werte: {}, trainings: [] },
  status: {},
  limits: { sitzung: {}, woche: {} },
  projekte: { projekte: [] },
  einstellungen: { profil: {}, ort: {}, ferien: [], ablaeufe: [] },   // dazu `vorlagen` (nur Claude schreibt sie, siehe vorlage.js) und `lernzeiten` (siehe verteilen.js). ablaeufe: siehe ablaeufe.js
};
export const DATEIEN = Object.keys(LEER);

const lies = (k, sonst) => { try { return JSON.parse(localStorage.getItem(k)) ?? sonst; } catch { return sonst; } };
export const kopie = x => structuredClone(x);
const streuwert = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

/** Unbekannte oder kaputte Felder abfangen, damit eine falsch geschriebene Datei nie die App lahmlegt. */
export function pruefe(name, roh) {
  const aus = { ...(roh && typeof roh === 'object' && !Array.isArray(roh) ? roh : {}) };
  for (const [k, leer] of Object.entries(LEER[name])) {
    if (Array.isArray(leer)) {
      const gesehen = new Set();
      aus[k] = (Array.isArray(aus[k]) ? aus[k] : [])
        .filter(e => e && typeof e === 'object' && !Array.isArray(e))
        .map((e, i) => {
          // Feste Ersatz-ID aus dem Inhalt, damit sie auf jedem Gerät gleich ist.
          let id = String(e.id ?? '') || 'auto-' + streuwert(JSON.stringify(e));
          while (gesehen.has(id)) id += '-' + i;
          gesehen.add(id);
          return e.id === id ? e : { ...e, id };
        });
    } else if (!aus[k] || typeof aus[k] !== 'object' || Array.isArray(aus[k])) aus[k] = kopie(leer);
  }
  if ('geloescht' in aus) aus.geloescht = (Array.isArray(aus.geloescht) ? aus.geloescht : []).filter(g => g && typeof g === 'object' && g.id);
  return aus;
}

const stand = {};
const basis = {};
for (const n of DATEIEN) {
  stand[n] = pruefe(n, lies('sz.daten.' + n, kopie(LEER[n])));
  basis[n] = lies('sz.basis.' + n, null);
}

const hoerer = new Set();
/** f(dateiname, quelle) – quelle ist "hier" oder "sync" */
export const beiAenderung = f => { hoerer.add(f); return () => hoerer.delete(f); };

function gemeldet(name, quelle = 'hier') {
  try { localStorage.setItem('sz.daten.' + name, JSON.stringify(stand[name])); }
  catch (e) { console.warn('Speichern im Gerät fehlgeschlagen', e); }
  for (const f of hoerer) f(name, quelle);
}

export const hole = name => stand[name];
const jetzt = () => new Date().toISOString();

/** Mehrere Einträge auf einmal anlegen oder ersetzen (nach id), mit nur einem Neuzeichnen. */
export function speichereAlle(name, feld, eintraege) {
  if (!eintraege.length) return [];
  const l = [...stand[name][feld]], fertig = eintraege.map(eintrag => {
    // Eine gelöschte Kennung wird nie wieder benutzt, sonst würde der Abgleich den Eintrag wieder entfernen.
    const id = eintrag.id && !istGeloescht(stand[name].geloescht, feld, eintrag.id) ? eintrag.id : neueId();
    const neu = { ...eintrag, id, geaendert: jetzt() }, i = l.findIndex(e => e.id === id);
    if (i < 0) l.push(neu); else l[i] = neu;
    return neu;
  });
  stand[name] = { ...stand[name], [feld]: l };
  gemeldet(name);
  return fertig;
}
/** Eintrag anlegen oder ersetzen (nach id). */
export const speichere = (name, feld, eintrag) => speichereAlle(name, feld, [eintrag])[0];
/** Einzelne Felder eines Eintrags ändern. */
export function aendere(name, feld, id, teil) {
  const alt = stand[name][feld].find(e => e.id === id);
  return alt && speichere(name, feld, { ...alt, ...teil });
}
/**
 * Löschen: Eintrag weg und mit Zeitstempel in `geloescht` vermerkt, damit ihn kein Abgleich zurückholt.
 * Rückgabe: zurueck() legt ihn an der alten Stelle wieder an (mit neuer Kennung), oder null.
 */
export function entferne(name, feld, id) {
  const l = stand[name][feld], stelle = l.findIndex(e => e.id === id);
  if (stelle < 0) return null;
  const alt = l[stelle], davor = l[stelle - 1]?.id;
  stand[name] = { ...stand[name], [feld]: l.filter(e => e.id !== id), geloescht: [...(stand[name].geloescht ?? []), { id, liste: feld, geaendert: jetzt() }] };
  gemeldet(name);
  return () => {
    const da = [...stand[name][feld]], i = davor === undefined ? 0 : da.findIndex(e => e.id === davor) + 1 || Math.min(stelle, da.length);
    const neu = { ...alt, id: neueId(), geaendert: jetzt() };
    da.splice(i, 0, neu);
    stand[name] = { ...stand[name], [feld]: da };
    gemeldet(name);
    return neu;
  };
}
/** Einzelnes Objekt setzen, z. B. gym.werte */
export function setze(name, feld, wert) {
  stand[name] = { ...stand[name], [feld]: { ...wert, geaendert: jetzt() } };
  gemeldet(name);
}

// ── für sync.js ───────────────────────────────────────────
export const holeBasis = name => basis[name];
export const istOffen = name => !gleich(stand[name], basis[name] ?? LEER[name]);
/** Ergebnis eines Abgleichs übernehmen; was währenddessen hier geändert wurde, bleibt erhalten. */
export function uebernimm(name, vorher, ergebnis) {
  const neu = pruefe(name, mische(vorher, stand[name], ergebnis));
  basis[name] = kopie(ergebnis);
  try { localStorage.setItem('sz.basis.' + name, JSON.stringify(basis[name])); } catch { /* voll */ }
  if (!gleich(neu, stand[name])) { stand[name] = neu; gemeldet(name, 'sync'); }
}

// ── nur auf diesem Gerät ──────────────────────────────────
export const geraet = {
  hole: (k, sonst = null) => lies('sz.geraet.' + k, sonst),
  setze: (k, v) => {
    try {
      if (v == null) localStorage.removeItem('sz.geraet.' + k);
      else localStorage.setItem('sz.geraet.' + k, JSON.stringify(v));
    } catch { /* voll */ }
  },
};

// IndexedDB für Größeres: Notizen-Cache fürs Netz, Outfit-Fotos
let dbP;
const db = () => dbP ??= new Promise((ok, nein) => {
  const r = indexedDB.open('steuerzentrale', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('notizen'); r.result.createObjectStore('fotos'); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => { dbP = null; nein(r.error); };
});
async function vorgang(name, art, f) {
  const d = await db();
  return new Promise((ok, nein) => {
    const t = d.transaction(name, art), r = f(t.objectStore(name));
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => nein(t.error);
  });
}
export const lager = name => ({
  hole: k => vorgang(name, 'readonly', s => s.get(k)),
  setze: (k, v) => vorgang(name, 'readwrite', s => s.put(v, k)),
  weg: k => vorgang(name, 'readwrite', s => s.delete(k)),
});
