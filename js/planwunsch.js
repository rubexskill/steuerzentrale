// Tagesplan per Sprache ändern: Vorschau, Übernehmen, Rückgängig. Verstehen: planbefehl.js, Rechnen: planer.js.
// Was die Regeln nicht verstehen, wird ein Plan-Wunsch (plan-wuensche.json). Den setzt ein geplanter Claude-Auftrag um.
import { html, zeige, $, ICON, vibriere, schmal } from './hilfe.js';
import { hole, speichere, speichereAlle, entferne, geraet, beiAenderung } from './speicher.js';
import { tag, plusTage, tageBis, alsZeit, kurzZeit, kurzesDatum, datumVon, TAGE_LANG } from './zeit.js';
import { punkt } from './farben.js';
import { aktionen } from './akt.js';
import { blatt, meldung } from './blatt.js';
import { SPRICHKNOPF, hoerGleich } from './mikro.js';
import { versteh } from './planbefehl.js';
import { plane, kontext, pruefe } from './planer.js';
import { jetztStand } from './verteilen.js';
import { istHausaufgabe } from './hausaufgabentext.js';
import { faecher } from './hausaufgaben.js';
import { oeffner, sichere } from './entwurf.js';
import { versteheAblauf, belegt, leererAblauf } from './ablaeufe.js';
import { ablaeufe, fuerJedes, schrittText } from './ablauffenster.js';

const stand = () => jetztStand(hole);
const verstehe = (text, s = stand()) => versteh(text, kontext(s, t => istHausaufgabe(t, undefined, faecher())));
const zeit = m => (m >= 1440 ? kurzZeit(alsZeit(m - 1440)) : kurzZeit(alsZeit(m)));
const tagName = t => { const n = tageBis(t); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : `${TAGE_LANG[datumVon(t).getDay()]}${n > 6 ? ', ' + kurzesDatum(t) : ''}`; };
const dauer = m => (m < 60 ? `${m} Min` : `${String(Math.round(m / 6) / 10).replace('.', ',')} Std`);

/** Was verstanden wurde, in einem Satz: „Aufstehen um 10:00“ */
function klartext(b) {
  const n = { gym: 'Gym', lernen: 'Lernen' }[b.name] ?? b.name, um = b.um != null ? ` um ${zeit(b.um)}` : '', bezug = b.nach ? ` nach ${b.nach === 'gym' ? 'Gym' : b.nach}` : b.vor ? ` vor ${b.vor === 'gym' ? 'Gym' : b.vor}` : '', teil = b.teil ? { frueh: ' morgens', mittag: ' mittags', nach: ' nachmittags', abend: ' abends' }[b.teil] : '', plus = b.plus ? `${dauer(Math.abs(b.plus))} ` : '';
  const auf = b.auf ? ` auf ${tagName(b.auf)}` : '';
  switch (b.art) {
    case 'aufstehen': return b.um != null ? `Aufstehen${um}` : b.plus > 0 ? `${plus}länger schlafen` : `${plus}früher aufstehen`;
    case 'bett': return b.um != null ? `Ins Bett${um}` : `${plus}${b.plus > 0 ? 'später' : 'früher'} ins Bett`;
    case 'gym': return b.an ? `Gym${um}${bezug}${teil}${b.dauer ? `, ${dauer(b.dauer)}` : ''}` : 'Kein Gym';
    case 'termin': return `${b.titel}${um}`;
    case 'krank': return 'Ruhetag';
    case 'frei': return b.unterwegs ? 'Den ganzen Tag unterwegs' : `Frei${b.von ? ` ab ${zeit(b.von)}` : ''}${b.bis && b.bis < 1440 ? ` bis ${zeit(b.bis)}` : ''}`;
    case 'schulfrei': return 'Schulfrei';
    case 'schule': return `Schule${b.von != null ? ` ab ${zeit(b.von)}` : ''}${b.bis != null ? ` bis ${zeit(b.bis)}` : ''}${b.dauer ? `, ${dauer(b.dauer)}` : ''}`;
    case 'weg-von-zuhause': return b.bis != null ? `Unterwegs ${b.von != null ? zeit(b.von) + '–' : 'bis '}${zeit(b.bis)}` : `${plus}später heim`;
    case 'lernen': return b.auf ? `Lernen${auf}` : 'Nicht lernen';
    case 'alles': return `Alles ${plus}${b.plus > 0 ? 'später' : 'früher'}`;
    case 'schieb': return b.verschlafen ? 'Verschlafen: Rest des Tages nach hinten' : 'Rest des Tages nach hinten';
    case 'weg': return `${n} fällt weg`;
    case 'doch': return `Doch ${n}`;
    case 'laenge': return b.dauer ? `${n}: ${dauer(b.dauer)}` : `${n} ${plus}${b.plus > 0 ? 'länger' : 'kürzer'}`;
    case 'um': return `${n}${auf}${um}${bezug}${b.plus ? ` ${plus}${b.plus > 0 ? 'später' : 'früher'}` : ''}`;
    case 'neu': return `${b.titel}${um}${bezug}${teil}, ${dauer(b.dauer)}`;
    case 'ersetze': return `${b.titel} statt ${n}`;
    case 'tausche': return `${n} und ${b.mit} tauschen`;
    case 'zurueck': return 'Wieder wie immer';
    default: return b.art;
  }
}

