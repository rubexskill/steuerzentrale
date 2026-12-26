# Fortschritt

Zum Weitermachen reicht: „mach weiter“. Dann `GESCHMACK.md` und diese Datei lesen.

**App:** https://rubexskill.github.io/steuerzentrale/ (Version 6, GitHub Pages ist an)

## App einrichten (einmalig, ca. 5 Minuten)

**1. Seite einschalten:** erledigt.

**2. App aufs iPad**
1. App-Link in Safari öffnen.
2. Teilen-Symbol → **Zum Home-Bildschirm** → **Hinzufügen**.
3. Die App ab jetzt nur über das neue Symbol öffnen.

**3. Schlüssel eintragen** (in der App vom Home-Bildschirm, nicht in Safari)
1. Auf „Guten Morgen, Ruben“ tippen → Einstellungen.
2. **Schlüssel holen** tippen und bei GitHub anmelden. Name und Laufzeit sind schon ausgefüllt.
3. Bei „Repository access“ **Only select repositories** und dann nur **zentrale** wählen.
4. Bei „Permissions“ muss „Contents“ auf **Read and write** stehen.
5. Ganz unten **Generate token**, dann den Schlüssel kopieren (`github_pat_…`).
6. Zurück in die App, einfügen, **Verbinden**.
7. Unten steht jetzt ein grüner Punkt mit „Abgeglichen“.

Den Schlüssel nie in einen Chat schicken. Auf dem iPhone genauso, am besten mit einem eigenen Schlüssel.

## Fertig
- Alle Kacheln aus dem Entwurf, als installierbare App, startet auch ohne Internet
- Tagesplan: halten und ziehen, Länge an beiden Rändern ändern, Heute ↔ Morgen, Woche
- Nächster Schritt mit Timer und „Was Kleineres“
- To-dos, Gewohnheiten mit Serie, Schule, Klausur-Countdown
- Ideen-Inbox: halten und sprechen, Etikett wird erkannt; ohne Mikro öffnet sich ein Textfeld
- Wetter alle 3 Stunden, Anzieh-Tipp, Figur mit passender Kleidung, eigene Fotos pro Outfit
- Körpermodell vorne und hinten, Werte im Athlytic-Stil
- Notiz-Netz klein und groß, Notizen lesen
- Abgleich mit der Zentrale: Start, alle 5 Minuten, nach jeder Änderung. Gleichzeitige Änderungen werden zusammengeführt.
- **Neu in Version 6 – Fehler und Politur:**
  - **Datumszeile:** Der graue Schleier kommt von iOS 26 selbst, nicht aus der App. Das System legt ihn bei Apps vom Home-Bildschirm über den oberen Rand. Gruß und Datum stehen jetzt in einer Zeile darunter, das Datum ist heller. Fenster beginnen auch tiefer.
  - **Wetter:** groß „ab 11 Uhr Regen“, klein darunter „morgen“. Uhrzeiten werden nie getrennt.
  - **Zentrale-Netz:** Punkte starten als Kugel und halten Abstand. Das Netz füllt die Kachel, bleibt beim Drehen ganz im Bild und in der Mitte. Namen liegen nicht mehr auf Kugeln.
  - **Kurze Blöcke:** schmaler Strich in der Block-Farbe, Name daneben. Zwei hintereinander schreiben ihre Namen übereinander. Ist kein Platz, bleibt nur die Farbe.
  - **Texte:** enden nach einem ganzen Wort. Lange Blocknamen bekommen zwei Zeilen statt der Uhrzeit. In der Woche steht bei drei Einträgen nebeneinander nur noch die Farbe, Antippen zeigt den Namen.
  - **Einheitlich:** alle Kachel-Überschriften auf dem iPad auf einer Höhe, kleine Schrift etwas größer, leere Kacheln alle gleich aufgebaut („Nichts offen“ + was du tun kannst). Leere Klausuren und Gewohnheiten haben jetzt auch einen Hinweis.
  - **Fenster:** Knöpfe auf dem iPhone in einer Reihe statt umgebrochen, Farben und Wochentage gleichmäßig verteilt.
