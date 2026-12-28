# Fortschritt

Zum Weitermachen reicht: „mach weiter“. Dann `GESCHMACK.md` und diese Datei lesen.

**App:** https://rubexskill.github.io/steuerzentrale/ (Version 19, GitHub Pages ist an)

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

## Gesundheit einrichten
Einmal am **iPhone**, ca. 10 Minuten. Danach trägst du nie wieder etwas ein. Deine Werte werden auf dem iPhone verschlüsselt, erst dann gehen sie in die Zentrale.

**Schritt 1: Passwort festlegen (iPhone)**
1. Dashboard vom Home-Bildschirm öffnen. Unten muss mindestens „Version 7“ stehen. Es muss mit der Zentrale verbunden sein (grüner Punkt).
2. Auf **Gym & Health** tippen → **Einmal einrichten**.
3. Ein neues Passwort eintragen (mindestens 10 Zeichen), **Sichern**, zur Kontrolle noch einmal eintragen, **Sichern**.
4. Passwort im iPhone-Passwortmanager speichern. Vergisst du es, kann es niemand zurücksetzen.
5. **Adresse für den Kurzbefehl kopieren** tippen.

**Schritt 2: Kurzbefehl anlegen**
App **Kurzbefehle** → **+** → Name „Gesundheit“. Dann diese Aktionen nacheinander über die Suche hinzufügen:

| | Suche nach | Einstellen |
|---|---|---|
| 1 | **Athlytic** → „Export Athlytic Data“ | Zeitraum: letzte 7 Tage |
| 2 | **Health** → „Health-Messungen suchen“ | Typ **Schritte** · Startdatum **ist heute** · Gruppieren nach **Tag** |
| 3 | **Health** → „Health-Messungen suchen“ | Typ **Aktive Energie** · Startdatum **ist heute** · Gruppieren nach **Tag** |
| 4 | **Text** | siehe unten |
| 5 | **URL codieren** | nimmt von allein den Text aus 4 |
| 6 | **URL** | die kopierte Adresse einsetzen, direkt dahinter die Variable „URL-codierter Text“ |
| 7 | **Webseite** → „Inhalt der Webseite abrufen“ | nimmt von allein die URL aus 6. Nicht „Inhalte von URL abrufen“ nehmen. |
| 8 | **Mitteilung** → „Mitteilung anzeigen“ | die Variable aus 7 einsetzen |

In den **Text** (4) kommt genau das. Statt der Klammern jeweils die Variable über der Tastatur antippen:
```
Schritte: [Ergebnis von 2]
Energie: [Ergebnis von 3]
Athlytic: [Ergebnis von 1]
```
Athlytic muss ganz unten stehen.

**Schritt 3: Testen**
Unten auf ▶ tippen und alles erlauben („Immer erlauben“). Die Mitteilung muss mit **✓ Verschlüsselt angekommen** anfangen und deine Werte nennen. Dann im Dashboard abgleichen: Gym & Health füllt sich.

**Schritt 4: Automatisch laufen lassen**
Kurzbefehle → **Automation** → **+** → **Tageszeit** → z. B. 7:15, täglich, **Sofort ausführen** → Kurzbefehl „Gesundheit“. Das Ganze noch zweimal für mittags und abends.
**Wichtig:** Ist das iPhone gesperrt, gibt iOS die Health-Werte vermutlich nicht heraus. Dann kommt „Keine Werte bekommen“ und nichts geht verloren. Nimm Uhrzeiten, zu denen du das iPhone meistens in der Hand hast.

**Schritt 5: iPad**
Dashboard am iPad → **Gym & Health** → **Einmal einrichten** → dasselbe Passwort. Fertig, den Kurzbefehl brauchst du dort nicht.

**Kein Athlytic Pro?** Der Export gehört zu Athlytic Pro. Ohne Pro ersetzt du Aktion 1 durch zwei andere, Erholung und Belastung schätzt dann das Dashboard:
- „Health-Messungen suchen“: Typ **Schlaf** · Startdatum **in den letzten 2 Tagen** · nicht gruppieren
- „Health-Messungen suchen“: Typ **Trainingsminuten** · Startdatum **ist heute** · Gruppieren nach **Tag**

```
Schritte: [Schritte]
Energie: [Aktive Energie]
Trainingsminuten: [Trainingsminuten]
Schlaf: [Schlaf, Variable antippen → Wert]
Von: [Schlaf, Variable antippen → Startdatum]
Bis: [Schlaf, Variable antippen → Enddatum]
```

**Wenn etwas hakt**
- *Mitteilung leer:* Aktion 7 durch „URLs öffnen“ ersetzen. Dann geht kurz Safari auf und zeigt das Ergebnis.
- *„Athlytic: kein Text angekommen“:* zwischen 1 und 2 die Aktion „Text aus Eingabe abrufen“ einfügen und im Text (4) deren Ergebnis nehmen.
- *„Athlytic: nichts erkannt. Felder: …“:* Screenshot davon an Claude. Es stehen nur Feldnamen drin, keine Werte.
- *Schritte viel zu hoch:* iPhone und Uhr werden doppelt gezählt. In Aktion 2 den Filter „Quelle ist Apple Watch“ ergänzen.
- *Neuer GitHub-Schlüssel oder anderes Passwort:* Adresse neu kopieren und in Aktion 6 einsetzen.

Die Adresse enthält deine Schlüssel: **nie in einen Chat schicken und den Kurzbefehl nicht teilen.**

## Limits und „Claude Code baut“ einrichten
Einmal, danach kommt alles von selbst. Ohne das bleibt der Stand stehen.

**Cloud** (claude.ai/code): Umgebung „Default“ → Bearbeiten → **Setup script**, das hier einfügen und speichern:
```bash
#!/bin/bash
mkdir -p ~/.steuerzentrale && cd ~/.steuerzentrale || exit 0
curl -fsSL https://rubexskill.github.io/steuerzentrale/werkzeuge/melden.mjs -o melden.mjs && node melden.mjs einrichten || true
```
Beim Start einer Sitzung neben dem Projekt immer auch **zentrale** auswählen. Sonst darf sie dort nichts eintragen.

**Surface:** Dort zu Claude Code sagen:
> Lade https://rubexskill.github.io/steuerzentrale/werkzeuge/melden.mjs herunter und führe `node melden.mjs einrichten` aus. Prüfe vorher, dass `gh auth status` angemeldet ist.

