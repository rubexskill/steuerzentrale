// Lern-Pool: Aufgaben ohne Uhrzeit. Einfügen aus dem Lern-Chat, automatisch verteilen, Verpasstes zurücklegen.
import { html, PFEIL, $, zahl, vibriere } from './hilfe.js';
import { hole, speichere, speichereAlle, aendere, entferne, setze } from './speicher.js';
import { tag, tageBis, istTag, datumVon, inMinuten, alsZeit, kurzZeit, kurzesDatum, dauerText, TAGE } from './zeit.js';
import { aktionen } from './akt.js';
import { blatt, formular, meldung } from './blatt.js';
import { arten, loesche, zeile } from './eintraege.js';
import { ARTEN, istLernen, anteil, laenge, schritteVon } from './lernen.js';
import { liesLernplan, gleichesFach, fachSchluessel } from './lernplantext.js';
import { verteile, verteileNeu, betroffene, offeneAufgaben, offeneMinuten, alsBlock, jetztStand, lernzeiten, LERNZEITEN, blockTitel } from './verteilen.js';
import { schluessel } from './github.js';
import { zustand } from './sync.js';
import { oeffner, sichere } from './entwurf.js';

const klausurVon = id => hole('schule').klausuren.find(k => k.id === id);
export const stand = () => jetztStand(hole);
const tagName = t => { const n = tageBis(t); return `${n === 0 ? 'Heute, ' : n === 1 ? 'Morgen, ' : ''}${TAGE[datumVon(t).getDay()]}, ${kurzesDatum(t)}`; };
export const mehrzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

/** Für Kacheln und Klausur-Ansicht: offene Minuten und Blöcke, die mit etwas zusammenstoßen. */
export function lage(klausur) {
  const s = stand(), stoss = betroffene(s).filter(b => !klausur || b.klausur === klausur), aufgaben = offeneAufgaben(s, klausur);
  return { stoss, aufgaben, minuten: aufgaben.reduce((n, a) => n + offeneMinuten(a, s), 0), offen: a => offeneMinuten(a, s) };
}

// ── Einfügen ─────────────────────────────────────────────
const MUSTER = 'LERNPLAN\nFach: Musterfach\nKlausur: 31.12.2030\n- Vokabeln Kapitel 1 | 30\n- Wiederholung Kapitel 1 | 20\nENDE';

/** Erkannten Text mit dem abgleichen, was schon da ist: Klausur suchen, Doppeltes markieren, Fehler benennen. */
function ordneZu(text, ausKlausur) {
  const heute = tag(), hier = klausurVon(ausKlausur), s = stand(), offen = offeneAufgaben(s), gesehen = new Set();
  return liesLernplan(text, heute).map(p => {
    const fach = p.fach || hier?.fach || '';
    const fehler = !fach ? 'Das Fach fehlt. Schreib „Fach: …“ darüber.'
      : p.datumText && !p.datum ? `Das Datum „${p.datumText}“ verstehe ich nicht.`
      : p.datum && p.datum <= heute ? `Die Klausur am ${kurzesDatum(p.datum)} ${p.datum.slice(0, 4)} ist nicht in der Zukunft. Stimmt das Jahr?` : '';
    // Gleiches Fach am gleichen Tag ist dieselbe Klausur. Ohne Datum zählt die Klausur, aus der heraus eingefügt wird.
    const klausur = p.datum ? hole('schule').klausuren.find(k => k.datum === p.datum && gleichesFach(k.fach, fach)) : hier && gleichesFach(hier.fach, fach) ? hier : null;
    const aufgaben = p.aufgaben.map(a => {
      const k = [fachSchluessel(fach), p.datum || klausur?.datum || '', a.titel.toLowerCase(), a.minuten].join('|');
      const doppelt = gesehen.has(k) || offen.some(o => o.titel.toLowerCase() === a.titel.toLowerCase() && zahl(o.minuten) === a.minuten && gleichesFach(o.fach, fach) && (o.klausur ?? '') === (klausur?.id ?? ''))
        || s.bloecke.some(b => b.pool && !b.erledigt && b.datum >= heute && s.aufgaben.some(o => o.id === b.pool && o.titel.toLowerCase() === a.titel.toLowerCase() && zahl(o.minuten) === a.minuten && (o.klausur ?? '') === (klausur?.id ?? '') && gleichesFach(o.fach, fach)));
      gesehen.add(k);
      return { ...a, doppelt };
    });
    return { ...p, fach, fehler, klausur, aufgaben };
  });
}

