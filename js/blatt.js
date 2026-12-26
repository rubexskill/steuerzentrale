// Fenster ("Blätter"), Kontextmenü, Meldungen und einfache Formulare.
import { $, $$, html, roh, ICON, passend } from './hilfe.js';
import { FARBEN, punkt } from './farben.js';
import { beiAenderung } from './speicher.js';

const offen = [];
export const istOffen = () => offen.length > 0;

/**
 * Öffnet ein Fenster. `inhalt` ist HTML (aus html`…`) oder eine Funktion, die es liefert;
 * mit blatt.neu() wird sie neu gezeichnet. `dateien`: bei Änderungen daran passiert das von selbst.
 */
export function blatt({ titel, inhalt, art = '', kopf = '', dateien = [], beimZu }) {
  const vorher = document.activeElement;
  const s = document.createElement('div');
  s.className = 'schleier';
  s.innerHTML = String(html`<div class="blatt ${art}" role="dialog" aria-modal="true" aria-label="${titel}">
    <div class="blattkopf"><h2 class="eine">${titel}</h2>${kopf}<button class="rund" data-zu aria-label="Schließen">${ICON.zu}</button></div>
    <div class="blattinhalt"></div></div>`);
  const flaeche = $('.blattinhalt', s);
  const b = {
    el: $('.blatt', s), flaeche,
    neu() { const y = flaeche.scrollTop; flaeche.innerHTML = String(typeof inhalt === 'function' ? inhalt() : inhalt); flaeche.scrollTop = y; passend(flaeche); b.beiNeu?.(); },
    /** Neu zeichnen, aber nie jemandem den Text unterm Finger wegziehen. */
    sanft() { const a = document.activeElement; if (!(flaeche.contains(a) && a.value && a.matches('input,textarea'))) b.neu(); },
    zu() {
      const i = offen.indexOf(b);
      if (i < 0) return;
      offen.splice(i, 1);
      s.classList.add('geht');
      setTimeout(() => s.remove(), 220);
      ab();
      beimZu?.();
      if (vorher?.isConnected) vorher.focus?.({ preventScroll: true });
    },
  };
  const ab = beiAenderung(n => { if (dateien.includes(n)) b.sanft(); });
  let unten = null;
  s.addEventListener('pointerdown', e => { unten = e.target; });
  s.addEventListener('click', e => { if (e.target.closest('[data-zu]') || (e.target === s && unten === s)) b.zu(); });
  b.neu();
  document.body.append(s);
  passend(s);
  offen.push(b);
  return b;
}

addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if ($('.menuefang')) return $('.menuefang').click();
  offen.at(-1)?.zu();
});

/** Kontextmenü an einer Stelle. punkte: [{ text, rot, tu }]. Rückgabe: schließen() */
export function menue(x, y, titel, punkte, beiZu) {
  $('.menuefang')?.click();
  const fang = Object.assign(document.createElement('div'), { className: 'menuefang' });
  const m = Object.assign(document.createElement('div'), { className: 'menue' });
  m.setAttribute('role', 'menu');
  m.innerHTML = String(html`${titel ? html`<p class="eine">${titel}</p>` : ''}${punkte.map((p, i) => html`<button role="menuitem" class="${p.rot ? 'rot' : ''}" data-i="${i}">${p.text}</button>`)}`);
  document.body.append(fang, m);
  const r = { width: m.offsetWidth, height: m.offsetHeight };   // echte Größe, nicht die der Einblendung
  m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
  m.style.top = Math.max(8, y + r.height + 8 > innerHeight ? y - r.height : y) + 'px';
  const weg = () => { if (!m.isConnected) return; fang.remove(); m.remove(); beiZu?.(); };
  // Der Finger liegt nach langem Drücken noch auf – erst danach reagieren.
  let bereit = false;
  setTimeout(() => { bereit = true; }, 250);
  fang.addEventListener('click', () => { if (bereit) weg(); });
  m.addEventListener('click', e => { const k = e.target.closest('[data-i]'); if (k && bereit) { weg(); punkte[k.dataset.i].tu(); } });
  return weg;
}

