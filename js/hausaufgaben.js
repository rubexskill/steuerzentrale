// Hausaufgaben auf einmal sagen: Text → Vorschau mit Fach, Frist, Dauer und Platz im Plan → einmal bestätigen.
import { html, zeige, $, vibriere, zahl } from './hilfe.js';
import { hole, aendere, speichereAlle, entferne, beiAenderung, geraet } from './speicher.js';
import { tag, tageBis, istTag, datumVon, TAGE, kurzesDatum, kurzZeit, dauerText } from './zeit.js';
import { blatt, formular, meldung } from './blatt.js';
import { liesHausaufgaben, alsLernaufgabe } from './hausaufgabentext.js';
import { verteile, alsBlock, offeneMinuten, jetztStand } from './verteilen.js';
import { kannSprache } from './sprache.js';
import { oeffner, sichere } from './entwurf.js';

/** Fächer, die schon irgendwo vorkommen, erkennt die Eingabe auch */
export const faecher = () => { const { hausaufgaben, klausuren } = hole('schule'); return [...new Set([...hausaufgaben, ...klausuren].map(x => String(x.fach ?? '').trim()).filter(Boolean))]; };
export const hausaufgabenBloecke = id => hole('plan').bloecke.filter(b => b.hausaufgabe === id);
const wannText = t => { const n = tageBis(t); return n === 0 ? 'heute' : n === 1 ? 'morgen' : `${TAGE[datumVon(t).getDay()]}, ${kurzesDatum(t)}`; };

