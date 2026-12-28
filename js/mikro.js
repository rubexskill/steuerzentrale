// Sprechen: ein Tipp auf das Mikro hört zu, noch ein Tipp ist fertig. Gedrückt halten geht auch, wo das Gerät es zulässt.
// iOS startet die Spracherkennung nur aus einem echten Tippen. Das Halten allein zählt dort nicht, das Loslassen schon. Kommt beim Halten
// also ein „nicht erlaubt“, ist das noch keine Ablehnung: Dann geht es beim Loslassen los.
// Jeder Zustand hat ein Zeitlimit und einen Ausweg. In einem Fenster mit [data-diktat] zeigt der Knopf selbst, was läuft, sonst eine Karte.
import { html, zeige, $, ICON, vibriere } from './hilfe.js';
import { geraet } from './speicher.js';
import { schluckeKlick } from './akt.js';
import { blatt, meldung } from './blatt.js';
import { kannSprache, hoereZu, frageMikrofon, merkeOhneSprache } from './sprache.js';
import { bereit, beiStand, stand as hoerstand } from '../hoeren/hoeren.js';
import { notiere } from './protokoll.js';

let auf = null, merke = () => {}, schreibe = () => {};
/** merke(text): Gesagtes ohne offenes Fenster. schreibe(hinweis): Fenster mit Tastatur */
export const richteEin = o => { ({ merke, schreibe } = o); };
export const DIKTAT = 'Tipp unten auf das Mikrofon der Tastatur und sprich.';

const TEXTE = {
  startet: ['Mikro startet …', 'Fragt dein Gerät nach dem Mikrofon? Tipp auf „Erlauben“.'],
  fragt: ['Mikrofon erlauben', 'Tipp in der Frage auf „Erlauben“.'],
  hoert: ['Ich höre zu …', ''],
  wartet: ['Loslassen, dann sprechen', ''],
  tippen: ['Antippen und sprechen', ''],
  moment: ['Moment …', 'Gleich steht es da.'],
};
const FEHLER = {
  'audio-capture': 'Das Mikrofon ist gerade belegt, zum Beispiel durch einen Anruf.', network: 'Die Spracherkennung braucht Internet.', 'language-not-supported': 'Deutsch ist für die Spracherkennung nicht geladen.',
  zeit: 'Das Mikrofon hat nicht reagiert.', keins: 'Dein Gerät meldet kein Mikrofon.',
};
const ZEIT = { startet: 20e3, wartet: 30e3, tippen: 30e3, moment: 3500, fragt: 25e3 };

// ── Anzeige ──────────────────────────────────────────────
function male(a) {
  const [titel, hilfe] = TEXTE[a.art] ?? [a.titel, a.hilfe], fehler = a.art === 'fehler';
  if (a.knopf) {
    a.knopf.classList.toggle('hoert', a.art === 'hoert'); a.knopf.dataset.zustand = a.art;
    zeige(a.knopf, html`${ICON.mikro}<span>${fehler ? 'Nochmal versuchen' : a.art === 'hoert' ? (a.frei ? 'Ich höre zu … tippen = fertig' : 'Ich höre zu … loslassen = fertig') : titel}</span>`);
    if (a.zeile) { a.zeile.hidden = !fehler && !(hilfe && a.art !== 'hoert'); zeige(a.zeile, fehler ? html`<span>${a.titel}. ${a.hilfe}</span>${a.gesperrt ? html` <button type="button" class="ptext" data-mikro="anleitung">So geht es</button>` : ''}` : html`<span>${hilfe}</span>`); }
    return;
  }
  a.schleier.className = `aufnahmeschleier ${a.frei || fehler || a.art === 'tippen' ? 'frei' : ''} ${fehler ? 'stark' : ''}`;
  zeige($('.aufnahme', a.schleier), html`<button type="button" class="welle ${a.art === 'hoert' ? '' : 'still'}" data-mikro="${fehler ? 'nochmal' : 'fertig'}" aria-label="${fehler ? 'Nochmal versuchen' : 'Fertig'}">${ICON.mikro}</button><b role="status">${titel}</b>
    <p>${a.text || hilfe || (a.art === 'hoert' ? (a.frei ? 'Tippen = fertig' : 'Loslassen = gemerkt') : '')}</p>
    ${fehler ? html`<div class="knoepfe"><button type="button" class="knopf blau" data-mikro="${a.neuladen ? 'neuladen' : 'nochmal'}">${a.neuladen ? 'App neu starten' : a.gesperrt ? 'Nochmal fragen' : 'Nochmal versuchen'}</button>${a.gesperrt ? html`<button type="button" class="knopf zweit" data-mikro="anleitung">So geht es</button>` : ''}</div>` : ''}
    <div class="mikrofuss"><button type="button" data-mikro="schreiben">Lieber schreiben</button><button type="button" data-mikro="abbrechen">Abbrechen</button></div>`);
}
function setze(a, art, mehr = {}) {
  if (auf !== a) return;
  Object.assign(a, { art }, mehr);
  clearTimeout(a.uhr);
  if (ZEIT[art]) a.uhr = setTimeout(() => (art === 'moment' ? liefere(a, { text: a.text }) : art === 'startet' ? (a.lauf?.weg(), patzer(a, 'zeit')) : art === 'fragt' ? patzer(a, 'zeit') : schliesse(a)), art === 'moment' && a.lauf?.geraet ? 27e3 : ZEIT[art]);
  male(a);
}
/** Beim Zuhören: Stille beendet von selbst, damit das Mikro nie offen bleibt */
function stille(a) { clearTimeout(a.uhr); a.uhr = setTimeout(() => fertig(a), a.lauf?.geraet ? 95e3 : !a.frei ? 60e3 : a.text ? 4000 : 12e3); }

