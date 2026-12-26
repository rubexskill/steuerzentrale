// Netz aus den Notizen der Zentrale: Daten von GitHub, ruhiges Kräfte-Layout, Zeichnen auf Canvas.
import { frage, zentrale, zweig } from './github.js';
import { lager, geraet } from './speicher.js';
import { klemme } from './hilfe.js';
import { BEREICHE, bereich, farbeAls } from './gehirn.js';

const notizen = lager('notizen');
const kurz = p => p.split('/').pop().replace(/\.md$/i, '');
const VERZEICHNIS = /^(readme|index)$/i;
/** Angezeigter Name: „README“ sagt nichts, also der Ordner. Archiv-Kennungen und Datum am Rand fallen weg. */
const anzeige = p => {
  const teile = p.split('/'), n = kurz(p);
  if (VERZEICHNIS.test(n)) return teile.length > 1 ? teile.at(-2) : 'Zentrale';
  return n.replace(/_[0-9a-f]{8}$/, '').replace(/^\d{4}-\d\d-\d\d_/, '').replace(/^ohne-titel$/, n.slice(0, 10)) || n;
};

/** Punkte und Linien aus { pfad: text }. Es zählen [[Name]], [[Name|Text]], [[Name#Abschnitt]] und genannte Dateien wie `ordner/name.md`. */
export function baueNetz(texte) {
  const pfade = Object.keys(texte).sort(), index = new Map();
  pfade.forEach((p, i) => { for (const k of [p.replace(/\.md$/i, '').toLowerCase(), kurz(p).toLowerCase()]) if (!index.has(k)) index.set(k, i); });
  const linien = new Set(), grad = pfade.map(() => 0);
  const verbinde = (i, j) => { if (j != null && j !== i) linien.add(i < j ? `${i}-${j}` : `${j}-${i}`); };
  pfade.forEach((p, i) => {
    for (const m of texte[p].matchAll(/\[\[([^\]|#\n]+)(?:#[^\]|\n]*)?(?:\|[^\]\n]*)?\]\]/g)) {
      const ziel = m[1].trim().replace(/\.md$/i, '').toLowerCase(), j = index.get(ziel) ?? index.get(ziel.split('/').pop());
      verbinde(i, j);
    }
    for (const [m] of texte[p].matchAll(/[\wäöüÄÖÜß./-]+\.md\b/gi)) {
      const ziel = m.replace(/^\.?\//, '').replace(/\.md$/i, '').toLowerCase(), ordner = p.toLowerCase().split('/').slice(0, -1).join('/');
      if (!ziel.includes('/') && VERZEICHNIS.test(ziel)) continue;
      verbinde(i, index.get(ordner ? `${ordner}/${ziel}` : ziel) ?? index.get(ziel));
    }
  });
  const kanten = [...linien].map(l => l.split('-').map(Number));
  kanten.forEach(([a, b]) => { grad[a]++; grad[b]++; });
  // Hauptbereiche: die am stärksten verknüpften Notizen
  const gross = new Set(grad.map((g, i) => [g, i]).filter(([g]) => g >= 3).sort((a, b) => b[0] - a[0]).slice(0, Math.min(8, Math.max(1, Math.round(pfade.length / 7)))).map(([, i]) => i));
  return { punkte: pfade.map((p, i) => ({ pfad: p, name: anzeige(p), grad: grad[i], gross: gross.has(i) })), kanten };
}

/** Kräfte-Layout einmal ausrechnen (immer gleich), danach schweben die Punkte nur noch ganz leicht. */
export function ordne({ punkte, kanten }) {
  const n = punkte.length, x = new Float64Array(n), y = new Float64Array(n), vx = new Float64Array(n), vy = new Float64Array(n);
  for (let i = 0; i < n; i++) { const w = i * 2.39996, r = 12 * Math.sqrt(i + 1); x[i] = Math.cos(w) * r; y[i] = Math.sin(w) * r; }
  const runden = n > 250 ? 160 : 320;
  for (let k = 0; k < runden; k++) {
    const a = 1 - k / runden;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = x[i] - x[j], dy = y[i] - y[j], d2 = dx * dx + dy * dy + 6, f = (punkte[i].gross && punkte[j].gross ? 1500 : 420) * a / d2;
      vx[i] += dx * f; vy[i] += dy * f; vx[j] -= dx * f; vy[j] -= dy * f;
    }
    for (const [i, j] of kanten) {
      const dx = x[j] - x[i], dy = y[j] - y[i], d = Math.hypot(dx, dy) || 1, ruhe = punkte[i].gross && punkte[j].gross ? 95 : 38;
      const f = (d - ruhe) / d * .09 * a * 2.2 / (Math.min(punkte[i].grad, punkte[j].grad) || 1);
      vx[i] += dx * f; vy[i] += dy * f; vx[j] -= dx * f; vy[j] -= dy * f;
    }
    for (let i = 0; i < n; i++) {
      vx[i] -= x[i] * .012 * a; vy[i] -= y[i] * .012 * a;
      vx[i] *= .62; vy[i] *= .62;
      x[i] += klemme(vx[i], -14, 14); y[i] += klemme(vy[i], -14, 14);
    }
  }
  // Längste Richtung waagerecht legen, denn die Kachel ist breit
  const mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < n; i++) { x[i] -= mx; y[i] -= my; sxx += x[i] ** 2; syy += y[i] ** 2; sxy += x[i] * y[i]; }
  const winkel = -.5 * Math.atan2(2 * sxy, sxx - syy), [co, si] = [Math.cos(winkel), Math.sin(winkel)];
  for (let i = 0; i < n; i++) [x[i], y[i]] = [x[i] * co - y[i] * si, x[i] * si + y[i] * co];
  // Dichte Mitte etwas auseinanderziehen: halb nach Lage, halb nach Rang
  for (const l of [x, y]) {
    const von = Math.min(...l), weite = Math.max(...l) - von || 1, rang = [...l.keys()].sort((a, b) => l[a] - l[b]);
    const neu = new Float64Array(n);
    rang.forEach((i, k) => { neu[i] = von + weite * (.5 * (l[i] - von) / weite + .5 * k / (n - 1 || 1)); });
    l.set(neu);
  }
  const [x0, x1, y0, y1] = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)];
  punkte.forEach((p, i) => { p.x = n > 1 ? (x[i] - x0) / (x1 - x0 || 1) : .5; p.y = n > 1 ? (y[i] - y0) / (y1 - y0 || 1) : .5; });
  return { punkte, kanten, seiten: (x1 - x0 || 1) / (y1 - y0 || 1) };
}

/** Alle Notizen laden. Unveränderte kommen aus dem Gerät (nach Blob-Kennung). */
export async function ladeNetz() {
  const baum = await frage(`/repos/${zentrale()}/git/trees/${encodeURIComponent(zweig())}?recursive=1`);
  const md = baum.tree.filter(d => d.type === 'blob' && /\.md$/i.test(d.path) && !/(^|\/)\./.test(d.path));
  const stelle = 'v4' + md.map(d => d.sha).join() + md.map(d => d.path).join();
  const alt = await notizen.hole('netz').catch(() => null);
  if (alt?.stelle === stelle) return Object.assign(alt.netz, { stelle });
  const texte = {}, offen = [...md];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let d; (d = offen.pop());) texte[d.path] = await notiz(d.sha);
  }));
  const netz = ordne(baueNetz(texte));
  const sha = Object.fromEntries(md.map(d => [d.path, d.sha]));
  netz.punkte.forEach(p => { p.sha = sha[p.pfad]; });
  await notizen.setze('netz', { stelle, netz }).catch(() => {});
  return Object.assign(netz, { stelle });
}
export const gemerktesNetz = () => notizen.hole('netz').then(n => (n?.netz ? Object.assign(n.netz, { stelle: n.stelle }) : null)).catch(() => null);

