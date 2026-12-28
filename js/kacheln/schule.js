// Schule: Hausaufgaben (antippen = Whiteboard), Klausuren mit Countdown und Lernstand, Lehrer-Link
import { html, zeige, $, PFEIL, ICON, sichererLink, vibriere, zahl } from '../hilfe.js';
import { hole, aendere, speichere, setze } from '../speicher.js';
import { tag, tageBis, frist, istTag, kurzesDatum, dauerText } from '../zeit.js';
import { aktionen } from '../akt.js';
import { blatt, formular } from '../blatt.js';
import { arten, loesche, zeile } from '../eintraege.js';
import { lernstand } from '../lernen.js';
import { klausurBlatt, klausurForm, haengeUm } from '../klausur.js';
import { hausaufgabenBlatt, blockUmHausaufgabe, hausaufgabenBloecke } from '../hausaufgaben.js';
import { schaetze } from '../hausaufgabentext.js';
import { lage, poolListe, aufgabeForm as lernForm, einfuegeBlatt, verteilBlatt } from '../pool.js';

export const dateien = ['schule', 'plan', 'lernpool', 'termine', 'einstellungen'];

const offene = heute => hole('schule').hausaufgaben
  .filter(h => !h.erledigt || tag(new Date(h.erledigt)) === heute)
  .sort((a, b) => (a.bis || '9').localeCompare(b.bis || '9'));
const kommende = heute => hole('schule').klausuren
  .filter(k => istTag(k.datum) && k.datum >= heute).sort((a, b) => a.datum.localeCompare(b.datum));
const text = h => [h.fach, h.aufgabe].filter(Boolean).join(': ');

export function zeichne() {
  const heute = tag(), H = offene(heute), K = kommende(heute), { lehrer } = hole('schule');
  const l = sichererLink(lehrer.link), { bloecke } = hole('plan'), G = lage();
  zeige($('#schule'), html`<div class="kopfzeile"><button class="titel gross" data-akt="schuleListe">Schule</button>
    ${l ? html`<a class="lehrer gross" href="${l}" target="_blank" rel="noopener">Lehrer fragen →</a>` : html`<button class="lehrer gross" data-akt="lehrer">Lehrer fragen →</button>`}</div>
    <div class="ueber paar"><span class="eine">Hausaufgaben${G.stoss.length || G.minuten ? '' : ' · antippen = Whiteboard'}</span>${G.minuten ? html`<button class="wink gross" data-akt="lernVerteilen">${dauerText(G.minuten)} verteilen ›</button>` : G.stoss.length ? html`<button class="wink stoss gross" data-akt="lernNeu">${G.stoss.length} überlappt · Neu verteilen</button>` : ''}</div>
    <div class="liste hliste" data-passend style="--n:${H.length}">${H.length ? H.map(h => {
      const w = sichererLink(h.link) || sichererLink(lehrer.whiteboard), auf = html`<span class="eine">${text(h)}</span> ${PFEIL}`;
      return html`<div class="aufgabe ${h.erledigt ? 'fertig' : ''}" data-sonst="aufgabe" ${zeile('aufgabe', h.id)} ${h.erledigt ? 'data-weg' : ''}>
        <button data-akt="aufgabeFertig" data-id="${h.id}" aria-pressed="${h.erledigt ? 'true' : 'false'}" aria-label="${text(h)} abhaken"><span class="kreis">${ICON.haken}</span></button>
        ${w ? html`<a class="auf" href="${w}" target="_blank" rel="noopener">${auf}</a>` : html`<button class="auf" data-akt="aufgabe" data-id="${h.id}">${auf}</button>`}
        <span class="bis ${h.bis < heute && !h.erledigt ? 'spaet' : ''}">${frist(h.bis, heute)}</span></div>`;
    }) : html`<button class="leer" data-akt="aufgabeNeu"><b>Nichts auf</b>Antippen, um etwas einzutragen.</button>`}</div>
    <div class="ueber k paar"><span>Klausuren</span><button class="einfuegen gross" data-akt="lernEinfuegen">Lernblöcke einfügen</button></div><div class="liste kliste" data-passend style="--n:${K.length}">${K.length ? '' : html`<button class="leer" data-akt="klausurNeu">Keine geplant. Antippen zum Eintragen.</button>`}${K.map(k => {
      const n = tageBis(k.datum, heute);
      return html`<button class="klausur" data-akt="klausur" ${zeile('klausur', k.id)}><span class="chip ${n < 10 ? 'bald' : ''}">${n === 0 ? 'heute' : n === 1 ? 'morgen' : `in ${n} T.`} · ${lernstand(k, bloecke, lage(k.id).minuten).prozent} %</span><span class="eine" style="flex:1">${k.fach}</span><span class="bis">${kurzesDatum(k.datum)}</span></button>`;
    })}</div>`);
}

aktionen.aufgabeFertig = el => {
  const h = hole('schule').hausaufgaben.find(x => x.id === el.dataset.id);
  if (!h) return;
  if (!h.erledigt) vibriere(10);
  const erledigt = h.erledigt ? null : new Date().toISOString();
  aendere('schule', 'hausaufgaben', h.id, { erledigt });
  blockUmHausaufgabe(h.id, erledigt);
};

