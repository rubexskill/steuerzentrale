# Lizenzen

Alles Fremde in dieser App. Zur Laufzeit wird nur das Sprachmodell nachgeladen (einmal, siehe unten).

## Inter (Schrift, `fonts/inter.woff2`)
SIL Open Font License 1.1, Volltext in `fonts/LICENSE-Inter.txt`. Quelle: npm `@fontsource-variable/inter` 6.0.0.

## Körper-Pfade (`js/koerper-pfade.js`)
Quelle: npm `react-native-body-highlighter` 3.2.0. Nur die Zeichenpfade, kein Programmcode.

> MIT License
> 
> Copyright (c) 2022 ELABBASSI Hicham
> 
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
> 
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
> 
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

## Wetterdaten
[Open-Meteo.com](https://open-meteo.com/), CC BY 4.0.

## Spracherkennung (`hoeren/`)
**Modell:** NVIDIA NeMo „STT De FastConformer Hybrid Large P&C“ ([Quelle](https://huggingface.co/nvidia/stt_de_fastconformer_hybrid_large_pc)), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Verändert: von csukuangfj (k2-fsa) nach ONNX umgewandelt und auf 8 Bit verkleinert ([Datei](https://huggingface.co/csukuangfj/sherpa-onnx-nemo-stt_de_fastconformer_hybrid_large_pc-int8)). `woerter.txt` gehört dazu. Das Modell liegt nicht in diesem Repo, die App lädt es einmal von dort, fester Stand mit Prüfsummen.

**Laufzeit:** npm `onnxruntime-web` 1.31.1 (`ort.wasm.min.mjs`, `ort-wasm-simd-threaded.mjs`, `ort-wasm-simd-threaded.wasm`), MIT License, Copyright (c) Microsoft Corporation. Es gilt derselbe Lizenztext wie oben bei den Körper-Pfaden.
