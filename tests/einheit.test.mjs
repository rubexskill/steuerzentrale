// Logik ohne Browser: node --test tests/einheit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const speicher = new Map();
globalThis.localStorage = { getItem: k => speicher.get(k) ?? null, setItem: (k, v) => speicher.set(k, v), removeItem: k => speicher.delete(k) };
process.env.TZ = 'Europe/Berlin';
const { mische, gleich } = await import('../js/mischen.js');
const { anziehen } = await import('../js/anziehen.js');
const { frist, montag, wannWar, inMinuten } = await import('../js/zeit.js');
const { sichererLink, html } = await import('../js/hilfe.js');
const { belastet, fehlend } = await import('../js/koerper.js');
const { pruefe } = await import('../js/speicher.js');
const { baueNetz, ordne } = await import('../js/netz.js').catch(() => ({}));

const e = (id, x, t) => ({ id, x, geaendert: t });
const L = (...a) => ({ l: a });

test('Mischen: nur eine Seite geändert', () => {
  const b = L(e('a', 1, '2027-01-01T00:00:00Z'));
  assert.deepEqual(mische(b, L(e('a', 2, '2027-01-02T00:00:00Z')), b).l[0].x, 2);
  assert.deepEqual(mische(b, b, L(e('a', 3))).l[0].x, 3, 'Claude hat ohne Zeitstempel geändert');
});
test('Mischen: beide geändert → der neuere gewinnt', () => {
  const b = L(e('a', 1, '2027-01-01T00:00:00Z'));
  const alt = L(e('a', 2, '2027-01-02T00:00:00Z')), neu = L(e('a', 3, '2027-01-03T00:00:00Z'));
  assert.equal(mische(b, alt, neu).l[0].x, 3);
  assert.equal(mische(b, neu, alt).l[0].x, 3);
});
test('Mischen: Löschen und Anlegen auf beiden Seiten', () => {
  const b = L(e('a', 1), e('b', 1));
  const r = mische(b, L(e('b', 1), e('c', 1)), L(e('a', 1), e('b', 1), e('d', 1)));
  assert.deepEqual(r.l.map(x => x.id).sort(), ['b', 'c', 'd']);
  assert.deepEqual(mische(b, L(e('b', 1)), L(e('a', 9), e('b', 1))).l.map(x => x.id).sort(), ['a', 'b'], 'gelöscht gegen geändert: bleibt');
});
test('Mischen: Haken von zwei Geräten bleiben beide', () => {
  const g = (tage, t) => L({ id: 'g', erledigt: tage, geaendert: t });
  const r = mische(g(['1', '2'], '2027-01-01T00:00:00Z'), g(['1', '2', '3'], '2027-01-02T00:00:00Z'), g(['1', '4'], '2027-01-03T00:00:00Z'));
  assert.deepEqual(r.l[0].erledigt, ['1', '3', '4']);
});
test('Mischen: erster Abgleich ohne Basis', () => {
  const r = mische(null, L({ id: 'x', n: 1 }), L({ id: 'x', n: 2 }, { id: 'y', n: 1 }));
  assert.deepEqual(r.l.map(x => x.n), [2, 1]);
  assert.ok(gleich({ a: undefined, b: 1 }, { b: 1 }));
});
test('Kaputte Dateien legen nichts lahm', () => {
  assert.deepEqual(pruefe('todos', null).todos, []);
  assert.deepEqual(pruefe('todos', { todos: 'quatsch' }).todos, []);
  const p = pruefe('todos', { todos: [{ titel: 'x' }, null, { titel: 'y', id: 1 }, { titel: 'z', id: 1 }] }).todos;
  assert.equal(new Set(p.map(t => t.id)).size, 3);
  assert.equal(p[0].id, pruefe('todos', { todos: [{ titel: 'x' }] }).todos[0].id, 'Ersatz-ID ist stabil');
});
test('Anzieh-Regeln', () => {
  assert.equal(anziehen({ gefuehlt: 0, spaeterRegen: true }).text, 'Daunenjacke, Mütze, Schal');
  assert.equal(anziehen({ gefuehlt: 0, spaeterRegen: true }).extra, '+ Regenjacke einpacken');
  assert.equal(anziehen({ gefuehlt: 12, regen: true }).jacke, 'regenjacke');
  assert.equal(anziehen({ gefuehlt: 15 }).jacke, 'pulli');
  assert.deepEqual([anziehen({ gefuehlt: 26 }).jacke, anziehen({ gefuehlt: 26 }).kurz], ['tshirt', true]);
  assert.equal(anziehen({ gefuehlt: 2, regen: true }).extra, '+ Regenjacke drüber');
});
test('Zeit', () => {
  assert.equal(frist('2027-03-12', '2027-03-10'), 'bis Fr');
  assert.equal(frist('2027-03-09', '2027-03-10'), 'überfällig');
  assert.equal(frist('2027-04-01', '2027-03-10'), 'bis 1. Apr.');
  assert.equal(montag('2027-03-14'), '2027-03-08');
  assert.equal(montag('2027-03-29'), '2027-03-29', 'Zeitumstellung');
  assert.equal(wannWar('2027-03-06T10:00:00Z', new Date('2027-03-10T12:00:00Z')), 'vor 4 T.');
  assert.equal(inMinuten('25:00'), null);
});
test('Links und HTML sind sicher', () => {
  for (const u of ['javascript:alert(1)', ' JavaScript:x', 'data:text/html,x', 'http://x.de', 'foo']) assert.equal(sichererLink(u), '');
  assert.equal(sichererLink('goodnotes://open'), 'goodnotes://open');
  assert.equal(String(html`<b>${'<img src=x onerror=1>"'}</b>`), '<b>&lt;img src=x onerror=1&gt;&quot;</b>');
});
test('Muskeln', () => {
  const p = belastet([{ datum: '2027-03-09', art: 'Push' }, { datum: '2027-03-01', art: 'Beine' }], '2027-03-08', '2027-03-14');
  assert.equal(p.brust, 2);
  assert.ok(fehlend(p).includes('Waden') && !fehlend(p).includes('Brust'));
});
test('Version in sw.js und version.js gleich, alle Dateien im Cache', () => {
  const lies = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  assert.equal(/VERSION = (\d+)/.exec(lies('sw.js'))[1], /VERSION = (\d+)/.exec(lies('js/version.js'))[1]);
  const sw = lies('sw.js');
  for (const ordner of ['js', 'js/kacheln']) for (const f of fs.readdirSync(new URL('../' + ordner, import.meta.url))) if (f.endsWith('.js') && f !== 'kurzbefehl.js') assert.ok(sw.includes(`'${f.slice(0, -3)}'`), f + ' fehlt in sw.js');
});
test('Mischen: gelöscht bleibt gelöscht', () => {
  const T = (l, g) => ({ l, ...(g && { geloescht: g }) }), weg = { id: 'a', liste: 'l', geaendert: '2027-01-02T00:00:00Z' }, jetzt = Date.parse('2027-01-10');
  const a = e('a', 1, '2027-01-01T00:00:00Z'), spaeter = e('a', 2, '2027-01-09T00:00:00Z'), b = e('b', 1);
  // ohne Basis, mit späterer Änderung, von beiden Seiten
  for (const basis of [null, T([a, b])]) {
    assert.deepEqual(mische(basis, T([b], [weg]), T([spaeter, b]), jetzt), T([b], [weg]));
    assert.deepEqual(mische(basis, T([spaeter, b]), T([b], [weg]), jetzt), T([b], [weg]));
  }
  // gleiche Kennung in anderer Liste derselben Datei bleibt
  assert.equal(mische(null, { l: [], m: [a], geloescht: [weg] }, { l: [a], m: [a] }, jetzt).m.length, 1);
  // Vermerke beider Seiten bleiben, in fester Reihenfolge, nach 180 Tagen weg
  const w2 = { id: 'c', liste: 'l', geaendert: '2027-01-03T00:00:00Z' };
  assert.deepEqual(mische(null, T([], [w2]), T([], [weg]), jetzt).geloescht, [weg, w2]);
  assert.deepEqual(mische(null, T([], [w2, weg]), T([]), Date.parse('2027-07-02')).geloescht.map(x => x.id), ['c']);
  assert.equal('geloescht' in mische(null, T([a]), T([b]), jetzt), false);
});
test('Mischen: Reihenfolge bleibt beim Wiederherstellen', () => {
  assert.deepEqual(mische(null, L(e('neu', 1), e('b', 1), e('neu2', 1), e('c', 1)), L(e('b', 1), e('c', 1), e('d', 1))).l.map(x => x.id), ['neu', 'b', 'neu2', 'c', 'd']);
});
test('Kaputte Lösch-Vermerke legen nichts lahm', () => {
  assert.deepEqual(pruefe('todos', { todos: [], geloescht: 'x' }).geloescht, []);
  assert.deepEqual(pruefe('todos', { todos: [], geloescht: [null, 1, {}, { id: 'a' }] }).geloescht, [{ id: 'a' }]);
});
test('Lernstand: steigt mit den Lernblöcken', async () => {
  const { lernstand, themen, schrittUm, blockUm, material, materialText, materialAus, verpasst, schrittInfo } = await import('../js/lernen.js');
  const b = (id, start, ende, mehr) => ({ id, art: 'lernen', klausur: 'k', datum: '2027-03-01', start, ende, ...mehr }), k = { id: 'k', lernstand: 20, themen: ['A', { titel: 'B' }, '', null] };
  assert.equal(lernstand({ id: 'k' }, []).prozent, 0); assert.equal(lernstand(k, []).prozent, 20); assert.equal(lernstand({ id: 'k', lernstand: 'x' }, []).prozent, 0);
  const P = [b('1', '10:00', '11:00', { schritte: [{ thema: 'a', minuten: 15, erledigt: true }, { thema: 'B', minuten: 45 }] }), b('2', '12:00', '13:00', { erledigt: 'x' }), { ...b('3', '14:00', '18:00'), art: undefined }, { ...b('4', '14:00', '18:00'), klausur: 'andere' }];
  assert.deepEqual([lernstand(k, P).prozent, lernstand(k, P).fertig, lernstand(k, P).gesamt], [70, 1, 2]);
  assert.deepEqual(themen(k, P).map(t => [t.titel, t.fertig, t.gesamt]), [['A', 1, 1], ['B', 0, 1]]);
  assert.equal(lernstand(k, P.map(x => ({ ...x, erledigt: 'x' }))).prozent, 100);
  assert.equal(lernstand(k, [b('1', '08:00', '23:00', { erledigt: 1 }), b('2', '10:00', '10:01')]).prozent, 99, 'nie 100, solange etwas offen ist');
  assert.equal(schrittUm(P[0], 1, 'jetzt').erledigt, 'jetzt'); assert.equal(schrittUm(P[1], 0).schritte.length, 0);
  assert.deepEqual(blockUm({ erledigt: 'x', schritte: [{ erledigt: true }] }).schritte, [{ erledigt: false }]);
  const M = { material: ['Heft', 'https://example.com/a', { titel: 'Blatt', link: 'https://example.com/b' }, { titel: 'Böse', link: 'javascript:1' }, null] };
  assert.deepEqual(material(M).map(m => m.link), ['', 'https://example.com/a', 'https://example.com/b', '']);
  assert.deepEqual(material({ material: materialAus(materialText(M)) }), material(M), 'hin und zurück gleich');
  assert.ok(verpasst(P[0], '2027-03-02', 0)); assert.ok(!verpasst(P[1], '2027-03-02', 0));
  assert.deepEqual(schrittInfo({ thema: 'T', aufgabe: 'A', minuten: '5' }), { titel: 'A', hinweis: 'T', minuten: 5 }); assert.equal(schrittInfo({ thema: 'T' }).hinweis, '');
});
test('Tagesvorlage: Ferien, Schultag, Wochenende, einzelne Tage', async () => {
  const { vorlageFuer } = await import('../js/vorlage.js');
  const b = (titel, tage) => ({ start: '09:00', ende: '10:00', titel, tage }), e = { ferien: [{ von: '2027-03-25', bis: '2027-04-03' }], vorlagen: { ferien: { bloecke: [b('F')], notiz: 'x' }, schultag: { bloecke: [b('S'), b('Di', ['Di']), { titel: 'kaputt' }, null] }, geaendert: 'x' } };
  const an = (t, x = e) => vorlageFuer(t, x).map(v => v.titel);
  assert.deepEqual([an('2027-03-26'), an('2027-03-10'), an('2027-03-09'), an('2027-03-13')], [['F'], ['S'], ['S', 'Di'], ['F']]);
  assert.deepEqual(an('2027-03-13', { vorlagen: { ...e.vorlagen, wochenende: { bloecke: [b('W')] } } }), ['W']);
  for (const kaputt of [undefined, null, [], 'x', { schultag: [] }, { schultag: { bloecke: 'x' } }]) assert.deepEqual(an('2027-03-10', { vorlagen: kaputt }), []);
});
test('Gehirn: Form, Bereiche und Plätze der Notizen, immer gleich', async () => {
  const { gehirn, setzeEin, faerbe, bereich, BEREICHE, GLUT } = await import('../js/gehirn.js'), G = gehirn();
  assert.ok(G.anzahl > 30000 && G.ort.every(Number.isFinite) && G.normale.every(Number.isFinite));
  const teil = n => { const l = []; G.teil.forEach((t, i) => t === n && l.push([0, 1, 2].map(m => G.ort[i * 3 + m]))); return l; }, spanne = (l, m) => [Math.min(...l.map(p => p[m])), Math.max(...l.map(p => p[m]))];
  const hirn = teil('hirn'), klein = teil('klein'), stamm = teil('stamm');
  assert.ok(Math.abs(hirn.filter(p => p[2] > 0).length / hirn.length - .5) < .03, 'zwei gleich große Hälften'); assert.ok(hirn.every(p => Math.abs(p[2]) > .002), 'Spalt dazwischen');
  assert.ok(spanne(klein, 1)[1] < 0 && spanne(klein, 0)[0] > .2, 'Kleinhirn hinten unten'); assert.ok(spanne(stamm, 1)[0] < spanne(klein, 1)[0], 'Hirnstamm reicht am tiefsten');
  assert.deepEqual(['archiv/chats/schule.md', 'schule.md', 'projekte/x.md', 'auftraege/y.md', 'prompts.md', 'gym-plan.md', 'profil.md', 'README.md'].map(bereich), ['archiv', 'schule', 'projekte', 'projekte', 'ideen', 'gym', 'ich', 'ich']);
  const netz = () => baueNetz(Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`${['projekte/', 'archiv/', 'gym-', '', 'ideen-'][i % 5]}n${i}.md`, '']))), aktuell = [{ pfad: 'projekte/n0.md' }, { pfad: 'projekte/n5.md' }, { pfad: 'gym-n2.md' }];
  const a = setzeEin(netz(), aktuell).punkte, b = setzeEin(netz(), aktuell).punkte;
  assert.deepEqual(a.map(p => p.r), b.map(p => p.r)); assert.ok(a.every(p => p.r.every(v => Math.abs(v) < 1) && p.farbe === BEREICHE[p.bereich].farbe));
  const [x, y] = [a.find(p => p.aktuell === 0), a.find(p => p.aktuell === 1)]; assert.ok(Math.hypot(x.r[0] - y.r[0], x.r[1] - y.r[1]) > .2, 'aktuelle Notizen kleben nicht aufeinander');
  const rot = f => { let n = 0; for (let i = 0; i < G.anzahl; i++) if (f[i * 4] > f[i * 4 + 2] * 1.5) n++; return n; }; assert.ok(rot(faerbe([{ r: x.r, farbe: GLUT[0], kraft: 1, weit: .3 }])) > rot(faerbe([])) + 500, 'Region glüht');
});
test('Netz', { skip: !baueNetz && 'braucht Browser' }, () => {
  const n = ordne(baueNetz({ 'a.md': '[[b]] [[c|x]] [[fehlt]]', 'o/b.md': '[[a#x]]', 'c.md': '[[a]]', 'd.md': '[[A]]' }));
  assert.equal(n.kanten.length, 3);
  const m = baueNetz({ 'README.md': 'siehe `archiv/INDEX.md`', 'archiv/INDEX.md': 'chats/2027-01-01_Test_0123abcd.md und README.md', 'archiv/chats/2027-01-01_Test_0123abcd.md': '' });
  assert.deepEqual([m.punkte.map(p => p.name), m.kanten.length], [['Zentrale', 'archiv', 'Test'], 2]);
  assert.ok(n.punkte.every(p => p.x >= 0 && p.x <= 1 && Number.isFinite(p.y)));
});