- **Version 5 – Lern-Pool, der sich selbst verteilt:**
  - **Einfügen:** „Lernblöcke einfügen“ in der Schule-Kachel und in jeder Klausur. Block „LERNPLAN … ENDE“ aus dem Lern-Chat hinein, Vorschau, übernehmen. Fehlt die Klausur, wird sie angelegt. Steht sie schon da, auch unter etwas längerem Namen, wird sie erkannt. Schon Eingefügtes wird übersprungen.
  - **Verteilen:** Vorschlag „So würde ich es verteilen“, dann „Übernehmen“. Rechnet im Gerät, ohne KI. Freie Zeit = Lernzeiten minus Tagesvorlage, Termine und Blöcke. Höchstens 60 Minuten am Stück, 10 Minuten Pause, Fächer im Wechsel, am Tag vor der Klausur nur Wiederholung. Was nicht passt, steht mit Grund darunter.
  - **Neu verteilen:** Überlappt ein offener Lernblock, erscheint der Knopf im Tagesplan, bei „Schule“ und in der Klausur. Nur diese Blöcke ziehen um. Selbst verschobene bleiben fest (lange drücken → „Darf wieder umziehen“).
  - **Verpasst:** kommt am nächsten Tag von allein zurück in den Pool. „Doch gemacht“ holt es zurück. Angefangene Blöcke behalten den geschafften Teil.
  - **Lernzeiten:** Einstellungen → „Lernzeiten“ (Standard 9:00–21:00, Ferien und Wochenende 2 Stunden, Schultag 1 Stunde).
  - **Lernplan erstellen** verteilt sofort, wenn zur Klausur etwas im Pool liegt. Sonst heißt der Knopf „Lernplan erstellen (über Claude)“ und legt wie bisher einen Auftrag in die Inbox.
  - Schreibt ein Claude direkt in `lernpool.json`, geht es genauso weiter.
- **Version 4 – iPad-Layout, 3D-Netz, Lernen planen, Tagesvorlagen:**
  - **Oben und unten:** Kopf liegt mit Luft unter der Statusleiste, die Kacheln gehen bis knapp über den Home-Balken, die Zeile „Abgeglichen · Einstellungen · Version“ steht klein darunter. Vermutliche Ursache: iOS meldet Apps vom Home-Bildschirm eine zu kurze Fensterhöhe. `js/hoehe.js` gleicht das aus.
  - **Gewohnheiten:** Bis 6 passen ganz in die Kachel (sie rücken zusammen), ab 7 rollt die Liste.
  - **Wetter:** „morgen ab 11 Uhr Regen“ steht ganz da, „morgen“ klein davor.
  - **Zentrale-Netz in 3D:** dreht sich selbst, ein Finger dreht, zwei Finger zoomen. In groß mit Namen, Antippen zeigt Dateiname und Inhalt. Ohne WebGL bleibt das flache Netz.
  - **Klausur antippen:** Lernstand, Countdown, Lernblöcke zum Abhaken, Themen, Material. „Lernplan erstellen“ legt einen Auftrag in die Inbox, Claude schreibt die Blöcke. In der Schule-Kachel steht „in 23 T. · 30 %“.
  - **Lernblöcke** sind türkis im Tagesplan, lassen sich verschieben und Schritt für Schritt abhaken. Der Lernstand steigt mit.
  - **Tagesvorlagen** (Ferien, Schultag) liegen schwach gestreift hinter dem Tagesplan. Claude füllt sie.
  - **Kurze Einträge** im Tagesplan (15 Minuten): Der Name steht daneben, wenn dort Platz ist. Sonst bleibt das Feld leer, Antippen zeigt ihn.
- **Version 3 – kein Gummiband, eigene iPhone-Ansicht:**
  - Auf dem iPad quer rollt die Seite gar nicht mehr. Sonst rollt nur der Inhalt, am Rand ist Schluss. Bilder lassen sich nicht ziehen, Text nur in Eingabefeldern markieren.
  - Gefunden: Mit dem Home-Balken war die Wetter-Figur höher als ihre Kachel und die Zeile „Einstellungen“ lag auf den Kacheln. Beides behoben, die Layout-Tests rechnen jetzt mit Notch und Home-Balken.
  - iPhone: Kopf mit zwei Ringen und Mikro bleibt oben, Leiste mit Heute, Plan, Inbox und Mehr bleibt unten.
  - iPhone-Tagesplan als senkrechte Zeitleiste: halten und ziehen verschiebt, der kleine Griff unten ändert die Länge. Lange drücken → „Auf morgen verschieben“.
