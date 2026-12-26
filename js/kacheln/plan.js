// Tagesplan: zwei Zeilen (iPad) oder ein Tag als senkrechte Zeitleiste (iPhone, schmal.matches).
// Halten & ziehen verschiebt, am Rand ziehen ändert die Länge.
import { html, roh, zeige, $, $$, klemme, vibriere, schmal } from '../hilfe.js';
import { hole, speichere, aendere } from '../speicher.js';
import { tag, plusTage, inMinuten, alsZeit, kurzZeit, jetztMinuten, uhr, istTag, TAGE_LANG, datumVon } from '../zeit.js';
import { flaeche, blockFarbe, punkt } from '../farben.js';
import { aktionen, schluckeKlick } from '../akt.js';
import { formular } from '../blatt.js';
import { arten, loesche, eintragMenue } from '../eintraege.js';
import { blockWischen, schliesstNur } from '../wischen.js';
import { schrittInfo, blockUm, istLernen } from '../lernen.js';
import { lage as lernLage } from '../pool.js';
import { klausurBlatt, oeffneBlock } from '../klausur.js';
import { vorlageFuer } from '../vorlage.js';

export const dateien = ['plan', 'einstellungen', 'termine', 'schule'];
export const VON = 8 * 60, BIS = 23 * 60, RASTER = 15;
const SPANNE = BIS - VON;
const HALTEN_MS = 300, MENUE_MS = 450;   // halten hebt an; weiter stillhalten öffnet das Menü

/** Einen Block von Hand verschieben. Lernblöcke merken sich das (`fest`), dann lässt sie das Neuverteilen in Ruhe. */
const verschiebe = (id, teil) => { const b = hole('plan').bloecke.find(x => x.id === id); return b && aendere('plan', 'bloecke', id, { ...teil, ...(istLernen(b) && { fest: true }) }); };
const stossKnopf = n => (n ? html`<button class="wink stoss gross" data-akt="lernNeu">${n === 1 ? '1 Lernblock überlappt' : `${n} Lernblöcke überlappen`} · Neu verteilen</button>` : '');

let versatz = 0;        // 0 = Heute + Morgen, 1 = Morgen + Übermorgen (iPhone: nur der erste Tag)
let gewaehlt = null;    // id des Blocks mit sichtbaren Griffen
let zug = null;         // laufende Geste
let gezogen = false;    // echte Bewegung läuft → nicht neu zeichnen

const pct = m => (m / SPANNE * 100).toFixed(3) + '%';
const spanne = (a, e) => `${kurzZeit(alsZeit(a))}–${kurzZeit(alsZeit(e))}`;
const raste = m => Math.round(m / RASTER) * RASTER;

/** Blöcke eines Tages mit Lage; was sich zeitlich überschneidet, kommt in eigene Spuren. */
export function anordnen(bloecke, t) {
  const liste = bloecke.filter(b => b.datum === t)
    .map(b => ({ b, a: inMinuten(b.start), e: inMinuten(b.ende) }))
    .filter(x => x.a != null && x.e != null && x.e > x.a && x.e > VON && x.a < BIS)
    .sort((x, y) => x.a - y.a || y.e - x.e);
  let gruppe = [], ende = -1;
  const schliesse = () => {
    const spuren = [];
    for (const x of gruppe) { let i = spuren.findIndex(e => e <= x.a); if (i < 0) i = spuren.length; spuren[i] = x.e; x.spur = i; }
    gruppe.forEach(x => { x.spuren = spuren.length; });
  };
  for (const x of liste) {
    if (x.a >= ende && gruppe.length) { schliesse(); gruppe = []; }
    gruppe.push(x);
    ende = Math.max(ende, x.e);
  }
  if (gruppe.length) schliesse();
  return liste;
}

const lage = (a, e) => `left:calc(${pct(klemme(a, VON, BIS) - VON)} + 1px);width:calc(${pct(klemme(e, VON, BIS) - klemme(a, VON, BIS))} - 2px)`;

/** Was gerade rollt: auf dem iPhone der ganze Inhalt, sonst der Plan selbst (iPad hochkant, seitlich). */
const rollbox = () => (schmal.matches ? $('#raster') : $('.prollen', feld));
const rollt = () => (schmal.matches ? rollbox().scrollTop : rollbox().scrollLeft);
const rolleUm = v => { if (schmal.matches) rollbox().scrollTop += v; else rollbox().scrollLeft += v; };

