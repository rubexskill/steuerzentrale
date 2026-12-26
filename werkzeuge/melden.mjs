#!/usr/bin/env node
// Claude Code meldet sich beim Dashboard. Schreibt nur status.json und limits.json in der privaten Zentrale.
//   node melden.mjs einrichten             einmal je Rechner: trägt die Hooks in ~/.claude/settings.json ein, danach läuft alles von selbst
//   node melden.mjs hook                   ruft Claude Code selbst auf (Projekt, läuft/frei, Limits)
//   node melden.mjs limits                 als Statuszeile: liest die Limits, die Claude Code übergibt
//   node melden.mjs baut "Titel" [Link]    „Claude Code baut: Titel“
//   node melden.mjs fertig                 „Claude Code: frei“
// Braucht Node und Zugriff auf die Zentrale: die angemeldete GitHub-CLI (gh auth login) oder git, wie in Cloud-Sitzungen.
// Kein Schlüssel steht hier oder wird gespeichert.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = process.env.ZENTRALE_REPO || 'rubexskill/zentrale', ZWEIG = process.env.ZENTRALE_ZWEIG || 'main';
const GH = process.env.GH_BEFEHL || 'gh';
const MERK = process.env.MELDEN_MERK || path.join(os.homedir(), '.steuerzentrale-limits.json');
const PAUSE = 10 * 60e3;   // höchstens alle 10 Minuten ein Eintrag
const ORDNER = process.env.MELDEN_ORDNER || path.join(os.homedir(), '.steuerzentrale');
const AB = zahlAus(process.env.MELDEN_AB, 45e3);      // kurze Fragen zählen nicht als „baut“
const TAKT = 12 * 60e3;                              // so oft meldet sich eine laufende Sitzung
const ALT = 40 * 60e3;                               // so lange gilt sie ohne Lebenszeichen als aktiv (wie in js/kacheln/kopf.js)
function zahlAus(x, sonst) { const n = Number(x); return x && Number.isFinite(n) ? n : sonst; }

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
  if (r.status !== 0) { const e = new Error((r.stderr || r.stdout).trim()); e.konflikt = /HTTP (409|422)/.test(e.message); e.fehlt = /HTTP 404/.test(e.message); e.nurGit = /HTTP 403/.test(e.message) && /git push/.test(e.message); throw e; }
  return JSON.parse(r.stdout);
}

/**
 * Dasselbe mit git: In Cloud-Sitzungen ist Schreiben nur per `git push` erlaubt. Holt nur den neuesten Stand und nur diese eine Datei,
 * legt nichts anderes auf die Platte und schiebt nie mit Gewalt.
 */
function schreibeGit(name, aendere) {
  const ordner = path.join(ORDNER, 'zentrale.git'), pfad = `dashboard-daten/${name}.json`;
  const git = (args, input, still) => {
    const r = spawnSync('git', ['-C', ordner, ...args], { input, encoding: 'utf8', windowsHide: true, timeout: 45e3, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_INDEX_FILE: path.join(ordner, 'index-' + process.pid) } });
    if (r.status !== 0 && !still) throw new Error(`git ${args[0]}: ${(r.stderr || r.error?.message || '').trim().split('\n').at(-1)}`);
    return r.status === 0 ? r.stdout : null;
  };
  if (!fs.existsSync(path.join(ordner, 'HEAD'))) {
    fs.mkdirSync(ordner, { recursive: true });
    git(['init', '-q', '--bare']);
    git(['remote', 'add', 'origin', process.env.ZENTRALE_URL || `https://github.com/${REPO}.git`]);
    git(['config', 'remote.origin.promisor', 'true']);
    git(['config', 'remote.origin.partialclonefilter', 'blob:none']);
  }
  try {
    for (let versuch = 0; ; versuch++) {
      git(['fetch', '-q', '--no-tags', '--depth=1', '--filter=blob:none', 'origin', `+refs/heads/${ZWEIG}:refs/zentrale`]);
      const text = git(['show', `refs/zentrale:${pfad}`], undefined, true), neu = aendere(text == null ? {} : JSON.parse(text));
      if (!neu) return false;
      const blob = git(['hash-object', '-w', '--stdin'], JSON.stringify(neu, null, 2) + '\n').trim();
      git(['read-tree', 'refs/zentrale']);
      git(['update-index', '--add', '--cacheinfo', `100644,${blob},${pfad}`]);
      const baum = git(['write-tree', '--missing-ok']).trim();
      const stand = git(['-c', 'user.name=Claude Code', '-c', 'user.email=noreply@anthropic.com', 'commit-tree', baum, '-p', 'refs/zentrale', '-m', `Claude Code meldet: ${name}`]).trim();
      if (git(['push', '-q', 'origin', `${stand}:refs/heads/${ZWEIG}`], undefined, versuch < 2) != null) return true;   // jemand war schneller → neu holen
    }
  } finally { fs.rmSync(path.join(ordner, 'index-' + process.pid), { force: true }); }
}