let mUhr;
/** Kurze Meldung unten, optional mit Knopf: { text: 'Rückgängig', tu() } */
export function meldung(text, knopf, dauer = knopf ? 6000 : 2600) {
  const m = $('#meldung');
  m.innerHTML = String(html`<span>${text}</span>${knopf ? html`<button>${knopf.text}</button>` : ''}`);
  if (knopf) $('button', m).onclick = () => { m.classList.remove('da'); knopf.tu(); };
  m.classList.add('da');
  clearTimeout(mUhr);
  mUhr = setTimeout(() => m.classList.remove('da'), dauer);
}

const feldHtml = (f, w) => {
  const v = w ?? '';
  if (f.art === 'farbe') return html`<div class="feld"><span>${f.text}</span><div class="farbwahl" data-feld="${f.name}" data-wert="${v || 'blau'}">
    ${Object.entries(FARBEN).map(([k, x]) => html`<button type="button" data-farbe="${k}" aria-label="${x.name}" aria-pressed="${(v || 'blau') === k ? 'true' : 'false'}"><i style="background:${punkt(k)}"></i></button>`)}</div></div>`;
  if (f.art === 'wahl') return html`<div class="feld"><span>${f.text}</span><div class="auswahl ${f.optionen.length === 7 ? 'gleich' : ''}" data-feld="${f.name}" data-wert="${v}">
    ${f.optionen.map(([k, t]) => html`<button type="button" data-wahl="${k}" aria-pressed="${String(v) === k ? 'true' : 'false'}">${t}</button>`)}</div></div>`;
  if (f.art === 'lang') return html`<label class="feld"><span>${f.text}</span><textarea name="${f.name}" rows="${f.zeilen ?? 3}" placeholder="${f.platz ?? ''}">${v}</textarea></label>`;
  return html`<label class="feld"><span>${f.text}</span><input name="${f.name}" type="${f.art ?? 'text'}" value="${v}" placeholder="${f.platz ?? ''}" ${f.art === 'time' ? roh('step="300"') : ''} ${f.zahl ? roh('inputmode="decimal"') : ''} autocomplete="off" ${f.art === 'password' ? roh('autocapitalize="off" spellcheck="false"') : ''}></label>`;
};

/**
 * Formular in einem Fenster. felder: [{ name, text, art, platz }] oder [[feld, feld]] für nebeneinander.
 * speichern(werte) darf einen Fehlertext zurückgeben, dann bleibt das Fenster offen.
 */
export function formular({ titel, felder, werte = {}, speichern, loeschen, text = 'Speichern', oben = '', extra = [] }) {
  const b = blatt({
    titel,
    inhalt: html`${oben}<form>${felder.map(f => Array.isArray(f) ? html`<div class="felder">${f.map(g => feldHtml(g, werte[g.name]))}</div>` : feldHtml(f, werte[f.name]))}
      <p class="hinweis" data-fehler hidden style="color:#FF6961"></p>
      <div class="knoepfe">${loeschen ? html`<button type="button" class="knopf rot kurz" data-weg>Löschen</button>` : ''}
      ${extra.map((x, i) => html`<button type="button" class="knopf zweit" data-extra="${i}">${x.text}</button>`)}
      <button class="knopf blau">${text}</button></div></form>`,
  });
  const form = $('form', b.el);
  form.style.cssText = 'display:flex;flex-direction:column;gap:14px';
  const lies = () => ({
    ...Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()])),
    ...Object.fromEntries($$('[data-feld]', form).map(d => [d.dataset.feld, d.dataset.wert])),
  });
  form.addEventListener('click', e => {
    const k = e.target.closest('[data-farbe],[data-wahl]');
    if (k) {
      const box = k.closest('[data-feld]');
      box.dataset.wert = k.dataset.farbe ?? k.dataset.wahl;
      $$('button', box).forEach(x => x.setAttribute('aria-pressed', x === k));
    }
    if (e.target.closest('[data-weg]')) { b.zu(); loeschen(); }
    const x = e.target.closest('[data-extra]');
    if (x) { b.zu(); extra[x.dataset.extra].tu(lies()); }
  });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const knopf = $('.knopf.blau', form), fehler = $('[data-fehler]', form);
    knopf.disabled = true;
    const text = await speichern(lies());
    knopf.disabled = false;
    if (typeof text === 'string') { fehler.textContent = text; fehler.hidden = false; } else b.zu();
  });
  return b;
}