const BUCHSTABE = 5;   // Minuten je Zeichen in 11 px, halbfett
/** So viele ganze Wörter, wie in den Platz passen: „Tasche packen, losgehen“ → „Tasche packen“. Nie mitten im Wort. */
export function gekuerzt(titel, platz) {
  const w = String(titel ?? '').trim().split(/\s+/);
  while (w.length && w.join(' ').length * BUCHSTABE + 8 > platz) w.pop();
  while (w.length && /^(?:[+&,;:·–-]+|und|mit|für|in|im|am|an|auf|zu|zum|zur|der|die|das|den|dem|ein|eine|vor|nach|bis|oder)$/i.test(w.at(-1))) w.pop();
  return w.join(' ').replace(/[,;:·–-]+$/, '');
}

/**
 * Zeile auf dem iPad: Passt ein Name nicht in sein kurzes Feld, steht er daneben, wo der Plan frei ist.
 * Gerechnet wird in Minuten: 1 Stunde ist rund 5 rem breit, ein Buchstabe braucht je nach Schrift 4 bis 5,5 Minuten.
 * Zwei kurze Einträge hintereinander schreiben ihre Namen übereinander (reihe 1 und 2).
 * Ergebnis je Eintrag: name = { wo: 'innen' | 'rechts' | 'links' | '', platz, text, reihe }.
 */
export function benenne(liste, vorlagen) {
  const belegt = liste.map(x => [x.a, x.e]);
  const freiUm = x => [Math.min(BIS, ...belegt.filter(([a]) => a >= x.e).map(([a]) => a)) - x.e, x.a - Math.max(VON, ...belegt.filter(([, e]) => e <= x.a).map(([, e]) => e))];
  const daneben = (x, braucht, titel) => {
    const [rechts, links] = freiUm(x);
    const [r, l] = [rechts, links].map(m => gekuerzt(titel, m).length);        // passt nichts ganz, gewinnt die Seite mit mehr Wörtern
    const wo = rechts >= braucht ? 'rechts' : links >= braucht ? 'links' : r && r >= l ? 'rechts' : l ? 'links' : '';
    const platz = wo === 'rechts' ? rechts : links, nimmt = Math.min(platz, braucht), text = wo ? gekuerzt(titel, platz) : '';
    if (!text) return { wo: '', platz: 0 };
    belegt.push(wo === 'rechts' ? [x.e, x.e + nimmt] : [x.a - nimmt, x.a]);
    return { wo, platz, text };
  };
  const laenge = x => String(x.b.titel ?? '').length * BUCHSTABE + 8, kurz = x => x && x.e - x.a < 30 && x.spuren < 2;
  liste.forEach((x, i) => {
    if (x.name) return;
    const min = x.e - x.a, y = liste[i + 1];
    // Zwei kurze direkt nacheinander: ein gemeinsamer Platz für beide Namen
    if (kurz(x) && kurz(y) && y.a - x.e < 15 && !(kurz(liste[i + 2]) && liste[i + 2].a - y.e < 15)) {
      const zwei = { a: x.a, e: y.e }, lang = Math.max(laenge(x), laenge(y)), { wo, platz } = [x, y].every(z => gekuerzt(z.b.titel, Math.max(...freiUm(zwei)))) ? daneben(zwei, lang, 'x') : { wo: '' };
      if (wo) {
        // Der Abstand zählt ab dem eigenen Strich, die Namen stehen aber beide neben dem Paar.
        const nenne = (z, reihe) => ({ wo, platz, text: gekuerzt(z.b.titel, platz), reihe, weg: wo === 'rechts' ? y.e - z.e : z.a - x.a });
        x.name = nenne(x, 1); y.name = nenne(y, 2);
        return;
      }
    }
    x.name = min > 30 || x.spuren > 1 || laenge(x) <= min ? { wo: 'innen' } : daneben(x, laenge(x), x.b.titel);
    if (!x.name.wo && min >= 30) x.name = { wo: 'innen' };
  });
  const frei = vorlagen.map(v => !belegt.some(([a, e]) => a < v.e && e > v.a));
  vorlagen.forEach(v => belegt.push([v.a, v.e]));
  vorlagen.forEach((v, i) => {
    const min = v.e - v.a, wort = Math.max(0, ...v.titel.split(/[\s-]+/).map(w => w.length));
    v.name = !frei[i] ? { wo: '' } : min >= 30 && wort * 4 + 9 <= min ? { wo: 'innen' } : daneben(v, v.titel.length * 5 + 8, v.titel);
  });
  return { liste, vorlagen };
}
const neben = (n, min) => html`<b class="neben-${n.wo} ${n.reihe ? 'reihe' + n.reihe : ''}" ${n.weg ? html`style="margin-${n.wo === 'rechts' ? 'left' : 'right'}:calc(${n.weg / min * 100}% + 2px)"` : ''}>${n.text}</b>`;

