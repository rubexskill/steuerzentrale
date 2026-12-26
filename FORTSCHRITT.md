# Fortschritt

Zum Weitermachen reicht: „mach weiter“. Dann `GESCHMACK.md` und diese Datei lesen.

**App:** https://rubexskill.github.io/steuerzentrale/ (Version 3, GitHub Pages ist an)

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
- **Neu in Version 3 – kein Gummiband, eigene iPhone-Ansicht:**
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
1. **Welche Whiteboard-App** nimmst du für Hausaufgaben (Goodnotes, Freeform, Notability …)? Den Link kannst du selbst eintragen: auf „Schule“ tippen → „Links“. Oder sag es mir.
2. **Wohin soll „Lehrer fragen“ führen?** Zu einem bestimmten Claude-Projekt oder Chat? Dann brauche ich den Link.
3. Persönliche Fragen stehen in der Zentrale in `projekte/dashboard.md`, weil dieses Repo öffentlich ist.

## Limit erreicht?
Claude Code macht nach dem Reset von allein weiter, wenn unter `/config` „Continue automatically at usage limit“ an ist. In der Cloud ist das nicht sicher, dort „mach weiter“ schreiben.

## Installiert / benutzt
- Schrift Inter und Körper-Pfade (siehe `LIZENZEN.md`), beide liegen fest im Repo. Kein Paket nötig, um die App zu starten.
- Nur zum Testen: Playwright (war schon da, nicht im Repo).
