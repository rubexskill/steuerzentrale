// Fenster ("Blätter"), Kontextmenü, Meldungen und einfache Formulare.
import { $, $$, html, roh, passend, klemme } from './hilfe.js';
import { FARBEN, punkt } from './farben.js';
import { beiAenderung } from './speicher.js';
import { px, proBild, beginnt, endet } from './geste.js';
import { Feder, bewege, ruhig } from './feder.js';
import { tasten, beiTasten, aktivesFeld } from './tastatur.js';
import { schluckeKlick } from './akt.js';
import { sichere, verwirf } from './entwurf.js';

const offen = [];
let tipp = [-99, -99];      // wo der Finger zuletzt aufkam
addEventListener('pointerdown', e => { tipp = [e.clientX, e.clientY]; }, true);
export const istOffen = () => offen.length > 0;

/**
 * Öffnet ein Fenster, das von unten hochgleitet. Zu geht es mit „Fertig“, „Abbrechen“, Herunterziehen oder Tippen daneben.
 * `inhalt` ist HTML (aus html`…`) oder eine Funktion, die es liefert; mit blatt.neu() wird sie neu gezeichnet.
 * `art: 'gross'` = Liste: gleich fast die ganze Höhe, ohne Tastatur, und wie in iOS nach unten auf halbe Höhe und zurück ziehbar.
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
  let spaeter = false;
  const b = {
    el, flaeche,
    neu() { spaeter = false; const y = flaeche.scrollTop; flaeche.innerHTML = String(typeof inhalt === 'function' ? inhalt() : inhalt); flaeche.scrollTop = y; passend(flaeche); b.beiNeu?.(); },
    /** Neu zeichnen, aber nie ein Textfeld unterm Finger austauschen: Sonst ginge die Tastatur zu und wieder auf. Dann erst danach. */
    sanft() { if (flaeche.contains(aktivesFeld())) spaeter = true; else b.neu(); },
    zu() {
      const i = offen.indexOf(b);
      if (i < 0) return;
      offen.splice(i, 1);
      if (el.contains(document.activeElement)) document.activeElement.blur();
      s.classList.add('geht');
      b.fahrt.zu(() => s.remove());
      ab();
      verwirf();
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
  // Der zweite Tipp eines Doppeltipps landet schon im neuen Fenster: Er soll es nicht gleich wieder schließen oder darin etwas auslösen.
  const seit = Date.now(), [tx, ty] = tipp, echt = e => e.detail && Date.now() - seit < 400 && Math.hypot(e.clientX - tx, e.clientY - ty) < 30;
  s.addEventListener('click', e => { if (echt(e)) { e.preventDefault(); e.stopPropagation(); } }, true);
  let unten = null;
  s.addEventListener('pointerdown', e => { unten = e.target; });
  s.addEventListener('click', e => { if (e.target.closest('[data-zu]')) b.zu(); else if (e.target === dunkel && unten === dunkel) b.beiseite(); });
  flaeche.addEventListener('focusout', () => setTimeout(() => { if (spaeter && offen.includes(b)) b.sanft(); }, 60));
  b.neu();
  b.fahrt = fahrt({ s, el, flaeche, dunkel });
  ziehbar(b);
  document.body.append(s);
  passend(s);
  offen.push(b);
  platziere();
  b.fahrt.auf();
  return b;
}

/**
 * Die ganze Bewegung eines Fensters ist eine einzige Zahl: wo seine Oberkante gerade steht (`oben`). Öffnen, Schließen, Tastatur,
 * Drehen und wachsender Inhalt ändern nur das Ziel, die Feder läuft von dort weiter, wo das Fenster ist. Geschrieben wird nur transform.
 *
 * Tastatur: Ein kleines Fenster rückt über sie. Passt es dort nicht ganz hin, bleibt es oben stehen, bekommt unten Platz zum Rollen
 * (--platz) und rollt so weit, dass das aktive Feld frei ist.
 */
