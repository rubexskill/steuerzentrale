# Werkzeuge

## `melden.mjs` – Claude Code meldet sich beim Dashboard

Trägt die Claude-Limits und „Claude Code baut: …“ in die private Zentrale ein (`dashboard-daten/limits.json` und `status.json`).
Braucht Node und die angemeldete GitHub-CLI. Es steht kein Zugangsschlüssel im Skript und es speichert keinen.

**Einrichten auf dem Surface** – am einfachsten sagst du dort zu Claude Code:

> Richte `werkzeuge/melden.mjs` aus dem Repo steuerzentrale als meine Statuszeile ein, wie in der README daneben beschrieben.

Was dabei passiert (für Claude Code):

1. Prüfen: `node -v`, `gh auth status`. Falls nötig `gh auth login`.
2. In `~/.claude/settings.json` ergänzen (vorhandenes behalten, Pfad anpassen, Schrägstriche `/`):
   ```json
   { "statusLine": { "type": "command", "command": "node C:/PFAD/steuerzentrale/werkzeuge/melden.mjs limits" } }
   ```
3. Testen: eine Nachricht an Claude Code schicken. Unten steht dann „Sitzung … % · Woche … %“ und kurz darauf ist `limits.json` neu.
   Fehler stehen in `~/.steuerzentrale-limits.json`.

Gut zu wissen: Claude Code gibt die Limits nur bei Pro/Max und erst nach der ersten Antwort weiter. Es wird höchstens alle 10 Minuten etwas eingetragen. Läuft Claude Code nicht, bleibt der letzte Stand stehen und das Dashboard zeigt den Ring blasser. Von Hand geht immer: Ring antippen.

**Bauaufträge melden** (für Agenten, am Anfang und am Ende):
```
node werkzeuge/melden.mjs baut "Dashboard" "https://github.com/…"
node werkzeuge/melden.mjs fertig
```

## `icon.mjs`
Zeichnet die App-Symbole neu (`icons/`). Nur nötig, wenn sich das Symbol ändern soll. Braucht Playwright.