## Fertig
- Alle Kacheln aus dem Entwurf, als installierbare App, startet auch ohne Internet
- Tagesplan: Block antippen, dann ziehen oder verlängern, Heute ↔ Morgen, Kalender
- Nächster Schritt mit Restzeit und „Was Kleineres“
- To-dos, Gewohnheiten mit Serie, Schule, Klausur-Countdown
- Ideen-Inbox: halten und sprechen, Etikett wird erkannt; ohne Mikro öffnet sich ein Textfeld
- Wetter: Vorhersage alle 30 Minuten, Regenradar alle 10 Minuten, Anzieh-Tipp, Figur mit passender Kleidung, eigene Fotos pro Outfit
- Körpermodell vorne und hinten, Werte im Athlytic-Stil
- Notiz-Netz klein und groß, Notizen lesen
- Abgleich mit der Zentrale: Start, alle 5 Minuten, nach jeder Änderung. Gleichzeitige Änderungen werden zusammengeführt.
- **Neu in Version 14 – Politur** (Auftrag `auftraege/nacht-politur.md`, Liste unten unter „Politur“)**:** Leiste am iPhone ganz unten, Namen im Tagesplan bleiben stehen, Drehen ohne Nachrücken, Angefangenes geht nie verloren.
- **Version 13 – Tagesplan per Sprache, Wetter, ruhige Fenster:**
  - **Tagesplan per Sprache:** Mikro oben oder „Ändern“ am Tagesplan. „Bis 10 schlafen“, „heute nicht ins Gym“, „Samstag Spiel um 14 Uhr“ → Vorschau → „Übernehmen“. Rückgängig geht direkt danach und später über „Angepasst“.
    - Läuft komplett im Gerät (`js/planbefehl.js` versteht, `js/planer.js` ordnet), ohne API und ohne Kosten.
    - Schule, Termine und Training bleiben. Der Rest rutscht, wird kürzer oder fällt weg. Lernblöcke ziehen auf einen anderen Tag um.
    - „Krank“ wird nirgends gespeichert, im Plan steht nur „Ruhetag“.
    - Was die Regeln nicht verstehen, geht als „Plan-Wunsch“ an Claude (`plan-wuensche.json`). Der geplante Auftrag dazu steht in der Zentrale: `auftraege/plan-wuensche.md`.
    - Getestet mit rund 200 festen Sätzen (auch Hörfehler wie „Jim“ und Sätze ohne Satzzeichen), jeder zu vier Uhrzeiten: Nichts überlappt, und „wieder normal“ stellt den Tag wieder her. Dazu gut 200 weitere Sätze von Hand durchgesehen.
  - **Wetter:** siehe „Wetter-Vergleich“ weiter unten.
  - **Fenster und Tastatur:** Ein Fenster hat nur noch eine einzige Bewegung (`js/feder.js`, `fahrt()` in `js/blatt.js`), die Tastatur wird mitgerechnet (`js/tastatur.js`). Kein Weichzeichnen dahinter, kein Höhenwechsel. Bild für Bild gemessen, auch mit sechsfach gebremstem Prozessor: keine Umkehr, kein Sprung, die Seite dahinter steht still.
  - **Eingabefeld nie verdeckt:** gilt für alle Felder, auch in Kacheln, nach dem Drehen und mit angesteckter Tastatur.
- **Version 12 – das Gehirn wächst mit der Zentrale:**
  - **Keine Deko-Punkte mehr:** Das Gehirn ist eine feine leuchtende Hülle mit Umriss, Windungen und Kleinhirn. Jeder Punkt darin ist eine echte Datei der Zentrale, in der Farbe ihres Bereichs und antippbar. Nur die Speicherdateien dieser App (`dashboard-daten/*.json`) fehlen.
  - **Linien** kommen nur aus echten `[[Links]]`. Nur genannte Dateinamen verbinden nicht mehr.
  - **Wachsen:** Jede Notiz behält ihren Platz, eine neue bekommt den nächsten freien in ihrer Region und erscheint mit einer kleinen Animation. So füllt sich das Gehirn gleichmäßig.
  - **Zuletzt bearbeitet:** weiter mit Namensschild, Ring, Kamerafahrt und Lichtimpuls.
  - **Vollbild:** Das Gehirn füllt den ganzen Bildschirm und liegt in der Mitte, die Legende steht klein am unteren Rand. Hochkant (iPad und iPhone) schaut man von oben auf beide Hälften, sonst bliebe dort viel leer.
  - **Leerer Balken unten:** Vermutlich hielt das Fenster nach dem Drehen des iPads Platz für eine Tastatur frei, die gar nicht da war. Das passiert jetzt in keinem Fenster mehr.
  - **Start:** Die Form wird in kleinen Häppchen gerechnet, die App hängt dabei nicht mehr.
- **Version 11 – Energie aus Athlytic** (geklärt: Athlytic liefert keine Kalorien, es bleibt Apple Health)**:**
  - Die Kachel nimmt die Kalorien vom Tag aus dem Athlytic-Export. Apple Health („Aktive Energie“) springt nur ein, wenn Athlytic keine liefert.
  - Gegessene Kalorien, Grundumsatz allein, Ziele und einzelne Trainings zählen nicht. Kilojoule werden umgerechnet.
  - „Erkannte Felder“ zeigt das benutzte Feld. Liefert Athlytic gesamt und aktiv, lässt sich dort umschalten (Standard: gesamt).
- **Version 10 – Werte aus Athlytic:**
  - **Schlaf:** Das Dashboard nimmt zuerst Athlytics eigenen Schlafwert, die Dauer nur, wenn es keinen gibt. Grund für den Fehler: Das Feld wurde übersprungen, weil in „score“ das Wort „core“ (Kernschlaf) steckt.
  - **Erholung und Belastung:** Es gewinnt das am besten passende Feld, nicht mehr das erste. Durchschnitte, Höchstwerte, Werte von gestern und Werte ohne Datum zählen nicht, wenn es einen Tageswert gibt.
  - **Noch nicht berechnet:** Hat Athlytic die Erholung von heute noch nicht, stehen dort 0 % und „noch nicht berechnet“, kein alter und kein geschätzter Wert.
  - **Erkannte Felder:** Gym & Health → „Kurzbefehl und Passwort“ → „Erkannte Felder“ zeigt die Feldnamen aus dem Export und welches Feld wofür benutzt wird. Nur Namen, keine Werte, mit Knopf zum Kopieren.
