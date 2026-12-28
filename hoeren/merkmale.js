// Ton → Merkmale für das Modell (NeMo: 80 Mel-Bänder, 25-ms-Fenster, 10-ms-Schritt, je Band normiert). Reine Rechnung, ohne Oberfläche.
export const RATE = 16000;
const N = 512, FENSTER = 400, SCHRITT = 160, BAENDER = 80;

const hann = Float64Array.from({ length: FENSTER }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (FENSTER - 1)));
// Slaney-Mel wie in librosa: bis 1000 Hz gerade, darüber logarithmisch
const zuMel = f => (f < 1000 ? f * 3 / 200 : 15 + Math.log(f / 1000) / (Math.log(6.4) / 27));
const zuHz = m => (m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27));
const filter = (() => {
  const max = zuMel(RATE / 2), eck = Array.from({ length: BAENDER + 2 }, (_, i) => zuHz(max * i / (BAENDER + 1)));
  return Array.from({ length: BAENDER }, (_, b) => {
    const [l, m, r] = eck.slice(b, b + 3), liste = [];
    for (let k = 0; k <= N / 2; k++) {
      const f = k * RATE / N, w = Math.max(0, Math.min((f - l) / (m - l), (r - f) / (r - m))) * 2 / (r - l);
      if (w > 0) liste.push(k, w);
    }
    return liste;
  });
})();

// FFT an Ort und Stelle, Länge N
const cos = new Float64Array(N / 2), sin = new Float64Array(N / 2), dreh = new Uint16Array(N);
for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / N); sin[i] = -Math.sin(2 * Math.PI * i / N); }
for (let i = 0, bits = Math.log2(N); i < N; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << (bits - 1 - b); dreh[i] = r; }
function fft(re, im) {
  for (let i = 0; i < N; i++) { const j = dreh[i]; if (j > i) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let g = 2; g <= N; g *= 2) {
    const h = g / 2, s = N / g;
    for (let a = 0; a < N; a += g) for (let k = 0; k < h; k++) {
      const c = cos[k * s], d = sin[k * s], p = a + k, q = p + h, x = re[q] * c - im[q] * d, y = re[q] * d + im[q] * c;
      re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y;
    }
  }
}

/** ton: Float32Array mit 16 kHz → { daten: Float32Array(80 × bilder), bilder } */
export function merkmale(ton) {
  const bilder = Math.floor(ton.length / SCHRITT) + 1, daten = new Float32Array(BAENDER * bilder), re = new Float64Array(N), im = new Float64Array(N);
  const wert = i => { if (i < 0) i = -i; if (i >= ton.length) i = 2 * ton.length - 2 - i; return i >= 0 && i < ton.length ? ton[i] - (i ? 0.97 * ton[i - 1] : 0) : 0; };
  for (let b = 0; b < bilder; b++) {
    const start = b * SCHRITT - FENSTER / 2, rand = (N - FENSTER) / 2;
    re.fill(0); im.fill(0);
    for (let i = 0; i < FENSTER; i++) re[rand + i] = wert(start + i) * hann[i];
    fft(re, im);
    for (let m = 0; m < BAENDER; m++) {
      const f = filter[m]; let s = 0;
      for (let i = 0; i < f.length; i += 2) { const k = f[i]; s += (re[k] * re[k] + im[k] * im[k]) * f[i + 1]; }
      daten[m * bilder + b] = Math.log(s + 2 ** -24);
    }
  }
  for (let m = 0; m < BAENDER; m++) {
    const z = daten.subarray(m * bilder, (m + 1) * bilder);
    let mittel = 0, streu = 0;
    for (const x of z) mittel += x; mittel /= bilder;
    for (const x of z) streu += (x - mittel) ** 2;
    streu = Math.sqrt(streu / Math.max(1, bilder - 1)) + 1e-5;
    for (let i = 0; i < bilder; i++) z[i] = (z[i] - mittel) / streu;
  }
  return { daten, bilder };
}

/** Auf 16 kHz bringen: gefenstertes Sinc, filtert auch weg, was darüber liegt */
export function auf16k(ton, rate) {
  if (rate === RATE) return ton;
  const q = rate / RATE, n = Math.floor(ton.length / q), aus = new Float32Array(n), halb = Math.ceil(8 * Math.max(1, q)), g = Math.min(1, 1 / q) * .94, phasen = 64, kern = [];
  for (let p = 0; p <= phasen; p++) { const k = new Float32Array(2 * halb); for (let j = 0; j < 2 * halb; j++) { const x = j - halb + 1 - p / phasen, y = x * g * Math.PI; k[j] = Math.abs(x) >= halb ? 0 : (y ? Math.sin(y) / y : 1) * g * (.5 + .5 * Math.cos(Math.PI * x / halb)); } kern.push(k); }
  for (let i = 0; i < n; i++) { const m = i * q, z = Math.floor(m), k = kern[Math.round((m - z) * phasen)]; let s = 0; for (let j = 0, o = z - halb + 1; j < k.length; j++, o++) if (o >= 0 && o < ton.length) s += ton[o] * k[j]; aus[i] = s; }
  return aus;
}
