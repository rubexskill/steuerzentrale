// Nächster Schritt: Was läuft gerade laut Plan (mit Restzeit), sonst was als Nächstes kommt. Nichts zu starten.
// Hat ein Block oder eine Routine Schritte mit Minuten, zählt der Schritt: „Handgriff Eins, noch 2 Min“, darunter der nächste mit Uhrzeit.
import { html, zeige, $, vibriere, klemme } from '../hilfe.js';
import { hole, speichere, aendere, geraet } from '../speicher.js';
import { tag, plusTage, inMinuten, alsZeit, jetztMinuten, kurzZeit, dauerText } from '../zeit.js';
import { aktionen } from '../akt.js';
import { meldung } from '../blatt.js';
import { schrittInfo } from '../lernen.js';
import { festeZeiten } from '../ablaeufe.js';
import { zeiten, dran, vomBlock, beginn } from '../routinen.js';
import { blockBlatt, festBlatt, terminBlatt, hakeSchritt, zeitenVon } from '../info.js';
import { arten } from '../eintraege.js';
import { laeuft } from '../geste.js';

export const dateien = ['plan', 'todos', 'termine', 'einstellungen'];

/**
 * Was läuft gerade, was kommt danach? Blöcke gehen vor, dann Termine, dann die Tagesvorlage.
 * Einträge: { titel, a, e, block?, fest?, termin?, Z? }. Zählt allein nach der Uhr, niemand muss etwas starten.
 * plan(x) liefert die Zeiten der Schritte. Wer vor der Zeit abhakt, fängt damit an.
 */
export function jetztUndDann({ bloecke, termine = [], vorlage = [] }, heute, min, plan = () => null) {
  const mit = x => { const Z = plan(x); return Z?.schritte.length ? { ...x, Z, a: beginn(Z, x.a) } : x; };
  const B = bloecke.filter(b => b.datum === heute).map(b => ({ titel: b.titel || 'Ohne Titel', a: inMinuten(b.start), e: inMinuten(b.ende), block: b, fertig: !!b.erledigt })).filter(x => x.a != null && x.e != null).map(mit);
  const T = termine.filter(t => t.datum === heute && inMinuten(t.zeit) != null).map(t => ({ titel: t.titel, a: inMinuten(t.zeit), e: inMinuten(t.ende), termin: t.id })).filter(x => !B.some(b => b.a === x.a));
  const V = vorlage.filter(x => x.titel && !B.some(b => b.a < x.e && b.e > x.a)).map(x => mit({ ...x, fest: x }));   // vom eigenen Plan verdeckt
  const alle = [...B.filter(x => !x.fertig), ...T, ...V], laeuft = l => l.filter(x => x.e != null && x.a <= min && x.e > min).sort((x, y) => y.a - x.a)[0];
  const jetzt = laeuft(B.filter(x => !x.fertig)) ?? laeuft(T) ?? laeuft(V) ?? null;
  return { jetzt, dann: alle.filter(x => x.a > min).sort((x, y) => x.a - y.a)[0] ?? null };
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
  const vorlage = festeZeiten(heute, { einstellungen: hole('einstellungen'), tage: hole('plan').tage, termine: hole('termine').termine, bloecke }), L = jetztUndDann({ bloecke, termine: hole('termine').termine, vorlage }, heute, min, x => (x.block ? zeiten(vomBlock(x.block, schrittInfo), x.a, x.e) : zeitenVon(heute, x)));
  return { heute, min, ...L, block: (L.jetzt ?? L.dann)?.block, todos, bloecke, vorlage };
}
const um = m => kurzZeit(alsZeit(m));
/** Restzeit zum schnellen Lesen. Angefangene Minuten zählen mit. */
const rest = min => (min < 1 ? 'gleich' : dauerText(Math.ceil(min)));