function uebernimmPool(plaene) {
  const zurueck = [], neueKlausuren = new Map();
  for (const p of plaene) {
    const auf = p.aufgaben.filter(a => !a.doppelt);
    if (p.fehler || !auf.length) continue;
    let k = p.klausur ?? (p.datum && [...neueKlausuren.values()].find(k => k.datum === p.datum && gleichesFach(k.fach, p.fach)));
    if (!k && p.datum) {
      k = speichere('schule', 'klausuren', { fach: p.fach, art: p.art, datum: p.datum, zeit: '', themen: [], material: [], lernstand: 0, notiz: '' });
      neueKlausuren.set(k.id, k);
      zurueck.push(['klausur', k.id]);
    }
    const reihe = hole('lernpool').aufgaben.filter(a => (k ? a.klausur === k.id : !a.klausur && gleichesFach(a.fach, p.fach))), ab = Math.max(0, ...reihe.map(a => zahl(a.folge) ?? 0));
    speichereAlle('lernpool', 'aufgaben', auf.map((a, i) => ({ fach: p.fach, titel: a.titel, minuten: a.minuten, ...(k && { klausur: k.id }), ...(a.bis && { bis: a.bis }), folge: ab + i + 1, erledigt: null })))
      .forEach(a => zurueck.push(['lernaufgabe', a.id]));
  }
  return zurueck.length;
}