/** Feste Zeiten aus der Tagesvorlage, schwach hinter den Blöcken. Der Name steht nur da, wo nichts darüber liegt. */
const vorlagen = t => vorlageFuer(t, hole('einstellungen')).filter(v => v.e > VON && v.a < BIS).map(v => ({ ...v, a: Math.max(v.a, VON), e: Math.min(v.e, BIS) }));
const vorlage = v => html`<span class="vorlage" style="${lage(v.a, v.e)}">${v.name.wo === 'innen' ? v.titel : v.name.wo ? neben(v.name, v.e - v.a) : ''}</span>`;
const vorlageHoch = l => v => html`<span class="vorlage ${v.e - v.a < 30 ? 'kurz' : ''}" style="${lageHoch(v.a, v.e)}">${l.some(x => x.a < v.e && x.e > v.a) ? '' : v.titel}</span>`;
const zeileVon = (t, bloecke) => { const { liste, vorlagen: V } = benenne(anordnen(bloecke, t), vorlagen(t)); return html`${V.map(vorlage)}${liste.map(block)}`; };

/** iPhone: Block in der senkrechten Zeitleiste */
const lageHoch = (a, e) => `top:calc(${pct(klemme(a, VON, BIS) - VON)} + 1px);height:calc(${pct(klemme(e, VON, BIS) - klemme(a, VON, BIS))} - 2px)`;
function blockHoch({ b, a, e, spur, spuren }) {
  const f = flaeche(blockFarbe(b)), min = klemme(e, VON, BIS) - klemme(a, VON, BIS);
  const breite = `;left:calc(100% * ${spur} / ${spuren});width:calc(100% / ${spuren} - 2px)`;
  const klasse = ['block', 'hoch', spuren > 1 && 'lane', min < 45 && 'eng', min < 30 && 'mini', b.erledigt && 'erledigt', gewaehlt === b.id && 'gewaehlt'].filter(Boolean).join(' ');
  const zeit = min >= 45 || (min >= 30 && spuren < 2) ? html`<small>${spanne(a, e)}</small>` : '';
  return html`<div class="${klasse}" role="button" tabindex="0" data-block="${b.id}" aria-label="${b.titel}, ${spanne(a, e)}" style="${lageHoch(a, e)}${roh(breite)};background:${f.f};color:${f.t}"><b>${b.titel}</b>${zeit}<span class="griff u" data-griff="r"></span></div>`;
}

function block({ b, a, e, spur, spuren, name }) {
  const f = flaeche(blockFarbe(b)), min = klemme(e, VON, BIS) - klemme(a, VON, BIS);
  const hoehe = spuren > 1 ? `;top:calc(3px + (100% - 6px) * ${spur} / ${spuren});bottom:auto;height:calc((100% - 6px) / ${spuren} - 1px)` : '';
  const klasse = ['block', spuren > 1 && 'lane', min < 60 && 'eng', min < 35 && 'mini', min < 30 && spuren < 2 && 'strich', b.erledigt && 'erledigt', gewaehlt === b.id && 'gewaehlt'].filter(Boolean).join(' ');
  const laenge = String(b.titel ?? '').length * BUCHSTABE + 8;
  // Kurze Blöcke zeigen nur, was wirklich hineinpasst – nie halbe Zeiten.
  const zwei = min > 30 && spuren < 2 && laenge + 2 > min && !String(b.titel).split(/\s+/).slice(0, 2).some(w => w.length * BUCHSTABE + 8 > min);   // langer Name: zwei Zeilen statt der Uhrzeit
  const zeit = zwei || (spuren > 1 && laenge > min - 55) ? '' : min >= 60 ? spanne(a, e) : min >= 30 && name.wo === 'innen' ? kurzZeit(alsZeit(a)) : '';
  return html`<div class="${klasse}" role="button" tabindex="0" data-block="${b.id}" aria-label="${b.titel}, ${spanne(a, e)}" style="${lage(a, e)}${roh(hoehe)};--f:${punkt(blockFarbe(b))};background:${f.f};color:${f.t}">${spuren > 1 && min < 30 ? '' : name.wo === 'innen' ? html`<b class="${zwei ? 'zwei' : ''}">${b.titel}</b>` : name.wo ? neben(name, min) : ''}${zeit ? html`<small>${zeit}</small>` : ''}<span class="griff l" data-griff="l"></span><span class="griff r" data-griff="r"></span></div>`;
}