/** text = schon Gesagtes, inbox = Kennung des Eintrags in der Ideen-Inbox, aus dem es kommt */
export function hausaufgabenBlatt({ text = '', inbox = '' } = {}) {
  let liste = [], plan = geraet.hole('haPlanen', true), fertig = false;
  const lies = () => { liste = liesHausaufgaben(text, tag(), faecher()).filter(a => a.fach || a.aufgabe).map((a, i) => ({ ...a, id: 'neu' + i })); };
  const gut = () => liste.filter(a => a.aufgabe || a.fach);
  const vorschlag = () => { const s = jetztStand(hole); return verteile({ ...s, aufgaben: gut().map(a => alsLernaufgabe(a, s.heute)) }).neu; };
  const b = blatt({
    titel: 'Hausaufgaben', abbruch: true, geaendert: () => !fertig && !inbox && !!text.trim(),
    rechts: html`<button class="fertigknopf" data-eintragen>Fertig</button>`,
    inhalt: () => html`<div data-diktat style="display:contents"><textarea class="eingabe" name="ha" rows="3" placeholder="Mathe S. 84 Nr. 3 bis Montag, Englisch Vokabeln bis Dienstag" autocomplete="off" enterkeyhint="done" aria-label="Hausaufgaben">${text}</textarea></div>
      ${kannSprache() ? html`<button type="button" class="knopf zweit" data-sprich style="flex:none">Halten &amp; sprechen</button>` : ''}<div class="haliste" style="display:contents"></div>`,
  });
  const feld = $('textarea', b.el), box = $('.haliste', b.el);
  const male = () => {
    const L = gut(), V = plan && L.length ? vorschlag() : [];
    zeige(box, L.length ? html`<div class="gruppe">${L.map(a => {
      const v = V.filter(g => g.stueck.aufgabe.hausaufgabe === a.id);
      return html`<button class="gzl" data-i="${a.id}"><span class="links text"><b>${a.fach || html`<em>Fach fehlt</em>`}</b>${a.aufgabe ? ' · ' + a.aufgabe : ''}<small>${a.bis ? `bis ${wannText(a.bis)}` : 'ohne Frist'} · ${a.geschaetzt ? 'ca. ' : ''}${dauerText(a.minuten)}${plan ? (v.length ? ` · ${v.map(g => `${wannText(g.datum)},\u00a0${kurzZeit(g.start)}`).join(' und ')}` : ' · kein freier Platz') : ''}</small></span><span class="pfeil">›</span></button>`;
    })}</div><div class="gruppe"><label class="gzl"><span class="links">Gleich in den Tagesplan legen</span><input class="schalter" type="checkbox" role="switch" ${plan ? 'checked' : ''}></label></div>
      <div class="knoepfe"><button class="knopf blau voll" data-eintragen>${L.length === 1 ? 'Eintragen' : `Alle ${L.length} eintragen`}</button></div>${inbox ? html`<button class="leise" data-doch>Doch keine Hausaufgaben</button>` : ''}`
      : html`<p class="hinweis">Sag oder schreib alles auf einmal: Fach, was auf ist, bis wann. Die Dauer schätze ich.</p><button class="leise" data-einzeln>Einzeln eintragen</button>`);
  };
  const eintragen = () => {
    const L = gut();
    if (!L.length) return feld.focus();
    const V = plan ? vorschlag() : [];
    fertig = true;
    b.zu();
    const neu = speichereAlle('schule', 'hausaufgaben', L.map(a => ({ fach: a.fach, aufgabe: a.aufgabe, bis: a.bis, minuten: a.minuten, link: '', erledigt: null })));
    const kennung = Object.fromEntries(L.map((a, i) => [a.id, neu[i].id]));
    const bloecke = speichereAlle('plan', 'bloecke', V.map(g => { const h = kennung[g.stueck.aufgabe.hausaufgabe]; return { ...alsBlock(g), pool: 'ha-' + h, hausaufgabe: h }; }));
    if (inbox) aendere('inbox', 'eintraege', inbox, { status: 'erledigt', ergebnis: 'Steht bei Schule' });
    vibriere(15);
    meldung(`${neu.length === 1 ? 'Hausaufgabe' : neu.length + ' Hausaufgaben'} eingetragen${bloecke.length ? ' und eingeplant' : ''}`, { text: 'Rückgängig', tu() {
      bloecke.forEach(x => entferne('plan', 'bloecke', x.id));
      neu.forEach(x => entferne('schule', 'hausaufgaben', x.id));
      if (inbox) aendere('inbox', 'eintraege', inbox, { status: 'neu', ergebnis: '' });
    } });
  };
  const bearbeite = a => formular({
    titel: a.neu ? 'Neue Hausaufgabe' : 'Hausaufgabe',
    felder: [[{ name: 'fach', text: 'Fach' }, { name: 'bis', text: 'Bis', art: 'date' }], { name: 'aufgabe', text: 'Was ist auf?' }, { name: 'minuten', text: 'Dauer in Minuten', zahl: true, platz: '20' }],
    werte: a,
    speichern(w) {
      const m = zahl(w.minuten || 20);
      if (!w.fach && !w.aufgabe) return 'Trag Fach oder Aufgabe ein.';
      if (w.bis && !istTag(w.bis)) return 'Bis wann?';
      if (m == null || m < 5 || m > 300) return 'Die Minuten gehen von 5 bis 300.';
      const neu = { id: a.id, ...w, minuten: Math.round(m), geschaetzt: a.geschaetzt && Math.round(m) === a.minuten };
      if (a.neu) liste.push(neu); else liste = liste.map(x => (x.id === a.id ? neu : x));
      male();
    },
    loeschen: a.neu ? null : () => { liste = liste.filter(x => x.id !== a.id); male(); },
  });
  const setze = t => { if (t !== text) sichere('hausaufgaben', { text: t, inbox }); text = t; lies(); male(); };
  feld.addEventListener('input', () => setze(feld.value));
  feld.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); feld.blur(); } });
  b.el.addEventListener('diktat', e => { feld.value = [feld.value.trim(), e.detail].filter(Boolean).join(', '); setze(feld.value); });
  b.el.addEventListener('change', e => { if (e.target.matches('.schalter')) { plan = e.target.checked; geraet.setze('haPlanen', plan); male(); } });
  b.el.addEventListener('click', e => {
    const k = e.target.closest('[data-i],[data-eintragen],[data-doch],[data-einzeln]');
    if (!k) return;
    if (k.dataset.i) return bearbeite(liste.find(a => a.id === k.dataset.i));
    if ('eintragen' in k.dataset) return eintragen();
    if ('einzeln' in k.dataset) return bearbeite({ id: 'einzeln' + Date.now(), neu: true, minuten: 20 });
    fertig = true;
    b.zu();
    aendere('inbox', 'eintraege', inbox, { art: 'idee' });
    meldung('Bleibt als Idee in der Inbox');
  });
  setze(text);
  if (!text) feld.focus();   // direkt im Antippen, sonst öffnet iOS keine Tastatur
  return b;
}

oeffner.hausaufgaben = hausaufgabenBlatt;

// ── Hausaufgabe und ihre Blöcke im Plan gehören zusammen ──
/** Abgehakt oder wieder offen: Die Blöcke ab heute ziehen mit. */
export function blockUmHausaufgabe(id, erledigt) {
  for (const b of hausaufgabenBloecke(id)) if (!!b.erledigt !== !!erledigt && (erledigt || b.datum >= tag())) aendere('plan', 'bloecke', b.id, { erledigt });
}
beiAenderung(name => {
  if (name !== 'plan') return;
  const s = jetztStand(hole);
  for (const h of hole('schule').hausaufgaben) {
    if (h.erledigt) continue;
    const l = hausaufgabenBloecke(h.id), zuletzt = l.map(b => b.erledigt || '').sort().at(-1);
    // Alle Blöcke geschafft: Hausaufgabe ist fertig. Danach von Hand wieder geöffnet zählt mehr.
    if (l.length && l.every(b => b.erledigt) && zuletzt > (h.geaendert ?? '') && !offeneMinuten(alsLernaufgabe(h, s.heute), s)) aendere('schule', 'hausaufgaben', h.id, { erledigt: zuletzt });
  }
});
