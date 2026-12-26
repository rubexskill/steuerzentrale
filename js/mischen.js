// Zusammenführen von Gerät und Repo – pro Eintrag, nicht pro Datei.
//
//   basis  = Stand beim letzten Abgleich
//   lokal  = Stand auf diesem Gerät
//   fern   = Stand im Repo
//
// Nur eine Seite geändert → diese Seite. Beide geändert → der neuere Zeitstempel (`geaendert`).
// Textlisten (z. B. erledigte Tage einer Gewohnheit) werden vereinigt, damit kein Haken verloren geht.

export function gleich(a, b) {
  if (a === b) return true;
  if (a == null || b == null) return a == null && b == null;
  if (typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => gleich(x, b[i]));
  const ka = Object.keys(a).filter(k => a[k] !== undefined), kb = Object.keys(b).filter(k => b[k] !== undefined);
  return ka.length === kb.length && ka.every(k => gleich(a[k], b[k]));
}

const istObjekt = x => x != null && typeof x === 'object' && !Array.isArray(x);
const istEintragsListe = x => Array.isArray(x) && x.every(istObjekt);
const istTextListe = x => Array.isArray(x) && x.every(e => typeof e === 'string');
const stempel = x => { const t = Date.parse(x?.geaendert); return Number.isFinite(t) ? t : 0; };

function textListe(b = [], l = [], f = []) {
  // Entfernt ist, was in der Basis stand und auf einer Seite fehlt.
  const weg = new Set(b.filter(x => !l.includes(x) || !f.includes(x)));
  return [...new Set([...f, ...l])].filter(x => !weg.has(x)).sort();
}

function eintrag(b, l, f) {
  if (gleich(l, f)) return f;
  if (b !== undefined) {
    if (gleich(l, b)) return f;
    if (gleich(f, b)) return l;
  }
  // Beide geändert. Gelöscht gegen geändert: geändert bleibt (nichts geht verloren).
  if (l === undefined) return f;
  if (f === undefined) return l;
  const neuer = stempel(l) > stempel(f) ? l : f;
  if (!istObjekt(l) || !istObjekt(f)) return neuer;
  const aus = { ...neuer };
  for (const k of Object.keys(aus)) if (istTextListe(l[k]) && istTextListe(f[k])) aus[k] = textListe(b?.[k], l[k], f[k]);
  return aus;
}

function liste(b, l, f) {
  const karte = x => new Map((x ?? []).map(e => [e.id, e]));
  const [mb, ml, mf] = [karte(b), karte(l), karte(f)];
  const aus = [];
  for (const id of new Set([...mf.keys(), ...ml.keys()])) {
    const e = eintrag(mb.get(id), ml.get(id), mf.get(id));
    if (e !== undefined) aus.push(e);
  }
  return aus;
}

export function mische(basis, lokal, fern) {
  if (!istObjekt(fern)) return lokal;
  const aus = {};
  for (const k of new Set([...Object.keys(fern), ...Object.keys(lokal ?? {})])) {
    const [b, l, f] = [basis?.[k], lokal?.[k], fern[k]];
    const listen = (l === undefined || istEintragsListe(l)) && (f === undefined || istEintragsListe(f)) && (l ?? f);
    const v = listen ? liste(b, l, f) : eintrag(b, l, f);
    if (v !== undefined) aus[k] = v;
  }
  return aus;
}
