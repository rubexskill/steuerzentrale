# Steuerzentrale

Dashboard für das iPad: nächster Schritt, Tagesplan, Termine, To-dos, Projekte, Schule, Gym, Gewohnheiten, Ideen-Inbox, Notiz-Netz und Wetter auf einen Blick.

Web-App ohne Build-Schritt: reines HTML, CSS und JavaScript. Startet offline und lässt sich zum Home-Bildschirm hinzufügen. Persönliche Daten stehen nicht in diesem Repo.

- Regeln und Design: [GESCHMACK.md](GESCHMACK.md)
- Stand und Fragen: [FORTSCHRITT.md](FORTSCHRITT.md)
- Fremde Bestandteile: [LIZENZEN.md](LIZENZEN.md)

## Testen
```
node --test tests/{einheit,lernen,planbefehl,planer,ablaeufe,schieben,gym,gesundheit,hoeren,routinen}.test.mjs   # Logik
node tests/browser.test.mjs             # Bedienung und Aussehen (braucht Playwright)
node tests/browser.test.mjs '' 1/3      # nur ein Drittel (2/3 und 3/3 daneben starten = schneller)
node tests/webkit.test.mjs "" 1/4       # dasselbe in WebKit, dem Kern von Safari (apt install webkit2gtk-driver xvfb gstreamer1.0-plugins-good)
node tests/screenshots.mjs              # Bilder in screenshots/ neu machen
```

## Aufbau
| Datei | Aufgabe |
|---|---|
| `js/app.js` | Start, Uhr, Service Worker |
| `js/kacheln/*.js` | je eine Kachel |
| `js/speicher.js` | Daten im Gerät |
| `js/sync.js`, `js/mischen.js`, `js/github.js` | Abgleich mit dem privaten Repo |
| `js/koerper.js`, `js/figur.js` | Körpermodell und Wetterfigur (SVG) |
| `js/hoehe.js`, `js/rand.js` | Bildschirmhöhe und Ränder auf iOS, kein Gummiband |
| `js/lernen.js`, `js/klausur.js` | Lernstand rechnen, Klausur-Ansicht und Lernblöcke |
| `js/lernplantext.js`, `js/verteilen.js`, `js/pool.js` | Lern-Pool: Text lesen, auf freie Zeit verteilen, Oberfläche |
| `js/vorlage.js` | Tagesvorlagen hinter dem Plan |
| `js/info.js` | Info-Fenster beim Antippen: Blöcke, feste Zeiten, Termine, Freizeit |
| `js/routinen.js` | Schritte mit genauen Uhrzeiten und Haken (rechnet nur) |
| `js/uebungsnamen.js` | Namen der Übungen aus der Gym-App |
| `js/planbefehl.js`, `js/planer.js`, `js/planwunsch.js` | Plan per Sprache: Satz verstehen, Tag rechnen, Vorschau |
| `js/ablaeufe.js`, `js/ablauffenster.js` | Abläufe („vor jedem Spiel …“): rechnen und verstehen, ansehen und ändern |
| `hoeren/` | Spracherkennung auf dem Gerät, auch für andere Apps ([Anleitung](hoeren/README.md)) |
| `js/sprache.js`, `js/mikro.js`, `js/hoerwahl.js` | Mikro-Knöpfe, Laden und Einstellungen der Spracherkennung |
| `js/schieben.js` | „Verschlafen / Rest schieben“: Linie ziehen (gerechnet in `js/planer.js`) |
| `js/protokoll.js` | Fehlerprotokoll in den Einstellungen, nur auf dem Gerät |
| `js/netz.js`, `js/netz3d.js` | Notiz-Netz: Daten und flache Ansicht, 3D-Ansicht (WebGL) |
| `sw.js` | Offline-Start und Updates |