- **Version 2 – Löschen überall** (Inbox, To-dos, Termine, Tagesplan, Hausaufgaben, Klausuren, Gewohnheiten, Projekte), auf den Kacheln und in den Listen dahinter:
  - Nach links wischen zeigt „Löschen“, ganz durchwischen löscht direkt.
  - Lange drücken öffnet „Bearbeiten“ und „Löschen“ (am PC: Rechtsklick).
  - Danach steht 5 Sekunden „Gelöscht · Rückgängig“ unten.
  - Einstellungen → „Beispiel- und Testdaten löschen“: zeigt vorher, was wegkommt. Einzelnes lässt sich abwählen.
  - Gelöschtes wird mit Zeitstempel gemerkt (`geloescht` in der jeweiligen Datei, 180 Tage). Kein Gerät holt es zurück.
- `werkzeuge/melden.mjs`: Claude Code trägt Limits und „baut gerade“ selbst ein (Anleitung in `werkzeuge/README.md`)

## Als Erstes testen (auf dem echten iPad)
**Neu in Version 6** (App einmal ganz schließen und neu öffnen, unten muss „Version 6“ stehen)
1. **iPad quer:** Ist die Datumszeile oben jetzt normal lesbar? Wenn sie noch grau ist: Screenshot an Claude.
2. **iPhone:** Ist die Datumszeile dort auch lesbar?
3. **Netz:** Füllt es die Kachel, und dreht es sich flüssig? Groß öffnen, drehen, zoomen, einen Punkt antippen.
4. **Tagesplan:** einen 15-Minuten-Strich antippen, dann halten und verschieben. Triffst du ihn gut mit dem Finger?

**Aus Version 5**
1. Im Lern-Chat den Block „LERNPLAN … ENDE“ ausgeben lassen und kopieren.
2. Bei „Schule“ auf „Lernblöcke einfügen“ → einsetzen → „Weiter“. Stimmt, was erkannt wurde?
3. „… Aufgaben übernehmen“ → Vorschlag ansehen → „Übernehmen“. Stehen die türkisen Blöcke im Tagesplan?
4. Einen Termin auf die Zeit eines Lernblocks legen. Oben im Tagesplan erscheint „Neu verteilen“.

**Aus Version 4**
1. Ist die Datumszeile oben gut lesbar und unten kein leerer Streifen mehr? Wenn nicht: Einstellungen öffnen und die kleine Zeile mit den Maßen an Claude schicken.
2. Netz in der Zentrale-Kachel mit dem Finger drehen. Die Seite darf sich nicht bewegen. Dann antippen, mit zwei Fingern zoomen, einen Punkt antippen.
3. Einen Lernblock antippen und einen Schritt abhaken. Steigt der Lernstand?

**Weiterhin**
1. **iPad:** über die Wetter-Figur, das Körpermodell und den Rand wischen. Es darf sich nichts bewegen.
2. **iPhone:** unten auf „Plan“ tippen, einen Block halten und verschieben, dann am Griff unten länger ziehen.
3. Tagesplan auf dem iPad: Block halten, verschieben, in die Zeile „Morgen“ ziehen, am Rand länger machen.
4. Mikro oben rechts halten, „Treffen Sonntag 14 Uhr“ sagen, loslassen. Steht es in der Inbox?
5. Ein To-do abhaken, 10 Sekunden warten. Ist unten der Punkt grün?
6. Ein To-do nach links wischen, löschen, „Rückgängig“ tippen. Dann einen Block im Tagesplan lange drücken.
7. Flugmodus an, App ganz schließen, neu öffnen.
8. Einem Claude-Chat sagen: „Lies `dashboard-daten/README.md` in der Zentrale und plan meinen Tag.“

