// Zentrale: kleines Netz der Notizen + "Neu dazugekommen"; antippen öffnet das große Netz
import { html, roh, zeige, $, ICON, klemme, sichererLink, esc } from '../hilfe.js';
import { geraet } from '../speicher.js';
import { schluessel } from '../github.js';
import { wannWar } from '../zeit.js';
import { aktionen } from '../akt.js';
import { blatt, meldung } from '../blatt.js';
import { ladeNetz, gemerktesNetz, ladeNeues, notiz, male, schleife } from '../netz.js';
import { fehlerText } from '../sync.js';

export const dateien = [];
let netz = null, fehler = '', offen = false;

export function zeichne() {
  const neues = geraet.hole('neues', []), da = !!schluessel();
  zeige($('#zentrale'), html`<div class="kopfzeile"><p class="titel">Zentrale</p>${netz ? html`<button class="oeffnen gross" data-akt="netz">Netz öffnen ›</button>` : ''}</div>
    <button class="netz" data-akt="${da || netz ? 'netz' : 'einstellungen'}" aria-label="Ganzes Netz öffnen">${netz ? html`<canvas></canvas>` : html`<span class="leer">${da ? fehler || 'Netz wird geladen …' : 'Trag deinen Zugangsschlüssel ein, dann siehst du hier deine Notizen als Netz.'}</span>`}</button>
    ${neues.length ? html`<div class="neuheiten"><span class="neben" style="font-size:var(--t11)">Neu dazugekommen</span>${neues.map(n => html`<div class="neuheit"><i></i><span class="eine">${n.text}</span><small>${wannWar(n.zeit)}</small></div>`)}</div>` : ''}`);
}

schleife(t => { const c = $('#zentrale canvas'); if (c && netz && !offen) male(c, netz, t); });

export async function lade() {
  if (!schluessel()) return;
  if (!netz) { netz = await gemerktesNetz(); if (netz) zeichne(); }
  try { await ladeNeues(); netz = await ladeNetz(); fehler = ''; } catch (e) { fehler = fehlerText(e); }
  zeichne();
}
/** Nach dem Entfernen des Schlüssels nichts mehr zeigen. */
export function vergiss() { netz = null; geraet.setze('neues', null); zeichne(); }