function fahrt({ s, el, flaeche, dunkel }) {
  const stufen = el.matches('.gross'), fest = stufen || el.matches('.breit,.voll'), oben = new Feder(innerHeight, 13), licht = new Feder(0, 13), rolle = new Feder(0, 14);
  licht.genau = .004;
  let H = 0, h = 0, kopf = 0, rand = 0, platz = 0, rollt = false, ziehen = null, weg = null, grenze = 0, halb = false;
  const mitte = () => rand + Math.round((H - rand) * .45);
  const setzeHalb = v => { halb = v; el.classList.toggle('halb', v); };     // halb hoch rollt die Liste nicht, da zieht jeder Wisch das Fenster
  const zeichne = () => {
    el.style.transform = `translate3d(0,${px(oben.x - rand)}px,0)`;
    dunkel.style.opacity = licht.x.toFixed(3);
  };
  const setzePlatz = v => { if (v !== platz) { platz = v; flaeche.style.setProperty('--platz', v + 'px'); } };
  /** Misst einmal und setzt die Ziele. Am Bild ändert sich dadurch nichts, erst die Feder bewegt es dorthin. */
  function miss(springt = false) {
    if (weg) return;
    H = s.offsetHeight; kopf = el.matches('.ganz') ? 0 : $('.blattkopf', el).offsetHeight; rand = parseFloat(getComputedStyle(s).paddingTop) || 0;
    const T = el.matches('.ganz') ? 0 : tasten(), hoch = H - rand, inhalt = flaeche.scrollHeight - platz, natur = fest ? hoch : Math.min(hoch, kopf + inhalt);
    if (T && halb) setzeHalb(false);                         // Tastatur braucht den Platz
    const eng = T > 0 && natur + T > hoch, ziel = T ? Math.max(rand, H - T - natur) : halb ? mitte() : H - natur;
    if (eng && T > platz) setzePlatz(T);
    b.nachher = eng ? T : 0;                                 // Überzähliger Platz verschwindet erst, wenn alles steht
    h = el.offsetHeight;
    oben.ziel = ziel; licht.ziel = 1;
    // Rollen: Das aktive Feld muss zwischen Kopf und Tastatur stehen
    const sicht = H - T - ziel - kopf, y = rollt ? rolle.ziel : flaeche.scrollTop, a = aktivesFeld(), feld = flaeche.contains(a) ? a.closest('.zfeld,.eintrag1,.neuzeile') ?? a : null;
    let r = y;
    if (feld && !ziehen) {
      const f = feld.getBoundingClientRect(), o = f.top - flaeche.getBoundingClientRect().top + flaeche.scrollTop, u = o + f.height;
      if (u + 16 > r + sicht) r = u + 16 - sicht;
      if (o - 10 < r) r = o - 10;
    }
    grenze = Math.max(0, inhalt - sicht);
    r = klemme(r, 0, grenze);
    if (Math.abs(r - flaeche.scrollTop) > 1) { if (!rollt) { rolle.x = flaeche.scrollTop; rolle.v = 0; } rolle.ziel = r; rollt = true; } else if (rollt) rolle.ziel = r;
    if (springt) { oben.x = ziel; oben.v = 0; }
    if (!ziehen) zeichne();
    los();
  }
  const b = { nachher: 0 };
  const schritt = dt => {
    if (ziehen) return true;
    oben.schritt(dt); licht.schritt(dt);
    if (weg && (oben.x >= H || !s.isConnected)) { weg(); return false; }
    if (rollt) { rolle.schritt(dt); flaeche.scrollTop = rolle.x; if (rolle.ruht) rollt = false; }
    zeichne();
    if (!oben.ruht || !licht.ruht || rollt) return true;
    if (!weg && platz !== b.nachher) { setzePlatz(b.nachher); h = el.offsetHeight; zeichne(); }
    el.classList.remove('faehrt');
    return false;
  };
  const los = () => { el.classList.add('faehrt'); bewege(schritt); };
  const wechsel = new MutationObserver(() => miss()), groesse = new ResizeObserver(() => { if (Math.abs(el.offsetHeight - h) > .5 || s.offsetHeight !== H) miss(s.offsetHeight !== H); });
  const ab = beiTasten(() => miss());
  flaeche.addEventListener('pointerdown', () => { rollt = false; });       // der Finger hat Vorrang
  return {
    auf() {
      H = s.offsetHeight; h = el.offsetHeight; oben.x = H; zeichne(); miss();
      wechsel.observe(flaeche, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'rows'] });
      groesse.observe(el); groesse.observe(s);
    },
    zu(fertig) {
      wechsel.disconnect(); groesse.disconnect(); ab();
      ziehen = null; rollt = false;
      let da = true;
      weg = () => { if (da) { da = false; fertig(); } };
      oben.tempo = 16; oben.ziel = H + 90; licht.ziel = 0; licht.tempo = 16;
      if (ruhig.matches) return weg();
      los();
      setTimeout(weg, 1500);                                  // falls die App gerade im Hintergrund ist
    },
    hoehe: () => H - oben.ziel,
    stufen, istHalb: () => halb,
    stufe(v) { setzeHalb(v); miss(); },
    /** Wo ein Fenster mit Stufen nach dem Loslassen hinwill: 'gross' | 'halb' | 'zu'. v = Tempo in px pro Sekunde */
    wohin(v) { const m = mitte(), x = oben.x + v * .15; return v > 1400 || x > m + (H - m) * .35 ? 'zu' : x > (rand + m) / 2 ? 'halb' : 'gross'; },
    zieheAn() { ziehen = { x: oben.x }; el.classList.add('faehrt'); },
    ziehe(y) {
      const x = oben.ziel + y, rest = x - (stufen ? rand : oben.ziel);     // über seine größte Höhe hinaus gibt es nur federnd nach
      oben.x = rest > 0 ? x : x - rest - 12 * (1 - Math.exp(rest / 90));
       licht.x = Math.max(0, 1 - Math.max(0, y) / (H - oben.ziel) * .9); zeichne();
    },
    /** Loslassen: Die Feder übernimmt mit dem Tempo des Fingers (px pro Sekunde). */
    lass(v) { ziehen = null; oben.v = klemme(v, -1500, 3500); miss(); },
  };
}

