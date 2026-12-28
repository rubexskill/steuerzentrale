// Ideen-Inbox: halten & reinsprechen oder antippen & schreiben. Claude holt die Einträge ab und plant sie ein.
import { html, zeige, $, ICON, vibriere, klemme } from '../hilfe.js';
import { hole, speichere, aendere, entferne, beiAenderung, geraet } from '../speicher.js';
import { aktionen, schluckeKlick } from '../akt.js';
import { blatt, formular, meldung, menue } from '../blatt.js';
import { arten, loesche, zeile, finde } from '../eintraege.js';
import { klausurBlatt } from '../klausur.js';
import { wannWar, tag, tageBis } from '../zeit.js';
import { istNeu, istFrage, durchgaenge, satz, ziele, zurueck } from '../aufraeumen.js';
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

const neueste = () => hole('inbox').eintraege.filter(istNeu).sort((a, b) => (b.erstellt ?? '').localeCompare(a.erstellt ?? ''));
const etikettKnopf = e => html`<button class="etikett ${klasse(e.art)}" data-akt="etikett" data-id="${e.id}" aria-label="Etikett ändern, jetzt ${ETIKETTEN[e.art] ?? 'IDEE'}">${ETIKETTEN[e.art] ?? 'IDEE'}</button>`;

export function zeichne() {
  const l = neueste(), fragen = l.filter(istFrage).length, frisch = ungesehen();
  zeige($('#inbox'), html`<div class="kopfzeile"><button class="titel gross" data-akt="inboxListe">Ideen-Inbox</button>${l.length ? html`<button class="neuzahl gross ${fragen ? 'frage' : ''}" data-akt="inboxListe">${fragen ? `${fragen} Frage${fragen > 1 ? 'n' : ''}` : `${l.length} neu`}</button>` : ''}</div>
    <button class="sprich" data-sprich aria-label="Gedanken reinsprechen"><span>${ICON.mikro}</span><span>${kannSprache() ? 'Halten & reinsprechen' : 'Antippen & diktieren'}<small>Plan ändern, Idee, To-do, Termin</small></span></button>
    ${frisch ? html`<button class="aufgeraeumt" data-akt="inboxListe"><b>Aufgeräumt</b><span class="eine">${satz(frisch.eintraege)}</span></button>` : ''}
    ${l.length ? html`<div class="liste" data-passend>${l.slice(0, 40).map(e => html`<div class="eintrag" ${zeile('inbox', e.id)}>${etikettKnopf(e)}<span class="eine" data-akt="inboxListe">${e.text}</span></div>`)}${l.length > 8 ? html`<button class="alle" data-akt="inboxListe">Alle ${l.length} ansehen</button>` : ''}</div>` : html`<p class="leer"><b>Kopf frei</b>Was dir einfällt, sprichst du hier rein.</p>`}`);
  alle?.liste();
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
  mehr: e => (e.status === 'einsortiert' ? [{ text: 'Rückgängig', tu: () => nimmZurueck(e) }] : istNeu(e) && e.art !== 'lernplan' ? [
    ...(istFrage(e) ? [{ text: 'Antworten', tu: () => antworte(e) }] : []), ...(e.bleibt ? [{ text: 'Doch einsortieren lassen', tu: () => aendere('inbox', 'eintraege', e.id, { bleibt: false }) }] : []),
    { text: 'Direkt zu den To-dos (heute)', tu: () => { speichere('todos', 'todos', { titel: e.text, wann: 'heute', erledigt: null }); aendere('inbox', 'eintraege', e.id, { status: 'erledigt' }); meldung('Steht jetzt bei den To-dos'); } }] : []),
};

