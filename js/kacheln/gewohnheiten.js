// Gewohnheiten: Haken-Kreis, Serie, 7 Wochenpunkte
import { html, zeige, $, ICON, vibriere, zahl } from '../hilfe.js';
import { hole, aendere, speichere } from '../speicher.js';
import { tag, plusTage, wochentage, tageBis, TAGE_LANG, datumVon } from '../zeit.js';
import { punkt } from '../farben.js';
import { aktionen } from '../akt.js';
import { blatt, formular } from '../blatt.js';
import { arten, loesche, zeile } from '../eintraege.js';

export const dateien = ['gewohnheiten'];

/** Serie bis heute; ist heute noch offen, zählt sie bis gestern. `serienstart` = { bis, tage } für eine Serie von vorher. */
export function serie(g, heute = tag()) {
  const da = new Set(g.erledigt ?? []);
  let t = da.has(heute) ? heute : plusTage(heute, -1), n = 0;
  const vor = g.serienstart;
  while (da.has(t)) {
    if (vor?.bis === t) break;
    n++; t = plusTage(t, -1);
  }
  if (vor?.bis === t && zahl(vor.tage) > 0) n += zahl(vor.tage);
  return n;
}

export function zeichne() {
  const heute = tag(), woche = wochentage(heute), G = hole('gewohnheiten').gewohnheiten;
  const fertig = G.filter(g => g.erledigt?.includes(heute)).length;
  zeige($('#gewohnheiten'), html`<div class="kopfzeile"><button class="titel gross" data-akt="gewohnheitListe">Gewohnheiten</button><span class="neben" style="font-weight:600;color:var(--grau3)" ${G.length ? '' : 'hidden'}>heute <span style="color:var(--gruen)">${fertig}</span>/${G.length}</span></div>
    <div class="gtage" aria-hidden="true" ${G.length ? '' : 'hidden'}><span></span><span></span>${woche.map((t, i) => html`<span class="${t === heute ? 'heute' : ''}">${'MDMDFSS'[i]}</span>`)}</div>
    ${G.length ? '' : html`<button class="leer" data-akt="gewohnheitListe"><b>Noch keine Gewohnheiten</b>Antippen, um die erste anzulegen.</button>`}<div class="liste" data-passend="eng">${G.map(g => {
      const an = g.erledigt?.includes(heute), n = serie(g, heute);
      const unter = an || !g.ziel ? (n ? html`<small class="serie eine">🔥 ${n}<span> ${n === 1 ? 'Tag' : 'Tage'}</span></small>` : html`<small>heute offen</small>`) : html`<small class="eine">${g.ziel} offen</small>`;
      return html`<div class="gzeile" data-sonst="gewohnheitAuf" ${zeile('gewohnheit', g.id)}>
        <button class="gkreis" data-akt="gewohnheit" data-id="${g.id}" aria-pressed="${an ? 'true' : 'false'}" aria-label="${g.name}"><span>${ICON.haken}</span></button>
        <span class="gname"><b class="eine">${g.name}</b>${unter}</span>
        ${woche.map(t => html`<i class="gpunkt" style="${g.erledigt?.includes(t) ? `background:${punkt(g.farbe)}` : ''}"></i>`)}</div>`;
    })}</div>`);
}

const finde = id => hole('gewohnheiten').gewohnheiten.find(g => g.id === id);
const schalte = (g, t) => {
  const da = g.erledigt ?? [], an = !da.includes(t);
  aendere('gewohnheiten', 'gewohnheiten', g.id, { erledigt: an ? [...da, t].sort() : da.filter(x => x !== t) });
  return an;
};
aktionen.gewohnheit = el => {
  const id = el.dataset.id, g = finde(id);
  if (g && schalte(g, tag())) { vibriere(12); $(`.gkreis[data-id="${CSS.escape(id)}"]`)?.classList.add('plopp'); }
};
arten.gewohnheit = {
  datei: 'gewohnheiten', feld: 'gewohnheiten', name: 'Gewohnheit', titel: g => g.name, bearbeite: form,
  mehr: g => { const gestern = plusTage(tag(), -1); return [{ text: g.erledigt?.includes(gestern) ? 'Gestern doch nicht' : 'Gestern nachtragen', tu: () => schalte(finde(g.id), gestern) }]; },
};

function form(g = {}) {
  const neu = !g.id;
  formular({
    titel: neu ? 'Neue Gewohnheit' : 'Gewohnheit', entwurf: ['gewohnheit', g],
    felder: [{ name: 'name', text: 'Name', platz: 'z. B. Lesen' }, { name: 'ziel', text: 'Ziel', platz: '15 Min' }, { name: 'farbe', text: 'Farbe', art: 'farbe' },
      { name: 'tage', text: 'Serie bis gestern (Tage)', zahl: true, platz: '0' }],
    werte: { farbe: 'gruen', ...g, tage: g.id ? serie({ ...g, erledigt: (g.erledigt ?? []).filter(t => t < tag()) }) || '' : '' },
    speichern(w) {
      if (!w.name) return 'Wie heißt die Gewohnheit?';
      const { tage, ...rest } = w, n = zahl(tage) ?? 0, bis = plusTage(tag(), -1);
      const bisher = g.id ? serie({ ...g, erledigt: (g.erledigt ?? []).filter(t => t < tag()) }) : 0;
      speichere('gewohnheiten', 'gewohnheiten', { erledigt: [], ...g, ...rest, ...(n !== bisher && { serienstart: { bis, tage: Math.round(n) } }) });
    },
    loeschen: neu ? null : () => loesche([['gewohnheit', g.id]]),
  });
}
aktionen.gewohnheitAuf = el => { const g = hole('gewohnheiten').gewohnheiten.find(g => g.id === el.dataset.id); if (g) form(g); };
aktionen.gewohnheitListe = () => {
  const b = blatt({
    titel: 'Gewohnheiten', art: 'gross', dateien: ['gewohnheiten'],
    kopf: html`<button data-neu aria-label="Neue Gewohnheit">${ICON.plus}</button>`,
    inhalt: () => html`<div class="gruppe" ${hole('gewohnheiten').gewohnheiten.length ? '' : 'hidden'}>${hole('gewohnheiten').gewohnheiten.map(g => html`<button class="gzl" data-g="${g.id}" ${zeile('gewohnheit', g.id)}><i class="punkt" style="background:${punkt(g.farbe)}"></i><span class="links">${g.name}<small>${g.ziel}</small></span><small>${serie(g) ? `🔥 ${serie(g)}` : ''}</small></button>`)}</div>
      <p class="hinweis">Antippen zum Bearbeiten, nach links wischen zum Löschen. Lange drücken, um gestern nachzutragen.</p>`,
  });
  b.el.addEventListener('click', e => { const k = e.target.closest('[data-g],[data-neu]'); if (k) form(k.dataset.g ? finde(k.dataset.g) : undefined); });
};