// ── Abläufe („vor jedem Spiel …“) ────────────────────────
/** Mit den neuen Schritten rechnen, bevor sie gespeichert sind */
const mitAblauf = (s, a) => ({ ...s, einstellungen: { ...s.einstellungen, ablaeufe: [...(s.einstellungen.ablaeufe ?? []).filter(x => x.id !== a.id), a] } });
const alsAblauf = v => (v.art === 'weg' ? { ...v.ablauf, schritte: v.ablauf.schritte.filter(x => x.id !== v.schritt.id) } : v.ablauf);
function merkeAblauf(v) {
  const neu = alsAblauf(v), alt = ablaeufe().find(a => a.id === neu.id);
  speichere('einstellungen', 'ablaeufe', neu);
  vibriere(12);
  meldung(v.art === 'weg' ? `„${v.schritt.titel}“ kommt nicht mehr dazu` : `Gemerkt für ${fuerJedes(neu)}`, { text: 'Rückgängig', tu: () => speichere('einstellungen', 'ablaeufe', alt ?? leererAblauf(neu.id)) }, 9000);
}
const ablaufHtml = v => html`<p class="pso">${v.art === 'weg' ? `„${v.schritt.titel}“ streichen?` : `Soll ich das für ${fuerJedes(v.ablauf)} so machen?`}</p>
  <div class="gruppe">${v.art === 'weg' ? html`<div class="gzl weg"><span class="links">${v.schritt.titel}<small>bisher ${schrittText(v.schritt)}, für ${fuerJedes(v.ablauf)}</small></span></div>`
    : html`${v.neu.map(x => html`<div class="gzl"><span class="links">${x.titel}<small>${schrittText(x)}${x.angenommen ? ' · Dauer angenommen' : ''}</small></span></div>`)}${v.weg ? html`<div class="gzl"><span class="links">Weg<small>${v.weg} Min hin, danach Heimweg</small></span></div>` : ''}`}</div>`;
const frageHtml = f => html`<p class="phinweis">${f.text}</p><div class="pwahl">${f.wahl.map(w => html`<button type="button" data-satz="${w.satz}">${w.text}</button>`)}</div>`;

