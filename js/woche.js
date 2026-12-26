// Wochenansicht: Blöcke aus dem Tagesplan und Termine (mit farbigem Strich) nebeneinander
import { html, ICON, klemme, $ } from './hilfe.js';
import { hole, beiAenderung } from './speicher.js';
import { tag, plusTage, wochentage, inMinuten, alsZeit, kurzZeit, datumVon, TAGE, MONATE, jetztMinuten } from './zeit.js';
import { flaeche, blockFarbe, punkt } from './farben.js';
import { aktionen } from './akt.js';
import { blatt } from './blatt.js';
import { zeile } from './eintraege.js';
import { oeffneBlock } from './klausur.js';
import { VON, BIS, anordnen, blockForm } from './kacheln/plan.js';
import { amTag, terminForm } from './kacheln/termine.js';

const H = BIS - VON, pct = m => ((klemme(m, VON, BIS) - VON) / H * 100).toFixed(2) + '%';

/** Termine wie Blöcke anordnen, damit sich nichts verdeckt. Steht dasselbe schon als Block da, reicht der Block. */
const alsBloecke = (termine, bloecke, t) => amTag(termine, t).filter(x => !bloecke.some(b => b.datum === t && b.start === x.zeit && b.titel === x.titel)).map(x => {
  const a = klemme(inMinuten(x.zeit) ?? VON, VON, BIS - 45), e = Math.max(a + 45, inMinuten(x.ende) ?? 0);
  return { ...x, termin: true, start: alsZeit(a), ende: alsZeit(Math.min(e, BIS)) };
});

aktionen.woche = () => {
  let start = tag();
  const inhalt = () => {
    const tage = wochentage(start), { bloecke } = hole('plan'), { termine } = hole('termine');
    const d0 = datumVon(tage[0]), d6 = datumVon(tage[6]);
    return html`<div class="reihe" style="justify-content:space-between;flex:none">
        <button class="rund" data-woche="-7" aria-label="Woche zurück">${ICON.links}</button>
        <b style="font-size:17px">${d0.getDate()}.${d0.getMonth() !== d6.getMonth() ? ' ' + MONATE[d0.getMonth()] : ''} – ${d6.getDate()}. ${MONATE[d6.getMonth()]}</b>
        <button class="rund" data-woche="7" aria-label="Woche vor">${ICON.rechts}</button></div>
      <div class="woche"><div class="wstunden">${Array.from({ length: H / 60 / 2 + 1 }, (_, i) => VON + i * 120).filter(m => m <= BIS).map(m => html`<span style="top:${pct(m)}">${m / 60}</span>`)}</div>
      ${tage.map((t, i) => html`<div class="wtag ${t === tag() ? 'heute' : ''}"><div class="wtagkopf">${TAGE[(i + 1) % 7]}<b>${datumVon(t).getDate()}</b></div>
        <div class="wspur" data-tag="${t}">
        ${anordnen([...bloecke, ...alsBloecke(termine, bloecke, t)], t).map(({ b, a, e, spur, spuren }) => {
          const f = flaeche(blockFarbe(b)), termin = !!b.termin, zwei = e - a >= 60 && String(b.titel ?? '').length > (spuren > 1 ? 7 : 15) && !String(b.titel).split(/\s+/).slice(0, 2).some(w => w.length > (spuren > 1 ? 7 : 15));   // langer Name: zwei Zeilen; ab drei nebeneinander nur noch die Farbe, der Name kommt beim Antippen
          return html`<button class="${termin ? 'wt' : ''}" data-${termin ? 'wt' : 'wb'}="${b.id}" ${zeile(termin ? 'termin' : 'block', b.id, false)} style="top:${pct(a)};height:calc((${pct(e)} - ${pct(a)}) - 2px);${termin ? (spuren > 2 ? `border:0;background:color-mix(in srgb,${punkt(b.farbe ?? 'grau')} 55%,#2C2C2E)` : `border-left-color:${punkt(b.farbe ?? 'grau')}`) : `background:${f.f};color:${f.t}`};${spuren > 1 ? `left:calc(${spur / spuren * 100}% + 2px);right:calc(${100 - (spur + 1) / spuren * 100}% + 1px)` : ''};${b.erledigt ? 'opacity:.45' : ''}" aria-label="${b.titel}, ${kurzZeit(b.start)}">${spuren > 2 ? '' : html`<b class="${zwei ? 'zwei' : ''}">${b.titel}</b>`}${spuren < 3 && e - a >= (zwei ? 105 : 60) ? html`<small>${kurzZeit(b.start)}${spuren > 1 ? '' : '–' + kurzZeit(b.ende)}</small>` : ''}</button>`;
        })}
        ${t === tag() ? html`<span class="wjetzt" style="top:${pct(jetztMinuten())}"></span>` : ''}
        </div></div>`)}</div>`;
  };
  const b = blatt({ titel: 'Woche', art: 'breit', inhalt, beimZu: () => ab(),
    kopf: html`<button class="knopf zweit kurz" data-neutermin style="height:44px;font-size:15px">Neuer Termin</button>` });
  const ab = beiAenderung(n => { if (n === 'plan' || n === 'termine') b.neu(); });
  $('.woche', b.el).scrollLeft = [6, 0, 1, 2, 3, 4, 5][new Date().getDay()] * 124;
  b.el.addEventListener('click', e => {
    const k = e.target.closest('[data-woche],[data-wb],[data-wt],[data-neutermin]');
    if (k?.dataset.woche) { start = plusTage(start, Number(k.dataset.woche)); return b.neu(); }
    if (k?.dataset.wb) return oeffneBlock(hole('plan').bloecke.find(x => x.id === k.dataset.wb));
    if (k?.dataset.wt) return terminForm(hole('termine').termine.find(x => x.id === k.dataset.wt));
    if (k) return terminForm({});
    const s = e.target.closest('.wspur');
    if (s) {
      const r = s.getBoundingClientRect(), m = klemme(VON + Math.floor((e.clientY - r.top) / r.height * H / 30) * 30, VON, BIS - 60);
      blockForm({ datum: s.dataset.tag, start: alsZeit(m), ende: alsZeit(m + 60), farbe: 'blau' });
    }
  });
};
