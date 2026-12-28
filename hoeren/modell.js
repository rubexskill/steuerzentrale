// Das Sprachmodell: einmal in Stücken laden, prüfen, im Gerät behalten (IndexedDB). Bricht das Laden ab, geht es beim nächsten Mal dort weiter.
// IndexedDB statt Cache, weil andere Apps auf derselben Adresse beim Aufräumen den Cache leeren können.
//
// Modell: NVIDIA „stt_de_fastconformer_hybrid_large_pc“ (CC BY 4.0), für ONNX umgewandelt und verkleinert von csukuangfj (k2-fsa).
// Die Stücke liegen in modell/ auf derselben Adresse wie die App. Nicht vom Modell-Server (Hugging Face) laden: Der leitet auf eine andere
// Adresse um, und dabei verliert WebKit (Safari, jede App vom Home-Bildschirm) die Range-Angabe. Statt 4 MB kommt dann die ganze Datei.
// Prüfsumme je Stück: Es kann also nie etwas anderes geladen werden.
export const STAND = 'fastconformer-de-1';
const BYTES = 131652945, STUECK = 4194304;
const SUMMEN = `485e472417c44943c399b632 5f8b052faffce590320647cd de64aed8adf6538ab9b29252 ba221e80ab215230f02c5707 a8a23a04d709a6580896a596 816aede8453caa47168b17cc b9884d5b35cd9a54171e0580 96fb492a35446fe23c4db6bc 14b4cc3c047710b7549cd22d 41645454dbb2d0ded3e666d4 aa4f52b2215b95fe894798fc 863d7589c1d18e6560f663e7 43cb6ae4cd700ea5fb04a61f 7a4fc66cf659de16359e0cb5 c5c429acce1908b5f87874ac d5884e9088e8d000f1a84a50 2549112479591d2c5cf159c5 fa6118887c756d96d3e8fbaf 6a9cf5828a32ed242a6c8469 270c637c37e5589a1f5050c4 4e282577338ac9ee5be6abea d9c3c98e50515dcf815881a2 63c6c355930176d6c96f6cad 13194760c202c0a4af39748c e640f85dbcc8345e62773942 4b275c2cae6f96aafc9239c1 82374158fc7a732c063f268a fdda376d128a94b2080fc9c3 3c8efccad7c0d872da770a33 e53c1acf3a0a2342128d88de 6a0358fea85c396d34a86f9f be90d5fd6a2e61a9113225c1`.split(' ');
const KERNBYTES = 14848852;
export const GROESSE = BYTES + KERNBYTES;

/** Fehler mit dem echten Grund: art = 'offline' | 'server' | 'langsam' | 'kaputt' | 'platz' | 'speicher', text = für Menschen, technik = fürs Protokoll */
export class Ladefehler extends Error { constructor(art, text, technik = '') { super(text); this.art = art; this.technik = String(technik).slice(0, 160); } }
const abgebrochen = () => new DOMException('angehalten', 'AbortError');
/** iOS lässt Speicher und Netz nach einem App-Wechsel manchmal einfach hängen: nichts wartet ohne Frist */
const frist = (p, ms, fehler) => { let uhr; return Promise.race([p, new Promise((_, schlecht) => { uhr = setTimeout(() => schlecht(fehler()), ms); })]).finally(() => clearTimeout(uhr)); };