// ── Übernehmen und Rückgängig ────────────────────────────
const LISTEN = [['bloecke', 'bloeckeWeg', 'plan', 'bloecke'], ['termine', 'termineWeg', 'termine', 'termine'], ['tage', 'tageWeg', 'plan', 'tage']];
/** Tage werden nie gelöscht, nur geleert: Ihre Kennung ist das Datum und muss wieder benutzbar bleiben. */
const leererTag = id => ({ id, befehle: [], vorlage: null, bloecke: [], weg: [] });
/** Abgehakte Schritte (`haken`) gehören nicht zum Plan: Ansagen und Zurücknehmen lassen sie stehen. */
const mitHaken = d => { const { haken: _, ...r } = d, h = hole('plan').tage.find(x => x.id === d.id)?.haken; return h ? { ...r, haken: h } : r; };
const mitKlausel = (feld, l, weg) => (feld === 'tage' ? [[...l, ...weg.map(leererTag)].map(mitHaken), []] : [l, weg]);

/** Änderung aus planer.js speichern. Gibt zurück, was für „Rückgängig“ nötig ist. */
function schreibe(a) {
  const zurueck = [];
  for (const [neu, weg, datei, feld] of LISTEN) {
    const [L, W] = mitKlausel(feld, a[neu], a[weg]), alt = new Map(hole(datei)[feld].map(x => [x.id, x]));
    zurueck.push({ datei, feld, alt: [...L.map(x => x.id), ...W].map(id => alt.get(id)).filter(Boolean), neu: L.filter(x => !alt.has(x.id)).map(x => x.id) });
    speichereAlle(datei, feld, L);
    W.forEach(id => entferne(datei, feld, id));
  }
  return zurueck;
}
const letzte = () => { const u = geraet.hole('planUndo'); return u && u.tag === tag() ? u : null; };
function rueckgaengig() {
  const u = letzte();
  if (!u) return;
  geraet.setze('planUndo', null);
  for (const { datei, feld, alt, neu } of u.schritte) {
    if (feld === 'tage') { speichereAlle(datei, feld, [...alt, ...neu.map(leererTag)].map(mitHaken)); continue; }
    neu.forEach(id => entferne(datei, feld, id));
    speichereAlle(datei, feld, alt);
  }
  meldung('Alles wieder wie vorher');
}
export function uebernimm(r) {
  geraet.setze('planUndo', { tag: tag(), schritte: schreibe(r.aenderung), tage: r.tage.map(t => t.tag) });
  vibriere(12);
  meldung(`${[...new Set(r.tage.map(t => tagName(t.tag)))].slice(0, 2).join(' und ')} angepasst`, { text: 'Rückgängig', tu: rueckgaengig }, 9000);
}

// ── Plan-Wünsche für Claude ──────────────────────────────
/**
 * Wann der geplante Claude-Auftrag das nächste Mal fertig ist: { tag, h }. Er läuft zu den Stunden aus einstellungen.json
 * (`helfer: { stunden: [2, 7, 8, …], minute: 30 }`), ohne Angabe einmal in der Nacht um 2:30. Dazu eine halbe Stunde fürs Umsetzen.
 */
