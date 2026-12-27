// Fenster ("Blätter"), Kontextmenü, Meldungen und einfache Formulare.
import { $, $$, html, roh, passend } from './hilfe.js';
import { FARBEN, punkt } from './farben.js';
import { beiAenderung } from './speicher.js';
import { px, proBild, beginnt, endet } from './geste.js';
import { schluckeKlick } from './akt.js';

const offen = [];
export const istOffen = () => offen.length > 0;

/** Bildschirmtastatur: So viel deckt sie unten ab. Offene Fenster rücken darüber, statt dass iOS die Seite verschiebt. */
let tasten = 0;
function tastatur() {
  const v = globalThis.visualViewport;
  if (!v) return;
  const zu = Math.max(0, Math.round($('#app').offsetHeight - v.height - v.offsetTop)), tippt = document.activeElement?.matches('input,textarea,[contenteditable]'), neu = tippt && zu > 120 && v.scale < 1.05 ? zu : 0;   // Ohne Textfeld gibt es keine Tastatur: beim Drehen des Geräts passen die Höhen nur kurz nicht zusammen
  if (offen.length && (v.offsetTop > 0 || scrollY > 0)) scrollTo(0, 0);
  if (neu === tasten) return;
  const weg = tasten - neu;
  tasten = neu;
  document.documentElement.style.setProperty('--tasten', neu + 'px');
  const b = offen.at(-1);
  if (b) b.el.animate?.([{ transform: `translate3d(0,${-weg}px,0)` }, { transform: 'none' }], { duration: 280, easing: FEDER });
  const a = document.activeElement;
  if (neu && b?.el.contains(a)) setTimeout(() => a.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
}
globalThis.visualViewport?.addEventListener('resize', tastatur);
globalThis.visualViewport?.addEventListener('scroll', tastatur);
addEventListener('masse', tastatur);

const FEDER = 'cubic-bezier(.32,.72,0,1)', ZU_MS = 280;   // dieselbe Kurve wie Fenster in iOS

/**
 * Öffnet ein Fenster, das von unten hochgleitet. Zu geht es mit „Fertig“, „Abbrechen“, Herunterziehen oder Tippen daneben.
 * `inhalt` ist HTML (aus html`…`) oder eine Funktion, die es liefert; mit blatt.neu() wird sie neu gezeichnet.
 * `dateien`: bei Änderungen daran passiert das von selbst. `kopf`: Knopf oben links. `abbruch`: links „Abbrechen“,
 * rechts nur, was in `rechts` steht. `geaendert()`: true = beim Herunterziehen erst nachfragen.
 */
export function blatt({ titel, inhalt, art = '', kopf = '', abbruch = false, rechts, dateien = [], beimZu, geaendert }) {
  const vorher = document.activeElement;
  const s = document.createElement('div');
  s.className = 'schleier';
  s.innerHTML = String(html`<div class="dunkel"></div><div class="blatt ${art}" role="dialog" aria-modal="true" aria-label="${titel}">
    <div class="blattkopf"><div class="kopflinks">${abbruch ? html`<button type="button" data-zu>Abbrechen</button>` : kopf}</div><h2 class="eine">${titel}</h2><div class="kopfrechts">${rechts ?? (abbruch ? '' : html`<button type="button" data-zu class="fertigknopf">Fertig</button>`)}</div></div>
    <div class="blattinhalt"></div></div>`);
  const flaeche = $('.blattinhalt', s), el = $('.blatt', s), dunkel = $('.dunkel', s);
  const b = {
    el, flaeche,
    neu() { const y = flaeche.scrollTop; flaeche.innerHTML = String(typeof inhalt === 'function' ? inhalt() : inhalt); flaeche.scrollTop = y; passend(flaeche); b.beiNeu?.(); },
    /** Neu zeichnen, aber nie jemandem den Text unterm Finger wegziehen. */
    sanft() { const a = document.activeElement; if (!(flaeche.contains(a) && a.value && a.matches('input,textarea'))) b.neu(); },
    zu() {
      const i = offen.indexOf(b);
      if (i < 0) return;
      offen.splice(i, 1);
      if (el.contains(document.activeElement)) document.activeElement.blur();
      s.classList.add('geht');
      setTimeout(() => s.remove(), ZU_MS);
      ab();
      beimZu?.();
      if (vorher?.isConnected && !vorher.matches('input,textarea')) vorher.focus?.({ preventScroll: true });
    },
    /** Zu ohne Knopf: Angefangenes nicht einfach wegwerfen. */
    beiseite() {
      if (!geaendert?.()) return b.zu();
      const r = el.getBoundingClientRect();
      menue(r.left + r.width / 2 - 120, r.top + 70, 'Änderungen nicht gesichert', [{ text: 'Weiter bearbeiten', tu() {} }, { text: 'Verwerfen', rot: true, tu: () => b.zu() }]);
    },
  };
  const ab = beiAenderung(n => { if (dateien.includes(n)) b.sanft(); });
  let unten = null;
  s.addEventListener('pointerdown', e => { unten = e.target; });
  s.addEventListener('click', e => { if (e.target.closest('[data-zu]')) b.zu(); else if (e.target === dunkel && unten === dunkel) b.beiseite(); });
  ziehbar(b, dunkel);
  b.neu();
  document.body.append(s);
  passend(s);
  offen.push(b);
  return b;
}

/** Herunterziehen schließt: am Kopf immer, im Inhalt, wenn er ganz oben steht. Nach oben gibt das Fenster nur federnd nach. */
function ziehbar(b, dunkel) {
  const { el, flaeche } = b;
  let g = null;
  const bild = proBild(() => {
    if (!g?.an) return;
    const y = g.y > 0 ? g.y : -12 * (1 - Math.exp(g.y / 90));
    el.style.transform = `translate3d(0,${px(y)}px,0)`;
    dunkel.style.opacity = Math.max(0, 1 - Math.max(0, y) / g.hoch * .9);
  });
  el.addEventListener('pointerdown', e => {
    if (g || !e.isPrimary || e.button || e.target.closest('input,textarea,select,.netzgross,.wischweg')) return;
    const kopf = !!e.target.closest('.blattkopf');
    if (kopf || (e.pointerType !== 'mouse' && flaeche.scrollTop <= 0)) g = { pid: e.pointerId, x: e.clientX, y0: e.clientY, kopf, y: 0, spur: [[e.timeStamp, e.clientY]] };
  });
  el.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.pid) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y0;
    if (!g.an) {
      if (Math.hypot(dx, dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) || (dy < 0 && !g.kopf) || $('.menuefang') || (!g.kopf && flaeche.scrollTop > 0)) { g = null; return; }
      g.an = true; g.y0 = e.clientY; g.hoch = el.offsetHeight;
      beginnt();
      el.classList.add('gezogen');
      try { el.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ }
      return;
    }
    g.y = dy;
    g.spur.push([e.timeStamp, e.clientY]);
    if (g.spur.length > 5) g.spur.shift();
    bild.soll();
  });
  const los = (e, abbruch) => {
    if (!g || e.pointerId !== g.pid) return;
    const z = g;
    g = null;
    if (!z.an) return;
    bild.aus();
    schluckeKlick();
    const [t0, y0] = z.spur[0], tempo = (e.clientY - y0) / Math.max(1, e.timeStamp - t0);
    el.classList.remove('gezogen');
    setTimeout(endet, ZU_MS);
    const zu = !abbruch && z.y > 0 && (z.y > z.hoch * .35 || tempo > .55);
    // Von hier aus weiter: zurückfedern oder hinausgleiten
    el.style.setProperty('--ab', `${px(Math.max(0, z.y))}px`);
    if (zu) b.beiseite();
    if (!offen.includes(b)) { el.style.transform = ''; return; }
    el.style.transform = ''; dunkel.style.opacity = '';
    if (z.y > 0) el.animate?.([{ transform: `translate3d(0,${z.y}px,0)` }, { transform: 'none' }], { duration: 420, easing: FEDER });
  };
  el.addEventListener('pointerup', e => los(e, false));
  el.addEventListener('pointercancel', e => los(e, true));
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