/** „Lernblöcke einfügen“: Text → Vorschau → Pool → gleich der Verteil-Vorschlag */
export function einfuegeBlatt(ausKlausur, text = '') {
  let plaene = null;
  const b = blatt({
    titel: 'Lernblöcke einfügen', abbruch: true, geaendert: () => !!plaene,
    inhalt: () => {
      if (!plaene) return html`<p class="hinweis">Kopier den Block „LERNPLAN … ENDE“ aus deinem Lern-Chat und füg ihn hier ein. Mehrere Fächer hintereinander gehen auch.</p>
        <textarea class="eingabe" rows="9" aria-label="Lernplan" placeholder="${MUSTER}" autocapitalize="off" autocomplete="off" spellcheck="false">${text}</textarea>
        <p class="hinweis" data-fehler hidden style="color:#FF6961"></p>
        <div class="knoepfe">${navigator.clipboard?.readText ? html`<button class="knopf zweit" data-ablage>Aus Zwischenablage</button>` : ''}<button class="knopf blau" data-weiter>Weiter</button></div>`;
      const n = plaene.filter(p => !p.fehler).flatMap(p => p.aufgaben.filter(a => !a.doppelt));
      return html`<p class="hinweis">Das habe ich erkannt:</p>${plaene.map(p => html`<div class="erkannt"><h3>${p.fach || 'Ohne Fach'}</h3>
          <p class="hinweis">${p.fehler ? html`<em>${p.fehler}</em>` : p.klausur ? `${ARTEN[p.klausur.art] ?? 'Klausur'} am ${kurzesDatum(p.klausur.datum)} · steht schon drin (${p.klausur.fach})` : p.datum ? `${ARTEN[p.art]} am ${kurzesDatum(p.datum)} · wird neu angelegt` : 'Ohne Klausur'}</p>
          ${p.aufgaben.length ? html`<div class="gruppe">${p.aufgaben.map(a => html`<div class="gzl ${a.doppelt || p.fehler ? 'fertig' : ''}"><span class="links text">${a.titel}${a.doppelt ? html`<small>ist schon da, wird übersprungen</small>` : a.bis ? html`<small>bis ${kurzesDatum(a.bis)}</small>` : ''}</span><small>${dauerText(a.minuten)}</small></div>`)}</div>` : ''}
          ${p.unklar.length ? html`<p class="hinweis unklar"><em>Ohne Minuten, wird nicht übernommen:</em>${p.unklar.map(z => html`<br>${z}`)}</p>` : ''}</div>`)}
        <div class="knoepfe klebt"><button class="knopf zweit" data-zurueck>Text ändern</button><button class="knopf blau" data-los ${n.length ? '' : 'disabled'}>${n.length ? `${mehrzahl(n.length, 'Aufgabe', 'Aufgaben')} übernehmen` : 'Nichts zu übernehmen'}</button></div>`;
    },
  });
  b.el.addEventListener('input', e => { if (e.target.matches('textarea')) sichere('lernplan', { text: e.target.value, ausKlausur }); });
  const melde = t => { const f = $('[data-fehler]', b.el); f.textContent = t; f.hidden = false; };
  const weiter = () => {
    text = $('textarea', b.el).value;
    const l = ordneZu(text, ausKlausur);
    if (!l.length) return melde(text.trim() ? 'Darin finde ich keinen Lernplan. Er braucht eine Zeile „Fach: …“ und Zeilen wie „- Vokabeln | 30“.' : 'Füg zuerst den Text ein.');
    plaene = l;
    document.activeElement?.blur();
    b.neu();
  };
  b.el.addEventListener('click', async e => {
    const z = e.target.closest('[data-ablage],[data-weiter],[data-zurueck],[data-los]')?.dataset;
    if (!z) return;
    if ('weiter' in z) return weiter();
    if ('zurueck' in z) { plaene = null; return b.neu(); }
    if ('ablage' in z) {
      try { $('textarea', b.el).value = await navigator.clipboard.readText(); weiter(); }
      catch { melde('Das hat iOS nicht erlaubt. Halt den Finger ins Textfeld und tipp auf „Einsetzen“.'); }
      return;
    }
    const n = uebernimmPool(ordneZu(text, ausKlausur));
    b.zu();
    if (n) { vibriere(12); verteilBlatt(); }
  });
  return b;
}