function schliesse(a) {
  if (auf !== a) return;
  clearTimeout(a.uhr); clearInterval(a.wache); a.lauf?.weg(); auf = null;
  a.schleier?.remove();
  if (a.knopf) { a.knopf.classList.remove('hoert'); delete a.knopf.dataset.zustand; zeige(a.knopf, a.vorher); a.zeile?.remove(); if (a.feld && a.basis != null) a.feld.value = a.basis; }
}

// ── Ablauf ───────────────────────────────────────────────
function beginne({ knopf = null, frei }) {
  if (auf) return;
  const fenster = knopf?.closest('.blatt');
  if (!fenster?.querySelector('[data-diktat]')) knopf = null;
  const a = auf = { frei, text: '', knopf };
  if (knopf) {
    a.vorher = html`${ICON.mikro}<span>Antippen &amp; sprechen</span>`; a.feld = $('textarea', fenster); a.basis = a.feld?.value; a.feld?.blur();
    a.zeile = Object.assign(document.createElement('p'), { className: 'hinweis mikrozeile', hidden: true }); knopf.after(a.zeile);
    a.wache = setInterval(() => { if (!knopf.isConnected || knopf.closest('.geht')) schliesse(a); }, 250);
  } else {
    a.schleier = Object.assign(document.createElement('div'), { innerHTML: '<div class="aufnahme" role="dialog" aria-label="Sprechen"></div>' }); document.body.append(a.schleier);
  }
  vibriere(15);
  // Letztes Mal abgelehnt? Dann zuerst neu fragen, noch im selben Tippen
  if (frei && geraet.hole('mikroNein')) frage(a); else starte(a);
}
function starte(a) {
  if (auf !== a) return;
  a.lauf?.weg();
  const getippt = navigator.userActivation?.isActive ?? a.frei;
  setze(a, 'startet', { text: '', gesperrt: false, neuladen: false });
  a.lauf = hoereZu({
    los: () => { if (auf !== a || a.art !== 'startet') return; geraet.hole('mikroNein') && geraet.setze('mikroNein', false); setze(a, 'hoert'); stille(a); },
    zwischen: t => { if (auf !== a) return; a.text = t; if (a.feld) a.feld.value = a.basis && 'anhaengen' in a.feld.dataset ? `${a.basis}, ${t}` : t; if (a.art === 'startet') a.art = 'hoert'; if (a.art === 'hoert') { stille(a); male(a); } },
    selbst: a.frei,
    laut: p => { if (auf === a) (a.knopf ?? a.schleier).style.setProperty('--laut', p.toFixed(2)); },
    still: () => { if (auf === a && a.art === 'hoert') setze(a, 'moment'); },
    fertig: ({ text, fehler, text2 }) => {
      if (auf !== a) return;
      if (text2) notiere(`Sprechen: ${text2}`);
      if (text) return liefere(a, { text });
      if (fehler === 'not-allowed' && !getippt) return a.frei ? setze(a, 'tippen') : setze(a, 'wartet');
      if (fehler) return patzer(a, fehler);
      schliesse(a); meldung('Nichts verstanden.', { text: 'Nochmal', tu: () => beginne({ knopf: a.knopf?.isConnected ? a.knopf : null, frei: true }) });
    },
  });
}
function fertig(a) { if (auf === a && (a.art === 'hoert' || a.art === 'startet')) { setze(a, 'moment'); a.lauf.stopp(); } }
function liefere(a, { text }) {
  if (auf !== a) return;
  const ziel = a.knopf && [...document.querySelectorAll('[data-diktat]')].at(-1);
  schliesse(a);
  if (!text) return;
  if (ziel) ziel.dispatchEvent(new CustomEvent('diktat', { detail: text, bubbles: true })); else merke(text);
}
/** Fehler verständlich zeigen, immer mit Ausweg */
function patzer(a, fehler) {
  if (auf !== a) return;
  notiere(`Mikro: ${fehler}${a.mikroOk ? ', Mikrofon erlaubt' : ''}`);
  if (fehler === 'not-allowed' || fehler === 'nein' || fehler === 'gesperrt') {
    geraet.setze('mikroNein', true);
    return a.mikroOk ? setze(a, 'fehler', { titel: 'Spracherkennung ist abgelehnt', hilfe: 'Das Mikrofon ist erlaubt. iOS merkt sich das Nein bis zum Neustart der App.', gesperrt: true, neuladen: true })
      : setze(a, 'fehler', { titel: 'Mikrofon ist nicht erlaubt', hilfe: fehler === 'gesperrt' ? 'Dein Gerät fragt nicht mehr nach. Du kannst es selbst freischalten.' : a.knopf ? 'Versuch es nochmal und tipp auf „Erlauben“.' : 'Tipp auf „Nochmal fragen“ und dann auf „Erlauben“.', gesperrt: true });
  }
  // Geht hier nicht (vom System gesperrt, oder das Modell auf dem Gerät klappt nicht): gleich zum Diktieren mit der Tastatur
  if (fehler === 'service-not-allowed' || fehler === 'geraet' || fehler === 'fehlt') {
    if (fehler === 'service-not-allowed') merkeOhneSprache();
    const { knopf, feld } = a, fenster = knopf?.closest('.blatt');
    schliesse(a);
    if (!knopf) return schreibe();
    knopf.replaceWith(zuDom(DIKTATHILFE())); fenster?.querySelectorAll('[data-sprich]').forEach(k => k.remove()); feld?.focus();
    return;
  }
  setze(a, 'fehler', { titel: fehler === 'zeit' ? 'Keine Antwort' : 'Das hat nicht geklappt', hilfe: FEHLER[fehler] ?? 'Die Spracherkennung geht gerade nicht.', gesperrt: false });
}
async function frage(a) {
  setze(a, 'fragt', { text: '' });
  const w = await frageMikrofon();
  if (auf !== a || a.art !== 'fragt') return;
  if (w === 'ja') { geraet.setze('mikroNein', false); a.mikroOk = true; return starte(a); }
  if (w === 'unbekannt') return starte(a);
  patzer(a, w);
}
function nochmal(a) { a.frei = true; if (a.gesperrt) frage(a); else starte(a); }

