# Geschmack und Regeln

Jeder Agent liest diese Datei zuerst, danach `FORTSCHRITT.md`.

## Design
- Dunkles iOS-Design: Hintergrund fast schwarz, Kacheln `#18181A`-artig mit feinem hellem Rand, Radius ca. 22 px, Schrift **Inter** (liegt in `fonts/`), Zahlen mit `tabular-nums`.
- Farben: Blau `#0A84FF`, Grün `#30D158`, Orange `#FF9F0A`, Lila `#BF5AF2`, Rot `#FF453A`, Hellblau `#64D2FF`, Türkis `#5FE3D0` (nur Lernen), Grau-Text `#8E8E93`.
- Kachel-Überschriften klein, in Großbuchstaben, gesperrt.
- Links sehen nicht wie Links aus: kein Unterstrich, nur ein grauer Pfeil `›`.
- Rund, aufgeräumt, Apple-Stil, überall genug Luft. Wenig Text.
- Kurze, weiche Animationen, sofortige Reaktion, kein Flackern, kein Springen.
- Tippflächen mindestens 44 px. In dichten Listen der iPad-Queransicht zählt die ganze Zeile.
- Mag Ruben nicht: verbuggt, unübersichtlich, Sachen suchen müssen, „zusammengebastelte KI-Web-App“, Ruckeln, Zoomen aus Versehen, Seiten, die sich seitlich verschieben, abgeschnittene Beschriftungen.
- **Plan per Sprache:** Erst Vorschau, dann „Übernehmen“, immer mit „Rückgängig“. Schule und Termine verschiebt die App nie von sich aus. Annahmen („dauert 2 Std“) stehen dabei. Neue Sätze zuerst als Test in `tests/planbefehl.test.mjs`.
- Ruben setzt beim Lernen keine Uhrzeiten selbst. Das Dashboard schlägt vor, er bestätigt. Was er selbst verschiebt, bleibt liegen.