const zeilenName = t => {
  const n = [0, 1, 2].find(i => plusTage(tag(), i) === t);
  return ['Heute', 'Morgen'][n] ?? TAGE_LANG[datumVon(t).getDay()].slice(0, 2);
};

export function zeichne() {
  if (gezogen) return;
  const { bloecke } = hole('plan'), tage = [versatz, versatz + 1].map(n => plusTage(tag(), n));
  if (gewaehlt && !bloecke.some(b => b.id === gewaehlt)) gewaehlt = null;
  const { stoss } = lernLage();
  if (schmal.matches) return zeichneHoch(bloecke, stoss);
  const el = $('#plan'), rollen = $('.prollen', el)?.scrollLeft;
  const stunden = Array.from({ length: SPANNE / 60 + 1 }, (_, i) => i);
  const neu = zeige(el, html`<div class="kopfzeile"><div class="reihe" style="gap:.75rem"><p class="titel">Tagesplan</p>${stoss.length ? stossKnopf(stoss.length) : html`<span class="tipps eine">Halten &amp; ziehen = verschieben · Rand ziehen = Länge · 15-Min-Raster</span>`}</div>
    <div class="reiter"><button data-akt="planTag" data-n="0" aria-pressed="${String(versatz === 0)}">Heute</button><button data-akt="planTag" data-n="1" aria-pressed="${String(versatz === 1)}">Morgen</button><button data-akt="woche" aria-pressed="false">Woche</button></div></div>
    <div class="prollen"><div class="pfeld">
      <div class="pstunden" aria-hidden="true">${stunden.slice(0, -1).map(i => html`<span style="left:${pct(i * 60)}">${i + VON / 60}:00</span>`)}</div>
      <div class="plinien" aria-hidden="true">${stunden.map(i => html`<i style="left:${pct(i * 60)}"></i>${i * 60 < SPANNE ? html`<i class="halb" style="left:${pct(i * 60 + 30)}"></i>` : ''}`)}</div>
      ${tage.map(t => html`<div class="pzeile"><b>${zeilenName(t)}</b><div class="pspur" data-tag="${t}">${zeileVon(t, bloecke)}</div></div>`)}
      <span class="jetzt" hidden></span>
    </div></div>`);
  if (neu && rollen != null) $('.prollen', el).scrollLeft = rollen;
  jetztLinie();
}

function zeichneHoch(bloecke, stoss) {
  const t = plusTage(tag(), versatz), stunden = Array.from({ length: SPANNE / 60 + 1 }, (_, i) => i), l = anordnen(bloecke, t), d = datumVon(t);
  zeige($('#plan'), html`<div class="kopfzeile phoch"><div><p class="titel">Tagesplan</p><small>${TAGE_LANG[d.getDay()].slice(0, 2)}, ${d.getDate()}.${d.getMonth() + 1}.</small></div>
    <div class="reiter"><button data-akt="planTag" data-n="0" aria-pressed="${String(versatz === 0)}">Heute</button><button data-akt="planTag" data-n="1" aria-pressed="${String(versatz === 1)}">Morgen</button><button data-akt="woche" aria-pressed="false">Woche</button></div></div>
    ${stoss.length ? html`<div class="stosszeile">${stossKnopf(stoss.length)}</div>` : ''}
    <div class="pfeld hoch">
      <div class="plinien" aria-hidden="true">${stunden.map(i => html`<i style="top:${pct(i * 60)}"><span>${i + VON / 60}:00</span></i>`)}</div>
      <div class="pspur" data-tag="${t}">${vorlagen(t).map(vorlageHoch(l))}${l.map(blockHoch)}</div>
      <span class="jetzt" hidden><b></b></span>
    </div>${l.length || vorlagen(t).length ? '' : html`<p class="pleer leer">Noch nichts geplant. Tipp auf eine Uhrzeit.</p>`}`);
  jetztLinie();
}

function jetztLinie() {
  const j = $('#plan .jetzt');
  if (!j) return;
  const m = jetztMinuten();
  j.hidden = versatz !== 0 || m < VON || m > BIS;
  if (schmal.matches) { j.style.top = pct(m - VON); $('b', j).textContent = uhr(new Date()); }
  // Die Uhrzeit neben der roten Linie verdeckt sonst die volle Stunde
  if (schmal.matches) return $$('#plan .plinien span').forEach((s, i) => { s.hidden = !j.hidden && Math.abs(i * 60 + VON - m) < 18; });
  const links = 'var(--links)';
  j.style.left = `calc(${links} + (100% - ${links}) * ${((m - VON) / SPANNE).toFixed(5)})`;
}
/** Auf schmalen Bildschirmen zur aktuellen Zeit rollen. */
export function zuJetzt() {
  if (schmal.matches) return;   // iPhone startet oben bei „Nächster Schritt“
  const r = $('#plan .prollen'), j = $('#plan .jetzt');
  if (r && j && !j.hidden && r.scrollWidth > r.clientWidth + 4) r.scrollLeft = j.offsetLeft - r.clientWidth * .35;
}