// ── Anleitung ────────────────────────────────────────────
/** Schritt für Schritt, für iPhone und iPad. */
export function anleitung() {
  blatt({
    titel: 'Mikrofon freischalten', art: 'gross',
    inhalt: html`<p class="hinweis">Probier es der Reihe nach. Nach jedem Schritt das Mikro antippen.</p>
      <h3>1. App neu starten</h3><div class="gruppe"><div class="gzl"><span class="links text">Danach fragt iOS meistens wieder. Tipp dann auf „Erlauben“, beim Mikrofon und bei der Spracherkennung.</span></div><button type="button" class="gzl tat" data-mikro="neuladen">App neu starten</button></div>
      <h3>2. Mikrofon erlauben</h3><div class="gruppe"><div class="gzl"><span class="links text">Einstellungen → Apps → Safari → Mikrofon → „Fragen“ oder „Erlauben“</span></div></div>
      <p class="hinweis">Sprechen geht auch ohne das alles: ins Textfeld tippen und das Mikro auf der Tastatur nehmen.</p>`,
  });
}

// ── Bedienung ────────────────────────────────────────────
let druck = null;
const KNOPF = '[data-sprich],#mikro';
document.addEventListener('pointerdown', e => {
  const k = e.target.closest?.(KNOPF);
  if (!k || !e.isPrimary || e.button || auf || !kannSprache()) return;
  druck = { pid: e.pointerId, uhr: setTimeout(() => { druck.lang = true; schluckeKlick(); beginne({ knopf: k, frei: false }); }, 280) };
});
const los = (e, abbruch) => {
  if (!druck || e.pointerId !== druck.pid) return;
  const { lang, uhr } = druck; clearTimeout(uhr); druck = null;
  if (!lang) return;
  schluckeKlick();
  const a = auf;
  if (!a || a.frei) return;
  a.lauf?.wach?.();
  // Unterbrochen (Frage von iOS, Kontrollzentrum) oder losgelassen, bevor es losging: freihändig weiter, nichts geht verloren
  if (a.art === 'wartet') { a.frei = true; return starte(a); }
  if (abbruch || a.art === 'startet') { a.frei = true; if (a.art === 'hoert') stille(a); return male(a); }
  fertig(a);
};
document.addEventListener('pointerup', e => los(e, false));
document.addEventListener('pointercancel', e => los(e, true));
// Über dem Knopf darf man die Seite rollen, aber nicht mehr, sobald aufgenommen wird
document.addEventListener('touchmove', e => { if (auf && druck?.lang && e.cancelable) e.preventDefault(); }, { passive: false });
// App im Hintergrund: iOS nimmt das Mikro weg und friert die Uhr ein. Gesagtes gleich abliefern.
document.addEventListener('visibilitychange', () => { if (document.hidden && auf) { const a = auf; if (a.text) liefere(a, a); else if (a.art === 'hoert' || a.art === 'moment') schliesse(a); } });

