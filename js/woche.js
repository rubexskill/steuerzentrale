// Kalender: Woche nebeneinander (iPad), auf dem iPhone ein Tag groß mit der Woche als Leiste darüber.
// Blöcke sind gefüllt, Termine getönt mit farbigem Strich, feste Zeiten aus der Vorlage schwach dahinter.
import { html, roh, ICON, klemme, $ } from './hilfe.js';
import { hole, beiAenderung } from './speicher.js';
import { tag, plusTage, wochentage, inMinuten, alsZeit, kurzZeit, datumVon, TAGE, TAGE_LANG, MONATE, jetztMinuten } from './zeit.js';
import { flaeche, blockFarbe, punkt } from './farben.js';
import { aktionen } from './akt.js';
import { blatt } from './blatt.js';
import { zeile } from './eintraege.js';
import { blockBlatt, festBlatt, terminBlatt, festAm } from './info.js';
import { FRUEHSTENS, BIS, anfangVon, anordnen, blockForm } from './kacheln/plan.js';
import { amTag, terminForm } from './kacheln/termine.js';

let VON = FRUEHSTENS, H = BIS - VON;      // wie im Tagesplan: früher als 8 Uhr nur, wenn dort etwas steht
const pct = m => ((klemme(m, VON, BIS) - VON) / H * 100).toFixed(2) + '%';
const schmal = matchMedia('(max-width:700px)');
/** Eine Minute ist mindestens 1 px hoch. So viele Minuten braucht eine Textzeile: Kürzere Einträge werden so hoch, damit Name und Uhrzeit immer dastehen. */
const M = 15;

/** Alles an einem Tag mit seiner Lage. Steht ein Termin schon als Block da, reicht der Block. */
function eintraege(t, bloecke, termine, feste) {
  const mind = (a, e) => { a = klemme(a, VON, BIS - M); return { start: alsZeit(a), ende: alsZeit(klemme(e, a + M, BIS)) }; };
  const B = bloecke.filter(b => b.datum === t && inMinuten(b.start) != null && inMinuten(b.ende) > VON && inMinuten(b.start) < BIS).map(b => ({ b, art: 'wb', von: b.start, bis: b.ende, ...mind(inMinuten(b.start), inMinuten(b.ende)) }));
  const T = amTag(termine, t).filter(x => inMinuten(x.zeit) != null && !B.some(b => b.b.start === x.zeit && b.b.titel === x.titel)).map(x => { const a = inMinuten(x.zeit); return { b: x, art: 'wt', von: x.zeit, bis: x.ende, ...mind(a, inMinuten(x.ende) ?? a + 45) }; });
  const belegt = [...B, ...T].map(x => [inMinuten(x.start), inMinuten(x.ende)]);
  const V = feste.filter(v => v.e > VON && v.a < BIS && !belegt.some(([a, e]) => a < v.e && e > v.a)).map(v => ({ b: { titel: v.titel, fest: v, tag: t }, art: 'wv', von: alsZeit(v.a), bis: alsZeit(v.e), ...mind(v.a, v.e) }));
  const lagen = l => anordnen(l.map(x => ({ ...x, datum: t })), t, VON);
  return [...lagen(V), ...lagen([...B, ...T])];
}

let feste = [];      // was hinter data-wv steckt: { fest, tag }
function eintrag({ b: x, a, e, spur, spuren }) {
  const { b, art } = x, f = flaeche(blockFarbe(b)), min = e - a, zeit = kurzZeit(x.von), eine = min < (schmal.matches ? 43 : 36);
  const breit = spuren > 1 ? `left:calc(${spur / spuren * 100}% + 2px);right:calc(${100 - (spur + 1) / spuren * 100}% + 1px);` : '';
  const farbe = art === 'wb' ? `--hof:${f.voll ?? f.f};background:${f.f};color:${f.t};` : art === 'wt' ? `--f:${punkt(b.farbe ?? 'grau')};` : '';
  const stil = `top:${pct(a)};height:calc((${pct(e)} - ${pct(a)}) - 2px);${breit}${farbe}${b.erledigt ? 'opacity:.45' : ''}`;
  const innen = html`<b class="${min >= (schmal.matches ? 62 : 51) ? 'zwei' : ''}">${b.titel}</b><small>${eine || spuren > 1 || !x.bis ? zeit : `${zeit}–${kurzZeit(x.bis)}`}</small>`;
  const klasse = `${art} ${eine ? 'eine-zeile' : ''} ${spuren > 1 ? 'schmal' : ''}`;
  if (art === 'wv') return html`<button class="${klasse} ${b.fest.schritte?.length ? 'routine' : ''}" data-wv="${feste.push(b) - 1}" style="${stil}" aria-label="${b.titel}, ${zeit}">${innen}</button>`;
  return html`<button class="${klasse}" data-${art}="${b.id}" ${zeile(art === 'wt' ? 'termin' : 'block', b.id, false)} style="${stil}" aria-label="${b.titel}, ${zeit}">${innen}</button>`;
}

