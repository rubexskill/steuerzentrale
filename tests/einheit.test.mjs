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
  for (const ordner of ['js', 'js/kacheln']) for (const f of fs.readdirSync(new URL('../' + ordner, import.meta.url))) if (f.endsWith('.js')) assert.ok(sw.includes(`'${f.slice(0, -3)}'`), f + ' fehlt in sw.js');
});
test('Netz', { skip: !baueNetz && 'braucht Browser' }, () => {
  const n = ordne(baueNetz({ 'a.md': '[[b]] [[c|x]] [[fehlt]]', 'o/b.md': '[[a#x]]', 'c.md': '[[a]]', 'd.md': '[[A]]' }));
  assert.equal(n.kanten.length, 3);
  assert.ok(n.punkte.every(p => p.x >= 0 && p.x <= 1 && Number.isFinite(p.y)));
});