/** iPhone: Bildschirm-Höhe der Jetzt-Linie; ohne Linie der Anfang des Plans. */
export function jetztImPlan() {
  const j = $('#plan .jetzt');
  return (j && !j.hidden ? j : $('#plan')).getBoundingClientRect().top;
}
schmal.addEventListener?.('change', () => { if (zug) ende(null, true); gewaehlt = null; zeichne(); });

aktionen.planTag = el => { versatz = Number(el.dataset.n); gewaehlt = null; zeichne(); };

// ── Gesten ───────────────────────────────────────────────
const feld = $('#plan');
const el = id => $(`[data-block="${CSS.escape(id)}"]`, feld);

function waehle(id) {
  gewaehlt = id;
  $$('.block', feld).forEach(b => b.classList.toggle('gewaehlt', b.dataset.block === id));
}

feld.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button || zug || schliesstNur() || e.target.closest('.wischweg')) return;
  const b = e.target.closest('[data-block]'), spur = e.target.closest('.pspur');
  if (!b && !spur) { if (gewaehlt && !e.target.closest('button')) waehle(null); return; }
  if (!b) { zug = { art: 'tippen', x: e.clientX, y: e.clientY, spur, pid: e.pointerId }; return; }
  const daten = hole('plan').bloecke.find(x => x.id === b.dataset.block);
  if (!daten) return;
  const hoch = schmal.matches, breite = b.offsetWidth, griff = e.target.closest('[data-griff]')?.dataset.griff;
  // Bei schmalen, nicht gewählten Blöcken würden die Griffe alles bedecken – dort zählt das Tippen als Mitte.
  const darf = griff && (gewaehlt === daten.id || (hoch ? b.offsetHeight >= 24 : breite >= 48));
  zug = {
    art: darf ? 'griff' : 'warten', griff, x: e.clientX, y: e.clientY, pid: e.pointerId, maus: e.pointerType === 'mouse',
    b: daten, el: b, spur: b.parentElement, start: b.parentElement,
    a0: inMinuten(daten.start), e0: inMinuten(daten.ende), a: inMinuten(daten.start), e: inMinuten(daten.ende),
    hoch, proPixel: SPANNE / b.parentElement.getBoundingClientRect()[hoch ? 'height' : 'width'],
    roll0: rollt(),
  };
  zug.uhr = setTimeout(() => hebeAn(), HALTEN_MS);
});

function hebeAn() {
  if (!zug?.el) return;
  zug.menueUhr = setTimeout(zeigeMenue, MENUE_MS);
  clearTimeout(zug.uhr);
  gezogen = true;
  zug.aktiv = zug.art === 'griff' ? 'laenge' : 'ziehen';
  vibriere(15);
  schluckeKlick();
  waehle(zug.b.id);
  zug.el.classList.add('zieht');
  zug.el.classList.toggle('laenge', zug.aktiv === 'laenge');
  try { feld.setPointerCapture(zug.pid); } catch { /* Zeiger schon weg */ }
  zug.blase = Object.assign(document.createElement('div'), { className: 'pblase' });
  $('.pfeld', feld).append(zug.blase);
  zeigeZug();
  requestAnimationFrame(randRollen);
}

/** Stillgehalten: Menü an der Stelle des Fingers. Zieht er doch noch los, geht es wieder zu. */
function zeigeMenue() {
  if (!zug?.aktiv || zug.bewegt || zug.menue) return;
  zug.menue = eintragMenue('block', zug.b.id, zug.lx ?? zug.x, zug.ly ?? zug.y);
}