aktionen.woche = () => {
  let start = tag();
  const inhalt = () => {
    const tage = wochentage(start), { bloecke } = hole('plan'), { termine } = hole('termine'), heute = tag(), einer = schmal.matches;
    const d0 = datumVon(tage[0]), d6 = datumVon(tage[6]), monat = d => MONATE[d.getMonth()], d = datumVon(start);
    const titel = einer ? `${TAGE_LANG[d.getDay()]}, ${d.getDate()}. ${monat(d)}` : `${d0.getDate()}.${d0.getMonth() !== d6.getMonth() ? ' ' + monat(d0) : ''} – ${d6.getDate()}. ${monat(d6)}`;
    const ganz = t => amTag(termine, t).filter(x => inMinuten(x.zeit) == null);
    const zahl = (t, i) => html`<small>${TAGE[(i + 1) % 7]}</small><b>${datumVon(t).getDate()}</b>`;
    const zeigt = einer ? [start] : tage, F = new Map(zeigt.map(t => [t, festAm(t)]));
    VON = anfangVon([...zeigt.flatMap(t => F.get(t).map(v => v.a)), ...bloecke.filter(x => zeigt.includes(x.datum)).map(x => inMinuten(x.start)), ...termine.filter(x => zeigt.includes(x.datum)).map(x => inMinuten(x.zeit))].filter(m => m != null)); H = BIS - VON; feste = [];
    const stunden = Array.from({ length: H / 60 + 1 }, (_, i) => VON + i * 60);
    return html`<div class="wfest"><div class="wkopf"><b>${titel}</b>${tage.includes(heute) && (!einer || start === heute) ? '' : html`<button class="wheute" data-heute>Heute</button>`}
        <button class="rund" data-woche="-7" aria-label="Woche zurück">${ICON.links}</button><button class="rund" data-woche="7" aria-label="Woche vor">${ICON.rechts}</button></div>
      <div class="wtage ${einer ? 'einer' : ''}">${tage.map((t, i) => html`<${roh(einer ? 'button' : 'div')} class="wtagkopf ${t === heute ? 'heute' : ''} ${einer && t === start ? 'an' : ''}" data-wtag="${t}">${zahl(t, i)}${einer ? html`<i class="${termine.some(x => x.datum === t) || bloecke.some(x => x.datum === t) ? 'da' : ''}"></i>` : ''}</${roh(einer ? 'button' : 'div')}>`)}</div>
      ${zeigt.some(t => ganz(t).length) ? html`<div class="wganz ${einer ? 'einer' : ''}">${zeigt.map(t => html`<div>${ganz(t).map(x => html`<button class="wt" data-wt="${x.id}" ${zeile('termin', x.id, false)} style="--f:${punkt(x.farbe ?? 'grau')}"><b>${x.titel}</b></button>`)}</div>`)}</div>` : ''}</div>
      <div class="woche ${einer ? 'einer' : ''}" style="--std:${H / 60}"><div class="wstunden">${stunden.map(m => html`<span style="top:${pct(m)}">${m / 60}:00</span>`)}</div>
      <div class="wlinien">${stunden.map(m => html`<i style="top:${pct(m)}"></i>`)}</div>
      ${zeigt.map(t => html`<div class="wtag ${t === heute ? 'heute' : ''}"><div class="wspur" data-tag="${t}">${eintraege(t, bloecke, termine, F.get(t)).map(eintrag)}
        ${t === heute ? html`<span class="wjetzt" style="top:${pct(jetztMinuten())}"></span>` : ''}</div></div>`)}</div>`;
  };
  const b = blatt({ titel: 'Kalender', art: 'breit', inhalt, beimZu: () => ab(),
    kopf: html`<button data-neutermin aria-label="Neuer Termin">${ICON.plus}</button>` });
  const ab = beiAenderung(n => { if (['plan', 'termine', 'einstellungen'].includes(n)) b.neu(); });
  const jetzt = $('.wjetzt', b.el);
  if (jetzt) { const k = $('.blattinhalt', b.el); k.scrollTop += jetzt.getBoundingClientRect().top - k.getBoundingClientRect().top - k.clientHeight * .55; }
  b.el.addEventListener('click', e => {
    const k = e.target.closest('[data-woche],[data-wb],[data-wt],[data-wv],[data-neutermin],[data-heute],button[data-wtag]');
    if (k?.dataset.woche) { start = plusTage(start, Number(k.dataset.woche)); return b.neu(); }
    if (k && 'heute' in k.dataset) { start = tag(); return b.neu(); }
    if (k?.dataset.wtag) { start = k.dataset.wtag; return b.neu(); }
    if (k?.dataset.wb) return blockBlatt(k.dataset.wb);
    if (k?.dataset.wv) { const x = feste[k.dataset.wv]; return festBlatt(x.tag, x.fest); }
    if (k?.dataset.wt) return terminBlatt(k.dataset.wt);
    if (k) return terminForm(schmal.matches ? { datum: start } : {});
    const s = e.target.closest('.wspur');
    if (s) {
      const r = s.getBoundingClientRect(), m = klemme(VON + Math.floor((e.clientY - r.top) / r.height * H / 30) * 30, VON, BIS - 60);
      blockForm({ datum: s.dataset.tag, start: alsZeit(m), ende: alsZeit(m + 60), farbe: 'blau' });
    }
  });
};