/** Datei holen, ändern, zurückschreiben. aendere() gibt null zurück, wenn nichts zu tun ist. */
function schreibe(name, aendere) {
  if (fs.existsSync(path.join(ORDNER, 'zentrale.git', 'HEAD'))) return schreibeGit(name, aendere);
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
    } catch (e) { if (e.nurGit) return schreibeGit(name, aendere); if (!e.konflikt || versuch >= 2) throw e; }
  }
}

const jetzt = () => new Date().toISOString();

// ── Limits ───────────────────────────────────────────────
/** Aus den JSON-Zeilen von `claude -p … --output-format stream-json`: Bericht von /usage oder die Angaben einer Antwort. */
export function ausStrom(text) {
  const aus = {};
  const nimm = (name, prozent, zurueck) => {
    if (!istZahl(prozent)) return;
    const d = zurueck == null ? NaN : +new Date(typeof zurueck === 'number' ? zurueck * 1000 : zurueck);
    aus[name] = { prozent: Math.min(100, Math.max(0, Math.round(prozent))), ...(Number.isFinite(d) && { zurueck: new Date(d).toISOString() }) };
  };
  for (const z of String(text).split('\n')) {
    let d;
    try { d = JSON.parse(z); } catch { continue; }
    for (const l of d?.usage_report?.rate_limits?.limits ?? []) {
      if (l?.kind === 'session') nimm('sitzung', l.percent, l.resets_at);
      if (l?.kind === 'weekly_all') nimm('woche', l.percent, l.resets_at);
    }
    const w = d?.type === 'rate_limit_event' && d.rate_limit_info?.unifiedWindows;
    if (w) for (const [name, l] of [['sitzung', w.five_hour], ['woche', w.seven_day]]) nimm(name, istZahl(l?.utilization) ? l.utilization * 100 : null, l?.resetsAt);
  }
  return aus;
}

/**
 * Claude Code nach den Limits fragen. `/usage` kostet nichts, liefert in Cloud-Sitzungen aber keine Limits.
 * Dann hilft eine Mini-Frage an das kleinste Modell (gut 1000 Tokens aus dem Abo), deren Antwort die Limits mitbringt.
 */
function frageLimits() {
  const claude = process.env.CLAUDE_BEFEHL || process.env.CLAUDE_CODE_EXECPATH || 'claude';
  const frage = (...args) => {
    const alle = [...args, '--output-format', 'stream-json', '--verbose', '--no-session-persistence', '--setting-sources='];   // ohne Einstellungen: keine Hooks, also keine Schleife
    const [bef, a] = /\.[cm]?js$/.test(claude) ? [process.execPath, [claude, ...alle]] : [claude, alle];
    const r = spawnSync(bef, a, { cwd: ORDNER, input: '', encoding: 'utf8', timeout: 60e3, windowsHide: true, env: { ...process.env, MELDEN_AUS: '1' } });
    return ausStrom(r.stdout ?? '');
  };
  const l = frage('-p', '/usage');
  return Object.keys(l).length ? l : frage('-p', 'Antworte nur: ok', '--model', 'haiku', '--system-prompt', 'Antworte nur: ok', '--strict-mcp-config', '--tools=');
}
function sendeLimits(l) {
  schreibe('limits', alt => {
    const gleich = Object.entries(l).every(([k, v]) => alt[k]?.prozent === v.prozent && alt[k]?.zurueck === (v.zurueck ?? alt[k]?.zurueck));
    if (gleich && Object.keys(l).every(k => Date.now() - Date.parse(alt[k].geaendert) < 50 * 60e3)) return null;
    const neu = { ...alt };
    for (const [k, v] of Object.entries(l)) neu[k] = { ...alt[k], ...v, geaendert: jetzt() };   // Hinweis bleibt stehen
    return neu;
  });
}