/** Herunterziehen schließt: am Kopf immer, im Inhalt, wenn er ganz oben steht. Fenster mit Stufen (art: 'gross') rasten dazwischen auf halber Höhe ein. */
function ziehbar(b) {
  const { el, flaeche } = b;
  let g = null;
  const bild = proBild(() => { if (g?.an) b.fahrt.ziehe(g.y); }), halb = () => b.fahrt.istHalb();
  if (b.fahrt.stufen) {
    flaeche.addEventListener('wheel', e => { if (halb() && e.deltaY > 0) b.fahrt.stufe(false); }, { passive: true });
    $('.blattkopf', el).addEventListener('click', e => { if (halb() && !e.target.closest('button')) b.fahrt.stufe(false); });
  }
  el.addEventListener('pointerdown', e => {
    if (g || !e.isPrimary || e.button || e.target.closest('input,textarea,select,.netzgross,.wischweg')) return;
    const kopf = !!e.target.closest('.blattkopf');
    if (kopf || (e.pointerType !== 'mouse' && (flaeche.scrollTop <= 0 || halb()))) g = { pid: e.pointerId, x: e.clientX, y0: e.clientY, kopf, y: 0, spur: [[e.timeStamp, e.clientY]] };
  });
  el.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.pid) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y0;
    if (!g.an) {
      if (Math.hypot(dx, dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) || (dy < 0 && !g.kopf && !halb()) || $('.menuefang') || (!g.kopf && !halb() && flaeche.scrollTop > 0)) { g = null; return; }
      g.an = true; g.y0 = e.clientY; g.hoch = b.fahrt.hoehe();
      beginnt();
      b.fahrt.zieheAn();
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
    setTimeout(endet, 280);
    b.fahrt.ziehe(z.y);
    if (b.fahrt.stufen) {
      const wohin = abbruch ? '' : b.fahrt.wohin(tempo * 1000);
      if (['gross', 'halb'].includes(wohin)) b.fahrt.stufe(wohin === 'halb');
      b.fahrt.lass(abbruch ? 0 : tempo * 1000);
      if (wohin === 'zu') b.beiseite();
      return;
    }
    b.fahrt.lass(abbruch ? 0 : tempo * 1000);
    if (!abbruch && z.y > 0 && (z.y > z.hoch * .35 || tempo > .55)) b.beiseite();
  };
  el.addEventListener('pointerup', e => los(e, false));
  el.addEventListener('pointercancel', e => los(e, true));
}

