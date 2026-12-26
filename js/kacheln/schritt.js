// Nächster Schritt: aktueller oder nächster Block aus dem Tagesplan, mit Timer
import { html, zeige, $, vibriere, zahl } from '../hilfe.js';
import { hole, aendere, geraet } from '../speicher.js';
import { tag, plusTage, inMinuten, jetztMinuten, kurzZeit, dauerText } from '../zeit.js';
import { aktionen } from '../akt.js';
import { meldung } from '../blatt.js';
import { schrittInfo } from '../lernen.js';

export const dateien = ['plan', 'todos'];

/** Was ist dran? Begonnene Blöcke zuerst, dann der laufende, dann der nächste von heute. */
export function dran(bloecke, heute, min) {
  const offen = bloecke
    .filter(b => b.datum === heute && !b.erledigt && inMinuten(b.start) != null && inMinuten(b.ende) != null)
    .sort((a, b) => inMinuten(a.start) - inMinuten(b.start));
  return offen.find(b => b.begonnen) ?? offen.find(b => inMinuten(b.ende) > min) ?? null;
}

/** Aktueller Teilschritt eines Blocks. */
export function teil(block) {
  const alle = Array.isArray(block.schritte) ? block.schritte : [];
  const i = alle.findIndex(s => !s.erledigt);
  return i < 0 ? null : { ...alle[i], ...schrittInfo(alle[i]), nr: i + 1, von: alle.length };
}

// "Was Kleineres" gilt nur auf diesem Gerät und nur für heute
let klein = geraet.hole('klein');
const setzeKlein = k => { klein = k; geraet.setze('klein', k); zeichne(); };

export function kleinere(block, todos) {
  const ausPlan = [].concat(block?.kleiner ?? []).filter(Boolean).map((k, i) => ({ id: 'p' + i, titel: k.titel ?? String(k), minuten: k.minuten, aus: 'aus dem Plan' }));
  const ausTodos = todos.filter(t => t.wann !== 'irgendwann' && !t.erledigt).map(t => ({ id: t.id, todo: t.id, titel: t.titel, minuten: t.minuten, aus: 'aus deinen To-dos' }));
  return [...ausPlan, ...ausTodos];
}

function lage() {
  const heute = tag(), min = jetztMinuten(), { bloecke } = hole('plan'), { todos } = hole('todos');
  if (klein && (klein.tag !== heute || (klein.todo && !todos.some(t => t.id === klein.todo && !t.erledigt)))) { klein = null; geraet.setze('klein', null); }
  const block = dran(bloecke, heute, min);
  return { heute, min, block, todos, bloecke };
}

const uhrText = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600); return (h ? h + ':' : '') + String(Math.floor(s / 60) % 60).padStart(h ? 2 : 1, '0') + ':' + String(s % 60).padStart(2, '0'); };

export function zeichne() {
  const el = $('#schritt'), { min, block, bloecke, heute } = lage();
  let titel, unter, knoepfe, lauf = null, ueber = 'Nächster Schritt';

  if (klein) {
    ueber = 'Was Kleineres';
    titel = klein.titel;
    unter = [klein.minuten ? `ca. ${klein.minuten} Min` : 'nur ein paar Minuten', klein.aus].join(' · ');
    lauf = klein.begonnen && { seit: klein.begonnen, minuten: zahl(klein.minuten) };
    knoepfe = klein.begonnen
      ? html`<button class="knopf gruen" data-akt="kleinFertig">Fertig ✓</button><button class="knopf zweit" data-akt="kleinZu">Abbrechen</button>`
      : html`<button class="knopf" data-akt="kleinLos">Los geht’s</button><button class="knopf zweit" data-akt="kleiner">Noch was anderes</button><button class="knopf zweit" data-akt="kleinZu">Zurück</button>`;
  } else if (block) {
    const t = teil(block), start = inMinuten(block.start), ende = inMinuten(block.ende);
    titel = t?.titel || block.titel || 'Ohne Titel';
    const wann = start > min ? `um ${kurzZeit(block.start)}` + (start - min <= 60 ? ` · in ${dauerText(Math.ceil(start - min))}` : '')
      : ende > min ? `bis ${kurzZeit(block.ende)}` : `war bis ${kurzZeit(block.ende)}`;
    unter = t
      ? [t.von > 1 && `Schritt ${t.nr} von ${t.von}`, t.minuten && `ca. ${t.minuten} Min`, t.hinweis || block.notiz || (t.titel !== block.titel ? block.titel : wann)].filter(Boolean).join(' · ')
      : [wann, dauerText(ende - start), block.notiz].filter(Boolean).join(' · ');
    lauf = block.begonnen && { seit: block.begonnen, minuten: zahl(t?.minuten) ?? ende - start };
    knoepfe = html`${block.begonnen
      ? html`<button class="knopf gruen" data-akt="schrittFertig" data-id="${block.id}">Fertig ✓</button>`
      : html`<button class="knopf" data-akt="schrittLos" data-id="${block.id}">Los geht’s</button>`}
      <button class="knopf zweit" data-akt="kleiner">Was Kleineres</button>`;
  } else {
    const heuteWas = bloecke.some(b => b.datum === heute);
    const morgen = bloecke.filter(b => b.datum === plusTage(heute, 1)).sort((a, b) => (inMinuten(a.start) ?? 0) - (inMinuten(b.start) ?? 0))[0];
    titel = heuteWas ? 'Für heute alles geschafft' : 'Noch nichts geplant';
    unter = morgen ? `Morgen zuerst: ${kurzZeit(morgen.start)} ${morgen.titel}` : heuteWas ? 'Genieß den Rest vom Tag.' : 'Sag Claude „plan meinen Tag“ oder tipp unten in den Tagesplan.';
    knoepfe = html`<button class="knopf" data-akt="blockNeu">Block anlegen</button><button class="knopf zweit" data-akt="kleiner">Was Kleineres</button>`;
  }

  zeige(el, html`<p class="titel">${ueber}</p>
    <div><h2 class="eine">${titel}</h2><p class="unter eine">${unter}</p></div>
    <div class="reihe">${knoepfe}${lauf ? html`<span class="uhr" data-seit="${lauf.seit}" data-min="${lauf.minuten ?? ''}"></span>` : ''}</div>
    ${lauf ? html`<span class="lauf"></span>` : ''}`);
  tick();
}

