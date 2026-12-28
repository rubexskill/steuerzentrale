// Spracherkennung auf dem Gerät: alles außer dem Modell selbst
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { schoen, zuText, liesSilben, ZAHLEN } from '../hoeren/text.js';
import { merkmale, auf16k } from '../hoeren/merkmale.js';
import { WOERTER } from '../hoeren/wortliste.js';

const S = liesSilben(fs.readFileSync(new URL('../hoeren/woerter.txt', import.meta.url), 'utf8'));
/** Baut eine Modell-Ausgabe: je Bild Silben mit Wahrscheinlichkeit, Rest sehr unwahrscheinlich */
function ausgabe(bilder) {
  const L = new Float32Array(bilder.length * 1025).fill(-14);
  bilder.forEach((b, i) => { for (const [s, p] of Object.entries(b)) L[i * 1025 + (s === '_' ? 1024 : S.nach.get(s))] = Math.log(p); });
  return [L, bilder.length];
}
const zerlege = w => { const aus = []; for (let i = 0; i < w.length;) { let j = Math.min(w.length, i + S.max); while (!S.nach.has(w.slice(i, j))) j--; aus.push(w.slice(i, j)); i = j; } return aus; };

test('Schön schreiben: Uhrzeiten, Datum, Zahlen, Satzzeichen, neue Rechtschreibung', () => {
  for (const [a, b] of [
    ['am Freitag ist um achtzehn Uhr dreißig Training .', 'Am Freitag ist um 18:30 Uhr Training'], ['die Klausur ist am zwölften Januar', 'Die Klausur ist am 12. Januar'],
    ['ich muß drei Stunden vorher los , und dann heim .', 'Ich muss 3 Stunden vorher los, und dann heim'], ['Mathe Seite zweiundvierzig Nummer drei', 'Mathe Seite 42 Nummer 3'],
    ['um halb vier einen Termin', 'Um halb vier einen Termin'], ['ein Uhr', '1 Uhr'], ['acht Uhr fünf', '8:05 Uhr'], ['ich habe ein Ei und zwei Brote', 'Ich habe ein Ei und zwei Brote'], ['eine Stunde', 'Eine Stunde'], ['zwanzig Uhr ins Bett', '20 Uhr ins Bett'], ['', ''],
  ]) assert.equal(schoen(a), b);
  assert.equal(ZAHLEN.get('einundzwanzig'), 21); assert.equal(ZAHLEN.get('hundertfünfzig'), 150);
});
test('Lesen: doppelte Silben zählen einmal, Pause trennt', () => {
  const [L, n] = ausgabe([{ '▁die': .9 }, { '▁die': .9 }, { _: .9 }, { '▁die': .9 }, { _: .9 }]);
  assert.equal(zuText(L, n, S), 'Die die');
});
test('Fachwörter: knapp Verhörtes wird ersetzt, klar Gesagtes nie', () => {
  const Z = zerlege('▁Mathe'), F = zerlege('▁Matte');
  // Stellen, an denen sich beide unterscheiden: das Falsche etwas wahrscheinlicher
  const beide = (p, q) => Array.from({ length: Math.max(Z.length, F.length) }, (_, i) => (Z[i] === F[i] ? { [Z[i]]: .9 } : { ...(F[i] && { [F[i]]: p }), ...(Z[i] && { [Z[i]]: q }), _: .01 })).flatMap(b => [b, { _: .9 }]);
  assert.equal(zuText(...ausgabe(beide(.6, .2)), S, WOERTER), 'Mathe');
  assert.equal(zuText(...ausgabe(beide(.6, .2)), S, []), 'Matte');
  assert.equal(zuText(...ausgabe(beide(.98, 1e-6)), S, WOERTER), 'Matte');
});
test('Fachwörter schlucken keine kleinen Wörter daneben', () => {
  const satz = ['▁Klausur', '▁in', '▁Geschichte'].flatMap(zerlege).flatMap(s => [{ [s]: .8, _: .1 }, { _: .8 }]);
  assert.equal(zuText(...ausgabe(satz), S, WOERTER), 'Klausur in Geschichte');
});
test('Merkmale: Größe, je Band normiert, Stille und kurzer Ton machen nichts kaputt', () => {
  const ton = Float32Array.from({ length: 16000 }, (_, i) => Math.sin(i * .2) * (i % 4000) / 8000), { daten, bilder } = merkmale(ton);
  assert.equal(bilder, 101); assert.equal(daten.length, 8080); assert.ok(daten.every(Number.isFinite));
  const z = daten.slice(0, 101), m = z.reduce((a, b) => a + b) / 101; assert.ok(Math.abs(m) < 1e-3);
  for (const n of [0, 1, 200, 1000]) assert.ok(merkmale(new Float32Array(n)).daten.every(Number.isFinite));
});
test('48 und 44,1 kHz auf 16 kHz: Ton bleibt gleich hoch, zu Hohes verschwindet', () => {
  for (const r of [48000, 44100]) {
    const mach = f => auf16k(Float32Array.from({ length: r }, (_, i) => Math.sin(2 * Math.PI * f * i / r)), r), kraft = t => Math.sqrt(t.slice(100, -100).reduce((s, x) => s + x * x, 0) / (t.length - 200));
    const t = mach(1000); assert.ok(Math.abs(t.length - 16000) < 2); assert.ok(Math.abs(kraft(t) - .707) < .02);
    let n = 0; for (let i = 101; i < t.length - 100; i++) if (t[i - 1] < 0 && t[i] >= 0) n++; assert.ok(Math.abs(n - 987) < 4, String(n));
    assert.ok(kraft(mach(11000)) < .02);
  }
});
