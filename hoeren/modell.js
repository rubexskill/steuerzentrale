// Das Sprachmodell: einmal in Stücken laden, prüfen, im Gerät behalten (IndexedDB). Bricht das Laden ab, geht es beim nächsten Mal dort weiter.
// IndexedDB statt Cache, weil andere Apps auf derselben Adresse beim Aufräumen den Cache leeren können.
//
// Modell: NVIDIA „stt_de_fastconformer_hybrid_large_pc“ (CC BY 4.0), für ONNX umgewandelt und verkleinert von csukuangfj (k2-fsa).
// Fester Stand (Commit) und Prüfsumme je Stück: Es kann also nie etwas anderes geladen werden.
export const STAND = 'fastconformer-de-1';
const QUELLE = 'https://huggingface.co/csukuangfj/sherpa-onnx-nemo-stt_de_fastconformer_hybrid_large_pc-int8/resolve/e8069b7f76b407780f1aca3388ec2a53f57a2603/model.int8.onnx';
const BYTES = 131652945, STUECK = 4194304;
const SUMMEN = `485e472417c44943c399b632 5f8b052faffce590320647cd de64aed8adf6538ab9b29252 ba221e80ab215230f02c5707 a8a23a04d709a6580896a596 816aede8453caa47168b17cc b9884d5b35cd9a54171e0580 96fb492a35446fe23c4db6bc 14b4cc3c047710b7549cd22d 41645454dbb2d0ded3e666d4 aa4f52b2215b95fe894798fc 863d7589c1d18e6560f663e7 43cb6ae4cd700ea5fb04a61f 7a4fc66cf659de16359e0cb5 c5c429acce1908b5f87874ac d5884e9088e8d000f1a84a50 2549112479591d2c5cf159c5 fa6118887c756d96d3e8fbaf 6a9cf5828a32ed242a6c8469 270c637c37e5589a1f5050c4 4e282577338ac9ee5be6abea d9c3c98e50515dcf815881a2 63c6c355930176d6c96f6cad 13194760c202c0a4af39748c e640f85dbcc8345e62773942 4b275c2cae6f96aafc9239c1 82374158fc7a732c063f268a fdda376d128a94b2080fc9c3 3c8efccad7c0d872da770a33 e53c1acf3a0a2342128d88de 6a0358fea85c396d34a86f9f be90d5fd6a2e61a9113225c1`.split(' ');
const KERN = new URL('ort-wasm-simd-threaded.wasm', import.meta.url).href, KERNBYTES = 14848852;
export const GROESSE = BYTES + KERNBYTES;

const db = () => new Promise((gut, schlecht) => {
  const r = indexedDB.open('hoeren', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('teile');
  r.onsuccess = () => gut(r.result); r.onerror = () => schlecht(r.error); r.onblocked = () => schlecht(new Error('Speicher belegt'));
});
async function mitDb(art, f) {
  const d = await db();
  try { return await new Promise((gut, schlecht) => { const t = d.transaction('teile', art), r = f(t.objectStore('teile')); t.oncomplete = () => gut(r?.result); t.onerror = t.onabort = () => schlecht(t.error ?? new Error('Speicher voll')); }); }
  finally { d.close(); }
}
const name = i => `${STAND}/${i}`;
const fehlende = async () => { const da = new Set(await mitDb('readonly', s => s.getAllKeys())); return ['kern', ...SUMMEN.keys()].filter(i => !da.has(name(i))); };
const summe = async p => [...new Uint8Array(await crypto.subtle.digest('SHA-256', p))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 24);
const groesse = i => (i === 'kern' ? KERNBYTES : Math.min(STUECK, BYTES - i * STUECK));

async function hole(i, signal) {
  if (i === 'kern') { const a = await fetch(KERN, { signal }); if (!a.ok) throw new Error(`Laden: ${a.status}`); return a.arrayBuffer(); }
  const von = i * STUECK, a = await fetch(QUELLE, { signal, headers: { Range: `bytes=${von}-${von + groesse(i) - 1}` }, referrerPolicy: 'no-referrer', credentials: 'omit' });
  if (a.status !== 206) throw new Error(`Laden: ${a.status}`);
  const p = await a.arrayBuffer();
  if (p.byteLength !== groesse(i) || await summe(p) !== SUMMEN[i]) throw new Error('Laden: Prüfsumme falsch');
  return p;
}

export const vollstaendig = async () => !(await fehlende()).length;
/** Lädt, was fehlt. fortschritt(0–1) nach jedem Stück. Wirft bei Fehler oder Abbruch, Geladenes bleibt. */
export async function lade({ signal, fortschritt = () => {} } = {}) {
  const offen = await fehlende();
  let rest = offen.reduce((s, i) => s + groesse(i), 0);
  fortschritt(1 - rest / GROESSE);
  const einer = async () => { for (let i; (i = offen.shift()) != null;) { const p = await hole(i, signal); await mitDb('readwrite', s => s.put(p, name(i))); rest -= groesse(i); fortschritt(1 - rest / GROESSE); } };
  await Promise.all([einer(), einer()]);
  // Reste eines früheren Modells wegräumen, erst wenn das neue ganz da ist
  await mitDb('readwrite', s => { const r = s.getAllKeys(); r.onsuccess = () => r.result.filter(k => !String(k).startsWith(STAND + '/')).forEach(k => s.delete(k)); });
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