function tick() {
  const u = $('#schritt .uhr');
  if (!u) return;
  const s = (Date.now() - Date.parse(u.dataset.seit)) / 1000, soll = Number(u.dataset.min) * 60;
  zeige(u, html`${uhrText(s)}${soll ? html`<small>von ${dauerText(soll / 60)}</small>` : ''}`);
  const l = $('#schritt .lauf');
  l.style.width = (soll ? Math.min(100, s / soll * 100) : 100) + '%';
  l.style.background = soll && s > soll ? 'var(--orange)' : '';
}
setInterval(() => { if (!document.hidden) tick(); }, 1000);

aktionen.schrittLos = el => { vibriere(10); aendere('plan', 'bloecke', el.dataset.id, { begonnen: new Date().toISOString() }); };
aktionen.schrittFertig = el => {
  const vorher = hole('plan').bloecke.find(b => b.id === el.dataset.id);
  if (!vorher) return;
  vibriere(15);
  const jetzt = new Date().toISOString(), t = teil(vorher);
  if (t) {
    const schritte = vorher.schritte.map((s, i) => (i === t.nr - 1 ? { ...s, erledigt: true } : s));
    const letzter = schritte.every(s => s.erledigt);
    // Der nächste Teilschritt startet wieder mit "Los geht's" und eigener Uhr.
    aendere('plan', 'bloecke', vorher.id, { schritte, begonnen: null, erledigt: letzter ? jetzt : null });
    meldung(letzter ? 'Stark, Block geschafft!' : 'Weiter mit dem nächsten Schritt', { text: 'Rückgängig', tu: () => aendere('plan', 'bloecke', vorher.id, vorher) });
  } else {
    aendere('plan', 'bloecke', vorher.id, { erledigt: jetzt, begonnen: null });
    meldung('Stark, erledigt!', { text: 'Rückgängig', tu: () => aendere('plan', 'bloecke', vorher.id, vorher) });
  }
};
aktionen.kleiner = () => {
  const { heute, block, todos } = lage(), liste = kleinere(block, todos);
  if (!liste.length) return meldung('Nichts Kleines da – leg ein To-do für heute an.');
  const i = klein ? liste.findIndex(k => k.id === klein.id) : -1;
  if (klein && liste.length === 1) return meldung('Das ist gerade das einzige Kleine.');
  setzeKlein({ ...liste[(i + 1) % liste.length], tag: heute });
};
aktionen.kleinLos = () => { vibriere(10); setzeKlein({ ...klein, begonnen: new Date().toISOString() }); };
aktionen.kleinZu = () => setzeKlein(null);
aktionen.kleinFertig = () => {
  const todo = klein.todo;
  vibriere(15);
  setzeKlein(null);
  if (todo) aendere('todos', 'todos', todo, { erledigt: new Date().toISOString() });
  meldung('Stark, erledigt!');
};
