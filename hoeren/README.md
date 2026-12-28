# hoeren: Sprechen ohne Tastatur

Macht aus Gesprochenem Text, direkt auf dem Gerät. Gemeinsame Bibliothek für Dashboard, Gym-App und Schul-App. Sie braucht nichts vom Dashboard.

**Warum:** Apple sperrt die Spracherkennung (`webkitSpeechRecognition`) für Apps vom Home-Bildschirm ([WebKit 225298](https://bugs.webkit.org/show_bug.cgi?id=225298)). Das Mikrofon geht dort trotzdem.

## Einbinden (gleiche Adresse, kein Kopieren)
```js
import * as hoeren from '/steuerzentrale/hoeren/hoeren.js';

if (hoeren.stand().art === 'fehlt') hoeren.lade();              // einmal 147 MB, im Hintergrund, geht nach Abbruch weiter
hoeren.beiStand(s => zeige(s.art, s.anteil));                   // 'laedt' mit anteil 0–1, dann 'da'. Bei 'fehlt' steht in s.fehler der Grund

knopf.onclick = () => {                                         // muss direkt aus dem Tippen kommen
  if (!hoeren.bereit()) return feld.focus();                    // Ersatz: Diktat der Tastatur
  const lauf = hoeren.hoereZu({
    woerter: ['Vokabeltest', 'Erdkunde'],                       // eigene Fachwörter, bleiben auf dem Gerät
    los: () => zeigeAufnahme(), zwischen: t => { feld.value = t; }, laut: p => pegel(p),
    fertig: ({ text, fehler }) => { if (text) feld.value = text; else if (fehler) feld.focus(); },
  });
  // lauf.stopp() = fertig, lauf.weg() = abbrechen
};
```
`fertig` kommt genau einmal. Fehler: `not-allowed` (Mikrofon abgelehnt), `audio-capture` (belegt), `keins`, `geraet`, `fehlt` (Modell weg, neu laden). Weiteres: `waermeVor()`, `messungen()`, `loesche()`, `nochmal()` nach „schwach“.

**Content-Security-Policy der App** muss erlauben: `script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'`.

**Service Worker der App** darf `/hoeren/modell/` und die `.wasm` nicht zwischenspeichern (147 MB doppelt). Er sieht auch Anfragen an `/steuerzentrale/hoeren/`.

**Offline:** Modell und `.wasm` liegen in IndexedDB. Die kleinen Dateien dieses Ordners (Liste in `sw.js`) muss der Service Worker der jeweiligen App selbst zwischenspeichern.

**Einmal laden:** Auf iPhone und iPad hat jede App vom Home-Bildschirm einen eigenen Speicher. Dort lädt jede App das Modell also einmal für sich. Im normalen Browser teilen sich alle Apps unter `rubexskill.github.io` dieselbe Kopie.

## Dateien
| Datei | Aufgabe |
|---|---|
| `hoeren.js` | Schnittstelle: Stand, Laden, Mikrofon, Pausen erkennen |
| `modell.js` | Laden in Stücken mit Prüfsumme, mehrere Versuche, echte Fehlergründe, IndexedDB |
| `modell/` | das Modell in 32 Stücken. Nicht direkt von Hugging Face laden: Bei der Umleitung verliert WebKit die `Range`-Angabe |
| `arbeiter.js` | rechnet im Hintergrund |
| `merkmale.js`, `text.js`, `wortliste.js` | Ton → Merkmale, Modell-Ausgabe → Text, Fachwörter |
| `mitschnitt.js` | holt den Ton vom Mikrofon |
| `ort*`, `woerter.txt` | Laufzeit und Silben, siehe `LIZENZEN.md` |
