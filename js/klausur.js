// Klausur-Ansicht mit Lernstand, Themen, Material und Lernblöcken – und die Ansicht eines einzelnen Lernblocks.
import { html, ICON, PFEIL, zahl, vibriere, $ } from './hilfe.js';
import { hole, speichere, aendere, entferne } from './speicher.js';
import { tag, tageBis, istTag, datumVon, kurzZeit, kurzesDatum, dauerText, TAGE, MONATE } from './zeit.js';
import { blatt, formular, meldung } from './blatt.js';
import { loesche, zeile } from './eintraege.js';
import { ARTEN, lernstand, themen, material, materialText, materialAus, schrittInfo, schritteVon, schrittUm, blockUm, verpasst, laenge } from './lernen.js';
import { blockForm } from './kacheln/plan.js';
import { lage, poolListe, einfuegeBlatt, verteilBlatt, aufgabeForm } from './pool.js';

const klausur = id => hole('schule').klausuren.find(k => k.id === id);
const block = id => hole('plan').bloecke.find(b => b.id === id);
/** Offene Anfrage an Claude für diese Klausur */
const anfrage = id => hole('inbox').eintraege.find(e => e.art === 'lernplan' && e.klausur === id && (!e.status || e.status === 'neu'));
const inTagen = n => (n < 0 ? 'vorbei' : n === 0 ? 'heute' : n === 1 ? 'morgen' : `in ${n} Tagen`);

function kopf(k, L) {
  const d = istTag(k.datum) && datumVon(k.datum);
  return html`<div class="kstand"><div><b>${L.prozent} %</b><span>Lernstand</span></div><div><b>${d ? inTagen(tageBis(k.datum)) : 'offen'}</b><span>${[ARTEN[k.art] ?? 'Klausur', d && `${TAGE[d.getDay()]}, ${d.getDate()}. ${MONATE[d.getMonth()]}`, k.zeit && `${kurzZeit(k.zeit)} Uhr`].filter(Boolean).join(' · ')}</span></div></div>
    <div class="fortschritt" role="progressbar" aria-valuenow="${L.prozent}" aria-valuemin="0" aria-valuemax="100" aria-label="Lernstand"><i style="width:${L.prozent}%"></i></div>`;
}