- **Version 9 – große Test- und Politur-Runde:**
  - **Volle Kacheln:** Listen verstecken nichts mehr, sie rollen in der Kachel mit weichem Rand. Ausprobiert mit 12 Gewohnheiten, 30 To-dos, 10 Terminen an einem Tag, 25 Inbox-Einträgen, 12 Projekten, 10 Hausaufgaben und 6 Klausuren.
  - **Gewohnheiten:** Bis 6 rücken sie zusammen, ab 7 rollt die Liste in normaler Größe. Nur kleiner machen war unlesbar.
  - **Termine:** alle vom Tag, die Liste startet beim aktuellen. **Schule:** Klausuren bleiben auch neben vielen Hausaufgaben zu sehen.
  - **Tagesplan:** Viele kurze Blöcke hintereinander stehen in drei Reihen. Auf dem iPhone steht die Uhrzeit bei zwei Blöcken nebeneinander unter dem Namen. Die rote Linie streicht keine Schrift mehr durch.
  - **Voller Abend:** Kurze Blöcke vor dem Tagesende zeigen den ganzen Namen, statt nach einem Wort abzubrechen.
  - **iPhone:** „Schule“ und „To-dos“ wurden bei langen Titeln breiter als der Bildschirm, lange Projektnamen zerlegten die Zeile. Beides behoben.
  - **Kleines:** g, p und y werden nicht mehr unten abgeschnitten, richtiges Minus beim Wetter.
  - **Sicherheit:** Im öffentlichen Repo stehen auch in alten Ständen keine Schlüssel und keine Einträge aus der Zentrale. Gesundheitswerte lädt die App nur verschlüsselt hoch.
- **Version 7 und 8 – dein Feedback vom iPad:**
  - **Gesundheit:** nichts mehr von Hand. Kurzbefehl schickt die Werte, das Gerät verschlüsselt sie vorher. Athlytic hat eine eigene Export-Aktion (Pro).
  - **Ruckeln:** Ziehen und Wischen laufen über die Grafikkarte, Buchstaben verschwimmen nicht mehr.
  - **Tagesplan:** einmal tippen = Block leuchtet und lässt sich ziehen oder verlängern, Doppeltipp = Bearbeiten, daneben tippen = Auswahl weg.
  - **Fenster:** gleiten von unten hoch, neue To-dos und Gewohnheiten schreibst du direkt in die Liste.
  - **Nächster Schritt:** zeigt, was gerade läuft, mit Restzeit. Kein Start-Knopf.
  - **Freizeit** steht grün in den Lücken (abschaltbar in den Einstellungen). Kurze Einträge haben immer Name und Uhrzeit. Kalender neu.
  - **Projekte:** Name öffnet die App, „…“ zeigt Auftrag und Repo. „Lernplan von Claude“ fragt vorher nach.
  - **Hausaufgaben in einem Satz:** „Hausaufgaben: Mathe S. 84 Nr. 3 bis Montag, Englisch Vokabeln bis Dienstag“ ins Mikro. Fach, Frist und Dauer werden erkannt, ein Tipp trägt alles ein und legt es in freie Zeit. Haken bei Aufgabe und Block gelten für beide.
  - **Limits und „Claude Code baut“:** nur noch automatisch, kein Eintragen. Aus einer echten Cloud-Sitzung getestet.
  - **Zentrale als Gehirn:** Windungen, Kleinhirn, Hirnstamm. Jeder Bereich ist eine Region. Die 5 zuletzt bearbeiteten Notizen haben Namen, ihre Region glüht (rot = am neuesten). Die Kamera gleitet von einer zur nächsten, ein Lichtimpuls läuft voraus.
- **Version 6 – Fehler und Politur:**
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

## Version 19 (`auftraege/feedback-v18.md`)
**1. Sprache laden (hing bei 10 %)**
- **Ursache, nachgestellt:** Das Modell kam in Teilstücken von Hugging Face. Die Adresse leitet weiter, und dabei verliert WebKit (Safari, iPad, iPhone) die Angabe, welches Stück gemeint ist. Der Rest galt als „kein Internet“. In Chrome passiert das nicht, deshalb fiel es im Test nicht auf.
- **Jetzt:** Das Modell liegt in 32 Stücken bei der App selbst. Jedes Stück wird geprüft und gespeichert. Bricht es ab, macht es dort weiter, auch nach einem Neustart.
- Fehler nennen den echten Grund (kein Internet, Server, kein Platz) und was du tun kannst.

**2. Alles antippbar**
- Jeder Eintrag im Tagesplan und im Kalender öffnet sein eigenes Fenster: Zeit, Schritte, Weg, Herkunft, „Bearbeiten“. Das gilt für eigene Blöcke, Lernblöcke, Vorlage, Schule, Training, Hockey, Weg, Puffer, Termine und Freizeit.
- „Neuer Block“ kommt nur noch bei einer leeren Stelle oder über „Block anlegen“ in der Freizeit.
- „Fällt heute weg“ und neue Zeiten gelten nur für diesen Tag. Rückgängig geht immer.
- Verschieben: halten und ziehen. Oder antippen → „Verschieben“.
- Auch Überschriften, Uhrzeiten und freie Flächen der Kacheln öffnen das passende Fenster.

**3. Tastatur:** Sie geht nur noch auf, wenn du ein Feld antippst. Das gilt auch nach dem Mikro.

**4. Routinen mit Schritten**
- Morgen- und Abendroutine sind eigene Blöcke (heute, morgen, Kalender). Antippen zeigt jeden Schritt mit genauer Uhrzeit, abhaken geht dort.
- „Nächster Schritt“ zeigt groß den aktuellen Schritt mit „noch X Min“ und darunter den nächsten mit Uhrzeit. Er springt nach der Uhr weiter. Früher abgehakt: Der Rest rückt nach vorne.
- Sind die Schritte kürzer als der Block, steht danach der Block mit seiner Restzeit da.
- Der Plan beginnt früher, wenn vor 8 Uhr etwas liegt. Vorher war die Morgenroutine gar nicht zu sehen.
- **Raster beim Ziehen bleibt 15 Minuten.** 5 Minuten wären auf dem iPad nur etwa 5 Pixel, das trifft kein Finger. Genaue Zeiten gehen über „Bearbeiten“.

**5. Inbox „Alle ansehen“:** Die Labels unter den Einträgen leuchten in Farbe wie die oben.