export function aufgabeForm(h = {}) {
  const neu = !h.id;
  formular({
    titel: neu ? 'Neue Hausaufgabe' : 'Hausaufgabe', entwurf: ['aufgabe', h],
    felder: [[{ name: 'fach', text: 'Fach' }, { name: 'bis', text: 'Bis', art: 'date' }], { name: 'aufgabe', text: 'Was ist auf?', platz: 'z. B. Aufgaben S. 12' }, { name: 'minuten', text: 'Dauer in Minuten', zahl: true, platz: '20' },
      { name: 'link', text: 'Whiteboard-Link (leer = Standard)', platz: 'https://… oder App-Link' }],
    werte: h,
    speichern(w) {
      if (!w.fach && !w.aufgabe) return 'Trag Fach oder Aufgabe ein.';
      if (w.link && !sichererLink(w.link)) return 'Der Link geht so nicht. Er muss mit https:// oder einem App-Namen (z. B. goodnotes://) anfangen.';
      const m = w.minuten ? zahl(w.minuten) : schaetze(w.aufgabe);
      if (m == null || m < 5 || m > 300) return 'Die Minuten gehen von 5 bis 300.';
      speichere('schule', 'hausaufgaben', { erledigt: null, ...h, ...w, minuten: Math.round(m) });
    },
    loeschen: neu ? null : () => loesche([['aufgabe', h.id]]),
  });
}
const finde = (art, id) => hole('schule')[art].find(x => x.id === id);
arten.aufgabe = { datei: 'schule', feld: 'hausaufgaben', name: 'Hausaufgabe', titel: text, bearbeite: aufgabeForm,
  mit: id => hausaufgabenBloecke(id).filter(b => !b.erledigt).map(b => ['block', b.id]),
  wieder: (alt, neu) => { for (const b of hausaufgabenBloecke(alt)) aendere('plan', 'bloecke', b.id, { hausaufgabe: neu, pool: 'ha-' + neu }); } };
arten.klausur = { datei: 'schule', feld: 'klausuren', name: 'Klausur', titel: k => k.fach, bearbeite: klausurForm, wieder: haengeUm };
aktionen.aufgabe = el => aufgabeForm(finde('hausaufgaben', el.dataset.id));
aktionen.aufgabeNeu = () => hausaufgabenBlatt();
aktionen.klausurNeu = () => klausurForm();
aktionen.klausur = el => klausurBlatt(el.dataset.id);
aktionen.lehrer = () => formular({
  titel: 'Schul-Links',
  oben: html`<p class="hinweis">„Lehrer fragen“ öffnet den ersten Link, eine Hausaufgabe den zweiten (falls sie keinen eigenen hat).</p>`,
  felder: [{ name: 'link', text: 'KI-Lehrer', platz: 'https://claude.ai/project/…' }, { name: 'whiteboard', text: 'Whiteboard-App', platz: 'https://… oder App-Link' }],
  werte: hole('schule').lehrer,
  speichern(w) {
    for (const x of [w.link, w.whiteboard]) if (x && !sichererLink(x)) return 'Links müssen mit https:// oder einem App-Namen anfangen.';
    setze('schule', 'lehrer', w);
  },
});

aktionen.schuleListe = () => {
  const b = blatt({
    titel: 'Schule', art: 'gross', dateien,
    inhalt: () => { const heute = tag(), G = lage(); return html`<h3>Hausaufgaben</h3>${offene(heute).length ? html`<div class="gruppe">${offene(heute).map(h => html`<button class="gzl" data-h="${h.id}" ${zeile('aufgabe', h.id)}><span class="links">${text(h)}</span><small>${frist(h.bis, heute)}</small></button>`)}</div>` : html`<p class="hinweis">Nichts auf.</p>`}
      <h3>Klausuren</h3>${kommende(heute).length ? html`<div class="gruppe">${kommende(heute).map(k => html`<button class="gzl" data-k="${k.id}" ${zeile('klausur', k.id)}><span class="links">${k.fach}<small>${kurzesDatum(k.datum)}</small></span><small>${lernstand(k, hole('plan').bloecke, lage(k.id).minuten).prozent} %</small></button>`)}</div>` : html`<p class="hinweis">Keine eingetragen.</p>`}
      <h3>Lern-Pool${G.minuten ? ` · ${dauerText(G.minuten)}` : ''}</h3>${G.aufgaben.length ? poolListe(G) : html`<p class="hinweis">Nichts offen. Hier warten Lernaufgaben, bis sie eine Uhrzeit bekommen.</p>`}
      <div class="knoepfe">${G.stoss.length ? html`<button class="knopf blau" data-stoss>Neu verteilen</button>` : ''}${G.aufgaben.length ? html`<button class="knopf ${G.stoss.length ? 'zweit' : 'blau'}" data-verteilen>Verteilen</button>` : ''}<button class="knopf zweit" data-einfuegen>Einfügen</button><button class="knopf zweit" data-pool="">Aufgabe</button></div>
      <h3>Neu eintragen</h3>
      <div class="knoepfe"><button class="knopf blau" data-h="">Hausaufgaben</button><button class="knopf zweit" data-k="">Klausur</button><button class="knopf zweit" data-links>Links</button></div>`; },
  });
  b.el.addEventListener('click', e => {
    const k = e.target.closest('[data-h],[data-k],[data-links],[data-pool],[data-stoss],[data-verteilen],[data-einfuegen]');
    if (!k) return;
    if ('pool' in k.dataset) return lernForm(hole('lernpool').aufgaben.find(a => a.id === k.dataset.pool));
    b.zu();
    if ('links' in k.dataset) aktionen.lehrer();
    else if ('stoss' in k.dataset) verteilBlatt({ stoss: true });
    else if ('verteilen' in k.dataset) verteilBlatt();
    else if ('einfuegen' in k.dataset) einfuegeBlatt();
    else if ('h' in k.dataset) { if (k.dataset.h) aufgabeForm(finde('hausaufgaben', k.dataset.h)); else hausaufgabenBlatt(); }
    else if (k.dataset.k) klausurBlatt(k.dataset.k);
    else klausurForm();
  });
};