function zeigeZug() {
  const { el: b, a, e, blase } = zug;
  if (zug.hoch) {
    b.style.top = `calc(${pct(a - VON)} + 1px)`;
    b.style.height = `calc(${pct(e - a)} - 2px)`;
    const k = $('small', b);
    if (k) k.textContent = spanne(a, e);
    blase.textContent = spanne(a, e);
    const pf = $('.pfeld', feld).getBoundingClientRect(), r = b.parentElement.getBoundingClientRect();
    blase.style.left = r.left - pf.left + r.width / 2 + 'px';
   
    blase.style.top = r.top - pf.top + (a - VON) / SPANNE * r.height - 8 + 'px';
    return;
  }
  b.style.left = `calc(${pct(a - VON)} + 1px)`;
  b.style.width = `calc(${pct(e - a)} - 2px)`;
  const klein = $('small', b);
  if (klein) klein.textContent = e - a >= 60 ? spanne(a, e) : kurzZeit(alsZeit(a));
  blase.textContent = spanne(a, e);
  const pf = $('.pfeld', feld).getBoundingClientRect(), sp = b.parentElement.getBoundingClientRect();
  const mitte = sp.left - pf.left + (((a + e) / 2 - VON) / SPANNE) * sp.width;
  blase.style.left = klemme(mitte, blase.offsetWidth / 2, pf.width - blase.offsetWidth / 2) + 'px';
  blase.style.top = sp.top - pf.top - 8 + 'px';
}

function bewege(x, y) {
  if (!zug.bewegt && Math.hypot(x - zug.x, y - zug.y) < 6) return;
  zug.bewegt = true;
  clearTimeout(zug.menueUhr);
  zug.menue?.();
  const dm = ((zug.hoch ? y - zug.y : x - zug.x) + rollt() - zug.roll0) * zug.proPixel;
  let { a0, e0, a, e } = zug;
  if (zug.aktiv === 'ziehen') {
    const dauer = e0 - a0;
    a = klemme(raste(a0 + dm), VON, Math.max(VON, BIS - dauer));
    e = a + dauer;
    const ziel = zug.hoch ? zug.spur : $$('.pspur', feld).reduce((n, s) => {
      const r = s.getBoundingClientRect(), d = Math.abs(y - (r.top + r.height / 2));
      return d < n.d ? { d, s } : n;
    }, { d: Infinity }).s;
    if (ziel !== zug.spur) {
      zug.spur = ziel;
      vibriere(8);
      Object.assign(zug.el.style, { top: '', bottom: '', height: '' });
      zug.el.classList.remove('lane');
      ziel.append(zug.el);
    }
    $$('.pspur', feld).forEach(s => s.classList.toggle('ziel', s === ziel && ziel !== zug.start));
  } else if (zug.griff === 'l') a = klemme(raste(a0 + dm), Math.min(VON, a0), e0 - RASTER);
  else e = klemme(raste(e0 + dm), a0 + RASTER, Math.max(BIS, e0));
  if (a !== zug.a || e !== zug.e) { zug.a = a; zug.e = e; vibriere(4); }
  zeigeZug();
}

function randRollen() {
  if (!zug?.aktiv) return;
  const r = rollbox(), box = r.getBoundingClientRect();
  if (zug.hoch) {
    const v = !zug.bewegt ? 0 : zug.ly < box.top + 80 ? -6 : zug.ly > box.bottom - 60 ? 6 : 0;
    if (v) { rolleUm(v); bewege(zug.lx, zug.ly); }
  } else if (r.scrollWidth > r.clientWidth + 4 && zug.lx != null) {
    const v = zug.lx < box.left + 46 ? -7 : zug.lx > box.right - 46 ? 7 : 0;
    if (v) { r.scrollLeft += v; bewege(zug.lx, zug.ly); }
  }
  requestAnimationFrame(randRollen);
}

addEventListener('pointermove', e => {
  if (!zug || e.pointerId !== zug.pid) return;
  const dx = e.clientX - zug.x, dy = e.clientY - zug.y;
  if (zug.aktiv) { zug.lx = e.clientX; zug.ly = e.clientY; bewege(e.clientX, e.clientY); return; }
  if (zug.wisch) return blockWischen.ziehe(zug.wisch, dx + 9);
  if (zug.rollt) { $('.prollen', feld).scrollLeft = zug.roll0 - dx; return; }
  const weit = Math.hypot(dx, dy);
  const [laengs, quer] = zug.hoch ? [Math.abs(dy), Math.abs(dx)] : [Math.abs(dx), Math.abs(dy)];
  if (zug.art === 'griff' && laengs > 4 && laengs > quer) { hebeAn(); bewege(e.clientX, e.clientY); } // Griff: sofort
  else if (zug.art === 'warten' && zug.maus && weit > 5) { hebeAn(); bewege(e.clientX, e.clientY); }     // Maus: sofort
  else if (weit > 9) {
    clearTimeout(zug.uhr);
    if (zug.art !== 'warten' || Math.abs(dx) < Math.abs(dy) * 1.2 || (zug.hoch && dx > 0)) { zug = null; return; }
    gezogen = true;
    waehle(null);
    if (dx < 0) zug.wisch = blockWischen.beginne(zug.el, zug.b.id);                                          // nach links: Löschen
    else zug.rollt = true;                                                                                   // nach rechts: Plan rollen (iPhone)
    try { feld.setPointerCapture(zug.pid); } catch { /* Zeiger schon weg */ }
  }
});

