# Fortschritt

Zum Weitermachen reicht: „mach weiter“. Dann `GESCHMACK.md` und diese Datei lesen.

**App:** https://rubexskill.github.io/steuerzentrale/ (Version 2, GitHub Pages ist an)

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
- **Neu in Version 2 – Löschen überall** (Inbox, To-dos, Termine, Tagesplan, Hausaufgaben, Klausuren, Gewohnheiten, Projekte), auf den Kacheln und in den Listen dahinter:
  - Nach links wischen zeigt „Löschen“, ganz durchwischen löscht direkt.
  - Lange drücken öffnet „Bearbeiten“ und „Löschen“ (am PC: Rechtsklick).
  - Danach steht 5 Sekunden „Gelöscht · Rückgängig“ unten.
  - Einstellungen → „Beispiel- und Testdaten löschen“: zeigt vorher, was wegkommt. Einzelnes lässt sich abwählen.
  - Gelöschtes wird mit Zeitstempel gemerkt (`geloescht` in der jeweiligen Datei, 180 Tage). Kein Gerät holt es zurück.
- `werkzeuge/melden.mjs`: Claude Code trägt Limits und „baut gerade“ selbst ein (Anleitung in `werkzeuge/README.md`)

## Als Erstes testen (auf dem echten iPad)
1. Tagesplan: Block halten, verschieben, in die Zeile „Morgen“ ziehen, am Rand länger machen.
2. Mikro oben rechts halten, „Treffen Sonntag 14 Uhr“ sagen, loslassen. Steht es in der Inbox?
3. Ein To-do abhaken, 10 Sekunden warten. Ist unten der Punkt grün?
4. Ein To-do nach links wischen, löschen, „Rückgängig“ tippen. Dann einen Block im Tagesplan lange drücken.
5. Flugmodus an, App ganz schließen, neu öffnen.
6. Einem Claude-Chat sagen: „Lies `dashboard-daten/README.md` in der Zentrale und plan meinen Tag.“

## Fehlt / noch nicht sicher
- **Nur im Emulator getestet** (Chromium, alle Größen, Finger und Stift nachgestellt). Safari auf dem echten iPad noch nicht.
- **Tagesplan, Wischen:** in der Mitte des Blocks ansetzen. Am Rand ändert Ziehen weiter die Länge. Auf dem iPhone rollt der Plan neben den Blöcken oder über die Stundenleiste.
- **Beispieldaten** erkennt die App an eindeutigen Titeln wie „Test“, „Beispielaufgabe 2“ oder dem Testsatz „Treffen Sonntag 14 Uhr“. „Mathe-Test lernen“ bleibt stehen.
- **Sprache in der Home-Bildschirm-App:** Apple schaltet das je nach iPadOS ab. Dann öffnet sich das Textfeld und das Mikro auf der Tastatur geht immer.
- **Wetter:** mit nachgestellten Antworten getestet, der echte Dienst (Open-Meteo, kostenlos) war von hier aus gesperrt.
- **Abgleich:** gegen ein nachgebautes GitHub getestet, noch nicht mit einem echten Schlüssel.
- **Limits automatisch:** `melden.mjs` ist mit nachgestellten Daten getestet, aber noch nicht auf dem Surface eingerichtet. Bis dahin Ring antippen und eintragen.
- Athlytic-Werte kommen nicht von allein: Screenshot an Claude schicken oder von Hand eintragen.

## Als Nächstes
- Rückmeldung vom echten iPad einarbeiten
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