export function zeichne() {
  const el = $('#schritt'), { min, jetzt, dann, bloecke, heute, vorlage } = lage();
  let titel, unter, knoepfe = '', ueber = 'Nächster Schritt', gross = '', anteil = null;
  const kleineres = html`<button class="knopf zweit" data-akt="kleiner">Was Kleineres</button>`;

  if (klein) {
    ueber = 'Was Kleineres';
    titel = klein.titel;
    unter = [klein.minuten ? `ca. ${klein.minuten} Min` : 'nur ein paar Minuten', klein.aus].join(' · ');
    knoepfe = html`<button class="knopf gruen" data-akt="kleinFertig">Fertig ✓</button><button class="knopf zweit" data-akt="kleiner">Was anderes</button><button class="knopf zweit" data-akt="kleinZu">Zurück</button>`;
  } else if (jetzt || dann) {
    // s = der Schritt nach der Uhr. t = sonst der erste offene (Schritte ohne Minuten, übrig gebliebene), nur bei eigenen Blöcken
    const x = jetzt ?? dann, D = x.Z && dran(x.Z, min), s = jetzt && D?.genau ? D.jetzt : null, t = s ?? (x.block && !x.block.erledigt ? D?.erster : jetzt ? null : D?.erster), viele = x.Z?.schritte.length;
    titel = t?.titel || x.titel;
    const mitte = t ? [viele > 1 && `Schritt ${t.nr} von ${viele}`] : [x.block?.notiz];
    if (s) {
      ueber = 'Läuft gerade';
      gross = html`<small>noch</small> ${rest(s.e - min)}`;
      anteil = klemme((min - s.a) / (s.e - s.a), 0, 1);
      unter = [D.dann ? `danach ${um(D.dann.a)} ${D.dann.titel}` : dann ? `danach ${um(dann.a)} ${dann.titel}` : `bis ${um(s.e)}`, ...mitte];
      knoepfe = html`<button class="knopf zweit" data-akt="schrittFertig" ${x.block ? html`data-id="${x.block.id}"` : ''} data-nr="${s.nr}">Fertig ✓</button>${kleineres}`;
    } else if (jetzt) {
      ueber = 'Läuft gerade';
      gross = html`<small>noch</small> ${rest(x.e - min)}`;
      anteil = klemme((Math.floor(min) - x.a) / (x.e - x.a), 0, 1);
      unter = [`bis ${um(x.e)}`, ...mitte, dann && `danach ${dann.titel}`];
      knoepfe = html`${x.block ? html`<button class="knopf zweit" data-akt="schrittFertig" data-id="${x.block.id}" ${t ? html`data-nr="${t.nr}"` : ''}>Fertig ✓</button>` : ''}${kleineres}`;
    } else {
      gross = x.a - min < 1 ? 'gleich' : html`<small>in</small> ${rest(x.a - min)}`;
      unter = [x.e ? `${um(x.a)}–${um(x.e)}` : `um ${um(x.a)}`, ...mitte];
      knoepfe = kleineres;
    }
    unter = unter.filter(Boolean).join(' · ');
    if (t && t.titel !== x.titel) ueber = html`${ueber} · ${x.titel}`;
  } else {
    const heuteWas = bloecke.some(b => b.datum === heute) || vorlage.length;
    const morgen = bloecke.filter(b => b.datum === plusTage(heute, 1)).sort((a, b) => (inMinuten(a.start) ?? 0) - (inMinuten(b.start) ?? 0))[0];
    titel = heuteWas ? 'Für heute alles geschafft' : 'Noch nichts geplant';
    unter = morgen ? `Morgen zuerst: ${kurzZeit(morgen.start)} ${morgen.titel}` : heuteWas ? 'Genieß den Rest vom Tag.' : 'Sag Claude „plan meinen Tag“ oder tipp unten in den Tagesplan.';
    knoepfe = html`${heuteWas ? '' : html`<button class="knopf" data-akt="blockNeu">Block anlegen</button>`}${kleineres}`;
  }

  zeige(el, html`<p class="titel eine">${ueber}</p>
    <div class="tipp" data-akt="schrittInfo" role="button" tabindex="0"><h2 class="eine">${titel}</h2><p class="unter eine">${unter}</p></div>
    <div class="reihe">${knoepfe}<span class="uhr" ${gross ? '' : 'hidden'}></span></div><span class="lauf" ${anteil == null ? 'hidden' : ''}><i></i></span>`);
  // Restzeit und Balken laufen mit, ohne dass die Kachel neu gebaut wird
  zeige($('.uhr', el), gross);
  if (anteil != null) $('.lauf i', el).style.transform = `scaleX(${anteil.toFixed(4)})`;
}
setInterval(() => { if (!document.hidden && !laeuft()) zeichne(); }, 1000);

