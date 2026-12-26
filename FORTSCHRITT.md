# Fortschritt

Zum Weitermachen reicht: „mach weiter“. Dann `GESCHMACK.md` und diese Datei lesen.

**App:** https://rubexskill.github.io/steuerzentrale/ (geht, sobald GitHub Pages eingeschaltet ist)

## App einrichten (einmalig, ca. 5 Minuten)

**1. Seite einschalten** (im Browser, bei GitHub angemeldet)
1. https://github.com/rubexskill/steuerzentrale/settings/pages öffnen.
2. Bei „Source“ **Deploy from a branch** wählen.
3. Bei „Branch“ **main** und **/ (root)** wählen, dann **Save**.
4. Zwei Minuten warten, dann den App-Link oben öffnen.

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
- `werkzeuge/melden.mjs`: Claude Code trägt Limits und „baut gerade“ selbst ein (Anleitung in `werkzeuge/README.md`)

## Als Erstes testen (auf dem echten iPad)
1. Tagesplan: Block halten, verschieben, in die Zeile „Morgen“ ziehen, am Rand länger machen.
2. Mikro oben rechts halten, „Treffen Sonntag 14 Uhr“ sagen, loslassen. Steht es in der Inbox?
3. Ein To-do abhaken, 10 Sekunden warten. Ist unten der Punkt grün?
4. Flugmodus an, App ganz schließen, neu öffnen.
5. Einem Claude-Chat sagen: „Lies `dashboard-daten/README.md` in der Zentrale und plan meinen Tag.“

## Fehlt / noch nicht sicher
- **Nur im Emulator getestet** (Chromium, alle Größen, Finger und Stift nachgestellt). Safari auf dem echten iPad noch nicht.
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
