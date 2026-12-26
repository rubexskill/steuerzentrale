// Zentrale: Netz der Notizen im Raum + "Neu dazugekommen"; antippen öffnet das große Netz
import { html, roh, zeige, $, ICON, sichererLink, esc } from '../hilfe.js';
import { geraet } from '../speicher.js';
import { schluessel } from '../github.js';
import { wannWar } from '../zeit.js';
import { aktionen, schluckeKlick } from '../akt.js';
import { blatt, meldung, istOffen } from '../blatt.js';
import { ladeNetz, gemerktesNetz, ladeNeues, notiz } from '../netz.js';
import { netzAnsicht } from '../netz3d.js';
import { BEREICHE, GLUT, bereich, farbeAls } from '../gehirn.js';
import { fehlerText } from '../sync.js';

export const dateien = [];
let netz = null, fehler = '', offen = false, klein = null;   // klein: { kennung, ansicht } – bleibt beim Neuzeichnen erhalten

/** Zuletzt bearbeitete Notizen, die es noch gibt; das Neueste zuerst */
const aktuell = () => (netz ? geraet.hole('aktuell', []).filter(a => netz.punkte.some(p => p.pfad === a.pfad)) : []);

export function zeichne() {
  const neues = geraet.hole('neues', []), da = !!schluessel();
  zeige($('#zentrale'), html`<div class="kopfzeile"><p class="titel">Zentrale</p>${netz ? html`<button class="oeffnen gross" data-akt="netz">Netz öffnen ›</button>` : ''}</div>
    <button class="netz" data-akt="${da || netz ? 'netz' : 'einstellungen'}" aria-label="Ganzes Netz öffnen">${netz ? '' : html`<span class="leer">${da ? fehler || 'Netz wird geladen …' : html`<b>Noch nicht verbunden</b>Antippen, um deinen Zugangsschlüssel einzutragen.`}</span>`}</button>
    ${neues.length ? html`<div class="neuheiten"><span class="neben" style="font-size:var(--t11)">Neu dazugekommen</span>${neues.map(n => html`<div class="neuheit"><i></i><span class="eine">${n.text}</span><small>${wannWar(n.zeit)}</small></div>`)}</div>` : ''}`);
  const kennung = netz && netz.stelle + aktuell().map(a => a.pfad).join();
  if (klein && klein.kennung !== kennung) { klein.ansicht.weg(); klein = null; }
  if (!netz) return;
  klein ??= { kennung, ansicht: netzAnsicht(netz, { aktuell: aktuell(), gezogen: schluckeKlick, ruht: istOffen }) };
  const feld = $('#zentrale .netz');
  if (klein.ansicht.el.parentElement !== feld) feld.append(klein.ansicht.el);
}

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
  let wahl = null;
  const ansicht = netzAnsicht(netz, { gross: true, aktuell: aktuell(), tipp: i => (i >= 0 ? zeigeNotiz(i) : zuNotiz()) });
  const b = blatt({ titel: 'Zentrale', art: 'voll', inhalt: html`<div class="netzgross"></div>`, beimZu: () => { offen = false; ansicht.weg(); } });
  b.flaeche.style.cssText = 'padding:0;overflow:hidden';
  const box = $('.netzgross', b.el);
  box.append(ansicht.el);
  const da = new Set(netz.punkte.map(p => bereich(p.pfad)));
  box.insertAdjacentHTML('beforeend', String(html`<div class="legende"><span class="hitze"><i style="background:linear-gradient(90deg,${GLUT.map(farbeAls).join(',')})"></i>gerade → vorher</span>${Object.entries(BEREICHE).filter(([k]) => da.has(k)).map(([, b]) => html`<span><i style="background:${farbeAls(b.farbe)}"></i>${b.name}</span>`)}</div>`));

  async function zeigeNotiz(i) {
    wahl = i;
    const p = netz.punkte[i];
    $('.notiz', box)?.remove();
    const n = Object.assign(document.createElement('aside'), { className: 'notiz' });
    n.innerHTML = String(html`<header><b>${p.name}<small>${p.pfad}</small></b><button class="rund" data-notiz-zu aria-label="Notiz schließen">${ICON.zu}</button></header><div class="md"><p class="hinweis">Lädt …</p></div>`);
    box.append(n);
    // Der gewählte Punkt rückt in die Mitte der Fläche, die neben oder über der Notiz frei bleibt.
    const breit = n.offsetWidth < box.clientWidth * .7;
    ansicht.waehle(i, breit ? [-(box.clientWidth - n.offsetLeft) / 2, 0] : [0, -(box.clientHeight - n.offsetTop) / 2]);
    let inhalt;
    try { inhalt = String(alsHtml(await notiz(p.sha))); }
    catch (e) { inhalt = String(html`<p class="hinweis">${fehlerText(e)}</p>`); }
    if (wahl === i) $('.md', n).innerHTML = inhalt;
  }
  const zuNotiz = () => { if (wahl == null) return; wahl = null; ansicht.waehle(null); $('.notiz', box)?.remove(); };
  box.addEventListener('click', e => {
    if (e.target.closest('[data-notiz-zu]')) return zuNotiz();
    const l = e.target.closest('[data-zu-notiz]');
    if (l) {
      const n = l.dataset.zuNotiz.split('/').pop().replace(/\.md$/i, '').toLowerCase(), i = netz.punkte.findIndex(p => p.pfad.split('/').pop().replace(/\.md$/i, '').toLowerCase() === n);
      if (i < 0) meldung('Diese Notiz gibt es noch nicht.'); else zeigeNotiz(i);
    }
  });
};