### Selbst gefunden und behoben
1. Beim Antippen von „Notiz“ in einem Termin (und ähnlichen Feldern weit unten) lag das Feld unter der Tastatur. Nur in WebKit, deshalb nie aufgefallen.
2. Meldungen wie „Sprechen ist bereit“ lagen über den Knöpfen im Fenster und fingen den Tipp ab. Jetzt kommen sie bei offenem Fenster von oben und lassen Tipps durch.
3. Ein Doppeltipp öffnete ein Fenster und konnte es sofort wieder schließen.
4. Tagesplan am iPad: Kurze Einträge wurden breiter gezeichnet als ihre Zeit, ihr Name lag auf dem Nachbarn. „Hockeytraining“ neben Anfahrt stand ganz ohne Namen da.
5. Tagesplan am iPhone: Zwei kurze Einträge direkt nacheinander schrieben ihre Namen übereinander. Beim Rollen rutschten Name und Uhrzeit langer Einträge ineinander.
6. iPad hochkant: „Neu verteilen“ lag auf „Verschlafen“.
7. Haken an Routinen von iPad und iPhone überschrieben sich beim Abgleich. Jetzt zählt jeder für sich.
8. Alte Einträge in der Inbox ließen sich nicht antippen.
9. In der Gym-Übersicht öffnet jedes geplante Training jetzt seine Einzelheiten.
10. Beim ersten Abgleich schrieb die App die Einstellungen unnötig in die Zentrale zurück.

### Was Ruben morgen prüfen soll
1. Dashboard öffnen. Unten muss „Version 19“ stehen. Steht dort noch 18: App ganz schließen und neu öffnen.
2. Auf „Guten Morgen“ tippen → Einstellungen → Sprechen → laden. Die Anzeige muss bis zum Ende laufen.
3. Beim Laden kurz in eine andere App wechseln und zurück. Es muss weitergehen.
4. Aufs Mikro tippen und einen Satz sagen. Die Tastatur darf dabei nicht aufgehen.
5. Im Tagesplan antippen: Morgenroutine, Schule, Weg, Puffer, Training, Freizeit. Jedes Mal muss das passende Fenster kommen.
6. Einen eigenen Block halten und ziehen. Er muss mitgehen.
7. Einen Termin öffnen und unten auf „Notiz“ tippen. Das Feld muss über der Tastatur stehen, nichts wackelt.
8. Morgens auf „Nächster Schritt“ schauen und einen Schritt früher abhaken. Der nächste muss sofort dran sein.
9. Inbox → „Alle ansehen“: Labels leuchten.
10. Schritte 5 bis 7 einmal hochkant und einmal auf dem iPhone.

Hakt etwas: Screenshot an Claude, dazu Einstellungen → Fehlerprotokoll.

**Womit geprüft:** WebKitGTK 2.52, der gleiche Browser-Kern wie in Safari, als App quer (1180 × 820), hoch (820 × 1180) und schmal (450 × 880), dazu wie bisher Chromium. Kein echtes iPad: Tastatur und Mikrofon sind nachgestellt.

