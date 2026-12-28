// Ideen-Inbox: halten & reinsprechen oder antippen & schreiben. Claude holt die Einträge ab und plant sie ein.
import { html, zeige, $, ICON, vibriere } from '../hilfe.js';
import { hole, speichere, aendere, entferne } from '../speicher.js';
import { aktionen, schluckeKlick } from '../akt.js';
import { blatt, formular, meldung } from '../blatt.js';
import { arten, loesche, zeile } from '../eintraege.js';
import { klausurBlatt } from '../klausur.js';
import { wannWar } from '../zeit.js';
import { kannSprache, hoereZu } from '../sprache.js';
import { istHausaufgabe } from '../hausaufgabentext.js';
import { hausaufgabenBlatt, faecher } from '../hausaufgaben.js';
import { planAnsage } from '../planwunsch.js';
import { oeffner, sichere, verwirf } from '../entwurf.js';

export const dateien = ['inbox'];
// „lernplan“ entsteht nur über den Knopf in der Klausur-Ansicht, dort steht auch die Klausur dabei.
export const ETIKETTEN = { idee: 'IDEE', termin: 'TERMIN', todo: 'TO-DO', lernplan: 'LERNPLAN', hausaufgabe: 'HAUSAUFGABE' };
const WAHL = ['idee', 'termin', 'todo', 'hausaufgabe'], klasse = e => 'e-' + (e in ETIKETTEN ? e : 'idee');

const TAGNAMEN = '(?:mo|di|mi|do|fr|sa|so)(?:ntag|enstag|ttwoch|nnerstag|eitag|mstag|nntag)';
const UHRZEIT = /\b\d{1,2}(?::\d{2}|\.\d{2})?\s*uhr\b|\b\d{1,2}:\d{2}\b|\bum (?:\d{1,2}|halb \S+|viertel (?:vor|nach) \S+|eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf)\b/i;
const WOCHENTAG = new RegExp(`\\b${TAGNAMEN}(?:s|abend|morgen|mittag|nachmittag|vormittag)?\\b|\\b(?:übermorgen|morgen (?:früh|abend|mittag|nachmittag|vormittag)|heute (?:abend|nachmittag))\\b|\\b\\d{1,2}\\.\\s?(?:\\d{1,2}\\.|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)`, 'i');
const TODO = /\b(?:muss|müssen|noch|nicht vergessen|denk dran|besorgen|kaufen|einkaufen|packen|abgeben|erledigen|anrufen|ausdrucken)\b/i;
const BIS_TAG = new RegExp(`\\bbis (?:spätestens |zum |nächsten )*(?:${TAGNAMEN}|morgen|übermorgen)\\b`, 'i');

/** Hausaufgaben zuerst (Fach mit Frist); Uhrzeit oder Wochentag → Termin; „muss“/„noch“ → To-do (auch „bis Freitag noch …“); sonst Idee. */
export function etikett(text, eigene = []) {
  if (istHausaufgabe(text, undefined, eigene)) return 'hausaufgabe';
  if (UHRZEIT.test(text)) return 'termin';
  if (TODO.test(text) && BIS_TAG.test(text)) return 'todo';
  if (WOCHENTAG.test(text)) return 'termin';
  return TODO.test(text) ? 'todo' : 'idee';
}

const istNeu = e => !e.status || e.status === 'neu';
const neueste = () => hole('inbox').eintraege.filter(istNeu).sort((a, b) => (b.erstellt ?? '').localeCompare(a.erstellt ?? ''));
const etikettKnopf = e => html`<button class="etikett ${klasse(e.art)}" data-akt="etikett" data-id="${e.id}" aria-label="Etikett ändern, jetzt ${ETIKETTEN[e.art] ?? 'IDEE'}">${ETIKETTEN[e.art] ?? 'IDEE'}</button>`;

export function zeichne() {
  const l = neueste();
  zeige($('#inbox'), html`<div class="kopfzeile"><button class="titel gross" data-akt="inboxListe">Ideen-Inbox</button>${l.length ? html`<button class="neuzahl gross" data-akt="inboxListe">${l.length} neu</button>` : ''}</div>
    <button class="sprich" data-sprich aria-label="Gedanken reinsprechen"><span>${ICON.mikro}</span><span>${kannSprache() ? 'Halten & reinsprechen' : 'Antippen & diktieren'}<small>Plan ändern, Idee, To-do, Termin</small></span></button>
    ${l.length ? html`<div class="liste" data-passend>${l.slice(0, 40).map(e => html`<div class="eintrag" ${zeile('inbox', e.id)}>${etikettKnopf(e)}<span class="eine" data-akt="inboxListe">${e.text}</span></div>`)}${l.length > 8 ? html`<button class="alle" data-akt="inboxListe">Alle ${l.length} ansehen</button>` : ''}</div>` : html`<p class="leer"><b>Kopf frei</b>Was dir einfällt, sprichst du hier rein.</p>`}`);
  offen?.liste();
}