export function wannFertig(d, { stunden, minute } = hole('einstellungen').helfer ?? {}) {
  const l = (Array.isArray(stunden) && stunden.length ? stunden : [2]).map(h => h * 60 + (Number(minute) || 30)).sort((x, y) => x - y), jetzt = d.getHours() * 60 + d.getMinutes(), n = l.find(m => m > jetzt);
  return { tag: n != null ? tag(d) : plusTage(tag(d), 1), h: Math.ceil(((n ?? l[0]) + 30) / 60) };
}
/** Für die Inbox: „bis 16:00“ oder „heute Nacht“ */
export const helferBis = () => { const f = wannFertig(new Date()); return f.h < 6 ? 'heute Nacht' : `bis ${f.tag > tag() ? 'morgen ' : ''}${f.h}:00`; };
const angepasst = d => !!d.befehle?.length || Array.isArray(d.vorlage);     // per Sprache oder von Claude
const offeneWuensche = () => hole('plan-wuensche').wuensche.filter(w => w.status === 'neu' || !w.status);
const fragen = () => hole('plan-wuensche').wuensche.filter(w => w.status === 'frage');
function lageVon(w) {
  const f = wannFertig(new Date(w.erstellt)), heute = tag(), spaet = f.tag < heute || (f.tag === heute && new Date().getHours() >= f.h + 1);
  return { spaet, text: spaet ? 'wartet noch auf Claude' : `wird bis spätestens ${f.tag > heute ? 'morgen ' : ''}${f.h}:00 angepasst` };
}
// Gesundheitliches steht nie offen in der Zentrale
const PRIVAT = /schmerz|\bweh\b|verletz|krank|fieber|übel|kotz|erkält|grippe|durchfall|migräne|medikament|tablette|\bpuls\b|gezerrt|zerrung|verstaucht|\bkilo\b|\bkg\b/i;
function wunsch(text, t) {
  if (PRIVAT.test(text)) return meldung('Gesundheit speichere ich nicht in der Zentrale. Sag nur, was sich ändern soll, z. B. „heute Ruhetag“.', null, 7000);
  const w = speichere('plan-wuensche', 'wuensche', { text, ...(t && { tag: t }), status: 'neu', erstellt: new Date().toISOString() });
  vibriere(12);
  meldung(`Liegt bei Claude · ${lageVon(w).text.replace('wird bis spätestens', 'fertig bis').replace(' angepasst', '')}`, { text: 'Rückgängig', tu: () => entferne('plan-wuensche', 'wuensche', w.id) }, 7000);
}

// ── Fenster ──────────────────────────────────────────────
const ART = { neu: 'neu', verschoben: 'verschoben', kuerzer: 'kürzer', laenger: 'länger' };
const VON_TAG = (von, t) => (von === plusTage(t, -1) ? (von === tag() ? 'von heute' : 'von gestern') : 'verschoben');
function tagHtml(d, knapp) {
  const l = [...d.nachher.map(x => ({ ...x, da: true })), ...d.weg].sort((x, y) => x.a - y.a || !!y.da - !!x.da).filter(x => !knapp || !x.da || x.art !== 'gleich');
  return html`<h3>${tagName(d.tag)}</h3><div class="gruppe pvor">${l.length ? l.map(x => (x.da
    ? html`<div class="pvz ${x.art}" style="--f:${punkt(x.farbe || 'grau')}"><time>${zeit(x.a)}<small>${zeit(x.e)}</small></time><i></i><span>${x.titel}</span>${x.art === 'gleich' ? '' : html`<em>${x.von ? VON_TAG(x.von, d.tag) : ART[x.art]}${x.altA != null && x.altA !== x.a ? html`<small>vorher ${zeit(x.altA)}</small>` : ''}</em>`}</div>`
    : html`<div class="pvz weg"><time>${zeit(x.a)}</time><i></i><span>${x.titel}</span><em>${x.schon ? html`steht ${tagName(x.ziel).toLowerCase()} schon` : x.ziel ? html`${tagName(x.ziel)}${x.um ? ` ${kurzZeit(x.um)}` : ''}` : 'fällt weg'}</em></div>`))
    : html`<p class="pvleer">Daran ändert sich nichts.</p>`}</div>`;
}