## Fehlt / noch nicht sicher
- **Nur im Emulator getestet** (Chromium, alle Größen, Finger und Stift nachgestellt). Safari auf dem echten iPad und iPhone noch nicht. Der Gummiband-Effekt selbst lässt sich in Chromium nicht nachstellen, geprüft ist nur, dass sich beim Wischen nichts bewegt.
- **iPad-Höhe:** Die zu kurze Fensterhöhe ist nachgestellt und behoben. Ob es auf dem echten Gerät genau diese Ursache ist, zeigt erst Test 1.
- **3D-Netz:** Die Bedienung ist im Emulator geprüft. Wie flüssig es auf iPhone und iPad läuft, zeigt erst das Gerät.
- **Schultage:** Ist die Tagesvorlage „Schultag“ leer, kennt das Dashboard deine Schulzeit nicht und verteilt dort erst ab 17:30.
- **Termine ohne Uhrzeit** sperren beim Verteilen den ganzen Tag, Termine ohne Ende zählen 1 Stunde.
- **Verpasste Blöcke** kommen erst nach einem Abgleich zurück in den Pool, falls sie auf dem anderen Gerät schon abgehakt sind.
- **„Aus Zwischenablage“:** iOS fragt dabei nach Erlaubnis. Geht es nicht, Finger ins Textfeld halten → „Einsetzen“.
- **Tagesplan, Wischen:** in der Mitte des Blocks ansetzen. Am Rand ändert Ziehen weiter die Länge. Auf dem iPhone rollt senkrechtes Wischen über einen Block die Seite, erst Halten hebt ihn an.
- **Beispieldaten** erkennt die App an eindeutigen Titeln wie „Test“, „Beispielaufgabe 2“ oder dem Testsatz „Treffen Sonntag 14 Uhr“. „Mathe-Test lernen“ bleibt stehen.
- **Sprache in der Home-Bildschirm-App:** Apple schaltet das je nach iPadOS ab. Dann öffnet sich das Textfeld und das Mikro auf der Tastatur geht immer.
- **Wetter:** mit nachgestellten Antworten getestet, der echte Dienst (Open-Meteo, kostenlos) war von hier aus gesperrt.
- **Abgleich:** läuft mit echtem Schlüssel (erster Abgleich vom Gerät am 26.12.). Zwei echte Geräte gleichzeitig sind nur nachgestellt getestet.
- **Limits automatisch:** `melden.mjs` ist mit nachgestellten Daten getestet, aber noch nicht auf dem Surface eingerichtet. Bis dahin Ring antippen und eintragen.
- Athlytic-Werte kommen nicht von allein: Screenshot an Claude schicken oder von Hand eintragen.

## Als Nächstes
- Rückmeldung von iPad und iPhone einarbeiten
- Später: Kleiderschrank für genauere Anzieh-Tipps

## Fragen an Ruben
1. **Schleier von iOS 26 ganz loswerden?** Vielleicht geht es, wenn die App eine feste schwarze Leiste oben bekommt. Dafür müsstest du das Symbol löschen, neu hinzufügen und den Schlüssel neu eintragen. Mein Vorschlag: nur, wenn dich oben noch etwas stört.
2. **Welche Whiteboard-App** nimmst du für Hausaufgaben (Goodnotes, Freeform, Notability …)? Den Link kannst du selbst eintragen: auf „Schule“ tippen → „Links“. Oder sag es mir.
3. **Wohin soll „Lehrer fragen“ führen?** Zu einem bestimmten Claude-Projekt oder Chat? Dann brauche ich den Link.
4. Persönliche Fragen stehen in der Zentrale in `projekte/dashboard.md`, weil dieses Repo öffentlich ist.

## Limit erreicht?
Claude Code macht nach dem Reset von allein weiter, wenn unter `/config` „Continue automatically at usage limit“ an ist. In der Cloud ist das nicht sicher, dort „mach weiter“ schreiben.

## Installiert / benutzt
- 3D-Netz: eigener WebGL-Code (`js/netz3d.js`) statt three.js. Spart rund 700 KB und ein fremdes Paket.
- Schrift Inter und Körper-Pfade (siehe `LIZENZEN.md`), beide liegen fest im Repo. Kein Paket nötig, um die App zu starten.
- Nur zum Testen: Playwright (war schon da, nicht im Repo).