/** Gesprochenes und Getipptes einordnen: Geht es um den Tagesplan, gibt es eine Vorschau, sonst kommt es in die Inbox. */
export function merke(text) {
  text = text.trim();
  if (text && !planAnsage(text, inDieInbox)) inDieInbox(text);
}
function inDieInbox(text) {
  const e = speichere('inbox', 'eintraege', { text, art: etikett(text, faecher()), status: 'neu', erstellt: new Date().toISOString() });
  vibriere(12);
  if (e.art === 'hausaufgabe') return hausaufgabenBlatt({ text, inbox: e.id });   // liegt schon sicher in der Inbox, hier nur kurz bestätigen
  meldung(`${ETIKETTEN[e.art]} gemerkt`, { text: 'Rückgängig', tu: () => entferne('inbox', 'eintraege', e.id) });
}

aktionen.etikett = el => {
  const e = hole('inbox').eintraege.find(x => x.id === el.dataset.id);
  if (e?.art === 'lernplan') return klausurBlatt(e.klausur);
  if (e?.art === 'hausaufgabe') return hausaufgabenBlatt({ text: e.text, inbox: e.id });
  if (e) aendere('inbox', 'eintraege', e.id, { art: WAHL[(WAHL.indexOf(e.art) + 1) % WAHL.length] });
};
arten.inbox = {
  datei: 'inbox', feld: 'eintraege', name: 'Inbox', titel: e => e.text,
  bearbeite: e => (e.art === 'lernplan' ? klausurBlatt(e.klausur) : e.art === 'hausaufgabe' && istNeu(e) ? hausaufgabenBlatt({ text: e.text, inbox: e.id }) : formular({
    titel: 'Eintrag', entwurf: ['inbox', e],
    felder: [{ name: 'text', text: 'Text', art: 'lang' }, { name: 'art', text: 'Etikett', art: 'wahl', optionen: [['idee', 'Idee'], ['termin', 'Termin'], ['todo', 'To-do'], ['hausaufgabe', 'Hausaufgabe']] }],
    werte: { ...e, art: WAHL.includes(e.art) ? e.art : 'idee' },
    speichern: w => (w.text ? void speichere('inbox', 'eintraege', { ...e, ...w }) : 'Das Feld ist leer.'),
    loeschen: () => loesche([['inbox', e.id]]),
  })),
  mehr: e => (istNeu(e) && e.art !== 'lernplan' ? [{ text: 'Direkt zu den To-dos (heute)', tu: () => { speichere('todos', 'todos', { titel: e.text, wann: 'heute', erledigt: null }); aendere('inbox', 'eintraege', e.id, { status: 'erledigt' }); meldung('Steht jetzt bei den To-dos'); } }] : []),
};