let offen = null;
/** Fenster zum Ansagen. Mit `text` schon ausgefüllt (aus dem Diktat). `hoer` hört gleich zu, ohne Tastatur. */
function fenster({ text = '', inbox, hoer } = {}) {
  if (offen) return offen.setze(text);
  let ergebnis = null, ablauf = null, uhr, fertig = false;
  const b = blatt({
    titel: 'Plan ändern', art: 'gross',      // immer gleich hoch: Nichts springt, wenn darin etwas dazukommt
    beimZu: () => { ab(); clearTimeout(uhr); offen = null; if (!fertig && inbox && feld().value.trim()) { const t = feld().value.trim(); meldung('Nichts geändert', { text: 'In die Inbox', tu: () => inbox(t) }, 6000); } },
    inhalt: html`<form class="pansage"><textarea class="eingabe" name="text" rows="2" placeholder="z. B. Ich will bis 10 schlafen" enterkeyhint="done" data-diktat aria-label="Was soll sich ändern?">${text}</textarea>
      ${SPRICHKNOPF()}</form><div data-schau></div>`,
  });
  const el = b.el, feld = () => $('textarea', el), schau = $('[data-schau]', el);
  function rechne() {
    const t = feld().value.trim(), A = t ? versteheAblauf(t, ablaeufe()) : null, s0 = stand(), s = A?.ablauf ? mitAblauf(s0, alsAblauf(A)) : s0;
    ablauf = A?.ablauf ? A : null;
    const v = !t ? null : A ? (A.rest ? verstehe(A.rest, s) : { befehle: [], rest: [], ...(A.art === 'frage' && { frage: A }) }) : verstehe(t, s), r = v?.befehle.length ? plane(s, v.befehle) : null, viele = r && r.tage.length > 2;
    ergebnis = r && !r.leer ? r : null;
    const u = letzte(), W = hole('plan-wuensche').wuensche.filter(w => w.status !== 'erledigt' || tageBis(tag(new Date(w.geaendert ?? w.erstellt))) >= -1).sort((x, y) => (y.erstellt ?? '').localeCompare(x.erstellt ?? '')), geaendert = hole('plan').tage.filter(d => d.id >= s.heute && angepasst(d)).sort((x, y) => x.id.localeCompare(y.id));
    zeige(schau, t ? html`
      ${ablauf ? ablaufHtml(ablauf) : ''}
      ${r ? html`<div class="pverstanden">${v.befehle.map(x => html`<span>${klartext(x)}<small>${tagName(x.tag)}${x.annahme ? ` · angenommen: ${x.annahme}` : ''}</small></span>`)}</div>` : ''}
      ${v.frage ? frageHtml(v.frage) : ''}
      ${r?.hinweise.map(h => html`<p class="phinweis">${h}</p>`) ?? ''}
      ${ergebnis ? html`<p class="pso">So sieht ${r.tage.length > 1 || r.tage[0].tag !== s.heute ? 'dein Plan' : 'dein Tag'} jetzt aus</p>${r.tage.filter(d => d.anders || !viele).map(d => tagHtml(d, viele))}` : ''}
      ${v.rest.length && r ? html`<p class="phinweis">Nicht verstanden: „${v.rest.join('“, „')}“ <button type="button" class="ptext" data-rest="${v.rest.join('. ')}">An Claude geben</button></p>` : ''}
      ${!r && !ablauf && !v.frage ? html`<p class="phinweis">Das verstehe ich allein nicht sicher. Claude kann es umsetzen${offeneZeit()}.</p>` : ''}
      <div class="knoepfe klebt pfuss">${ergebnis || ablauf ? html`<button type="button" class="knopf blau" data-ja>${!ablauf ? 'Übernehmen' : ablauf.art === 'weg' ? 'Ja, streichen' : ergebnis ? 'Ja, merken und übernehmen' : 'Ja, immer so'}</button>` : ''}${r?.schub ? html`<button type="button" class="knopf zweit" data-strich>Selbst ziehen</button>` : ''}<button type="button" class="knopf ${r || ablauf || v.frage ? 'zweit' : 'blau'}" data-claude>${ablauf ? 'Anders gemeint: An Claude' : 'An Claude geben'}</button>${inbox ? html`<button type="button" class="knopf zweit" data-inbox>In die Inbox</button>` : ''}</div>`
    : html`${W.length ? html`<h3>Plan-Wünsche</h3><div class="gruppe">${W.map(w => html`<div class="gzl"><span class="links text">${w.text}<small>${w.status === 'erledigt' ? `Erledigt${w.ergebnis ? ': ' + w.ergebnis : ''}` : w.status === 'frage' ? `Claude fragt: ${w.ergebnis || 'Was genau meinst du?'}` : lageVon(w).text}</small></span><button type="button" class="ptext rot" data-wweg="${w.id}">Löschen</button></div>`)}</div>` : ''}
      ${geaendert.length ? html`<h3>Geänderte Tage</h3><div class="gruppe">${geaendert.map(d => html`<div class="gzl"><span class="links">${tagName(d.id)}</span><button type="button" class="ptext" data-normal="${d.id}">Wieder wie immer</button></div>`)}</div>` : ''}
      ${u ? html`<div class="knoepfe"><button type="button" class="knopf zweit" data-undo>Letzte Änderung rückgängig</button></div>` : ''}
      <h3>So kannst du es sagen</h3><div class="gruppe">${['Ich hab verschlafen', 'Ich will bis 10 schlafen', 'Heute nicht ins Gym', 'Am Samstag Spiel um 14 Uhr', 'Morgen früh Basketball, deshalb heute früher ins Bett', 'Friseur um 15:30, 20 Minuten Weg', 'Vor einem Spiel muss ich 3 Stunden vorher Haare waschen', 'Ich komme erst um 17 Uhr heim', 'Lernen auf morgen'].map(x => html`<button type="button" class="gzl" data-beispiel="${x}"><span class="links">${x}</span></button>`)}</div>`);
  }
  const offeneZeit = () => { const f = wannFertig(new Date()); return `, bis spätestens ${f.tag > tag() ? 'morgen ' : ''}${f.h}:00`; };
  const zu = f => { fertig = true; b.zu(); f(); };
  const halteFest = () => sichere('plan', { text: feld().value });
  offen = { b, setze(t) { feld().value = t; halteFest(); rechne(); } };
  const ab = beiAenderung(n => { if (['plan', 'termine', 'plan-wuensche', 'einstellungen'].includes(n)) rechne(); });
  el.addEventListener('input', e => { if (e.target === feld()) { halteFest(); clearTimeout(uhr); uhr = setTimeout(rechne, 200); } });
  el.addEventListener('diktat', e => offen.setze(e.detail));
  const absenden = () => { clearTimeout(uhr); rechne(); feld().blur(); };
  el.addEventListener('submit', e => { e.preventDefault(); absenden(); });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target === feld()) { e.preventDefault(); absenden(); } });
  el.addEventListener('click', e => {
    const k = e.target.closest('button'), d = k?.dataset;
    if (!d) return;
    const t = feld().value.trim();
    if ('ja' in d) {
      clearTimeout(uhr); rechne();                        // Falls inzwischen Zeit vergangen oder etwas abgeglichen ist
      const r = ergebnis, a = ablauf;
      if (a || r) zu(() => { if (r) uebernimm(r); if (a) merkeAblauf(a); });
    } else if ('claude' in d) zu(() => wunsch(t, verstehe(t).befehle[0]?.tag));
    else if ('inbox' in d) zu(() => inbox(t));
    else if (d.satz) offen.setze(d.satz);
    else if (d.rest) { wunsch(d.rest); k.disabled = true; k.textContent = 'Liegt bei Claude'; }
    else if (d.wweg) entferne('plan-wuensche', 'wuensche', d.wweg);
    else if (d.normal) { const r = plane(stand(), [{ art: 'zurueck', tag: d.normal }]); uebernimm(r); }
    else if ('strich' in d) zu(() => aktionen.tagSchieben());
    else if ('undo' in d) { rueckgaengig(); rechne(); }
    else if (d.beispiel) offen.setze(d.beispiel);
  });
  rechne();
  if (text) halteFest(); else if (hoer) hoerGleich(el);   // geht Sprechen nicht, steht der Hinweis da; die Tastatur kommt erst beim Antippen
}
// Beim ersten Satz werden alle Suchmuster gebaut. Das kurz nach dem Start erledigen, damit „Merken“ sofort zugeht.
if (globalThis.document) setTimeout(() => { try { verstehe('Morgen um 10 Uhr Mathe S. 3 bis Freitag und nicht ins Gym'); } catch { /* nur zum Aufwärmen */ } }, 2500);
aktionen.planAendern = el => fenster({ hoer: !el?.classList.contains('wink') });
oeffner.plan = d => fenster(d);