/** Antippen: zeigt, was da läuft. Ohne Eintrag geht der Kalender auf, bei „Was Kleineres“ das To-do. */
aktionen.schrittInfo = () => {
  const { heute, jetzt, dann, todos } = lage(), x = jetzt ?? dann, t = klein?.todo && todos.find(t => t.id === klein.todo);
  if (klein) return t ? arten.todo.bearbeite(t) : aktionen.kleiner();
  if (x?.block) return blockBlatt(x.block.id);
  if (x?.termin) return terminBlatt(x.termin);
  if (x?.fest) return festBlatt(heute, x.fest);
  aktionen.woche();
};
/** Schritt einer Routine: Der Haken gilt auch für alles davor. */
function routineFertig(nr) {
  const { heute, jetzt } = lage(), vorher = hole('plan').tage.find(d => d.id === heute);
  if (!jetzt?.fest) return;
  vibriere(15);
  hakeSchritt(heute, jetzt.fest, nr - 1, true);
  meldung(nr < jetzt.Z.schritte.length ? 'Weiter mit dem nächsten Schritt' : `Stark, ${jetzt.titel} geschafft!`, { text: 'Rückgängig', tu: () => { const T = hole('plan').tage.find(d => d.id === heute); if (T) speichere('plan', 'tage', { ...T, haken: vorher?.haken ?? {} }); } });
}
aktionen.schrittFertig = el => {
  if (!el.dataset.id) return routineFertig(Number(el.dataset.nr));
  const vorher = hole('plan').bloecke.find(b => b.id === el.dataset.id);
  if (!vorher) return;
  vibriere(15);
  const jetzt = new Date().toISOString(), nr = Number(el.dataset.nr), t = nr ? { nr } : teil(vorher);
  const schritte = t && vorher.schritte.map((s, i) => (i === t.nr - 1 ? { ...s, erledigt: true, um: jetzt } : s)), letzter = !t || schritte.every(s => s.erledigt);
  aendere('plan', 'bloecke', vorher.id, { ...(t && { schritte }), erledigt: letzter ? jetzt : null, begonnen: null });
  meldung(!letzter ? 'Weiter mit dem nächsten Schritt' : t ? 'Stark, Block geschafft!' : 'Stark, erledigt!', { text: 'Rückgängig', tu: () => aendere('plan', 'bloecke', vorher.id, vorher) });
};
aktionen.kleiner = () => {
  const { heute, block, todos } = lage(), liste = kleinere(block, todos);
  if (!liste.length) return meldung('Nichts Kleines da – leg ein To-do für heute an.');
  const i = klein ? liste.findIndex(k => k.id === klein.id) : -1;
  if (klein && liste.length === 1) return meldung('Das ist gerade das einzige Kleine.');
  setzeKlein({ ...liste[(i + 1) % liste.length], tag: heute });
};
aktionen.kleinZu = () => setzeKlein(null);
aktionen.kleinFertig = () => {
  const todo = klein.todo;
  vibriere(15);
  setzeKlein(null);
  if (todo) aendere('todos', 'todos', todo, { erledigt: new Date().toISOString() });
  meldung('Stark, erledigt!');
};