// ── Schnell-Eingabe zum Tippen/Diktieren ─────────────────
let offen = null;
/** Textfeld, das Getipptes nie verliert. Gibt { zu } zurück, für beimZu des Fensters. */
function schreibfeld(b, text = '', danach = () => {}) {
  const el = b.el, feld = () => $('textarea', el), oben = () => [...document.querySelectorAll('.schleier:not(.geht)')].at(-1)?.contains(el);
  // Geht dabei ein anderes Fenster auf (Hausaufgaben, Plan), bekommt es den Platz
  const ab = () => { const t = text; text = ''; feld().value = ''; verwirf(); merke(t); if (oben()) feld().focus(); else feld().blur(); danach(feld()); };
  el.addEventListener('input', e => { if (e.target.name === 'text') { text = e.target.value; sichere('inbox', { text }); danach(e.target); } });
  el.addEventListener('submit', e => { e.preventDefault(); if (text.trim()) ab(); else feld().focus(); });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.name === 'text') { e.preventDefault(); if (text.trim()) ab(); } });
  return { zu: () => { const t = text; text = ''; merke(t); } };
}
function eingabe(hinweis, text = '') {
  if (offen) return;
  let s;
  offen = blatt({
    titel: 'Raus aus dem Kopf',
    inhalt: html`${hinweis ? html`<p class="hinweis">${hinweis}</p>` : ''}
      <form style="display:flex;flex-direction:column;gap:12px"><textarea class="eingabe" name="text" rows="3" placeholder="Idee, To-do, Termin, Plan …" enterkeyhint="done">${text}</textarea>
      <div class="knoepfe" style="margin:0">${kannSprache() ? html`<button type="button" class="knopf zweit" data-sprich>Halten &amp; sprechen</button>` : ''}<button class="knopf blau">Merken</button></div></form>`,
    beimZu: () => { offen = null; s.zu(); },
  });
  s = schreibfeld(offen, text);
  if (!text) $('textarea', offen.el).focus(); // direkt im Antippen, sonst öffnet iOS keine Tastatur
}
oeffner.inbox = d => eingabe('', d.text);

// ── Alle ansehen: großes Fenster zum Lesen, die Tastatur kommt erst beim Tippen ins Feld ──
let alle = null, mehrAlt = false;
const reihe = e => html`<div class="gzl" ${zeile('inbox', e.id)}>${etikettKnopf(e)}<button class="links text" data-akt="inboxEintrag" data-id="${e.id}">${e.text}${e.bleibt ? html`<small>bleibt hier</small>` : ''}</button><small>${wannWar(e.erstellt)}</small></div>`;
const frageReihe = e => html`<div class="gzl frage" ${zeile('inbox', e.id)}><div class="links text">${e.text}<b>${e.frage}</b><div class="antworten">${(e.vorschlaege ?? []).slice(0, 4).map(v => html`<button data-akt="inboxAntwort" data-id="${e.id}" data-antwort="${v}">${v}</button>`)}<button data-akt="inboxAntwort" data-id="${e.id}">${e.vorschlaege?.length ? 'Anders …' : 'Antworten'}</button></div></div></div>`;
const fertigReihe = e => html`<div class="gzl" ${zeile('inbox', e.id)}><button class="links text" data-akt="inboxSchritt" data-id="${e.id}">${e.text}<small class="wohin">${e.ergebnis || 'einsortiert'}</small></button><button class="zurueckknopf" data-akt="inboxZurueck" data-id="${e.id}" aria-label="Rückgängig: ${e.text}">${ICON.zurueck}</button></div>`;
/** Wann räumt der Helfer auf? Nachts, oder zur nächsten vollen Stunde, wenn Ruben nicht warten will. */
const wannDran = l => (l.some(e => e.eilig || e.antwort) ? 'wird in der nächsten Stunde einsortiert' : 'wird heute Nacht einsortiert');