const TATEN = { fertig, nochmal, abbrechen: schliesse, schreiben: a => { schliesse(a); schreibe(); }, anleitung: a => { schliesse(a); anleitung(); }, neuladen: () => location.reload() };
document.addEventListener('click', e => {
  const t = e.target.closest?.('[data-mikro]'), a = auf;
  if (t) { e.preventDefault(); if (t.dataset.mikro === 'neuladen') return location.reload(); if (a) (t.dataset.mikro === 'fertig' && a.art === 'tippen' ? starte : TATEN[t.dataset.mikro])(a); return; }
  if (a?.schleier && e.target === a.schleier) return a.art === 'tippen' ? starte(a) : a.art === 'fehler' ? schliesse(a) : fertig(a);
  const k = e.target.closest?.(KNOPF);
  if (!k) return;
  if (!kannSprache()) return schreibe();
  if (!a) return beginne({ knopf: k, frei: true });
  if (a.art === 'fehler') nochmal(a); else if (a.art === 'tippen') starte(a); else fertig(a);
});
/** Fenster, das gleich zuhören soll: direkt aus dem Tippen aufrufen */
export const hoerGleich = el => { const k = $('[data-sprich]', el); if (k && kannSprache()) { beginne({ knopf: k, frei: true }); return true; } return false; };
const ladeText = () => { const s = hoerstand(); return s.art === 'laedt' ? `Sprechen ohne Tastatur lädt noch: ${Math.round(s.anteil * 100)} %` : ''; };
const DIKTATHILFE = () => html`<p class="diktat">${ICON.mikro}<span>${DIKTAT}<small data-hoerlade>${ladeText()}</small></span></p>`;
// Ist die Erkennung auf dem Gerät fertig geladen, wird aus dem Hinweis sofort der Knopf
beiStand(() => { if (bereit()) document.querySelectorAll('p.diktat').forEach(p => p.replaceWith(zuDom(SPRICHKNOPF()))); else document.querySelectorAll('[data-hoerlade]').forEach(e => { e.textContent = ladeText(); }); });
const zuDom = h => Object.assign(document.createElement('div'), { innerHTML: String(h) }).firstElementChild;
/** Zum Sprechen in einem Fenster: Knopf, oder der Hinweis auf das Mikro der Tastatur */
export const SPRICHKNOPF = () => (kannSprache() ? html`<button type="button" class="knopf zweit sprechknopf" data-sprich>${ICON.mikro}<span>Antippen &amp; sprechen</span></button>` : DIKTATHILFE());
