#!/usr/bin/env node
// Claude Code meldet sich beim Dashboard. Schreibt nur status.json und limits.json in der privaten Zentrale.
//   node melden.mjs limits                 als Statuszeile: liest die Limits, die Claude Code übergibt
//   node melden.mjs baut "Titel" [Link]    „Claude Code baut: Titel“
//   node melden.mjs fertig                 „Claude Code: frei“
// Braucht Node und die angemeldete GitHub-CLI (gh auth login). Kein Schlüssel steht hier oder wird gespeichert.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = process.env.ZENTRALE_REPO || 'rubexskill/zentrale', ZWEIG = process.env.ZENTRALE_ZWEIG || 'main';
const GH = process.env.GH_BEFEHL || 'gh';
const MERK = process.env.MELDEN_MERK || path.join(os.homedir(), '.steuerzentrale-limits.json');
const PAUSE = 10 * 60e3;   // höchstens alle 10 Minuten ein Eintrag

const lies = (p, sonst) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return sonst; } };
const istZahl = x => typeof x === 'number' && Number.isFinite(x);

/** Aus dem JSON der Statuszeile → { sitzung, woche } mit Prozent und Rücksetz-Zeit. Fehlendes bleibt weg. */
export function ausStatuszeile(d) {
  const aus = {};
  for (const [name, l] of [['sitzung', d?.rate_limits?.five_hour], ['woche', d?.rate_limits?.seven_day]]) {
    if (!istZahl(l?.used_percentage)) continue;
    aus[name] = { prozent: Math.round(l.used_percentage), ...(istZahl(l.resets_at) && { zurueck: new Date(l.resets_at * 1000).toISOString() }) };
  }
  return aus;
}

function gh(args, eingabe) {
  const r = spawnSync(GH, ['api', ...args], { input: eingabe, encoding: 'utf8', windowsHide: true, timeout: 30e3 });
  if (r.error) throw new Error('GitHub-CLI (gh) nicht gefunden: ' + r.error.message);
  if (r.status !== 0) { const e = new Error((r.stderr || r.stdout).trim()); e.konflikt = /HTTP (409|422)/.test(e.message); e.fehlt = /HTTP 404/.test(e.message); throw e; }
  return JSON.parse(r.stdout);
}

/** Datei holen, ändern, zurückschreiben. aendere() gibt null zurück, wenn nichts zu tun ist. */
function schreibe(name, aendere) {
  const pfad = `repos/${REPO}/contents/dashboard-daten/${name}.json`;
  for (let versuch = 0; ; versuch++) {
    let sha, alt = {};
    try {
      const d = gh([`${pfad}?ref=${ZWEIG}`]);
      sha = d.sha;
      alt = JSON.parse(Buffer.from(d.content, 'base64').toString('utf8'));   // kaputt → Abbruch, nie überschreiben
    } catch (e) { if (!e.fehlt) throw e; }
    const neu = aendere(alt);
    if (!neu) return false;
    try {
      gh(['-X', 'PUT', pfad, '--input', '-'], JSON.stringify({
        message: `Claude Code meldet: ${name}`, branch: ZWEIG, ...(sha && { sha }),
        content: Buffer.from(JSON.stringify(neu, null, 2) + '\n').toString('base64'),
      }));
      return true;
    } catch (e) { if (!e.konflikt || versuch >= 2) throw e; }
  }
}

const jetzt = () => new Date().toISOString();
const [, ich, befehl, ...rest] = process.argv;

if (ich && fs.existsSync(ich) && fs.realpathSync(ich) === fileURLToPath(import.meta.url)) {
  if (befehl === 'limits') {
    // Muss sofort antworten: Claude Code ruft das nach jeder Antwort auf. Gesendet wird im Hintergrund.
    let d = {};
    try { d = JSON.parse(fs.readFileSync(0, 'utf8')); } catch { /* leer */ }
    const l = ausStatuszeile(d), text = [l.sitzung && `Sitzung ${l.sitzung.prozent} %`, l.woche && `Woche ${l.woche.prozent} %`].filter(Boolean);
    console.log([d?.model?.display_name, ...text].filter(Boolean).join(' · '));
    const merk = lies(MERK, {}), werte = JSON.stringify(l);
    if (text.length && werte !== merk.werte && !(Date.now() - merk.zeit < PAUSE)) {
      try {
        fs.writeFileSync(MERK, JSON.stringify({ werte, zeit: Date.now() }));
        spawn(process.execPath, [ich, '--senden', werte], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
      } catch { /* Statuszeile darf nie scheitern */ }
    }
  } else if (befehl === '--senden') {
    try {
      const l = JSON.parse(rest[0]);
      schreibe('limits', alt => {
        const neu = { ...alt };
        for (const [k, v] of Object.entries(l)) neu[k] = { ...alt[k], ...v, geaendert: jetzt() };   // Hinweis bleibt stehen
        return neu;
      });
    } catch (e) {
      fs.writeFileSync(MERK, JSON.stringify({ zeit: Date.now(), fehler: e.message.slice(0, 300) }));
      process.exitCode = 1;
    }
  } else if (befehl === 'baut' && rest[0]) {
    schreibe('status', () => ({ laeuft: true, titel: rest[0], ...(rest[1] && { link: rest[1] }), geaendert: jetzt() }));
    console.log('Eingetragen: Claude Code baut: ' + rest[0]);
  } else if (befehl === 'fertig') {
    schreibe('status', alt => ({ ...alt, laeuft: false, geaendert: jetzt() }));
    console.log('Eingetragen: Claude Code: frei');
  } else {
    console.log('Aufruf: node melden.mjs limits | baut "Titel" [Link] | fertig');
    process.exitCode = 1;
  }
}