function ende(e, abbruch) {
  if (!zug || (e && e.pointerId !== zug.pid)) return;
  const z = zug;
  clearTimeout(z.uhr);
  clearTimeout(z.menueUhr);
  zug = null;
  if (z.wisch || z.rollt) {
    gezogen = false;
    schluckeKlick();
    if (z.wisch) { if (abbruch) blockWischen.abbruch(z.wisch); else blockWischen.lasseLos(z.wisch); }
    return;
  }
  if (!z.aktiv) {
    if (abbruch) return;
    if (z.art === 'tippen') return neuAn(z);
    waehle(null);
    schluckeKlick();
    return oeffneBlock(z.b);
  }
  gezogen = false;
  z.blase.remove();
  $$('.pspur', feld).forEach(s => s.classList.remove('ziel'));
  schluckeKlick();
  const datum = z.spur.dataset.tag;
  const neu = !abbruch && (z.a !== z.a0 || z.e !== z.e0 || datum !== z.b.datum);
  // Die DOM-Knoten wurden von Hand bewegt: Kachel sicher neu aufbauen.
  const rollen = rollt();
  zeige(feld, '');
  if (neu) verschiebe(z.b.id, { datum, start: alsZeit(z.a), ende: alsZeit(z.e) });
  zeichne();
  rolleUm(rollen - rollt());
  if (!z.bewegt && !abbruch && !z.menue) eintragMenue('block', z.b.id, z.x, z.y);
  if (abbruch) z.menue?.();
}
feld.addEventListener('contextmenu', e => {
  const b = e.target.closest('[data-block]');
  if (b && e.pointerType === 'mouse') eintragMenue('block', b.dataset.block, e.clientX, e.clientY);
});
addEventListener('pointerup', e => ende(e, false));
addEventListener('pointercancel', e => ende(e, true));
addEventListener('blur', () => zug && ende(null, true));
addEventListener('keydown', e => { if (e.key === 'Escape' && zug?.aktiv) ende(null, true); });
// Während des Ziehens darf iOS nicht scrollen. Muss nicht-passiv sein.
document.addEventListener('touchmove', e => { if ((zug?.aktiv || zug?.wisch || zug?.rollt) && e.cancelable) e.preventDefault(); }, { passive: false });
document.addEventListener('pointerdown', e => { if (gewaehlt && !e.target.closest('#plan,.menue,.menuefang')) waehle(null); });

// Tastatur: Enter öffnet, Pfeile verschieben, Umschalt+Pfeile ändern die Länge
feld.addEventListener('keydown', e => {
  const id = e.target.dataset?.block, b = id && hole('plan').bloecke.find(x => x.id === id);
  if (!b) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return oeffneBlock(b); }
  const r = (schmal.matches ? { ArrowUp: -RASTER, ArrowDown: RASTER } : { ArrowLeft: -RASTER, ArrowRight: RASTER })[e.key];
  if (!r) return;
  e.preventDefault();
  let a = inMinuten(b.start), z = inMinuten(b.ende);
  if (e.shiftKey) z = klemme(z + r, a + RASTER, BIS);
  else { const d = z - a; a = klemme(a + r, VON, BIS - d); z = a + d; }
  verschiebe(id, { start: alsZeit(a), ende: alsZeit(z) });
  el(id)?.focus();
});

// ── Anlegen und Bearbeiten ───────────────────────────────
function neuAn(z) {
  if (gewaehlt) return waehle(null);
  const r = z.spur.getBoundingClientRect(), datum = z.spur.dataset.tag;
  const m = VON + klemme(schmal.matches ? (z.y - r.top) / r.height : (z.x - r.left) / r.width, 0, 1) * SPANNE;
  const a = klemme(Math.floor(m / 30) * 30, VON, BIS - RASTER);
  schluckeKlick();
  freierBlock(datum, a);
}
/** Neuer Block ab a, höchstens bis zum nächsten Block. */
function freierBlock(datum, a) {
  const danach = anordnen(hole('plan').bloecke, datum).map(x => x.a).filter(x => x > a);
  const vorher = anordnen(hole('plan').bloecke, datum).filter(x => x.a <= a && x.e > a).map(x => x.e);
  if (vorher.length) a = Math.max(...vorher);
  a = klemme(a, VON, BIS - RASTER);
  blockForm({ datum, start: alsZeit(a), ende: alsZeit(Math.max(a + RASTER, Math.min(a + 60, BIS, ...danach.filter(x => x > a)))), farbe: 'blau' });
}
aktionen.blockNeu = () => {
  const m = jetztMinuten();
  if (m > BIS - 30) return freierBlock(plusTage(tag(), 1), 10 * 60);
  freierBlock(tag(), Math.max(VON, Math.ceil(m / RASTER) * RASTER));
};