export function klausurBlatt(id) {
  if (!klausur(id)) return;
  const b = blatt({
    titel: klausur(id).fach || 'Klausur', dateien: ['schule', 'plan', 'inbox', 'lernpool', 'termine', 'einstellungen'],
    kopf: html`<button data-bearbeiten>Bearbeiten</button>`,
    inhalt: () => {
      const k = klausur(id);
      if (!k) return html`<p class="hinweis">Die Klausur gibt es nicht mehr.</p>`;
      const P = hole('plan').bloecke, G = lage(id), L = lernstand(k, P, G.minuten), stoss = new Set(G.stoss.map(x => x.id)), T = themen(k, P), M = material(k), wartet = anfrage(id);
      return html`${kopf(k, L)}
        <h3>Lernblöcke${L.gesamt ? ` · ${L.fertig} von ${L.gesamt} erledigt · ${dauerText(L.minuten)}` : ''}</h3>
        ${L.gesamt ? html`<div class="gruppe">${L.bloecke.map(x => {
          const spaet = verpasst(x), l = schritteVon(x), n = l.filter(s => s.erledigt).length, d = datumVon(x.datum);
          return html`<div class="gzl lblock ${x.erledigt ? 'fertig' : ''}" ${zeile('block', x.id)}><button class="hakfeld" data-um="${x.id}" aria-pressed="${x.erledigt ? 'true' : 'false'}" aria-label="${x.titel} abhaken"><span class="kreis">${ICON.haken}</span></button>
            <button class="links" data-lblock="${x.id}"><span class="eine">${x.titel}</span><small>${TAGE[d.getDay()]}, ${kurzesDatum(x.datum)} · ${kurzZeit(x.start)}–${kurzZeit(x.ende)}${!x.erledigt && n ? ` · ${n}/${l.length}` : ''}${stoss.has(x.id) ? html` · <em>überlappt</em>` : spaet ? html` · <em>verpasst</em>` : ''}</small></button>${PFEIL}</div>`;
        })}</div>` : ''}
        ${G.stoss.length ? html`<button class="knopf blau" data-neu style="flex:none">Neu verteilen (${G.stoss.length} überlappt)</button>` : ''}
        ${G.aufgaben.length ? html`<h3>Im Lern-Pool · ${dauerText(G.minuten)}</h3>${poolListe(G, false)}
          <button class="knopf ${G.stoss.length ? 'zweit' : 'blau'}" data-verteilen style="flex:none">${L.gesamt ? 'Rest verteilen' : 'Lernplan erstellen'}</button>` : ''}
        <button class="knopf ${L.gesamt || G.aufgaben.length || wartet ? 'zweit' : 'blau'}" data-einfuegen style="flex:none">Lernblöcke einfügen</button>
        ${G.aufgaben.length ? '' : wartet ? html`<div class="anfrage"><b>Lernplan ist angefragt</b><p>Sag Claude: „Hol meine Inbox ab und erstell den Lernplan für ${k.fach}.“ Danach stehen die Blöcke hier und im Tagesplan.</p><button data-zurueck>Zurücknehmen</button></div>`
          : html`<button class="leise" data-anfragen>${L.gesamt ? 'Von Claude anpassen lassen …' : 'Lernplan von Claude erstellen lassen …'}</button>`}
        <h3>Themen</h3>
        ${T.length ? html`<div class="gruppe">${T.map(t => html`<div class="gzl thema ${t.gesamt && t.fertig === t.gesamt ? 'fertig' : ''}"><span class="links text">${t.titel}</span>${t.gesamt ? html`<small>${t.fertig === t.gesamt ? 'geschafft' : `${t.fertig} von ${t.gesamt}`}</small>` : ''}</div>`)}</div>`
          : html`<button class="gruppe gzl" data-bearbeiten><span class="links">Themen fehlen noch<small>Antippen und eintragen, sonst kann Claude nur grob planen.</small></span>${PFEIL}</button>`}
        ${M.length ? html`<h3>Material</h3><div class="gruppe">${M.map(m => (m.link ? html`<a class="gzl" href="${m.link}" target="_blank" rel="noopener"><span class="links eine">${m.titel}</span>${PFEIL}</a>` : html`<div class="gzl"><span class="links text">${m.titel}</span></div>`))}</div>` : ''}
        ${k.notiz ? html`<h3>Notiz</h3><p class="hinweis" style="white-space:pre-line">${k.notiz}</p>` : ''}`;
    },
  });
  b.el.addEventListener('click', e => {
    const k = klausur(id), z = e.target.closest('[data-um],[data-lblock],[data-bearbeiten],[data-anfragen],[data-zurueck],[data-neu],[data-verteilen],[data-einfuegen],[data-pool]');
    if (!k || !z) return;
    const d = z.dataset;
    if (d.um) return umschalten(d.um);
    if (d.lblock) return lernBlatt(d.lblock, true);
    if ('bearbeiten' in d) return klausurForm(k);
    if (d.pool) return aufgabeForm(hole('lernpool').aufgaben.find(a => a.id === d.pool));
    if ('neu' in d) return verteilBlatt({ stoss: true });
    if ('verteilen' in d) return verteilBlatt({ klausur: id });
    if ('einfuegen' in d) return einfuegeBlatt(id);
    if ('zurueck' in d) { const a = anfrage(id); if (a) entferne('inbox', 'eintraege', a.id); return; }
    frageLernplan(k, () => {
      vibriere(12);
      speichere('inbox', 'eintraege', { text: `Lernplan ${k.fach}, ${ARTEN[k.art] ?? 'Klausur'} am ${kurzesDatum(k.datum)}`, art: 'lernplan', klausur: k.id, status: 'neu', erstellt: new Date().toISOString() });
      meldung(themen(k, []).length ? 'Liegt in der Inbox für Claude' : 'Liegt in der Inbox. Trag am besten noch die Themen ein.');
    });
  });
}
/** Damit nichts aus Versehen losgeht: erst fragen, dann in die Inbox legen. */
function frageLernplan(k, tu) {
  const plan = hole('plan').bloecke.some(b => b.klausur === k.id);
  const b = blatt({ titel: plan ? 'Lernplan anpassen?' : 'Lernplan erstellen?', abbruch: true,
    inhalt: () => html`<p class="hinweis">${plan ? 'Claude soll den Lernplan anpassen?' : 'Claude soll den Lernplan erstellen?'} Der Auftrag kommt in die Ideen-Inbox: ${k.fach}, ${kurzesDatum(k.datum)}.</p>
      <div class="knoepfe"><button class="knopf blau voll" data-ja>Ja, an Claude geben</button></div>` });
  b.el.addEventListener('click', e => { if (e.target.closest('[data-ja]')) { b.zu(); tu(); } });
}

function umschalten(id) {
  const x = block(id);
  if (!x) return;
  if (!x.erledigt) vibriere(12);
  aendere('plan', 'bloecke', id, blockUm(x));
}