## Version 18 (`auftraege/sprache-auf-dem-geraet.md`, Teil Dashboard)
**1. Spracherkennung auf dem Gerät** (Ordner `hoeren/`, eigene Bibliothek, Anleitung für Gym- und Schul-App in `hoeren/README.md`)
- Mikro antippen, sprechen, fertig. Keine Tastatur, kein Claude, keine Kosten. Die Aufnahme verlässt das Gerät nie.
- Das Modell (147 MB) lädt einmal im Hintergrund, mit Hinweis und Fortschritt. Abgebrochenes lädt weiter, jedes Stück wird geprüft. Danach geht es auch offline.
- Bis dahin, und wenn das Gerät zu schwach ist, bleibt das Tastatur-Diktat als Ersatz. Stürzt die App beim Laden zweimal ab, versucht sie es nicht weiter.
- **Gewählt:** NVIDIA FastConformer Deutsch (https://huggingface.co/nvidia/stt_de_fastconformer_hybrid_large_pc, CC BY 4.0). Er war im Vergleich der schnellste und bei echten Stimmen der genaueste:

| Modell | Größe | Fehler bei echten Stimmen | Fehler bei Planer-Sätzen | Rechenzeit je Sekunde Ton |
|---|---|---|---|---|
| **FastConformer Deutsch** | 132 MB | **5,9 %** | 12,7 % | **0,04 s** |
| Canary 180M | 207 MB | 6,1 % | **9,0 %** | 0,22–0,26 s |
| Whisper small | 375 MB | 8,6 % | 17,4 % | 0,60–0,66 s |
| Whisper base | 160 MB | 16,5 % | 31,7 % | 0,22 s |
| Whisper tiny | 103 MB | 47,5 % | 41,9 % | 0,12 s |
| Vosk small | 46 MB | 18,6 % | 10,4 % | 0,10–0,13 s |

- Fehler = Anteil falscher Wörter. Echte Stimmen: 25 Aufnahmen. Planer-Sätze: 48 kurze Sätze mit Computerstimme. Gerechnet auf einem Kern eines Servers.
- Mit eigenen Regeln für Zahlen und Fachwörtern (Gym, Hockey, deine Einträge) sinkt der Fehler bei den Planer-Sätzen auf 7,5 %.
- Im Browser (Chromium) braucht ein Satz von 3 bis 7 s rund 0,3 bis 0,6 s. **Auf dem echten iPhone und iPad nicht gemessen.** Einstellungen → Sprechen → Ausprobieren zeigt dort die echte Zeit.
- Ohne Grafikchip (WebGPU), weil der auf iOS 26 Speicherprobleme macht: https://github.com/microsoft/onnxruntime/issues/26827, https://bugs.webkit.org/show_bug.cgi?id=304810.
- **Falls die Qualität nicht reicht:** Canary 180M (genauer bei kurzen Sätzen, aber langsamer und größer) oder Gemini, nur in der Schul-App und nie mit Gesundheitsdaten. Das entscheidest du.

**2. Zusammenhängende Sätze** (`js/planbefehl.js`)
- Ereignis und Folge werden zusammen gerechnet: „Morgen früh Basketball, deshalb früher aufstehen, deshalb heute früher ins Bett“. Aufstehen spätestens 1 Stunde vor dem Losgehen, Bett so, dass bis zu 9 Stunden Schlaf bleiben. Die Abendroutine zieht mit, das Frühstück rutscht.
- Termine mit Weg: „20 Minuten Weg“, „brauche 30 Minuten hin“. Sagst du nichts, nimmt die App 15 Minuten an und schreibt es dazu.
- Fehlt etwas, fragt sie nach, mit Uhrzeiten zum Antippen: „um 30“ → 15:30, „morgen früh“ → 8:00, 8:30, 9:00 oder 10:00.

**3. Abläufe** (`js/ablaeufe.js`, `js/ablauffenster.js`)
- „Vor einem Spiel brauche ich 15 Minuten zum Fertigmachen und muss 3 Stunden vorher Haare waschen.“ Die App fragt „Soll ich das für jedes Spiel so machen?“ und merkt es sich in `einstellungen.json`.
- Die Schritte stehen dann bei jedem Spiel im Plan, auch bei Terminen aus dem Kalender. Wäre es vor dem Aufstehen, kommt der Schritt auf den Abend davor. Liegt ein eigener Block im Weg, rückt der Schritt in die nächste Lücke.
- Ändern per Sprache („Haare waschen brauche ich nicht mehr“) oder in Einstellungen → Abläufe. Nur für einen Tag: „Am Samstag kein Haare waschen“.

**4. Ehrliche Zeiten für Claude:** Der Dashboard-Helfer läuft gerade nur nachts um 2:30. Die App sagte trotzdem „bis 13:00“. Jetzt stimmt es. Läuft er wieder öfter, stehen die Zeiten in `einstellungen.json` unter `helfer`.

**Tests:** `tests/hoeren.test.mjs`, `tests/ablaeufe.test.mjs`, rund 30 neue Sätze in `tests/planbefehl.test.mjs`, auch mit Hörfehlern.

## Version 17 (`auftraege/feedback-v15.md`, alle vier Punkte)
- **Sprechen, Ursache:** Apple schaltet die Spracherkennung für Apps vom Home-Bildschirm ab. Das Mikro geht kurz an (oranger Punkt), dann kommt der Fehler `service-not-allowed`. Bestätigt von einem Safari-Entwickler: https://bugs.webkit.org/show_bug.cgi?id=225298. Mit deinen Einstellungen hat es nichts zu tun, die Meldung in Version 16 war falsch.
- **Sprechen, Ersatz:** In der App öffnet jedes Mikro (oben, Inbox, Hausaufgaben, Tagesplan) sofort das Textfeld mit Tastatur und dem Hinweis „Tipp unten auf das Mikrofon der Tastatur und sprich“. Die App versucht die Erkennung dort gar nicht mehr. Meldet ein anderes Gerät denselben Fehler, wechselt sie auch dort und merkt es sich.
- **Fehlerprotokoll:** Einstellungen ganz unten, wenn etwas schiefging (`js/protokoll.js`). Nur auf dem Gerät, nur technische Angaben.
- **„Plan ändern“** ist immer gleich hoch und springt nicht mehr.
- **Schwarzer Balken nach der Safari-Ansicht:** `js/hoehe.js` misst bei jeder Rückkehr neu und stößt iOS an, die App wieder ganz groß zu machen, notfalls dreimal. Nur nachgestellt, muss auf dem echten iPhone bestätigt werden.
- **Gym-Kachel:** öffnet nur noch das Fenster im Dashboard, kein Link in den Browser. iOS bietet keinen Weg von einer Home-Bildschirm-App in eine andere. Auch zu Kurzbefehlen habe ich keinen Beleg gefunden, dass es darüber geht.
- **Verschlafen / Rest schieben:** Griff an der roten Jetzt-Linie (iPhone) oder Knopf im Tagesplan (iPad). Linie ziehen, alles rutscht mit. Rechnung in `js/planer.js` (`schiebePlan`), Fenster in `js/schieben.js`. Regeln:
  - Schule, Termine, Hockey, Spiele, Klausuren, Blöcke mit `fest`, Essen und Schlaf bleiben.
  - Passt nicht alles, bleibt das Wichtigste: Klausur bald, Hausaufgabe fällig, Gym und Ausdauer, Lernen ohne Eile, Gewohnheiten, Übriges, Projekte, Freizeit.
  - Der Rest kommt morgen in freie Zeit, mit „von gestern“. Ist morgen voll, einen Tag später. Steht dasselbe morgen sowieso im Plan (z. B. jeden Tag Klavier), kommt es nicht doppelt.
  - Vor der Klausur oder der Abgabe muss ein Lernblock liegen, nie danach.
- **Tests:** `tests/schieben.test.mjs` (auch 600 zufällige Tage), dazu die Bedienung auf zwei iPhone-Größen und dem iPad.

## Version 16 (`auftraege/politur-2.md`, nur die bekannten Fehler)
- **Mikrofon:** Ablauf neu in `js/mikro.js`. iOS startet die Spracherkennung laut Entwicklerberichten nur aus einem Tippen, das Aufsetzen des Fingers zählt nicht. Beim Halten kam deshalb wahrscheinlich „nicht freigegeben“, auch wenn nichts abgelehnt war. Jetzt: antippen und sprechen, halten geht weiter, notfalls ab dem Loslassen.
- **Nach einer Ablehnung** fragt die App beim nächsten Tippen neu (`getUserMedia`). iOS merkt sich ein Nein zur Spracherkennung wohl bis zum Neustart der App, dafür gibt es „App neu starten“. Ist es ganz gesperrt, zeigt „So geht es“ die Schritte.
- **Nichts hängt:** Jeder Zustand hat ein Zeitlimit und einen Ausweg („Moment …“ höchstens 3,5 Sekunden, „Mikro startet“ 20 Sekunden). Wechselst du die App mitten im Satz, wird das Gesagte gespeichert.
- **Tagesplan-Mikro:** ein Fenster, hört sofort zu, keine Tastatur. **Begrüßung:** 23 bis 5 Uhr „Gute Nacht“.
- **Kamera:** Diese App benutzt keine. Fotos beim Wetter wählt iOS selbst aus, das braucht keine Erlaubnis.
- **Nicht gemacht (auf Wunsch später):** die große Runde „Selbst suchen“ aus `politur-2.md`.
- **Nur nachgestellt getestet:** Wie iOS wirklich fragt und sich ein Nein merkt, lässt sich nur auf dem echten Gerät prüfen. Die Einstellungs-Wege in der Anleitung stehen so im Auftrag und in Entwicklerberichten, auf Apples Hilfeseiten habe ich sie nicht gefunden.

## Version 15 (`auftraege/feedback-v13.md`)
- **Inbox räumt sich auf:** Der geplante Auftrag „Dashboard-Helfer“ sortiert nachts ein. Die App zeigt „Aufgeräumt …“, jeder Schritt lässt sich zurücknehmen, Unklares fragt sie nach.
- **Große Listen:** eigenes Fenster (`art: 'gross'`), zwei Höhen, ohne Tastatur.
- **Gym aus der Gym-App:** `js/gymdaten.js` liest `gym-daten/plan.json`, `stand.json`, `ziele.json` (nur offene Dateien, kein Passwort nötig). `js/gymplan.js` rechnet die Tage wie die Gym-App (`gym/js/planer.js`; ändert sich die Rechnung dort, hier mitziehen) und sucht eine Uhrzeit: nichts überlappt, Weg hin und zurück, Abstand zum Essen, nicht kurz vor dem Schlafen. „Nicht ins Gym“ schreibt nur diesen einen Tag in `gym-daten/plan.json`.
- **Hockey ab 5.1.** steht in den privaten Daten, nicht hier.

## Politur (Version 14)

| Vorher | Nachher |
|---|---|
| **iPhone:** schwarzer Streifen unter der Leiste, Leiste zu hoch | Leiste sitzt ganz unten, mit genau einem Abstand zum Home-Balken. Ursache: iOS startet Apps vom Home-Bildschirm um die Statusleiste zu kurz und lässt sie nur wachsen, wenn die Seite von Anfang an `100vh` hoch ist (vorher `100dvh`). Klappt das einmal nicht, hat der Streifen die Farbe der Leiste, und nichts ist abgeschnitten. |
| **Tagesplan:** großer grüner Block ohne Namen | Der Name wandert mit, solange vom Block etwas zu sehen ist („Freizeit · 9 h“). Gilt auch für lange Termine und Blöcke, auf dem iPhone und auf dem iPad hochkant. |
| **„Merken“** hing beim ersten Mal kurz (169 ms bei sechsfach gebremster CPU) | 66 ms, auf einem echten Gerät nicht mehr zu merken. |
| **Drehen (iPad):** volle Listen rückten nach 0,1 s sichtbar nach | Schon das erste Bild sitzt. |
| **3D-Gehirn (iPhone):** hakte beim ersten Hinrollen (350 ms bei fünffach gebremster CPU) | Wird gleich nach dem Start vorbereitet, kein Haken mehr. |
| **App-Wechsel:** Hatte iOS die App im Hintergrund beendet, war Getipptes weg | Dasselbe Fenster geht mit demselben Text wieder auf (Inbox, Plan, Hausaufgaben, Lernplan und alle Formulare). Der Entwurf liegt nur auf dem Gerät und verschwindet beim Schließen des Fensters. |
| **Zurück aus dem Hintergrund** | Höhe, Ränder und Rollstand werden sofort und noch dreimal danach geprüft. |
| **Kalender:** rote Linie lief durch Uhrzeiten | Schrift liegt darüber und bleibt lesbar. |
| **To-do-Fenster:** lange Namen gekürzt, obwohl Platz ist | Umbrechen, ganz zu lesen. |
| **Kleine iPhones:** „Guten Morgen, Rub…“, Hinweis im Eingabefeld brach um | Name und Datum stehen ganz da, der Hinweis passt in eine Zeile. |

**Womit geprüft:** iPhone SE, 15, 16 Pro und Pro Max, iPad 11 und 13 Zoll (je zwei Bildschirmgrößen), quer und hoch, mit Rändern wie in der App vom Home-Bildschirm; volle, leere, normale und sehr lange Einträge; alle Fenster; Seitenwechsel, Ziehen und Wischen mit fünffach gebremster CPU (Gesten durchgehend 17 ms pro Bild).
**Nicht prüfbar von hier:** ein echtes iPhone. Dass iOS die App wirklich wachsen lässt, ist nach Messungen anderer mit demselben Fehler gebaut, nicht selbst auf dem Gerät gemessen.

## Als Erstes testen (auf dem echten iPad und iPhone)
App einmal ganz schließen und neu öffnen. Unten muss „Version 19“ stehen.

**Neu in Version 19:** Liste „Was Ruben morgen prüfen soll“ weiter oben.

**Neu in Version 18**
1. **Laden:** Im WLAN öffnen und offen lassen. Unten kommt der Hinweis, dass die Spracherkennung einmalig lädt (147 MB). Stand: Einstellungen → Sprechen.
2. **Sprechen:** Mikro oben rechts tippen (beim ersten Mal „Erlauben“), sprechen, kurz still sein. Steht der Text ohne Tastatur da?
3. **Geschwindigkeit:** Einstellungen → Sprechen → Ausprobieren. Die Sekunden bitte einmal vom iPhone und einmal vom iPad sagen.
4. **Zusammenhängend:** „Morgen früh Basketball, deshalb heute früher ins Bett.“ Stimmen beide Tage in der Vorschau?
5. **Weg:** „Friseur morgen um halb vier, 20 Minuten Weg.“
6. **Ablauf:** „Vor einem Spiel brauche ich 15 Minuten zum Fertigmachen und muss 3 Stunden vorher Haare waschen.“ → „Ja, immer so“. Dann ein Spiel ansagen: Stehen die Schritte im Plan?

**Neu in Version 17**
1. **Verschlafen:** Plan öffnen, am roten Griff „Verschlafen“ oder „Rest schieben“ tippen. Linie nach unten ziehen: Rutscht alles mit? Einen ausgegrauten Block antippen: Kommt er zurück auf heute? „Übernehmen“, dann unten „Rückgängig“.
2. **Schwarzer Balken:** Im Dashboard einen Link antippen, der Safari öffnet (z. B. Projekte), wieder schließen. Sitzt die Leiste nach ein bis zwei Sekunden ganz unten? Wenn nicht: Einstellungen ganz unten, die Zeile „Bildschirm … Fenster …“ abfotografieren.
3. **Gym-Kachel** antippen: Kommt das Fenster im Dashboard, ohne Browser?

**Neu in Version 16**
1. Nach 23 Uhr: Steht oben „Gute Nacht“? (Die Mikro-Punkte sind durch Version 17 erledigt.)

**Neu in Version 15**
1. **Alle ansehen:** in der Inbox „Alle … ansehen“ tippen. Kommt ein großes Fenster ohne Tastatur? Am Griff nach unten ziehen (halb), wieder hoch (groß), ganz nach unten (zu). Genauso bei To-dos, Projekten und Schule.
2. **Gym-Kachel:** Rechts oben steht „Plan fehlt“, bis in der Gym-App ein eigener Plan liegt. Danach zeigt sie das nächste Training mit Uhrzeit.
3. **Mikro:** „Heute nicht ins Gym“ sagen, übernehmen, abgleichen. Steht der Tag in der Gym-App auf frei?
4. **Einstellungen → Weg zum Gym:** Minuten eintragen. 15 ist nur geschätzt.
5. **Inbox aufräumen:** läuft erst, wenn der Auftrag „Dashboard-Helfer“ eingerichtet ist (Anleitung: `auftraege/dashboard-helfer/PROMPT.md` in der Zentrale).

**Neu in Version 14**
1. **iPhone:** App ganz schließen, hochkant neu öffnen. Sitzt die Leiste nach etwa einer Sekunde ganz unten, ohne Streifen? Wenn nicht: Einstellungen ganz unten, die Zeile mit „Bildschirm … Fenster …“ abfotografieren.
2. **iPhone → „Plan“** am Abend: Steht im grünen Block „Freizeit“?
3. **iPad drehen,** auch mit offenem Fenster und mit Tastatur. Springt etwas?
4. Einen Satz in die Inbox tippen, App ganz schließen, neu öffnen. Steht er noch da?

**Aus Version 13**
1. Mikro halten, „Morgen bis 10 schlafen“ sagen. Kommt „So sieht dein Tag jetzt aus“? „Übernehmen“, dann „Rückgängig“.
2. „Samstag Spiel um 14 Uhr“ sagen. Stehen Termin, Anfahrt und Heimweg im Plan, und ist das Gym weg?
3. Inbox und Hausaufgaben öffnen und schließen, quer und hoch. Gleitet das Fenster in einem Zug mit der Tastatur?
4. Mit offener Tastatur das iPad drehen. Bleibt das Feld zu sehen?
5. Wetter mit WetterOnline vergleichen, am besten bei wechselhaftem Wetter.

**Aus Version 12**
1. „Netz öffnen“ auf dem iPad quer, hoch und auf dem iPhone. Füllt das Gehirn den ganzen Bildschirm, ohne Balken unten? Dreh das iPad auch, während es offen ist.
2. Läuft es flüssig: drehen, zoomen, einen Punkt antippen?
3. In der Zentrale eine neue Notiz anlegen lassen, dann abgleichen. Erscheint der neue Punkt mit einer kleinen Welle?

**Neu in Version 9**
1. **Rollen in der Kachel:** in einer vollen Liste (To-dos, Projekte) mit dem Finger hoch und runter. Läuft es weich, und bleibt die Seite dahinter stehen?
2. **Wischen darin:** in derselben Liste einen Eintrag nach links wischen. Kommt „Löschen“, ohne dass die Liste mitrollt?

**Aus Version 7 und 8**
1. **Gesundheit:** Kurzbefehl nach der Anleitung oben bauen. Kommt „✓ Verschlüsselt angekommen“?
2. **Tagesplan:** Block antippen, ziehen, am Rand verlängern, daneben tippen. Läuft es weich? Doppeltipp öffnet Bearbeiten?
3. **Löschen:** Eintrag langsam nach links wischen. Bleiben die Buchstaben scharf?
4. **Tastatur:** neues To-do direkt in der Liste schreiben. Bleibt die Zeile über der Tastatur sichtbar?
5. **Hausaufgaben:** Mikro halten und alle Hausaufgaben in einem Satz sagen. Stimmen Fach und Frist?
6. **Limits:** nach dem Einrichten eine Claude-Code-Sitzung starten. Wird der Punkt nach etwa einer Minute grün?

**Weiterhin**
1. **iPad:** über die Wetter-Figur, das Körpermodell und den Rand wischen. Es darf sich nichts bewegen.
2. **iPhone:** unten auf „Plan“ tippen, einen Block antippen, verschieben, dann am Griff länger ziehen.
3. Tagesplan auf dem iPad: einen Block in die Zeile „Morgen“ ziehen.
4. Mikro oben rechts halten, „Treffen Sonntag 14 Uhr“ sagen, loslassen. Steht es in der Inbox?
5. Ein To-do abhaken, 10 Sekunden warten. Ist unten der Punkt grün?
6. Ein To-do nach links wischen, löschen, „Rückgängig“ tippen. Dann einen Block im Tagesplan lange drücken.
7. Flugmodus an, App ganz schließen, neu öffnen.
8. Einem Claude-Chat sagen: „Lies `dashboard-daten/README.md` in der Zentrale und plan meinen Tag.“

## Fehlt / noch nicht sicher
- **Nur im Emulator getestet** (Chromium, alle Größen, Finger und Stift nachgestellt). Safari auf dem echten iPad und iPhone noch nicht. Der Gummiband-Effekt selbst lässt sich in Chromium nicht nachstellen, geprüft ist nur, dass sich beim Wischen nichts bewegt.
- **iPad-Höhe:** Die zu kurze Fensterhöhe ist nachgestellt und behoben. Ob es auf dem echten Gerät genau diese Ursache ist, zeigt erst Test 1.
- **Gehirn:** Mit vierfach gebremster CPU braucht die App rund 2 ms Rechenzeit je Bild (95 % unter 5 ms), mit sechsfach gebremster und 200 Notizen rund 3 ms (95 % unter 9 ms). Für 60 Bilder pro Sekunde sind 16 ms erlaubt. Die Grafikkarte lässt sich hier nicht messen, das zeigt erst das Gerät.
- **Schultage:** Ist die Tagesvorlage „Schultag“ leer, kennt das Dashboard deine Schulzeit nicht und verteilt dort erst ab 17:30.
- **Termine ohne Uhrzeit** sperren beim Verteilen den ganzen Tag, Termine ohne Ende zählen 1 Stunde.
- **Verpasste Blöcke** kommen erst nach einem Abgleich zurück in den Pool, falls sie auf dem anderen Gerät schon abgehakt sind.
- **„Aus Zwischenablage“:** iOS fragt dabei nach Erlaubnis. Geht es nicht, Finger ins Textfeld halten → „Einsetzen“.
- **Beispieldaten** erkennt die App an eindeutigen Titeln wie „Test“, „Beispielaufgabe 2“ oder dem Testsatz „Treffen Sonntag 14 Uhr“. „Mathe-Test lernen“ bleibt stehen.
- **Spracherkennung auf dem Gerät:** Geschwindigkeit und Speicher auf dem echten iPhone und iPad sind nicht gemessen. iPhone und iPad laden das Modell je einmal, voraussichtlich auch jede App vom Home-Bildschirm für sich. Löscht iOS den Speicher, lädt die App es neu.
- **Schwebende Tastatur:** iPadOS meldet nicht, wo sie liegt. Die App hält das Feld im oberen Teil frei, sicher ist das nur auf dem echten Gerät zu prüfen.
- **Sprach-Planer:** Er kennt feste Muster, keine freie Unterhaltung. Unklares geht an Claude oder in die Inbox. „Jeden Tag um 9 aufstehen“ ändert die Vorlage, das macht immer Claude.
- **Abgleich:** läuft mit echtem Schlüssel (erster Abgleich vom Gerät am 26.12.). Zwei echte Geräte gleichzeitig sind nur nachgestellt getestet.
- **Sehr voller Tag auf dem 11-Zoll-iPad:** Überlappen sich viele kurze Blöcke, fehlt bei einzelnen die Uhrzeit oder der Name. Antippen oder „Woche“ zeigt alles.
- **Limits automatisch:** Von Hand ausgelöst hat der Hook aus einer Cloud-Sitzung echte Werte eingetragen. Ob das Setup-Skript ihn in neuen Cloud-Sitzungen von allein startet, zeigt die nächste Sitzung. Auf dem Surface ist er noch nicht eingerichtet. In der Cloud kostet eine Abfrage gut 1000 Tokens des kleinsten Modells, höchstens alle 10 Minuten.
- **Limits ohne Claude Code:** Nutzt du nur den normalen Claude-Chat, erfährt das Dashboard davon nichts. Der Ring wird dann blasser.
- **Hausaufgaben:** Fächer erkennt die App an einer festen Liste und an Fächern, die schon eingetragen sind.
- **Gesundheits-Kurzbefehl:** Verschlüsseln, Hochladen und Anzeigen sind im Emulator durchgetestet. Die Aktionen auf dem iPhone selbst konnte ich nicht ausprobieren, ihre deutschen Namen können leicht abweichen. Den Aufbau des Athlytic-Exports kenne ich nicht aus erster Hand, die App erkennt die Felder am Namen. Getestet mit 14 erfundenen Bauarten.

## Wetter-Vergleich (27.12.)
- **Ursache für „Regen“ bei Sonne:** Open-Meteo gibt Regen für die *vergangene* Stunde an, die App las ihn als kommende. Dazu lud sie nur alle 3 Stunden neu.
- **Verglichen** mit den Messwerten der nächsten DWD-Station, 2 Wochen, 356 Stunden: `best_match`, `icon_seamless` und `icon_d2` lieferten dieselben Werte. Der Wettercode meldete in 43 trockenen Stunden Regen.
- **Neue Regel:** Regen ab 0,2 mm und 50 % Wahrscheinlichkeit. Fehlalarme 11 statt 21, richtig in 91 % der Stunden (vorher 89 %).
- **„Jetzt“** kommt immer aus den aktuellen Werten. Dazu Regenradar und Messstation des Deutschen Wetterdienstes über **Bright Sky** (`api.brightsky.dev`, kostenlos, ohne Schlüssel). Der Dienst bekommt nur den auf 2 Nachkommastellen gerundeten Ort. Fällt er aus, gilt Open-Meteo allein.
- **Live geprüft** am 28.12. mit drei deutschen Großstädten: Modell, Radar und Station antworten und passen zusammen (Regen dort, wo auch die Station Regen misst).
- **Nicht möglich:** WetterOnline hat keine freie Schnittstelle, deshalb gibt es keinen direkten Vergleich damit.

## Als Nächstes
- „Lehrer fragen“ (Punkt 11), große Design-Runde, eigene Schul-App, Wetter-Figur nach deinen Fotos
- Später: Kleiderschrank für genauere Anzieh-Tipps

## Fragen an Ruben
1. **Schleier von iOS 26 ganz loswerden?** Vielleicht geht es, wenn die App eine feste schwarze Leiste oben bekommt. Dafür müsstest du das Symbol löschen, neu hinzufügen und den Schlüssel neu eintragen. Mein Vorschlag: nur, wenn dich oben noch etwas stört.
2. **Welche Whiteboard-App** nimmst du für Hausaufgaben (Goodnotes, Freeform, Notability …)? Den Link kannst du selbst eintragen: auf „Schule“ tippen → „Links“. Oder sag es mir.
3. **Wohin soll „Lehrer fragen“ führen?** Zu einem bestimmten Claude-Projekt oder Chat? Dann brauche ich den Link.
4. Persönliche Fragen stehen in der Zentrale in `projekte/dashboard.md`, weil dieses Repo öffentlich ist.

## Limit erreicht?
Claude Code macht nach dem Reset von allein weiter, wenn unter `/config` „Continue automatically at usage limit“ an ist. In der Cloud ist das nicht sicher, dort „mach weiter“ schreiben.

## Installiert / benutzt
- Gehirn: eigener WebGL-Code (`js/gehirn.js`, `js/netz3d.js`) statt three.js. Spart rund 700 KB und ein fremdes Paket.
- Schrift Inter und Körper-Pfade (siehe `LIZENZEN.md`), beide liegen fest im Repo. Kein Paket nötig, um die App zu starten.
- Spracherkennung: npm `onnxruntime-web` 1.31.1 (Microsoft, MIT), fest im Repo unter `hoeren/`. Das Modell (ursprünglich von Hugging Face) liegt seit Version 19 in Stücken unter `hoeren/modell/`, mit Prüfsummen.
- Nur zum Messen, nicht im Repo: Python `onnxruntime` und `sherpa-onnx`, Testaufnahmen aus FLEURS (Google, CC BY 4.0).
- Nur zum Testen: Playwright (war schon da, nicht im Repo). Seit Version 19 auch WebKit: `webkit2gtk-driver`, `xvfb`, `gstreamer1.0-plugins-base` und `-good` aus Ubuntu (apt), nur in der Cloud-Sitzung.