test('melden.mjs: Limits lesen, senden, Hinweis behalten, Konflikt, kaputte Datei', async () => {
  const { spawnSync } = await import('node:child_process');
  const { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { ausStatuszeile } = await import('../werkzeuge/melden.mjs');
  assert.deepEqual(ausStatuszeile({}), {});
  assert.deepEqual(ausStatuszeile({ rate_limits: { five_hour: { used_percentage: 23.5, resets_at: 1800000000 } } }), { sitzung: { prozent: 24, zurueck: '2027-01-15T08:00:00.000Z' } });
  const d = mkdtempSync(join(tmpdir(), 'melden-')), datei = join(d, 'fern.json'), gh = join(d, 'gh');
  // Nachgebaute GitHub-CLI: eine Datei auf der Platte, der erste Schreibversuch scheitert mit Konflikt
  writeFileSync(gh, `#!${process.execPath}
const fs = require('fs'), a = process.argv.slice(2), D = ${JSON.stringify(d)} + '/';
if (a.includes('PUT')) {
  if (!fs.existsSync(D + 'konflikt')) { fs.writeFileSync(D + 'konflikt', ''); console.error('gh: passt nicht (HTTP 409)'); process.exit(1); }
  const k = JSON.parse(fs.readFileSync(0, 'utf8')); fs.writeFileSync(D + 'fern.json', Buffer.from(k.content, 'base64')); console.log('{}');
} else if (!fs.existsSync(D + 'fern.json')) { console.error('gh: Not Found (HTTP 404)'); process.exit(1); }
else console.log(JSON.stringify({ sha: 'x', content: fs.readFileSync(D + 'fern.json').toString('base64') }));
`, { mode: 0o755 });
  const lauf = (args, input) => spawnSync(process.execPath, ['werkzeuge/melden.mjs', ...args], { input, encoding: 'utf8', cwd: new URL('..', import.meta.url), env: { ...process.env, GH_BEFEHL: gh, MELDEN_MERK: join(d, 'merk.json') } });
  const warte = async f => { for (let i = 0; i < 60 && !f(); i++) await new Promise(r => setTimeout(r, 50)); return f(); };
  try {
    writeFileSync(datei, '{"woche":{"prozent":1,"hinweis":"bleibt"}}');
    const r = lauf(['limits'], JSON.stringify({ rate_limits: { five_hour: { used_percentage: 27, resets_at: 1800000000 }, seven_day: { used_percentage: 40, resets_at: 1800000000 } } }));
    assert.equal(r.stdout.trim(), 'Sitzung 27 % · Woche 40 %');
    assert.ok(await warte(() => JSON.parse(readFileSync(datei, 'utf8')).sitzung?.prozent === 27));
    const l = JSON.parse(readFileSync(datei, 'utf8'));
    assert.deepEqual([l.woche.prozent, l.woche.hinweis], [40, 'bleibt']);
    assert.equal(lauf(['limits'], 'quatsch').status, 0);
    writeFileSync(datei, '{ kaputt');
    assert.notEqual(lauf(['baut', 'Test']).status, 0);
    assert.equal(readFileSync(datei, 'utf8'), '{ kaputt');
    rmSync(datei);
    assert.equal(lauf(['baut', 'Test', 'https://example.com']).status, 0);
    assert.equal(lauf(['fertig']).status, 0);
    const s = JSON.parse(readFileSync(datei, 'utf8'));
    assert.deepEqual([s.laeuft, s.titel, s.link], [false, 'Test', 'https://example.com']);
  } finally { if (existsSync(d)) rmSync(d, { recursive: true }); }
});

test('melden.mjs: Hooks melden Projekt und Limits von selbst, kurze Fragen nicht', async () => {
  const { spawnSync } = await import('node:child_process'), { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const { ausStrom, mitHooks, mitSitzung, projekt, EREIGNISSE } = await import('../werkzeuge/melden.mjs');
  const cloud = JSON.stringify({ type: 'rate_limit_event', rate_limit_info: { unifiedWindows: { five_hour: { utilization: .84, resetsAt: 1800000000 }, seven_day: { utilization: .61, resetsAt: 1800000000 } } } });
  assert.deepEqual(ausStrom('Quatsch\n' + cloud), { sitzung: { prozent: 84, zurueck: '2027-01-15T08:00:00.000Z' }, woche: { prozent: 61, zurueck: '2027-01-15T08:00:00.000Z' } });
  assert.deepEqual(ausStrom(JSON.stringify({ type: 'assistant', usage_report: { rate_limits: { limits: [{ kind: 'session', percent: 12, resets_at: '2027-01-15T08:00:00Z' }, { kind: 'weekly_scoped', percent: 99 }, { kind: 'weekly_all', percent: 40, resets_at: null }] } } })), { sitzung: { prozent: 12, zurueck: '2027-01-15T08:00:00.000Z' }, woche: { prozent: 40 } });
  // Einrichten: Vorhandenes bleibt, zweimal einrichten verdoppelt nichts
  const alt = { model: 'x', hooks: { Stop: [{ hooks: [{ type: 'command', command: 'eigener' }] }] } }, e = mitHooks(mitHooks(alt, 'C:\\a b\\melden.mjs'), 'C:\\a b\\melden.mjs');
  assert.deepEqual([e.model, e.hooks.Stop.length, e.hooks.Stop[0].hooks[0].command, e.hooks.Stop[1].hooks[0].command, Object.keys(e.hooks).length], ['x', 2, 'eigener', 'node "C:/a b/melden.mjs" hook', EREIGNISSE.length]);
  const jetzt = Date.parse('2027-03-10T10:00:00Z'), z = min => new Date(jetzt - min * 6e4).toISOString();
  const zwei = mitSitzung({ sitzungen: { a: { repo: 'eins', geaendert: z(5) }, tot: { repo: 'alt', geaendert: z(90) } } }, 'b', { repo: 'zwei', geaendert: z(0) }, jetzt);
  assert.deepEqual([Object.keys(zwei.sitzungen), zwei.titel, mitSitzung(zwei, 'b', null, jetzt).titel, mitSitzung(zwei, 'x', null, jetzt)], [['a', 'b'], 'zwei', 'eins', null]);

  const d = mkdtempSync(join(tmpdir(), 'hook-')), fern = n => { try { return JSON.parse(readFileSync(join(d, n + '.json'), 'utf8')); } catch { return null; } };
  for (const n of ['eins', 'zentrale']) mkdirSync(join(d, 'start', n, '.git'), { recursive: true });
  assert.equal(projekt({ cwd: join(d, 'start'), tool_input: { command: 'cd ' + join(d, 'start/eins') + ' && ls' } }), 'eins');
  writeFileSync(join(d, 'gh'), `#!${process.execPath}
const fs = require('fs'), a = process.argv.slice(2), n = ${JSON.stringify(d)} + '/' + /dashboard-daten\\/(\\w+)/.exec(a.join(' '))[1] + '.json';
if (a.includes('PUT')) { fs.writeFileSync(n, Buffer.from(JSON.parse(fs.readFileSync(0, 'utf8')).content, 'base64')); console.log('{}'); }
else if (!fs.existsSync(n)) { console.error('HTTP 404'); process.exit(1); } else console.log(JSON.stringify({ sha: 'x', content: fs.readFileSync(n).toString('base64') }));
`, { mode: 0o755 });
  // Nachgebautes Claude Code wie in der Cloud: /usage ohne Limits, eine Antwort bringt sie mit
  writeFileSync(join(d, 'claude'), `#!${process.execPath}\nif (process.argv[3] !== '/usage') console.log(${JSON.stringify(cloud)});\n`, { mode: 0o755 });
  const hook = (was, mehr = {}, ab = '1') => { const r = spawnSync(process.execPath, ['werkzeuge/melden.mjs', 'hook'], { input: JSON.stringify({ session_id: 's1', hook_event_name: was, cwd: join(d, 'start'), ...mehr }), encoding: 'utf8', cwd: new URL('..', import.meta.url), env: { ...process.env, GH_BEFEHL: join(d, 'gh'), CLAUDE_BEFEHL: join(d, 'claude'), MELDEN_ORDNER: join(d, 'merk'), MELDEN_AB: ab, CLAUDE_CODE_REMOTE_SESSION_ID: 'cse_abc' } }); assert.deepEqual([r.status, r.stdout], [0, ''], r.stderr); };
  try {
    const arbeit = { tool_input: { file_path: join(d, 'start/eins/a.js') } };
    hook('UserPromptSubmit'); hook('PostToolUse', arbeit, '60000'); hook('Stop'); assert.equal(fern('status'), null, 'kurze Frage meldet nichts');
    hook('UserPromptSubmit'); hook('PostToolUse', arbeit);
    assert.deepEqual([fern('status').laeuft, fern('status').sitzungen.s1.repo, fern('status').sitzungen.s1.link], [true, 'eins', 'https://claude.ai/code/session_abc']);
    assert.deepEqual([fern('limits').sitzung.prozent, fern('limits').woche.prozent], [84, 61]);
    hook('PostToolUse', { tool_input: { file_path: join(d, 'start/zentrale/x.md') } }); assert.equal(fern('status').sitzungen.s1.repo, 'eins');
    hook('Stop'); assert.deepEqual([fern('status').laeuft, fern('status').sitzungen], [false, {}]);
    assert.equal(existsSync(join(d, 'merk/fehler.txt')), false);
    // Cloud-Sitzung: GitHub verbietet das Schreiben über die Schnittstelle, dann geht es per git push. Andere Dateien bleiben unberührt.
    const git = (...a) => { const r = spawnSync('git', a, { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout; }, fernGit = join(d, 'fern.git'), klon = join(d, 'klon');
    git('init', '-q', '--bare', '-b', 'main', fernGit); git('-C', fernGit, 'config', 'uploadpack.allowFilter', 'true'); git('clone', '-q', fernGit, klon);
    mkdirSync(join(klon, 'dashboard-daten')); writeFileSync(join(klon, 'dashboard-daten/limits.json'), '{"woche":{"hinweis":"bleibt"}}'); writeFileSync(join(klon, 'anderes.md'), 'bleibt auch');
    git('-C', klon, 'add', '.'); git('-C', klon, '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'Anfang'); git('-C', klon, 'push', '-q', 'origin', 'HEAD:main');
    writeFileSync(join(d, 'gh'), `#!${process.execPath}\nif (process.argv.includes('PUT')) { console.error('gh: To change files, commit and git push instead (HTTP 403)'); process.exit(1); }\nconsole.log(JSON.stringify({ sha: 'x', content: Buffer.from('{}').toString('base64') }));\n`, { mode: 0o755 });
    process.env.ZENTRALE_URL = 'file://' + fernGit; rmSync(join(d, 'merk'), { recursive: true });
    hook('UserPromptSubmit'); hook('PostToolUse', arbeit);
    assert.equal(existsSync(join(d, 'merk/fehler.txt')) && readFileSync(join(d, 'merk/fehler.txt'), 'utf8'), false);
    const zeig = f => git('-C', fernGit, 'show', 'main:' + f); assert.equal(JSON.parse(zeig('dashboard-daten/status.json')).titel, 'eins');
    assert.deepEqual([JSON.parse(zeig('dashboard-daten/limits.json')).woche.prozent, JSON.parse(zeig('dashboard-daten/limits.json')).woche.hinweis, zeig('anderes.md')], [61, 'bleibt', 'bleibt auch']);
    hook('Stop'); assert.equal(JSON.parse(zeig('dashboard-daten/status.json')).laeuft, false); assert.equal(git('-C', fernGit, 'rev-list', '--count', 'main').trim(), '4');
  } finally { delete process.env.ZENTRALE_URL; rmSync(d, { recursive: true }); }
});

test('Hausaufgaben verstehen: mehrere Fächer, Fristen, Dauer', async () => {
  const { liesHausaufgaben, istHausaufgabe } = await import('../js/hausaufgabentext.js'), H = '2027-03-10';
  const kurz = t => liesHausaufgaben(t, H).map(a => [a.fach, a.aufgabe, a.bis, a.minuten].join('|'));
  assert.deepEqual(kurz('Hausaufgaben: Mathe S. 84 Nr. 3 bis Montag, Englisch Vokabeln Unit 4 bis Dienstag'), ['Mathe|S. 84 Nr. 3|2027-03-15|20', 'Englisch|Vokabeln Unit 4|2027-03-16|15']);
  assert.deepEqual(kurz('Hausaufgaben Mathe Seite 84 Nummer 3 bis 5 bis Montag Englisch Vokabeln bis übermorgen'), ['Mathe|S. 84 Nr. 3 bis 5|2027-03-15|30', 'Englisch|Vokabeln|2027-03-12|15'], 'gesprochen, ohne Satzzeichen');
  assert.deepEqual(kurz('Hausaufgaben für morgen: Physik Arbeitsblatt und in Deutsch einen Text auf Englisch übersetzen'), ['Physik|Arbeitsblatt|2027-03-11|20', 'Deutsch|Einen Text auf Englisch übersetzen|2027-03-11|20']);
  assert.deepEqual(kurz('Mathe S. 84, 85 bis Freitag und S. 90 bis 19.3.'), ['Mathe|S. 84, 85|2027-03-12|20', 'Mathe|S. 90|2027-03-19|20']);
  assert.deepEqual(kurz('Hausaufgabe Referat vorbereiten bis 24. März, eine Stunde'), ['|Referat vorbereiten|2027-03-24|60']);
  assert.deepEqual(kurz('Hausaufgaben Englisch Vokabeln bis Dienstag, Referat vorbereiten bis Freitag'), ['Englisch|Vokabeln|2027-03-16|15', '|Referat vorbereiten|2027-03-12|45'], 'erbt kein Fach');
  assert.deepEqual(kurz('Hausaufgaben Mathe Seite 20 bis nächste Woche Montag'), ['Mathe|S. 20|2027-03-15|20']);
  for (const [t, ja] of [['Hausaufgaben nicht vergessen', false], ['Mathe S. 84 Nr. 3 bis Montag', true], ['Mathe Nachhilfe Montag 15 Uhr', false], ['Zahnarzt Montag 15 Uhr', false], ['Idee für das Dashboard', false]]) assert.equal(istHausaufgabe(t, H), ja, t);
});