const schritteText = l => (l ?? []).map(s => (s.erledigt ? '✓ ' : '') + schrittInfo(s).titel + (s.minuten ? ` (${s.minuten})` : '')).join('\n');
export function schritteAus(text, alt = []) {
  return text.split('\n').map(z => z.trim()).filter(Boolean).map(z => {
    const erledigt = z.startsWith('✓'), m = /^(.*?)(?:\s*\((\d+)\s*(?:min\.?)?\))?$/i.exec(z.replace(/^✓\s*/, ''));
    // Was im Textfeld nicht steht (Hinweis, Thema, Aufgabe), bleibt am Schritt mit demselben Namen hängen.
    const { minuten: _, erledigt: __, ...rest } = alt.find(s => schrittInfo(s).titel === m[1]) ?? { titel: m[1] };
    return { ...rest, ...(m[2] && { minuten: +m[2] }), ...(erledigt && { erledigt: true }) };
  });
}

arten.block = { datei: 'plan', feld: 'bloecke', name: 'Block', titel: b => b.titel, bearbeite: blockForm,
  // Auf dem iPhone ist nur ein Tag zu sehen, dort geht der Tageswechsel über das Menü.
  mehr: b => { const n = b.datum === tag() ? 1 : 0; return [
    { text: b.erledigt ? 'Wieder offen' : 'Erledigt ✓', tu: () => aendere('plan', 'bloecke', b.id, blockUm(b)) },
    ...(b.art === 'lernen' && hole('schule').klausuren.some(k => k.id === b.klausur) ? [{ text: 'Zur Klausur', tu: () => klausurBlatt(b.klausur) }] : []),
    ...(schmal.matches ? [{ text: n ? 'Auf morgen verschieben' : 'Auf heute verschieben', tu: () => verschiebe(b.id, { datum: plusTage(tag(), n) }) }] : []),
    ...(istLernen(b) && b.fest && !b.erledigt ? [{ text: 'Darf wieder umziehen', tu: () => aendere('plan', 'bloecke', b.id, { fest: false }) }] : [])]; } };
export function blockForm(b) {
  const neu = !b.id;
  formular({
    titel: neu ? 'Neuer Block' : 'Block',
    felder: [
      { name: 'titel', text: 'Was?', platz: 'z. B. Mathe lernen' },
      { name: 'datum', text: 'Tag', art: 'date' },
      [{ name: 'start', text: 'Von', art: 'time' }, { name: 'ende', text: 'Bis', art: 'time' }],
      { name: 'farbe', text: 'Farbe', art: 'farbe' },
      { name: 'schritte', text: 'Schritte (einer pro Zeile, Minuten in Klammern)', art: 'lang', zeilen: 3, platz: 'Heft rausholen (5)\nAufgabe 1 (20)' },
      { name: 'notiz', text: 'Notiz', art: 'lang', zeilen: 2 },
    ],
    werte: { ...b, farbe: blockFarbe(b), schritte: schritteText(b.schritte) },
    extra: neu ? [] : [{ text: b.erledigt ? 'Wieder offen' : 'Erledigt ✓', tu: () => aendere('plan', 'bloecke', b.id, blockUm(b)) }],
    speichern(w) {
      const [a, e] = [inMinuten(w.start), inMinuten(w.ende)];
      if (!w.titel) return 'Wie heißt der Block?';
      if (!istTag(w.datum)) return 'Welcher Tag?';
      if (a == null || e == null || e <= a) return 'Das Ende muss nach dem Anfang liegen.';
      const { schritte: _, ...rest } = b;
      const schritte = schritteAus(w.schritte, b.schritte);
      const verlegt = istLernen(b) && ['datum', 'start', 'ende'].some(k => b[k] !== w[k]);
      speichere('plan', 'bloecke', { ...rest, ...w, schritte, ...(verlegt && { fest: true }) });
    },
    loeschen: neu ? null : () => loesche([['block', b.id]]),
  });
}