const attr = f => html`name="${f.name}" autocomplete="off" ${f.zahl ? roh('inputmode="decimal"') : ''}`;
const feldHtml = (f, w) => {
  const v = w ?? '';
  if (f.art === 'farbe') return html`<div class="feld"><span>${f.text}</span><div class="farbwahl" data-feld="${f.name}" data-wert="${v || 'blau'}">
    ${Object.entries(FARBEN).map(([k, x]) => html`<button type="button" data-farbe="${k}" aria-label="${x.name}" aria-pressed="${(v || 'blau') === k ? 'true' : 'false'}"><i style="background:${punkt(k)}"></i></button>`)}</div></div>`;
  if (f.art === 'wahl') return html`<div class="feld"><span>${f.text}</span><div class="auswahl ${f.optionen.length === 7 ? 'gleich' : ''}" data-feld="${f.name}" data-wert="${v}">
    ${f.optionen.map(([k, t]) => html`<button type="button" data-wahl="${k}" aria-pressed="${String(v) === k ? 'true' : 'false'}">${t}</button>`)}</div></div>`;
  if (f.gross) return html`<label class="eintrag1"><input ${attr(f)} type="text" value="${v}" placeholder="${f.platz ? `${f.text.replace(/\?$/, '')} (${f.platz})` : f.text}" aria-label="${f.text}" enterkeyhint="done"></label>`;
  if (f.art === 'lang') return html`<label class="zfeld"><span>${f.text}</span><textarea name="${f.name}" rows="${f.zeilen ?? 3}" placeholder="${f.platz ?? ''}">${v}</textarea></label>`;
  if (f.zahl || ['date', 'time'].includes(f.art)) return html`<label class="zfeld quer"><span>${f.text}</span><input ${attr(f)} type="${f.art ?? 'text'}" value="${v}" placeholder="${f.platz ?? ''}" ${f.art === 'time' ? roh('step="300"') : ''}></label>`;
  return html`<label class="zfeld"><span>${f.text}</span><input ${attr(f)} type="${f.art ?? 'text'}" value="${v}" placeholder="${f.platz ?? ''}" enterkeyhint="done"></label>`;
};
/** Felder wie in iOS in runde Gruppen packen: das erste Textfeld groß für sich, der Rest zusammen, Auswahl dazwischen. */
function gruppen(felder, werte) {
  const aus = [];
  let g = [];
  const fertig = () => { if (g.length) aus.push(html`<div class="gruppe">${g}</div>`); g = []; };
  felder.flat().forEach((f, i) => {
    if (i === 0 && !f.art && !f.zahl) { aus.push(html`<div class="gruppe">${feldHtml({ ...f, gross: true }, werte[f.name])}</div>`); return; }
    if (['farbe', 'wahl'].includes(f.art)) { fertig(); aus.push(feldHtml(f, werte[f.name])); } else g.push(feldHtml(f, werte[f.name]));
  });
  fertig();
  return aus;
}