function zeigeAlle() {
  const E = hole('inbox').eintraege, l = neueste(), fragen = l.filter(istFrage), wartet = l.filter(e => !istFrage(e)), dran = wartet.filter(e => !e.bleibt && e.art !== 'lernplan');
  const D = durchgaenge(E), neu = D.slice(0, mehrAlt ? 30 : 2), alt = E.filter(e => !istNeu(e) && !e.aufgeraeumt).sort((a, b) => (b.geaendert ?? '').localeCompare(a.geaendert ?? '')).slice(0, mehrAlt ? 60 : 5);
  zeige($('[data-liste]', alle.el), html`
    ${fragen.length ? html`<h3>Claude fragt nach</h3><div class="gruppe">${fragen.map(frageReihe)}</div>` : ''}
    ${wartet.length ? html`<h3>${dran.length ? `Neu · ${wannDran(dran)}` : 'Neu'}</h3><div class="gruppe">${wartet.map(reihe)}</div>` : ''}
    ${dran.length && !dran.every(e => e.eilig) ? html`<button class="leise blau" data-akt="inboxEilig">Nicht bis heute Nacht warten</button>` : ''}
    ${!l.length ? html`<p class="hinweis">Nichts offen. Was dir einfällt, räumt Claude nachts von selbst auf.</p>` : ''}
    ${neu.map(d => html`<h3>Aufgeräumt · ${wannWar(d.id)}</h3><div class="gruppe">${d.eintraege.map(fertigReihe)}</div>`)}
    ${alt.length ? html`<h3>Früher eingeplant</h3><div class="gruppe">${alt.map(e => html`<div class="gzl" ${zeile('inbox', e.id)}><span class="links text">${e.text}<small>${e.ergebnis || 'erledigt'}</small></span></div>`)}</div>` : ''}
    ${!mehrAlt && (D.length > 2 || E.filter(e => !istNeu(e) && !e.aufgeraeumt).length > 5) ? html`<button class="leise" data-akt="inboxMehr">Ältere zeigen</button>` : ''}`);
}
aktionen.inboxListe = () => {
  if (alle) return;
  mehrAlt = false;
  let s;
  alle = blatt({
    titel: 'Ideen-Inbox', art: 'gross',
    inhalt: html`<form class="schnell"><textarea class="eingabe" name="text" rows="1" placeholder="Idee, To-do, Termin …" enterkeyhint="done" aria-label="Neuer Eintrag"></textarea><button class="ab" aria-label="Merken">${ICON.hoch}</button></form><div data-liste></div>`,
    beimZu: () => { alle = null; s.zu(); },
  });
  alle.liste = zeigeAlle;
  s = schreibfeld(alle, '', f => { f.rows = 1; f.rows = klemme(Math.round((f.scrollHeight - 26) / 23), 1, 4); });   // wächst mit dem Text
  zeigeAlle();
  const d = durchgaenge(hole('inbox').eintraege)[0];
  if (d && ungesehen()) { geraet.setze('aufgeraeumtGesehen', d.id); setTimeout(zeichne, 400); }
};
const holeE = el => finde('inbox', el.dataset.id);
aktionen.inboxEintrag = el => { const e = holeE(el); if (e) arten.inbox.bearbeite(e); };
aktionen.inboxMehr = () => { mehrAlt = true; zeigeAlle(); };
aktionen.inboxEilig = () => { for (const e of neueste()) if (!e.bleibt && !istFrage(e) && !e.eilig) aendere('inbox', 'eintraege', e.id, { eilig: true }); meldung('Wird in der nächsten Stunde einsortiert'); };
function antworte(e) {
  formular({ titel: 'Antwort', felder: [{ name: 'antwort', text: 'Antwort' }], oben: html`<p class="hinweis">${e.text}<br><b>${e.frage}</b></p>`,
    speichern: w => (w.antwort ? void gibAntwort(e.id, w.antwort) : 'Das Feld ist leer.') });
}
function gibAntwort(id, antwort) { aendere('inbox', 'eintraege', id, { antwort }); meldung('Wird in der nächsten Stunde einsortiert', { text: 'Rückgängig', tu: () => aendere('inbox', 'eintraege', id, { antwort: '' }) }); }
aktionen.inboxAntwort = el => { const e = holeE(el); if (e) { if (el.dataset.antwort) gibAntwort(e.id, el.dataset.antwort); else antworte(e); } };
function nimmZurueck(e) { zurueck(e); vibriere(12); meldung('Liegt wieder in der Inbox'); }
aktionen.inboxZurueck = el => { const e = holeE(el); if (e) nimmZurueck(e); };
const ART = { todos: 'todo', termine: 'termin', hausaufgaben: 'aufgabe', bloecke: 'block' };
/** Schritt angetippt: das Angelegte öffnen oder zurücknehmen */
aktionen.inboxSchritt = el => {
  const e = holeE(el), r = el.getBoundingClientRect();
  if (!e) return;
  menue(r.left + 16, r.bottom - 6, e.ergebnis || 'einsortiert', [...ziele(e).filter(z => ART[z.liste] in arten).map(z => ({ text: 'Öffnen', tu: () => arten[ART[z.liste]].bearbeite(z.eintrag) })), { text: 'Rückgängig', tu: () => nimmZurueck(e) }]);
};

/** Der letzte Durchgang, solange Ruben ihn auf diesem Gerät noch nicht angesehen hat (höchstens 3 Tage) */
function ungesehen() {
  const d = durchgaenge(hole('inbox').eintraege)[0];
  return d && d.id > (geraet.hole('aufgeraeumtGesehen') ?? '') && Math.abs(tageBis(tag(new Date(d.id)))) <= 3 ? d : null;
}
beiAenderung((n, quelle) => {
  const d = n === 'inbox' && quelle === 'sync' && ungesehen();
  if (!d || geraet.hole('aufgeraeumtGemeldet') === d.id) return;
  geraet.setze('aufgeraeumtGemeldet', d.id);
  meldung(`Inbox aufgeräumt: ${satz(d.eintraege)}`, { text: 'Ansehen', tu: () => aktionen.inboxListe() }, 9000);
});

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