// ── Verteilen ────────────────────────────────────────────
/** Vorschlag zeigen. klausur = nur deren Aufgaben, stoss = nur Blöcke neu legen, die mit etwas zusammenstoßen. */
export function verteilBlatt({ klausur, stoss = false } = {}) {
  let v;
  const b = blatt({
    titel: 'So würde ich es verteilen', abbruch: true, dateien: ['plan', 'termine', 'schule', 'lernpool', 'einstellungen'],
    inhalt: () => {
      const s = stand(), z = lernzeiten(s.einstellungen);
      v = stoss ? verteileNeu(s) : verteile(s, klausur);
      const tage = [...new Set(v.neu.map(g => g.datum))], summe = l => l.reduce((n, g) => n + inMinuten(g.ende) - inMinuten(g.start), 0);
      return html`${v.neu.length ? html`<p class="hinweis">${stoss ? 'Nur diese Blöcke ziehen um. Erledigte und von dir verschobene bleiben, wo sie sind.' : `${mehrzahl(v.neu.length, 'Block', 'Blöcke')} · zusammen ${dauerText(summe(v.neu))}`}</p>` : v.ohne.length ? '' : html`<p class="hinweis">${stoss ? 'Nichts überlappt.' : 'Im Pool ist nichts offen.'}</p>`}
        ${tage.map(t => { const l = v.neu.filter(g => g.datum === t); return html`<h3>${tagName(t)}<small> · ${dauerText(summe(l))}</small></h3><div class="gruppe">${l.map(g => html`<div class="gzl vorschlag"><time>${kurzZeit(g.start)}–${kurzZeit(g.ende)}</time><span class="links text">${g.stueck.titel}${g.stueck.block ? html`<small>vorher ${TAGE[datumVon(g.stueck.block.datum).getDay()]}, ${kurzesDatum(g.stueck.block.datum)}, ${kurzZeit(g.stueck.block.start)}</small>` : ''}</span></div>`)}</div>`; })}
        ${v.ohne.length ? html`<h3><em>Passt nicht rein</em></h3><div class="gruppe">${v.ohne.map(o => html`<div class="gzl"><span class="links text">${o.stueck.titel}<small>${o.grund}</small></span><small>${dauerText(o.stueck.minuten)}</small></div>`)}</div>
          <p class="hinweis">Das bleibt ${stoss ? 'liegen, wo es ist' : 'im Pool'}. Mehr Platz gibt es mit längeren Lernzeiten.</p>` : ''}
        ${v.ohneSchulzeit ? html`<p class="hinweis">Für Schultage fehlt noch deine Tagesvorlage. Deshalb plane ich dort erst ab 17:30. Sag Claude deine festen Zeiten, dann passt es genauer.</p>` : ''}
        <button class="gruppe gzl" data-zeiten><span class="links">Lernzeiten<small>${kurzZeit(alsZeit(z.von))}–${kurzZeit(alsZeit(z.bis))} · Ferien ${dauerText(z.maxFerien)}, Schultag ${dauerText(z.maxSchule)} am Tag</small></span>${PFEIL}</button>
        <div class="knoepfe klebt"><button class="knopf blau" data-los ${v.neu.length ? '' : 'disabled'}>Übernehmen</button></div>`;
    },
  });
  b.el.addEventListener('click', e => {
    if (e.target.closest('[data-zeiten]')) return lernzeitenForm();
    if (!e.target.closest('[data-los]')) return;
    const l = v.neu, alt = l.filter(g => g.stueck.block).map(g => g.stueck.block);
    // Der Vorschlag ist vielleicht schon eine Weile offen: Was inzwischen vorbei ist, neu rechnen.
    const s = stand();
    if (l.some(g => g.datum < s.heute || (g.datum === s.heute && inMinuten(g.start) < s.jetzt))) { b.neu(); return meldung('Es ist später geworden, schau noch mal drauf.'); }
    b.zu();
    const neu = speichereAlle('plan', 'bloecke', l.map(alsBlock));
    // Lag für die Klausur noch ein Auftrag an Claude in der Inbox, ist er damit erledigt.
    if (!stoss) for (const a of hole('inbox').eintraege.filter(a => a.art === 'lernplan' && (!a.status || a.status === 'neu') && neu.some(x => x.klausur === a.klausur))) aendere('inbox', 'eintraege', a.id, { status: 'erledigt', ergebnis: 'Im Dashboard verteilt' });
    vibriere(15);
    meldung(stoss ? `${mehrzahl(neu.length, 'Block', 'Blöcke')} neu gelegt` : `${mehrzahl(neu.length, 'Lernblock', 'Lernblöcke')} eingeplant`,
      { text: 'Rückgängig', tu: () => (stoss ? speichereAlle('plan', 'bloecke', alt.filter(x => hole('plan').bloecke.some(y => y.id === x.id))) : neu.forEach(x => entferne('plan', 'bloecke', x.id))) });
  });
  return b;
}

export function lernzeitenForm() {
  const z = lernzeiten(hole('einstellungen')), std = m => String(m / 60).replace('.', ',');
  formular({
    titel: 'Lernzeiten',
    oben: html`<p class="hinweis">In diesem Rahmen verteilt das Dashboard deine Lernblöcke. Termine, andere Blöcke und deine Tagesvorlage bleiben frei.</p>`,
    felder: [[{ name: 'von', text: 'Frühestens', art: 'time' }, { name: 'bis', text: 'Spätestens', art: 'time' }],
      { name: 'maxFerien', text: 'Höchstens am Tag, Ferien und Wochenende (Stunden)', zahl: true, platz: std(LERNZEITEN.maxFerien) }, { name: 'maxSchule', text: 'Höchstens am Schultag (Stunden)', zahl: true, platz: std(LERNZEITEN.maxSchule) }],
    werte: { von: alsZeit(z.von), bis: alsZeit(z.bis), maxFerien: std(z.maxFerien), maxSchule: std(z.maxSchule) },
    speichern(w) {
      const [a, e] = [inMinuten(w.von), inMinuten(w.bis)], [f, s] = [w.maxFerien, w.maxSchule].map((x, i) => (x ? zahl(x) : [LERNZEITEN.maxFerien, LERNZEITEN.maxSchule][i] / 60));
      if (a == null || e == null || e - a < 30) return '„Spätestens“ muss nach „Frühestens“ liegen.';
      if ([f, s].some(x => x == null || x < 0 || x > 12)) return 'Die Stunden gehen von 0 bis 12, zum Beispiel 1,5.';
      setze('einstellungen', 'lernzeiten', { von: w.von, bis: w.bis, maxFerien: Math.round(f * 60), maxSchule: Math.round(s * 60) });
    },
  });
}