/** Ein Lernblock: Schritte abhaken. ausKlausur = die Klausur ist schon darunter offen. */
export function lernBlatt(id, ausKlausur = false) {
  const x = block(id);
  if (!x) return;
  const b = blatt({
    titel: x.titel, dateien: ['plan', 'schule'],
    inhalt: () => {
      const x = block(id);
      if (!x) return html`<p class="hinweis">Den Lernblock gibt es nicht mehr.</p>`;
      const k = klausur(x.klausur), d = datumVon(x.datum), l = schritteVon(x);
      return html`<p class="hinweis">${[k && `${k.fach} ${inTagen(tageBis(k.datum))}`, `${TAGE[d.getDay()]}, ${kurzesDatum(x.datum)}`, `${kurzZeit(x.start)}–${kurzZeit(x.ende)}`, dauerText(laenge(x))].filter(Boolean).join(' · ')}</p>
        ${l.length ? html`<div class="gruppe">${l.map((s, i) => { const f = schrittInfo(s), an = s.erledigt || x.erledigt; return html`<button class="gzl ${an ? 'fertig' : ''}" data-schritt="${i}" aria-pressed="${an ? 'true' : 'false'}"><span class="kreis">${ICON.haken}</span><span class="links text">${f.titel}<small>${[f.hinweis, f.minuten && `${f.minuten} Min`].filter(Boolean).join(' · ')}</small></span></button>`; })}</div>` : ''}
        ${x.notiz ? html`<p class="hinweis" style="white-space:pre-line">${x.notiz}</p>` : ''}
        ${x.fest && !x.erledigt ? html`<p class="hinweis">Du hast diesen Block selbst gelegt. Beim Neuverteilen bleibt er hier.</p>` : ''}
        <div class="knoepfe"><button class="knopf ${x.erledigt ? 'zweit' : 'gruen'}" data-fertig>${x.erledigt ? 'Wieder offen' : 'Erledigt ✓'}</button><button class="knopf zweit" data-form>Bearbeiten</button>${k && !ausKlausur ? html`<button class="knopf zweit" data-klausur>Zur Klausur</button>` : ''}</div>`;
    },
  });
  b.el.addEventListener('click', e => {
    const x = block(id), z = e.target.closest('[data-schritt],[data-fertig],[data-form],[data-klausur]');
    if (!x || !z) return;
    if (z.dataset.schritt) { vibriere(8); return void aendere('plan', 'bloecke', id, schrittUm(x, Number(z.dataset.schritt))); }
    if ('fertig' in z.dataset) { umschalten(id); if (!x.erledigt) { b.zu(); meldung('Stark, Lernblock geschafft!', { text: 'Rückgängig', tu: () => aendere('plan', 'bloecke', id, x) }); } return; }
    b.zu();
    if ('form' in z.dataset) blockForm(x); else klausurBlatt(x.klausur);
  });
}
/** Antippen eines Blocks im Tagesplan oder in der Woche */
export const oeffneBlock = b => (b.art === 'lernen' ? lernBlatt(b.id) : blockForm(b));

export function klausurForm(k = {}) {
  const neu = !k.id;
  formular({
    titel: neu ? 'Neue Klausur' : k.fach || 'Klausur', entwurf: ['klausur', k],
    felder: [{ name: 'fach', text: 'Fach' }, { name: 'art', text: 'Art', art: 'wahl', optionen: Object.entries(ARTEN) },
      [{ name: 'datum', text: 'Wann?', art: 'date' }, { name: 'zeit', text: 'Uhrzeit', art: 'time' }],
      { name: 'themen', text: 'Themen (eins pro Zeile)', art: 'lang', zeilen: 4 },
      { name: 'material', text: 'Material (eins pro Zeile, Link ans Ende)', art: 'lang', zeilen: 2, platz: 'Lernzettel https://…' },
      { name: 'lernstand', text: 'Kann ich schon vor dem Lernplan (in %)', zahl: true, platz: '0' },
      { name: 'notiz', text: 'Notiz', art: 'lang', zeilen: 2 }],
    werte: { ...k, art: k.art in ARTEN ? k.art : 'klausur', themen: themen(k, []).map(t => t.titel).join('\n'), material: materialText(k) },
    speichern(w) {
      if (!w.fach || !istTag(w.datum)) return 'Fach und Datum fehlen noch.';
      const stand = zahl(w.lernstand);
      if (w.lernstand && (stand == null || stand < 0 || stand > 100)) return 'Der Lernstand geht von 0 bis 100.';
      speichere('schule', 'klausuren', { ...k, ...w, themen: w.themen.split('\n').map(t => t.trim()).filter(Boolean), material: materialAus(w.material), lernstand: stand ?? 0 });
    },
    loeschen: neu ? null : () => loesche([['klausur', k.id]]),
  });
}
/** Wieder hergestellte Klausur hat eine neue Kennung: Lernblöcke und Anfrage zeigen danach auf sie. */
export function haengeUm(alt, neu) {
  for (const b of hole('plan').bloecke) if (b.klausur === alt) aendere('plan', 'bloecke', b.id, { klausur: neu });
  for (const a of hole('lernpool').aufgaben) if (a.klausur === alt) aendere('lernpool', 'aufgaben', a.id, { klausur: neu });
  for (const e of hole('inbox').eintraege) if (e.klausur === alt) aendere('inbox', 'eintraege', e.id, { klausur: neu });
}