const db = () => new Promise((gut, schlecht) => {
  const r = indexedDB.open('hoeren', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('teile');
  r.onsuccess = () => gut(r.result); r.onerror = () => schlecht(r.error); r.onblocked = () => schlecht(new Error('Speicher belegt'));
});
async function mitDbRoh(art, f) {
  const d = await db();
  try { return await new Promise((gut, schlecht) => { const t = d.transaction('teile', art), r = f(t.objectStore('teile')); t.oncomplete = () => gut(r?.result); t.onerror = t.onabort = () => schlecht(t.error ?? r?.error ?? new Error('Speichern abgebrochen')); }); }
  finally { d.close(); }
}
const mitDb = (art, f) => frist(mitDbRoh(art, f), 20e3, () => new Error('Speicher antwortet nicht')).catch(async e => {
  if (/quota/i.test(`${e?.name} ${e?.message}`)) {
    const s = await navigator.storage?.estimate?.().catch(() => null), frei = s?.quota ? Math.max(0, Math.round((s.quota - s.usage) / 1e6)) : null;
    throw new Ladefehler('platz', `Kein Platz${frei == null ? '' : `, die App darf nur noch ${frei} MB belegen`}. Mach auf dem Gerät Speicher frei`, e.name);
  }
  throw new Ladefehler('speicher', 'Das Gerät lässt die App gerade nichts speichern. App schließen und neu öffnen', `${e?.name}: ${e?.message}`);
});
const name = i => `${STAND}/${i}`;
const fehlende = async () => { const da = new Set(await mitDb('readonly', s => s.getAllKeys())); return ['kern', ...SUMMEN.keys()].filter(i => !da.has(name(i))); };
const summe = async p => [...new Uint8Array(await crypto.subtle.digest('SHA-256', p))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 24);
const groesse = i => (i === 'kern' ? KERNBYTES : Math.min(STUECK, BYTES - i * STUECK));

const adresse = i => new URL(i === 'kern' ? 'ort-wasm-simd-threaded.wasm' : `modell/${String(i).padStart(2, '0')}.bin`, import.meta.url).href;
const STILLE = 20e3;       // so lange darf gar nichts ankommen, dann neu verbinden
/** Ein Stück laden. mehr(Bytes) laufend, damit auch bei langsamem Netz zu sehen ist, dass es weitergeht. */
async function hole(i, signal, mehr) {
  const c = new AbortController(), halt = () => c.abort(), ziel = new Uint8Array(groesse(i));
  let uhr, still = false, da = 0;
  const lebt = () => { clearTimeout(uhr); uhr = setTimeout(() => { still = true; c.abort(); }, STILLE); };
  signal?.addEventListener('abort', halt);
  try {
    if (signal?.aborted) throw abgebrochen();
    lebt();
    const a = await fetch(adresse(i), { signal: c.signal, cache: 'no-store', credentials: 'omit' });
    if (!a.ok) throw new Ladefehler('server', `Der Server antwortet mit Fehler ${a.status}`, adresse(i).split('/').pop());
    const l = a.body.getReader();
    for (;;) {
      const { done, value } = await l.read();
      if (done) break;
      lebt();
      if (da + value.length > ziel.length) { c.abort(); throw new Ladefehler('kaputt', 'Vom Server kam eine falsche Datei', `${i}: zu lang`); }
      ziel.set(value, da); da += value.length; mehr(value.length);
    }
    if (da !== ziel.length) throw new Ladefehler('kaputt', 'Die Verbindung ist mittendrin abgerissen', `${i}: ${da} von ${ziel.length}`);
    if (i !== 'kern' && await summe(ziel) !== SUMMEN[i]) throw new Ladefehler('kaputt', 'Ein Teil kam beschädigt an', `${i}: Prüfsumme`);
    return ziel.buffer;
  } catch (e) {
    mehr(-da);
    if (signal?.aborted) throw abgebrochen();
    if (still) throw new Ladefehler('langsam', 'Die Verbindung ist zu langsam oder hängt', `${i}: ${STILLE / 1000} s nichts`);
    if (e instanceof Ladefehler) throw e;
    throw navigator.onLine === false ? new Ladefehler('offline', 'Keine Internetverbindung', e?.message) : new Ladefehler('server', 'Der Server ist gerade nicht erreichbar', `${i}: ${e?.name}: ${e?.message}`);
  } finally { clearTimeout(uhr); signal?.removeEventListener('abort', halt); }
}
const pause = (ms, signal) => new Promise((gut, schlecht) => {
  const weg = () => { clearTimeout(u); removeEventListener('online', los); signal?.removeEventListener('abort', ab); }, los = () => { weg(); gut(); }, ab = () => { weg(); schlecht(abgebrochen()); };
  const u = setTimeout(los, ms);
  addEventListener('online', los); signal?.addEventListener('abort', ab);
});
const VERSUCHE = [1000, 3000, 8000, 15000];
async function hartnaeckig(tu, signal) {
  for (let n = 0; ; n++) {
    try { return await tu(); } catch (e) { if (signal?.aborted || !(e instanceof Ladefehler) || e.art === 'platz' || n >= VERSUCHE.length) throw e; await pause(VERSUCHE[n], signal); }
  }
}

export const vollstaendig = async () => !(await fehlende()).length;
/** Wie viel schon da ist (0–1), auch wenn ein anderes Fenster lädt */
export const anteilDa = async () => 1 - (await fehlende()).reduce((s, i) => s + groesse(i), 0) / GROESSE;
/** Lädt, was fehlt. fortschritt(0–1) laufend. Jedes Stück bekommt mehrere Versuche. Wirft Ladefehler oder AbortError, Geladenes bleibt. */
export async function lade({ signal, fortschritt = () => {} } = {}) {
  const offen = await hartnaeckig(fehlende, signal), innen = new AbortController(), halt = () => innen.abort();
  let da = GROESSE - offen.reduce((s, i) => s + groesse(i), 0), zuletzt = 0;
  const melde = () => { if (da >= GROESSE || Date.now() - zuletzt > 200) { zuletzt = Date.now(); fortschritt(Math.min(1, da / GROESSE)); } };
  signal?.addEventListener('abort', halt);
  if (signal?.aborted) halt();
  melde();
  const einer = async () => {
    for (let i; (i = offen.shift()) != null;) {
      const p = await hartnaeckig(() => hole(i, innen.signal, n => { da += n; melde(); }), innen.signal);
      await hartnaeckig(() => mitDb('readwrite', s => s.put(p, name(i))), innen.signal);
    }
  };
  // Gibt einer auf, hört auch der andere auf. Sonst lädt er weiter, während schon ein Fehler dasteht.
  try { await Promise.all([einer(), einer()].map(p => p.catch(e => { halt(); throw e; }))); } finally { signal?.removeEventListener('abort', halt); }
  // Reste eines früheren Modells wegräumen, erst wenn das neue ganz da ist
  await mitDb('readwrite', s => { const r = s.getAllKeys(); r.onsuccess = () => r.result.filter(k => !String(k).startsWith(STAND + '/')).forEach(k => s.delete(k)); return r; }).catch(() => {});
}
/** Für den Arbeiter: { kern, modell } oder null, wenn etwas fehlt (iOS räumt manchmal auf) */
export async function lies() {
  if ((await fehlende()).length) return null;
  const d = await db();
  try {
    const hol = i => new Promise((gut, schlecht) => { const r = d.transaction('teile').objectStore('teile').get(name(i)); r.onsuccess = () => gut(r.result); r.onerror = () => schlecht(r.error); });
    const modell = new Uint8Array(BYTES);
    for (let i = 0; i < SUMMEN.length; i++) modell.set(new Uint8Array(await hol(i)), i * STUECK);     // Stück für Stück, damit nie doppelt so viel im Speicher liegt
    return { kern: await hol('kern'), modell };
  } finally { d.close(); }
}
export const loesche = () => mitDb('readwrite', s => s.clear());