// ── Schnell-Eingabe zum Tippen/Diktieren ─────────────────
let offen = null;
function eingabe(hinweis, text = '') {
  if (offen) return;
  // Das Textfeld bleibt immer dasselbe, nur die Liste darunter wird neu gezeichnet. Sonst ginge die Tastatur zu und wieder auf.
  const liste = () => {
      const l = neueste(), alt = hole('inbox').eintraege.filter(e => !istNeu(e)).sort((a, b) => (b.geaendert ?? '').localeCompare(a.geaendert ?? '')).slice(0, 5);
      zeige($('[data-liste]', offen.el), html`${l.length ? html`<h3>Wartet auf Claude</h3><div class="gruppe">${l.map(e => html`<div class="gzl" ${zeile('inbox', e.id)}>${etikettKnopf(e)}<span class="links text">${e.text}</span><small>${wannWar(e.erstellt)}</small></div>`)}</div>` : ''}
        ${alt.length ? html`<h3>Eingeplant</h3><div class="gruppe">${alt.map(e => html`<div class="gzl" ${zeile('inbox', e.id)}><span class="links text">${e.text}<small>${e.ergebnis || 'erledigt'}</small></span></div>`)}</div>` : ''}`);
  };
  offen = blatt({
    titel: 'Raus aus dem Kopf',
    inhalt: html`${hinweis ? html`<p class="hinweis">${hinweis}</p>` : ''}
      <form style="display:flex;flex-direction:column;gap:12px"><textarea class="eingabe" name="text" rows="3" placeholder="Idee, To-do, Termin, Plan …" enterkeyhint="done">${text}</textarea>
      <div class="knoepfe" style="margin:0">${kannSprache() ? html`<button type="button" class="knopf zweit" data-sprich>Halten &amp; sprechen</button>` : ''}<button class="knopf blau">Merken</button></div></form><div data-liste></div>`,
    beimZu: () => { offen = null; const t = text; text = ''; merke(t); },   // Getipptes geht nie verloren
  });
  offen.liste = liste;
  liste();
  const el = offen.el, feld = () => $('textarea', el), oben = () => [...document.querySelectorAll('.schleier:not(.geht)')].at(-1)?.contains(el);
  // Geht dabei ein anderes Fenster auf (Hausaufgaben, Plan), bekommt es den Platz
  const ab = () => { const t = text; text = ''; feld().value = ''; verwirf(); merke(t); if (oben()) feld().focus(); else feld().blur(); };
  el.addEventListener('input', e => { if (e.target.name === 'text') { text = e.target.value; sichere('inbox', { text }); } });
  el.addEventListener('submit', e => { e.preventDefault(); if (text.trim()) ab(); else feld().focus(); });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.name === 'text') { e.preventDefault(); if (text.trim()) ab(); } });
  if (!text) feld().focus(); // direkt im Antippen, sonst öffnet iOS keine Tastatur
}
aktionen.inboxListe = () => eingabe();
oeffner.inbox = d => eingabe('', d.text);

// ── Halten & reinsprechen (Kachel, Mikro-Knopf oben, Knopf im Fenster) ──
let auf = null;
const DIKTAT = 'Tipp auf das Mikro unten auf der Tastatur und sprich einfach los.';

function aufnahme() {
  const box = Object.assign(document.createElement('div'), { className: 'aufnahme' });
  box.innerHTML = String(html`<div class="welle">${ICON.mikro}</div><b>Ich höre zu …</b><p>Loslassen = gemerkt</p>`);
  document.body.append(box);
  vibriere(15);
  const stopp = hoereZu({
    zwischen: t => { $('p', box).textContent = t; },
    fertig: ({ text, fehler }) => {
      const a = auf;
      auf = null;
      box.remove();
      if (a?.verworfen) return;
      if (text) { const d = [...document.querySelectorAll('[data-diktat]')].at(-1); return d ? d.dispatchEvent(new CustomEvent('diktat', { detail: text })) : merke(text); }
      if (fehler) { eingabe(fehler === 'not-allowed' || fehler === 'service-not-allowed' ? 'Das Mikrofon ist hier nicht freigegeben. ' + DIKTAT : 'Die Spracherkennung geht hier gerade nicht. ' + DIKTAT); return; }
      meldung('Nichts verstanden – nochmal halten und sprechen.');
    },
  });
  return { stopp: () => { $('b', box).textContent = 'Moment …'; stopp(); }, verwerfe() { this.verworfen = true; box.remove(); stopp(); } };
}

let druck = null;
document.addEventListener('pointerdown', e => {
  const k = e.target.closest?.('[data-sprich],#mikro');
  if (!k || !e.isPrimary || e.button || auf) return;
  druck = { pid: e.pointerId };
  if (kannSprache()) druck.uhr = setTimeout(() => { schluckeKlick(); auf = aufnahme(); }, 220);
});
const los = (e, abbruch) => {
  if (!druck || e.pointerId !== druck.pid) return;
  clearTimeout(druck.uhr);
  druck = null;
  if (!auf) return;
  schluckeKlick();
  if (abbruch) auf.verwerfe(); else auf.stopp();
};
document.addEventListener('pointerup', e => los(e, false));
document.addEventListener('pointercancel', e => los(e, true));
// Über dem Knopf darf man die Seite rollen, aber nicht mehr, sobald aufgenommen wird
document.addEventListener('touchmove', e => { if (auf && druck && e.cancelable) e.preventDefault(); }, { passive: false });
// Kurz angetippt → schreiben
document.addEventListener('click', e => {
  const k = e.target.closest('[data-sprich],#mikro');
  if (!k) return;
  if (offen || k.closest('.blatt')) meldung('Gedrückt halten und sprechen'); else eingabe(kannSprache() ? '' : DIKTAT);
});