// ── Textfelder außerhalb von Fenstern (neue To-dos in der Kachel): Die Seite rückt so weit hoch, dass das Feld frei ist ──
const seite = new Feder(0, 14), app = $('#app');
const schiebe = dt => { seite.schritt(dt); app.style.transform = seite.x ? `translate3d(0,${px(-seite.x)}px,0)` : ''; return !seite.ruht; };
beiTasten(T => {
  $('#meldung').style.setProperty('--tasten', T + 'px');
  const a = aktivesFeld(), frei = T && a && app.contains(a) ? (a.closest('.neuzeile') ?? a).getBoundingClientRect() : null;
  seite.ziel = frei ? klemme(frei.bottom + seite.x + 14 - (app.offsetHeight - T), 0, Math.max(0, frei.top + seite.x - 60)) : 0;
  if (!seite.ruht) bewege(schiebe);
});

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

/** Unten liegen im Fenster die Knöpfe. Ist eins offen, kommt die Meldung deshalb von oben. */
const platziere = (m = $('#meldung')) => {
  const oben = offen.length > 0;
  if (m.classList.contains('obenan') === oben || (m.classList.contains('da') && !oben)) return;
  m.style.transition = 'none'; m.classList.toggle('obenan', oben); void m.offsetWidth; m.style.transition = '';
};
let mUhr;
/** Kurze Meldung unten, optional mit Knopf: { text: 'Rückgängig', tu() } */
export function meldung(text, knopf, dauer = knopf ? 6000 : 2600) {
  const m = $('#meldung');
  platziere(m);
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
 * Die Tastatur kommt erst, wenn Ruben ein Feld antippt: Käme sie von selbst, spränge das Fenster beim Öffnen.
 * entwurf: [art, eintrag] sichert Angefangenes, bis das Fenster zugeht (js/entwurf.js).
 */
let formNr = 0, weiter = null;
/** wieder(art, eintrag) öffnet das Formular zum Bearbeiten, danach stehen die gesicherten Werte darin. */
export const setzeFort = (wieder, { art, eintrag, werte }) => { weiter = werte; try { wieder(art, eintrag); } finally { weiter = null; } };
export function formular({ titel, felder, werte = {}, speichern, loeschen, text = 'Fertig', oben = '', extra = [], entwurf }) {
  const nr = 'form' + ++formNr;
  let anders = !!weiter;
  if (weiter) werte = { ...werte, ...weiter };
  const b = blatt({
    titel, abbruch: true, geaendert: () => anders,
    rechts: html`<button class="fertigknopf" data-fertig form="${nr}">${text}</button>`,
    inhalt: html`${oben}<form id="${nr}" class="formular"><p class="hinweis" data-fehler hidden style="color:#FF6961"></p>${gruppen(felder, werte)}
      ${extra.length ? html`<div class="gruppe">${extra.map((x, i) => html`<button type="button" class="gzl tat" data-extra="${i}">${x.text}</button>`)}</div>` : ''}
      ${loeschen ? html`<div class="gruppe"><button type="button" class="gzl tat rot" data-weg>Löschen</button></div>` : ''}</form>`,
  });
  const form = $('form', b.el);
  const lies = () => ({
    ...Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()])),
    ...Object.fromEntries($$('[data-feld]', form).map(d => [d.dataset.feld, d.dataset.wert])),
  });
  const halteFest = () => { anders = true; if (entwurf) sichere('formular', { art: entwurf[0], eintrag: entwurf[1], werte: lies() }); };
  form.addEventListener('input', halteFest);
  form.addEventListener('click', e => {
    const k = e.target.closest('[data-farbe],[data-wahl]');
    if (k) {
      const box = k.closest('[data-feld]');
      box.dataset.wert = k.dataset.farbe ?? k.dataset.wahl;
      $$('button', box).forEach(x => x.setAttribute('aria-pressed', x === k));
      halteFest();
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