/** Aus Diktat und Inbox: Betrifft der Text den Tagesplan? Dann Vorschau statt Inbox. `inbox(text)` legt ihn doch dort ab. */
export function planAnsage(text, inbox) {
  if (versteheAblauf(text, ablaeufe())) { fenster({ text, inbox }); return true; }
  const v = verstehe(text);
  if (!v.befehle.length && !v.wunsch) return false;
  if (v.befehle.length === 1 && v.befehle[0].letzte && letzte()) { rueckgaengig(); return true; }
  fenster({ text, inbox });
  return true;
}

/** Kopfzeile des Tagesplans: offene Wünsche und angepasste Tage. `tage` = die gerade gezeigten */
export function planZeichen(tage) {
  const w = offeneWuensche(), f = fragen(), a = hole('plan').tage.some(d => tage.includes(d.id) && angepasst(d)), L = w.map(lageVon);
  const text = f.length ? 'Claude fragt nach' : w.length ? `${w.length === 1 ? '1 Wunsch' : `${w.length} Wünsche`} · ${L.some(l => l.spaet) ? 'wartet noch' : schmal.matches ? L[0].text.replace('wird bis spätestens ', 'bis ').replace(' angepasst', '') : L[0].text}` : a ? 'Angepasst' : '';
  return text ? html`<button class="wink gross ${L.some(l => l.spaet) || f.length ? 'stoss' : ''}" data-akt="planAendern">${text}</button>` : '';
}
export const planKnopf = () => html`<button class="planmikro" data-akt="planAendern" aria-label="Plan ändern">${ICON.mikro}<span>Ändern</span></button>`;