// ── Notiz anzeigen (kleines, sicheres Markdown) ──────────
const zeile = s => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(/~~(.+?)~~/g, '<s>$1</s>')
  .replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/g, (_, z, t) => `<button data-zu-notiz="${z.trim()}">${t || z}</button>`)
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (g, t, u) => (sichererLink(u.replace(/&amp;/g, '&')) ? `<a href="${u}" target="_blank" rel="noopener" style="color:var(--violett)">${t}</a>` : t));
export function alsHtml(md) {
  const aus = [];
  let liste = false, code = null;
  for (const l of md.replace(/^---\n[\s\S]*?\n---\n/, '').split('\n')) {
    if (/^\s*```/.test(l)) { if (code) { aus.push(`<pre>${esc(code.join('\n'))}</pre>`); code = null; } else code = []; continue; }
    if (code) { code.push(l); continue; }
    const p = /^\s*(?:[-*+]|\d+\.)\s+(.*)$/.exec(l);
    if (liste && !p) { aus.push('</ul>'); liste = false; }
    const h = /^#{1,6}\s+(.*)$/.exec(l);
    if (p) { if (!liste) { aus.push('<ul>'); liste = true; } aus.push(`<li>${zeile(p[1])}</li>`); }
    else if (h) aus.push(`<h4>${zeile(h[1])}</h4>`);
    else if (/^\s*(---+|\|?[\s:|-]+\|)\s*$/.test(l)) continue;
    else if (l.trim()) aus.push(`<p>${zeile(l.replace(/^\s*>\s?/, '').replace(/^\s*\||\|\s*$/g, '').replace(/\s*\|\s*/g, ' · '))}</p>`);
  }
  if (liste) aus.push('</ul>');
  if (code) aus.push(`<pre>${esc(code.join('\n'))}</pre>`);
  return roh(aus.join(''));
}

// ── Großes Netz ──────────────────────────────────────────
aktionen.netz = () => {
  if (!netz) return meldung(fehler || 'Das Netz lädt noch …');
  if (offen) return;
  offen = true;
  const sicht = { z: 1, dx: 0, dy: 0 };
  let pos = [], wahl = null, stopp = () => {};
  const b = blatt({ titel: 'Zentrale', art: 'voll', inhalt: html`<div class="netzgross"><canvas></canvas></div>`, beimZu: () => { offen = false; stopp(); } });
  b.flaeche.style.cssText = 'padding:0;overflow:hidden';
  const box = $('.netzgross', b.el), c = $('canvas', box);
  stopp = schleife(t => { pos = male(c, netz, t, sicht, { gross: true, wahl }); });

  async function zeigeNotiz(i) {
    wahl = i;
    const p = netz.punkte[i];
    $('.notiz', box)?.remove();
    const n = Object.assign(document.createElement('aside'), { className: 'notiz' });
    n.innerHTML = String(html`<header><b>${p.name}</b><button class="rund" data-notiz-zu aria-label="Notiz schließen">${ICON.zu}</button></header><div class="md"><p class="hinweis">Lädt …</p></div>`);
    box.append(n);
    try { const t = await notiz(p.sha); $('.md', n).innerHTML = String(alsHtml(t)); }
    catch (e) { $('.md', n).innerHTML = String(html`<p class="hinweis">${fehlerText(e)}</p>`); }
  }
  const zuNotiz = () => { wahl = null; $('.notiz', box)?.remove(); };
  box.addEventListener('click', e => {
    if (e.target.closest('[data-notiz-zu]')) return zuNotiz();
    const l = e.target.closest('[data-zu-notiz]');
    if (l) {
      const n = l.dataset.zuNotiz.split('/').pop().replace(/\.md$/i, '').toLowerCase(), i = netz.punkte.findIndex(p => p.pfad.split('/').pop().replace(/\.md$/i, '').toLowerCase() === n);
      if (i < 0) meldung('Diese Notiz gibt es noch nicht.'); else zeigeNotiz(i);
    }
  });

  // Schieben mit einem Finger, Zoomen mit zweien oder dem Mausrad
  const finger = new Map();
  let weg = 0;
  const zoome = (f, x, y) => {
    const r = c.getBoundingClientRect(), z = klemme(sicht.z * f, .5, 6), k = z / sicht.z, mx = x - r.left - r.width / 2, my = y - r.top - r.height / 2;
    sicht.dx = mx - (mx - sicht.dx) * k; sicht.dy = my - (my - sicht.dy) * k; sicht.z = z;
  };
  c.addEventListener('pointerdown', e => { if (!finger.size) weg = 0; finger.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', e => {
    const alt = finger.get(e.pointerId);
    if (!alt) return;
    if (finger.size === 1) { sicht.dx += e.clientX - alt[0]; sicht.dy += e.clientY - alt[1]; weg += Math.hypot(e.clientX - alt[0], e.clientY - alt[1]); }
    else {
      const [, zwei] = [...finger].find(([id]) => id !== e.pointerId), vor = Math.hypot(alt[0] - zwei[0], alt[1] - zwei[1]), nach = Math.hypot(e.clientX - zwei[0], e.clientY - zwei[1]);
      if (vor > 10) zoome(nach / vor, (e.clientX + zwei[0]) / 2, (e.clientY + zwei[1]) / 2);
      weg += 99;
    }
    finger.set(e.pointerId, [e.clientX, e.clientY]);
  });
  const los = e => {
    if (!finger.delete(e.pointerId) || finger.size || weg > 10 || e.type === 'pointercancel') return;
    const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = -1, d0 = 30;
    pos.forEach(([px, py], i) => { const d = Math.hypot(px - x, py - y) - (netz.punkte[i].gross ? 8 : 0); if (d < d0) { d0 = d; best = i; } });
    if (best >= 0) zeigeNotiz(best); else zuNotiz();
  };
  c.addEventListener('pointerup', los);
  c.addEventListener('pointercancel', los);
  c.addEventListener('wheel', e => { e.preventDefault(); zoome(Math.exp(-e.deltaY / 400), e.clientX, e.clientY); }, { passive: false });
};