export async function notiz(sha) {
  const da = await notizen.hole('b:' + sha).catch(() => null);
  if (da != null) return da;
  const text = await frage(`/repos/${zentrale()}/git/blobs/${sha}`, { art: 'application/vnd.github.raw+json' });
  await notizen.setze('b:' + sha, text).catch(() => {});
  return text;
}

/**
 * Letzte Änderungen in der Zentrale, ohne die automatischen Abgleiche dieser App: zwei für die Kachel („Neu dazugekommen“)
 * und die fünf zuletzt bearbeiteten Notizen für das Gehirn. Welche Dateien ein Commit ändert, wird auf dem Gerät gemerkt.
 */
export async function ladeNeues() {
  const l = (await frage(`/repos/${zentrale()}/commits?per_page=60&sha=${encodeURIComponent(zweig())}`))
    .map(c => ({ sha: c.sha, text: c.commit.message.split('\n')[0], zeit: c.commit.committer?.date ?? c.commit.author?.date }))
    .filter(c => !/^(Dashboard-Sync|Claude Code meldet|Merge )/.test(c.text));
  geraet.setze('neues', l.slice(0, 2).map(({ text, zeit }) => ({ text, zeit })));
  const aktuell = [];
  for (const c of l.slice(0, 14)) {
    if (aktuell.length >= 5 || !c.sha) break;
    let dateien = await notizen.hole('c:' + c.sha).catch(() => null);
    if (!dateien) {
      try { dateien = ((await frage(`/repos/${zentrale()}/commits/${c.sha}`)).files ?? []).filter(f => f.status !== 'removed' && /\.md$/i.test(f.filename)).map(f => f.filename); } catch { break; }
      await notizen.setze('c:' + c.sha, dateien).catch(() => {});
    }
    // Aus einem großen Commit höchstens drei, sonst verdrängt er alles andere
    for (const pfad of dateien.filter(p => !aktuell.some(a => a.pfad === p)).slice(0, 3)) if (aktuell.length < 5) aktuell.push({ pfad, zeit: c.zeit });
  }
  if (aktuell.length) geraet.setze('aktuell', aktuell);
}