// ── Im Hintergrund ───────────────────────────────────────
/** Gelöschte oder verschobene Termine: Anfahrt dazu entfernen. Alte Tage und Wünsche aufräumen. */
export function pflege() {
  const heute = tag(), alt = plusTage(heute, -21);
  for (const d of hole('plan').tage) if (d.id < alt) entferne('plan', 'tage', d.id);
  for (const w of hole('plan-wuensche').wuensche) if (w.status === 'erledigt' && (w.geaendert ?? w.erstellt ?? '').slice(0, 10) < alt) entferne('plan-wuensche', 'wuensche', w.id);
  const a = pruefe(stand());
  if (a) schreibe(a);
}
let wartet;
beiAenderung((n, quelle) => {
  if (n === 'termine') { clearTimeout(wartet); wartet = setTimeout(pflege, 60); }
  if (n !== 'plan-wuensche' || quelle !== 'sync') return;
  const gesehen = geraet.hole('wuenscheGesehen', []), neu = hole('plan-wuensche').wuensche.filter(w => ['erledigt', 'frage'].includes(w.status) && !gesehen.includes(w.id + w.status));
  if (!neu.length) return;
  geraet.setze('wuenscheGesehen', [...gesehen, ...neu.map(w => w.id + w.status)].slice(-60));
  const w = neu.at(-1);
  if (tageBis(tag(new Date(w.geaendert ?? w.erstellt))) >= -1) meldung(w.status === 'frage' ? `Claude fragt: ${w.ergebnis || w.text}` : `Claude hat deinen Plan angepasst${w.ergebnis ? ': ' + w.ergebnis : ''}`, { text: 'Ansehen', tu: () => fenster() }, 9000);
});