// ── Hooks: Welche Sitzung läuft an welchem Projekt? ──────
const wurzel = p => { for (let d = p; d && d !== path.dirname(d); d = path.dirname(d)) if (fs.existsSync(path.join(d, '.git'))) return d; return ''; };
/** Name des Repos, an dem gerade gearbeitet wird: aus der Datei, dem Befehl oder dem Ordner. */
export function projekt(d) {
  const cwd = d.cwd || process.cwd(), datei = d.tool_input?.file_path || d.tool_input?.path || d.tool_input?.notebook_path;
  let w = datei && wurzel(path.resolve(cwd, datei));
  if (!w) w = wurzel(cwd);
  if (!w) {   // Cloud-Sitzung mit mehreren Repos: Sie liegen nebeneinander im Startordner
    let da = [];
    try { da = fs.readdirSync(cwd).filter(n => fs.existsSync(path.join(cwd, n, '.git'))); } catch { /* egal */ }
    const befehl = String(d.tool_input?.command ?? '');
    const n = da.find(n => new RegExp(`(?:^|[\\s/])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[\\s/;&]|$)`).test(befehl)) ?? (da.length === 1 ? da[0] : '');
    if (n) w = path.join(cwd, n);
  }
  return w ? path.basename(w) : '';
}
const link = () => { const id = process.env.CLAUDE_CODE_REMOTE_SESSION_ID; return id ? 'https://claude.ai/code/' + id.replace(/^cse_/, 'session_') : ''; };

/** Eintrag einer Sitzung setzen oder entfernen. Gibt null zurück, wenn sich nichts ändert. */
export function mitSitzung(alt, id, eintrag, t = Date.now()) {
  const s = Object.fromEntries(Object.entries(alt.sitzungen ?? {}).filter(([k, v]) => k !== id && t - Date.parse(v?.geaendert) < ALT));
  if (!eintrag && !alt.sitzungen?.[id]) return null;
  if (eintrag) s[id] = eintrag;
  const neueste = Object.values(s).sort((a, b) => b.geaendert.localeCompare(a.geaendert))[0];
  return { ...alt, laeuft: !!neueste, titel: neueste?.repo ?? alt.titel ?? '', link: neueste?.link ?? '', sitzungen: s, geaendert: new Date(t).toISOString() };
}