// ── Zeichnen ─────────────────────────────────────────────
const ruhig = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };

/** Bild auf Canvas; sicht = { z, dx, dy }. Liefert Punktpositionen fürs Antippen. */
export function male(canvas, netz, zeit, sicht = { z: 1, dx: 0, dy: 0 }, opt = {}) {
  const b = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  if (!b || !h) return [];
  if (canvas.width !== Math.round(b * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(b * dpr); canvas.height = Math.round(h * dpr); }
  const c = canvas.getContext('2d'), rand = opt.gross ? 70 : 12;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, b, h);
  const m = opt.gross ? 1.5 * Math.sqrt(klemme(sicht.z, .7, 4)) : Math.min(1, h / 104);
  // Layout in den Kasten legen, aber höchstens doppelt so breit ziehen wie gerechnet
  let w = b - 2 * rand, hh = h - 2 * rand;
  if (w / hh > netz.seiten * 2.3) w = hh * netz.seiten * 2.3;
  if (w / hh < netz.seiten / 1.6) hh = w / netz.seiten * 1.6;
  const s = ruhig.matches ? 0 : opt.gross ? 3 : 1.6;
  const pos = netz.punkte.map((p, i) => [
    b / 2 + sicht.dx + ((p.x - .5) * w + Math.sin(zeit / 2600 + i * 1.7) * s) * sicht.z,
    h / 2 + sicht.dy + ((p.y - .5) * hh + Math.cos(zeit / 3100 + i * 2.3) * s) * sicht.z,
  ]);
  const nah = opt.wahl != null ? new Set(netz.kanten.filter(k => k.includes(opt.wahl)).flat()) : null;
  c.lineWidth = opt.gross ? 1 : .8;
  for (const hell of nah ? [false, true] : [false]) {
    c.beginPath();
    for (const [i, j] of netz.kanten) if (!nah || hell === (i === opt.wahl || j === opt.wahl)) { c.moveTo(...pos[i]); c.lineTo(...pos[j]); }
    c.strokeStyle = hell ? 'rgba(120,170,255,.8)' : `rgba(90,140,255,${nah ? .12 : .28})`;
    c.stroke();
  }
  netz.punkte.forEach((p, i) => {
    const r = (p.gross ? 4 : 2.2) * m;
    c.globalAlpha = nah && !nah.has(i) && i !== opt.wahl ? .3 : 1;
    c.beginPath(); c.arc(...pos[i], r, 0, 7); c.fillStyle = i === opt.wahl ? '#fff' : farbeAls(BEREICHE[bereich(p.pfad)].farbe); c.fill();
    if (i === opt.wahl) { c.beginPath(); c.arc(...pos[i], r + 5 * m, 0, 7); c.strokeStyle = 'rgba(120,170,255,.45)'; c.lineWidth = 1; c.stroke(); }
  });
  if (opt.gross) {
    c.textAlign = 'center';
    c.lineJoin = 'round';
    netz.punkte.forEach((p, i) => {
      const zeigen = p.gross || sicht.z > 1.7 || i === opt.wahl || nah?.has(i);
      if (!zeigen) return;
      c.globalAlpha = nah && !nah.has(i) && i !== opt.wahl ? .3 : 1;
      c.font = `${p.gross ? 600 : 400} ${p.gross ? 14 : 12}px Inter, system-ui, sans-serif`;
      const t = p.name.length > 34 ? p.name.slice(0, 32) + '…' : p.name, y = pos[i][1] + (p.gross ? 14 : 7) * m + 9;
      c.strokeStyle = '#0E0E11'; c.lineWidth = 4; c.strokeText(t, pos[i][0], y);
      c.fillStyle = p.gross ? '#F5F5F7' : '#B4B4BC'; c.fillText(t, pos[i][0], y);
    });
  }
  c.globalAlpha = 1;
  return pos;
}

/** Bildschleife, pausiert im Hintergrund; abstand = Millisekunden zwischen zwei Bildern. Rückgabe: stopp() */
export function schleife(f, abstand = 48) {
  let an = true, letzte = 0;
  const g = t => {
    if (!an) return;
    if (!document.hidden && t - letzte >= abstand) { letzte = t; f(t); }
    requestAnimationFrame(g);
  };
  requestAnimationFrame(g);
  return () => { an = false; };
}
