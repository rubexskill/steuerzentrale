// To-dos: Heute / Irgendwann, antippen = abhaken, wischen = löschen, lange drücken = Menü
import { html, zeige, $, ICON, vibriere } from '../hilfe.js';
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

export function zeichne() {
  const { todos } = hole('todos');
  // Passt nicht alles rein, bleiben die offenen sichtbar.
  const liste = sichtbar(todos, reiter), irgendwann = sichtbar(todos, 'irgendwann').filter(t => !t.erledigt).length;
  zeige($('#todos'), html`<div class="kopfzeile"><button class="titel gross" data-akt="todoListe">To-dos</button>
    <div class="reiter"><button data-akt="todoReiter" data-r="heute" aria-pressed="${String(reiter === 'heute')}">Heute</button><button data-akt="todoReiter" data-r="irgendwann" aria-pressed="${String(reiter === 'irgendwann')}">Irgendwann${irgendwann ? ` · ${irgendwann}` : ''}</button></div></div>
    ${liste.length ? html`<div class="liste" data-passend>${liste.map(t => html`<div ${t.erledigt ? 'data-weg' : ''}>${zeile(t)}</div>`)}</div>`
    : html`<button class="leer" data-akt="todoListe" style="text-align:left"><b>${reiter === 'heute' ? 'Nichts offen' : 'Nichts gemerkt'}</b>Antippen, um etwas aufzuschreiben.</button>`}`);
  offen?.sanft();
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
    titel: 'To-do',
    felder: [{ name: 'titel', text: 'Was?' }, { name: 'wann', text: 'Wann?', art: 'wahl', optionen: [['heute', 'Heute'], ['irgendwann', 'Irgendwann']] }],
    werte: { ...t, wann: wannTodo(t) },
    speichern: w => (w.titel ? void speichere('todos', 'todos', { ...t, ...w }) : 'Das Feld ist leer.'),
    loeschen: () => loesche([['todo', t.id]]),
  }),
  mehr: t => { const ziel = wannTodo(t) === 'heute' ? 'irgendwann' : 'heute'; return [{ text: ziel === 'heute' ? 'Nach „Heute“' : 'Nach „Irgendwann“', tu: () => aendere('todos', 'todos', t.id, { wann: ziel }) }]; },
};

let offen = null;
aktionen.todoListe = () => {
  const teil = wann => {
    const l = sichtbar(hole('todos').todos, wann);
    return html`<h3>${wann === 'heute' ? 'Heute' : 'Irgendwann'}</h3>${l.length ? html`<div class="gruppe">${l.map(t => html`<button class="gzl ${t.erledigt ? 'fertig' : ''}" data-akt="todo" ${eintrag('todo', t.id)}><span class="kreis">${ICON.haken}</span><span class="links eine">${t.titel}</span></button>`)}</div>` : html`<p class="hinweis">Nichts offen.</p>`}`;
  };
  let text = '', ziel = reiter;
  offen = blatt({
    titel: 'To-dos',
    inhalt: () => html`<form class="anlegen"><input class="eingabe" name="titel" placeholder="Neues To-do" autocomplete="off" enterkeyhint="done" value="${text}"><button class="rund" aria-label="Hinzufügen">${ICON.plus}</button></form>
      <div class="auswahl">${[['heute', 'Für heute'], ['irgendwann', 'Irgendwann']].map(([k, n]) => html`<button type="button" data-ziel="${k}" aria-pressed="${String(ziel === k)}">${n}</button>`)}</div>
      ${teil('heute')}${teil('irgendwann')}<p class="hinweis">Nach links wischen löscht. Lange drücken: bearbeiten, verschieben, löschen.</p>`,
    beimZu: () => { offen = null; },
  });
  const el = offen.el;
  el.addEventListener('input', e => { if (e.target.name === 'titel') text = e.target.value; });
  el.addEventListener('click', e => { const z = e.target.closest('[data-ziel]'); if (z) { ziel = z.dataset.ziel; offen.neu(); $('input', el).focus(); } });
  el.addEventListener('submit', e => {
    e.preventDefault();
    const titel = text.trim();
    if (!titel) return;
    text = $('input', el).value = '';
    speichere('todos', 'todos', { titel, wann: ziel, erledigt: null });
    $('input', el).focus();
  });
};