/**
 * Formular in einem Fenster: oben „Abbrechen“ und „Fertig“. felder: [{ name, text, art, platz }], [[feld, feld]] geht auch.
 * speichern(werte) darf einen Fehlertext zurückgeben, dann bleibt das Fenster offen.
 * Fängt das Formular leer an, ist die Tastatur sofort da.
 */
let formNr = 0;
export function formular({ titel, felder, werte = {}, speichern, loeschen, text = 'Fertig', oben = '', extra = [] }) {
  const nr = 'form' + ++formNr;
  let anders = false;
  const b = blatt({
    titel, abbruch: true, geaendert: () => anders,
    rechts: html`<button class="fertigknopf" data-fertig form="${nr}">${text}</button>`,
    inhalt: html`${oben}<form id="${nr}" class="formular"><p class="hinweis" data-fehler hidden style="color:#FF6961"></p>${gruppen(felder, werte)}
      ${extra.length ? html`<div class="gruppe">${extra.map((x, i) => html`<button type="button" class="gzl tat" data-extra="${i}">${x.text}</button>`)}</div>` : ''}
      ${loeschen ? html`<div class="gruppe"><button type="button" class="gzl tat rot" data-weg>Löschen</button></div>` : ''}</form>`,
  });
  const form = $('form', b.el);
  form.addEventListener('input', () => { anders = true; });
  const erstes = $('.eintrag1 input', form);
  if (erstes && !erstes.value) erstes.focus({ preventScroll: true });   // direkt im Antippen, sonst öffnet iOS keine Tastatur
  const lies = () => ({
    ...Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()])),
    ...Object.fromEntries($$('[data-feld]', form).map(d => [d.dataset.feld, d.dataset.wert])),
  });
  form.addEventListener('click', e => {
    const k = e.target.closest('[data-farbe],[data-wahl]');
    if (k) {
      const box = k.closest('[data-feld]');
      anders = true;
      box.dataset.wert = k.dataset.farbe ?? k.dataset.wahl;
      $$('button', box).forEach(x => x.setAttribute('aria-pressed', x === k));
    }
    if (e.target.closest('[data-weg]')) { b.zu(); loeschen(); }
    const x = e.target.closest('[data-extra]');
    if (x) { b.zu(); extra[x.dataset.extra].tu(lies()); }
  });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const knopf = $('[data-fertig]', b.el), fehler = $('[data-fehler]', form);
    knopf.disabled = true;
    const text = await speichern(lies());
    knopf.disabled = false;
    if (typeof text === 'string') { fehler.textContent = text; fehler.hidden = false; fehler.scrollIntoView({ block: 'nearest' }); } else b.zu();
  });
  return b;
}