// ── Pool ansehen und bearbeiten ──────────────────────────
export function aufgabeForm(a = {}) {
  const neu = !a.id, K = hole('schule').klausuren.filter(k => istTag(k.datum) && k.datum > tag()).sort((x, y) => x.datum.localeCompare(y.datum));
  formular({
    titel: neu ? 'Neue Lernaufgabe' : 'Lernaufgabe',
    felder: [{ name: 'fach', text: 'Fach' }, { name: 'titel', text: 'Was lernst du?', platz: 'z. B. Vokabeln Unit 4' }, [{ name: 'minuten', text: 'Minuten', zahl: true, platz: '30' }, { name: 'bis', text: 'Bis spätestens', art: 'date' }],
      ...(K.length ? [{ name: 'klausur', text: 'Für welche Klausur?', art: 'wahl', optionen: [['', 'Keine'], ...K.map(k => [k.id, k.fach])] }] : [])],
    werte: a,
    speichern(w) {
      const m = zahl(w.minuten), k = klausurVon(w.klausur);
      if (!w.titel) return 'Was willst du lernen?';
      if (m == null || m < 5 || m > 600) return 'Die Minuten gehen von 5 bis 600.';
      const { bis: _, klausur: __, ...rest } = a, gruppe = hole('lernpool').aufgaben.filter(x => (x.klausur ?? '') === (w.klausur ?? ''));
      speichere('lernpool', 'aufgaben', { folge: Math.max(0, ...gruppe.map(x => zahl(x.folge) ?? 0)) + 1, erledigt: null, ...rest, titel: w.titel, fach: w.fach || k?.fach || '', minuten: Math.round(m), ...(w.bis && { bis: w.bis }), ...(w.klausur ? { klausur: w.klausur } : a.klausur && !K.some(x => x.id === a.klausur) && { klausur: a.klausur }) });
    },
    loeschen: neu ? null : () => loesche([['lernaufgabe', a.id]]),
  });
}
arten.lernaufgabe = { datei: 'lernpool', feld: 'aufgaben', name: 'Lernaufgabe', titel: a => blockTitel(a.fach, a.titel ?? ''), bearbeite: aufgabeForm,
  wieder: (alt, neu) => { for (const b of hole('plan').bloecke) if (b.pool === alt) aendere('plan', 'bloecke', b.id, { pool: neu }); } };

/** Offene Aufgaben als Liste (Klausur-Ansicht und „Schule“) */
export const poolListe = (L, mitFach = true) => html`<div class="gruppe">${L.aufgaben.map(a => html`<button class="gzl" ${a.hausaufgabe ? html`data-h="${a.hausaufgabe}" ${zeile('aufgabe', a.hausaufgabe)}` : html`data-pool="${a.id}" ${zeile('lernaufgabe', a.id)}`}><span class="links text">${mitFach ? blockTitel(a.fach, a.titel ?? '') : a.titel}${a.bis ? html`<small>bis ${kurzesDatum(a.bis)}</small>` : ''}</span><small>${dauerText(L.offen(a))}</small></button>`)}</div>`;

