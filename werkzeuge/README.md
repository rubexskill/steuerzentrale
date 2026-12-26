# Werkzeuge

## `melden.mjs` – Claude Code meldet sich beim Dashboard

Trägt Sitzungslimit, Wochenlimit und „Claude Code baut: …“ von selbst in die private Zentrale ein (`dashboard-daten/limits.json` und `status.json`). Von Hand ist nichts zu tun. Es steht kein Zugangsschlüssel im Skript und es speichert keinen.

**Auf dem Surface einrichten** – einmal, gilt dann für alle Repos. Sag dort zu Claude Code:

> Lade https://rubexskill.github.io/steuerzentrale/werkzeuge/melden.mjs herunter und führe `node melden.mjs einrichten` aus. Prüfe vorher, dass `gh auth status` angemeldet ist.

**In der Cloud einrichten** – einmal, gilt für alle neuen Cloud-Sitzungen dieser Umgebung. Als „Setup script“ der Umgebung (claude.ai/code → Umgebung → Bearbeiten):

```bash
#!/bin/bash
mkdir -p ~/.steuerzentrale && cd ~/.steuerzentrale || exit 0
curl -fsSL https://rubexskill.github.io/steuerzentrale/werkzeuge/melden.mjs -o melden.mjs && node melden.mjs einrichten || true
```
Damit eine Cloud-Sitzung schreiben darf, muss beim Start neben dem Projekt auch das Repo `zentrale` ausgewählt sein. Sonst bleibt sie still.

**So arbeitet es** (für Claude Code)
- `einrichten` legt das Skript nach `~/.steuerzentrale/` und trägt Hooks in `~/.claude/settings.json` ein (SessionStart, UserPromptSubmit, PostToolUse, Stop, StopFailure, SessionEnd). Vorhandenes bleibt, die alte Datei liegt daneben als `settings.json.vorher`.
- Arbeitet eine Sitzung länger als 45 Sekunden, meldet sie Repo und Link, danach alle 12 Minuten ein Lebenszeichen, am Ende „frei“. Kurze Fragen melden nichts. Ohne Lebenszeichen gilt sie nach 40 Minuten als beendet.
- Limits höchstens alle 10 Minuten: zuerst `claude -p "/usage"` (kostet nichts). Liefert das keine Limits, wie in Cloud-Sitzungen, eine Mini-Frage an das kleinste Modell (gut 1000 Tokens aus dem Abo).
- Geschrieben wird mit der GitHub-CLI, in Cloud-Sitzungen mit `git push` (nur diese eine Datei, nie mit Gewalt).
- Fehler stehen in `~/.steuerzentrale/fehler.txt`. Der Hook stört Claude Code nie.
- Wieder weg: die Einträge mit `melden.mjs" hook` aus `~/.claude/settings.json` löschen.

**Geht auch einzeln:** `node melden.mjs limits` als Statuszeile, `baut "Titel" [Link]` und `fertig` von Hand.

## `icon.mjs`
Zeichnet die App-Symbole neu (`icons/`). Nur nötig, wenn sich das Symbol ändern soll. Braucht Playwright.