## Zielgeräte
- **iPad quer (1366 × 1024 und 1180 × 820)** ist die Hauptansicht: alles ohne Scrollen auf einem Bildschirm, wie der Entwurf.
- iPad hoch: 2 Spalten. iPhone 15 Pro (393 × 852) hat eine eigene Ansicht: fester Kopf, feste Leiste unten, senkrechter Tagesplan. Nichts abgeschnitten.
- **Kein Gummiband:** Die Seite selbst rollt nie, beim Wischen bewegt sich nur, was rollen soll (`js/rand.js` und die Regeln oben in `css/app.css`). Neue Rollbereiche dort eintragen.
- **Eingabefeld nie verdeckt:** Das aktive Feld ist immer ganz über der Tastatur zu sehen, in jedem Fenster, in jeder Kachel, nach dem Drehen und mit angesteckter oder schwebender Tastatur. Geregelt in `js/tastatur.js` und `js/blatt.js`, neue Fenster nur über `blatt()` bauen. Gilt genauso für die Schul-App.
- **Tastatur nur auf Antippen:** Kein Fenster holt sie von selbst, auch nicht nach dem Mikro. Nie `focus()` auf ein Textfeld beim Öffnen.
- **Alles ist antippbar:** Jeder Eintrag und jede Anzeige öffnet das passende Fenster, nie das falsche und nie nichts. Kacheln und Zeilen haben dafür `data-sonst` (`js/akt.js`).
- **Fenster wie in iOS:** genau eine Bewegung, nur `transform`. Kein Höhenwechsel, kein Neuaufbau, kein Weichzeichnen, keine zweite CSS-Animation während der Fahrt. Die Seite dahinter steht still. Test: „Fenster fahren ruhig“.
- **Ränder:** Höhe und sichere Bereiche nur über `--hoehe`, `--oben` und `--unten` (`js/hoehe.js`), nie direkt `100vh` oder `env(…)`. Einzige Ausnahme ist `--schirm` in `css/app.css`: In der App vom Home-Bildschirm muss `html` `100vh` hoch sein, sonst bleibt auf dem iPhone unten ein leerer Streifen.
- **Namen bleiben zu sehen:** Rollt der Tagesplan, wandert der Name eines langen Blocks mit. Nie eine große Farbfläche ohne Namen.
- **Nach dem Drehen** sitzt schon das erste Bild, nichts rückt nach.
- **Angefangenes geht nie verloren:** Jedes Fenster mit Texteingabe sichert beim Tippen einen Entwurf (`js/entwurf.js`) und geht nach einem Neustart damit wieder auf. Nie für Passwörter und Zugangsschlüssel.
- Immer mit Rändern für Notch und Home-Balken testen (`rand` in `tests/hilfen.mjs`): iPad oben 24 und 32, unten 20.
- **Volle Kacheln:** Listen mit `data-passend` verstecken nie etwas. Passt nicht alles, rollt die Liste in der Kachel mit weichem Rand. `data-passend="eng"` rückt vorher zusammen (Gewohnheiten: bis 6 ganz zu sehen, ab 7 in normaler Größe rollen). Nie so klein machen, dass Namen unlesbar werden. Prüfdaten dafür: `stress()` in `tests/platzhalter.mjs`.
- **iOS 26 legt oben einen Schleier** über Apps vom Home-Bildschirm, bis gut 40 px unter die Statusleiste. Dort steht nie etwas Wichtiges (`--luft` in `css/app.css`).
- Texte nie mitten im Wort kürzen oder trennen, Uhrzeiten nie umbrechen. Jeder Eintrag im Tagesplan zeigt immer Name und Uhrzeit, auch wenn er nur 15 Minuten lang ist.
- **Gehirn:** Nur echte Dateien sind Punkte, nur echte `[[Links]]` sind Linien. Keine Deko-Punkte. Im Vollbild füllt es den ganzen Bildschirm.
- **Athlytic geht vor:** immer zuerst dessen eigener Wert, erst ohne ihn schätzen. Was dort noch nicht berechnet ist, steht als 0 mit „noch nicht berechnet“ da, nie als alter Wert.
- Nichts von Hand eintragen, was sich automatisch holen lässt (Gesundheit, Limits, Status). Fenster und Eingaben wie in iOS: von unten hoch, neue Einträge direkt in der Liste.
- Leere Kacheln: kurze fette Zeile, darunter ein Satz, was man tun kann.

## Arbeiten
- Immer zuerst `git pull`. Nie zwei Agenten gleichzeitig am selben Repo.
- Kleinkram selbst entscheiden. Große Änderungen und alles, was Geld kostet, als Frage in `FORTSCHRITT.md`.
- Selbst gründlich testen, Ursache messen statt raten. Ehrlich sagen, was nur im Emulator getestet ist.
- Jeden Tipp auch in **WebKit** testen (`tests/webkit.test.mjs`), quer, hoch und schmal. Chromium allein übersieht Fehler, die Ruben auf dem iPad hat.
- Bei jeder Änderung die Version in `js/version.js` **und** `sw.js` hochzählen, sonst kommt sie nicht auf dem iPad an.
- Pakete nur, wenn seriös und nötig. Alles in `FORTSCHRITT.md` protokollieren.
- Mit Ruben: Deutsch, kurz, direkt. Anleitungen Schritt für Schritt.

## Sicherheit
- Dieses Repo ist **öffentlich**. Keine Termine, To-dos, Gesundheitswerte, Noten, Orte oder Notizen hinein, auch nicht als Beispiel oder Screenshot. Tests benutzen nur `tests/platzhalter.mjs`.
- Persönliche Daten liegen nur auf dem Gerät und im privaten Repo `zentrale` (Ordner `dashboard-daten/`).
- Zugangsschlüssel nie in Code, Chat oder Commit. Er liegt nur im `localStorage` des Geräts.
- Alle Apps unter `rubexskill.github.io` teilen sich den Gerätespeicher. Dort nie fremden Code einbauen.
- Texte aus Dateien immer über `html` aus `js/hilfe.js` einsetzen (maskiert automatisch), Links immer durch `sichererLink`.