function hook(d) {
  const id = String(d.session_id ?? '').replace(/[^\w-]/g, '').slice(0, 64), was = d.hook_event_name;
  if (!id) return;
  fs.mkdirSync(ORDNER, { recursive: true });
  const datei = path.join(ORDNER, `sitzung-${id}.json`), merke = x => fs.writeFileSync(datei, JSON.stringify(x));
  const s = lies(datei, {}), t = Date.now(), ende = ['Stop', 'StopFailure', 'SessionEnd'].includes(was);
  if (was === 'UserPromptSubmit' || was === 'SessionStart') {
    merke({ ...s, seit: s.an ? s.seit : t, repo: s.repo || projekt(d) });
    if (was === 'SessionStart') limits(true);
    return;
  }
  if (ende) {
    if (was === 'SessionEnd') fs.rmSync(datei, { force: true }); else merke({ repo: s.repo });
    if (s.an) schreibe('status', alt => mitSitzung(alt, id, null));
    return limits(!!s.an);
  }
  const neu = projekt(d), repo = neu && !(neu === 'zentrale' && s.repo) ? neu : s.repo || neu;   // Die Zentrale liest jede Sitzung mal
  const seit = s.seit ?? t;
  if (t - seit < AB || (s.an && t - s.an < TAKT && (repo === s.repo || t - s.an < 3 * 60e3))) { if (!s.seit) merke({ ...s, seit, repo }); return; }
  merke({ seit, repo, an: t });
  schreibe('status', alt => (lies(datei, {}).an ? mitSitzung(alt, id, { repo, ...(link() && { link: link() }), seit: new Date(seit).toISOString(), geaendert: jetzt() }) : null));
  limits(true);
}
function limits(an) {
  const datei = path.join(ORDNER, 'limits.json'), m = lies(datei, {});
  if (!an || Date.now() - m.zeit < PAUSE) return;
  fs.writeFileSync(datei, JSON.stringify({ zeit: Date.now() }));
  const l = frageLimits();
  if (Object.keys(l).length) sendeLimits(l); else throw new Error('Claude Code hat keine Limits geliefert.');
}

// ── Einrichten ───────────────────────────────────────────
export const EREIGNISSE = ['SessionStart', 'UserPromptSubmit', 'PostToolUse', 'Stop', 'StopFailure', 'SessionEnd'];
/** Hooks in die eigenen Einstellungen eintragen. Alles andere darin bleibt, wie es ist; mehrmals geht auch. */
export function mitHooks(e, skript) {
  const befehl = `node "${skript.replaceAll('\\', '/')}" hook`, meiner = h => /melden\.mjs"? hook$/.test(h?.command ?? '');
  const hooks = { ...e.hooks };
  for (const x of EREIGNISSE) {
    const andere = (hooks[x] ?? []).map(g => ({ ...g, hooks: (g.hooks ?? []).filter(h => !meiner(h)) })).filter(g => g.hooks.length);
    hooks[x] = [...andere, { hooks: [{ type: 'command', command: befehl, async: true, timeout: 120 }] }];
  }
  return { ...e, hooks };
}
function einrichten() {
  const ordner = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), datei = path.join(ordner, 'settings.json');
  let alt = {};
  if (fs.existsSync(datei)) alt = JSON.parse(fs.readFileSync(datei, 'utf8'));   // kaputt → Abbruch, nie überschreiben
  fs.mkdirSync(ordner, { recursive: true });
  fs.mkdirSync(ORDNER, { recursive: true });
  const skript = path.join(ORDNER, 'melden.mjs'), ich = fileURLToPath(import.meta.url);
  if (path.resolve(skript) !== path.resolve(ich)) fs.copyFileSync(ich, skript);
  if (fs.existsSync(datei)) fs.copyFileSync(datei, datei + '.vorher');
  fs.writeFileSync(datei, JSON.stringify(mitHooks(alt, skript), null, 2) + '\n');
  console.log('Fertig. Ab der nächsten Claude-Code-Sitzung meldet sich dieser Rechner von selbst.');
}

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
  } else if (befehl === 'hook') {
    // Darf Claude Code nie stören: immer still und immer erfolgreich. Fehler stehen in ~/.steuerzentrale/fehler.txt
    try { if (!process.env.MELDEN_AUS) hook(JSON.parse(fs.readFileSync(0, 'utf8'))); }
    catch (e) { try { fs.writeFileSync(path.join(ORDNER, 'fehler.txt'), `${jetzt()} ${e.message.slice(0, 300)}\n`); } catch { /* egal */ } }
  } else if (befehl === 'einrichten') {
    einrichten();
  } else if (befehl === '--senden') {
    try {
      const l = JSON.parse(rest[0]);
      sendeLimits(l);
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
    console.log('Aufruf: node melden.mjs einrichten | limits | baut "Titel" [Link] | fertig');
    process.exitCode = 1;
  }
}