aktionen.lernEinfuegen = () => einfuegeBlatt();
oeffner.lernplan = d => einfuegeBlatt(d.ausKlausur, d.text);
aktionen.lernVerteilen = () => verteilBlatt();
aktionen.lernNeu = () => verteilBlatt({ stoss: true });

// ── Verpasstes zurücklegen ───────────────────────────────
/**
 * Lernblöcke von gestern und früher, die nicht abgehakt sind, kommen zurück in den Pool.
 * Mit Zugangsschlüssel erst nach einem Abgleich von heute: Vielleicht ist der Block auf dem anderen Gerät längst abgehakt.
 */
export function raeumeAuf() {
  const heute = tag();
  if (schluessel() && !(zustand.art === 'gut' && zustand.zeit && tag(new Date(zustand.zeit)) === heute)) return;
  const A = hole('lernpool').aufgaben, P = hole('plan').bloecke;
  const spaet = P.filter(b => istLernen(b) && !b.erledigt && istTag(b.datum) && b.datum < heute && !(klausurVon(b.klausur)?.datum <= heute));
  const zurueck = [];
  for (const b of spaet) {
    const h = b.hausaufgabe && hole('schule').hausaufgaben.find(x => x.id === b.hausaufgabe);
    if (h?.erledigt) { aendere('plan', 'bloecke', b.id, { erledigt: h.erledigt }); continue; }
    if (b.hausaufgabe && !h) { entferne('plan', 'bloecke', b.id); continue; }
    const da = !!h || A.some(a => a.id === b.pool), geschafft = anteil(b), rest = Math.round(laenge(b) * (1 - geschafft) / 5) * 5, offen = schritteVon(b).filter(s => !s.erledigt);
    if (!da && rest >= 5) {
      const fach = b.fach || klausurVon(b.klausur)?.fach || '';
      const { id } = speichere('lernpool', 'aufgaben', { id: 'rest-' + b.id, fach, titel: b.titel, minuten: rest, ...(klausurVon(b.klausur) && { klausur: b.klausur }), folge: 0, ...(b.wiederholung && { wiederholung: true }), ...(offen.length && { schritte: offen }), ...(b.notiz && { notiz: b.notiz }), erledigt: null });
      if (!geschafft) zurueck.push({ b, neu: id });
    } else if (!geschafft) zurueck.push({ b });
    // Angefangen: Der geschaffte Teil bleibt als erledigter, kürzerer Block stehen.
    if (geschafft) aendere('plan', 'bloecke', b.id, { ende: alsZeit(inMinuten(b.start) + Math.max(5, laenge(b) - rest)), poolMinuten: Math.max(0, laenge(b) - rest), schritte: schritteVon(b).filter(s => s.erledigt), erledigt: new Date().toISOString() });
    else entferne('plan', 'bloecke', b.id);
  }
  // Fertige Aufgaben merken sich das selbst, dann dürfen ihre Blöcke später aus dem Plan verschwinden.
  for (const a of hole('lernpool').aufgaben) {
    const l = hole('plan').bloecke.filter(b => b.pool === a.id), da = l.filter(b => b.erledigt).reduce((n, b) => n + (zahl(b.poolMinuten) ?? laenge(b)), 0);
    if (!a.erledigt && l.length && l.every(b => b.erledigt) && da > (zahl(a.minuten) ?? 0) - 5) aendere('lernpool', 'aufgaben', a.id, { erledigt: new Date().toISOString() });
    else if (a.erledigt && l.some(b => !b.erledigt)) aendere('lernpool', 'aufgaben', a.id, { erledigt: null });
  }
  if (zurueck.length) meldung(`${mehrzahl(zurueck.length, 'verpasster Lernblock ist', 'verpasste Lernblöcke sind')} wieder im Pool`, { text: 'Doch gemacht', tu() {
    zurueck.forEach(({ b, neu }) => { speichere('plan', 'bloecke', { ...b, erledigt: new Date().toISOString(), begonnen: null }); if (neu) entferne('lernpool', 'aufgaben', neu); });
  } }, 9000);
}
