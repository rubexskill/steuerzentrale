// To-dos: Heute / Irgendwann, neue direkt in der Liste, antippen = abhaken, wischen = löschen, lange drücken = Menü
import { html, zeige, $, $$, ICON, vibriere } from '../hilfe.js';
import { hole, aendere, speichere } from '../speicher.js';
import { tag } from '../zeit.js';
import { aktionen } from '../akt.js';
import { blatt, formular } from '../blatt.js';
import { arten, loesche, zeile as eintrag } from '../eintraege.js';

export const dateien = ['todos'];
let reiter = 'heute';

export const wannTodo = t => (t.wann === 'irgendwann' ? 'irgendwann' : 'heute');
/** Offene zuerst nicht umsortieren – nur abgehakte von früheren Tagen verschwinden. */
export const sichtbar = (todos, wann, heute = tag()) =>
  todos.filter(t => wannTodo(t) === wann && (!t.erledigt || tag(new Date(t.erledigt)) === heute));

const zeile = t => html`<button class="todo ${t.erledigt ? 'fertig' : ''}" data-akt="todo" ${eintrag('todo', t.id)} aria-pressed="${t.erledigt ? 'true' : 'false'}"><span class="kreis">${ICON.haken}</span><span class="eine">${t.titel}</span></button>`;

/** Neue Zeile direkt in der Liste, wie in „Erinnerungen“: hineintippen, Enter sichert, gleich geht es mit der nächsten weiter. */
const neuZeile = (wann, klasse) => html`<form class="neuzeile ${klasse}" data-wann="${wann}"><span class="kreis">${ICON.plus}</span><input name="neu" placeholder="Neues To-do" aria-label="Neues To-do${wann === 'irgendwann' ? ' für irgendwann' : ''}" autocomplete="off" enterkeyhint="done"></form>`;
let frisch = null;      // zuletzt Geschriebenes bleibt sichtbar, auch wenn die Kachel voll ist
function sichere(f) {
  const i = f.elements.neu, titel = i.value.trim();
  i.value = '';
  if (titel) frisch = { id: null, zeit: Date.now() };
  if (titel) frisch.id = speichere('todos', 'todos', { titel, wann: f.dataset.wann, erledigt: null }).id;
  if (titel) { zeichne(); if (f.closest('.blatt')) f.scrollIntoView({ block: 'nearest' }); }
  return !!titel;
}
document.addEventListener('submit', e => { if (!e.target.matches('.neuzeile')) return; e.preventDefault(); if (!sichere(e.target)) e.target.elements.neu.blur(); });
document.addEventListener('focusout', e => { const f = e.target.closest?.('.neuzeile'); if (f) sichere(f); });
document.addEventListener('click', e => { const f = e.target.closest?.('.neuzeile'); if (f && e.target !== f.elements.neu) f.elements.neu.focus(); });

export function zeichne() {
  const { todos } = hole('todos'), kachel = $('#todos');
  // Die Eingabezeile bleibt immer dasselbe Element, sonst ginge beim Neuzeichnen die Tastatur zu.
  if (!$('.todoteil', kachel)) kachel.innerHTML = String(html`<div class="todoteil"></div>${neuZeile('heute', 'todoneu')}`);
  $('.todoneu', kachel).dataset.wann = reiter;
  const neu = frisch && Date.now() - frisch.zeit < 6e4 && frisch.id;
  // Passt nicht alles rein, bleiben die offenen sichtbar.
  const liste = sichtbar(todos, reiter), irgendwann = sichtbar(todos, 'irgendwann').filter(t => !t.erledigt).length;
  zeige($('.todoteil', kachel), html`<div class="kopfzeile"><button class="titel gross" data-akt="todoListe">To-dos</button>
    <div class="reiter"><button data-akt="todoReiter" data-r="heute" aria-pressed="${String(reiter === 'heute')}">Heute</button><button data-akt="todoReiter" data-r="irgendwann" aria-pressed="${String(reiter === 'irgendwann')}">Irgendwann${irgendwann ? ` · ${irgendwann}` : ''}</button></div></div>
    ${liste.length ? html`<div class="liste" data-passend>${liste.map(t => html`<div ${t.erledigt ? 'data-weg' : ''} ${t.id === neu ? 'data-bleibt' : ''}>${zeile(t)}</div>`)}</div>` : ''}`);
  zeigeTeile();
}

aktionen.todoReiter = el => { reiter = el.dataset.r; zeichne(); };
aktionen.todo = el => {
  const t = hole('todos').todos.find(x => x.id === el.dataset.id);
  if (!t) return;
  const an = !t.erledigt;
  aendere('todos', 'todos', t.id, { erledigt: an ? new Date().toISOString() : null });
  if (an) { vibriere(10); document.querySelectorAll(`[data-akt="todo"][data-id="${CSS.escape(t.id)}"]`).forEach(x => x.classList.add('plopp')); }
};
arten.todo = {
  datei: 'todos', feld: 'todos', name: 'To-do', titel: t => t.titel,
  bearbeite: t => formular({
    titel: 'To-do', entwurf: ['todo', t],
    felder: [{ name: 'titel', text: 'To-do' }, { name: 'wann', text: 'Wann?', art: 'wahl', optionen: [['heute', 'Heute'], ['irgendwann', 'Irgendwann']] }],
    werte: { ...t, wann: wannTodo(t) },
    speichern: w => (w.titel ? void speichere('todos', 'todos', { ...t, ...w }) : 'Das Feld ist leer.'),
    loeschen: () => loesche([['todo', t.id]]),
  }),
  mehr: t => { const ziel = wannTodo(t) === 'heute' ? 'irgendwann' : 'heute'; return [{ text: ziel === 'heute' ? 'Nach „Heute“' : 'Nach „Irgendwann“', tu: () => aendere('todos', 'todos', t.id, { wann: ziel }) }]; },
};

let offen = null;
function zeigeTeile() {
  if (!offen) return;
  for (const g of $$('[data-teil]', offen.el)) {
    const l = sichtbar(hole('todos').todos, g.dataset.teil);
    zeige(g, html`${l.map(t => html`<button class="gzl ${t.erledigt ? 'fertig' : ''}" data-akt="todo" ${eintrag('todo', t.id)}><span class="kreis">${ICON.haken}</span><span class="links">${t.titel}</span></button>`)}`);
  }
}
aktionen.todoListe = () => {
  offen = blatt({
    titel: 'To-dos', art: 'gross',
    inhalt: html`${[['heute', 'Heute'], ['irgendwann', 'Irgendwann']].map(([k, n]) => html`<h3>${n}</h3><div class="gruppe"><div data-teil="${k}"></div>${neuZeile(k, 'gzl')}</div>`)}
      <p class="hinweis">Nach links wischen löscht. Lange drücken: bearbeiten, verschieben, löschen.</p>`,
    beimZu: () => { offen = null; },
  });
  zeigeTeile();
};
