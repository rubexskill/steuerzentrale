// Rechnet im Hintergrund, damit die Oberfläche nie stockt. Nachrichten:
//   { art: 'bereit' }                                  → { art: 'bereit', ms } | { art: 'fehler', text, fehlt }
//   { art: 'ton', nr, ton, rate, woerter }             → { art: 'text', nr, text, ms, sekunden } | { art: 'fehler', nr, text }
import * as ort from './ort.wasm.min.mjs';
import { merkmale, auf16k, RATE } from './merkmale.js';
import { liesSilben, zuText } from './text.js';
import { lies } from './modell.js';

let sitzung = null, silben;
async function starte() {
  const t0 = performance.now(), da = await lies();
  if (!da) throw Object.assign(new Error('Modell fehlt'), { fehlt: true });
  // Nur WebAssembly, ein Faden. Kein WebGPU: Damit läuft auf iOS 26 der Speicher voll (onnxruntime 26827 und 33516).
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = new URL('./', import.meta.url).href;
  ort.env.wasm.wasmBinary = da.kern;
  silben = liesSilben(await (await fetch(new URL('woerter.txt', import.meta.url))).text());
  const s = await ort.InferenceSession.create(da.modell, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  await rechne(s, new Float32Array(RATE / 2));          // Einmal leer laufen lassen, dann ist der erste echte Satz schon schnell
  return { s, ms: performance.now() - t0 };
}
async function rechne(s, ton) {
  const { daten, bilder } = merkmale(ton);
  const e = { audio_signal: new ort.Tensor('float32', daten, [1, 80, bilder]), length: new ort.Tensor('int64', [BigInt(bilder)], [1]) }, a = (await s.run(e)).logprobs;
  const L = a.data;
  a.dispose?.();
  return { L, n: a.dims[1] };
}
/** Leise Aufnahmen anheben, Stille vorn und hinten kürzen macht schneller */
function richte(ton) {
  let max = 0;
  for (const x of ton) { const a = Math.abs(x); if (a > max) max = a; }
  if (max < .002) return null;
  if (max < .5) { const f = Math.min(8, .5 / max); for (let i = 0; i < ton.length; i++) ton[i] *= f; }
  return ton;
}

const bereit = () => (sitzung ??= starte());
let reihe = Promise.resolve();
const kanal = globalThis.self;
if (kanal?.postMessage && !globalThis.document) kanal.onmessage = ({ data: d }) => {
  reihe = reihe.then(async () => {
    try {
      const { s, ms } = await bereit();
      if (d.art === 'bereit') return kanal.postMessage({ art: 'bereit', ms });
      const t0 = performance.now(), ton = richte(auf16k(d.ton, d.rate)), sekunden = d.ton.length / d.rate;
      const text = ton && ton.length > RATE * .2 ? (({ L, n }) => zuText(L, n, silben, d.woerter))(await rechne(s, ton)) : '';
      kanal.postMessage({ art: 'text', nr: d.nr, text, ms: performance.now() - t0, sekunden });
    } catch (e) { sitzung = null; kanal.postMessage({ art: 'fehler', nr: d.nr, text: String(e?.message ?? e).slice(0, 200), fehlt: !!e?.fehlt }); }
  });
};
