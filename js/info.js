// Info-Fenster: Was ist das, was da im Plan steht? Zeit, Schritte, Weg, Herkunft. Für jede Art Eintrag, aus Tagesplan, Kalender und Kacheln.
// „Neuer Block“ gibt es nur an einer leeren Stelle.
import { html, ICON, PFEIL, vibriere } from './hilfe.js';
import { hole, speichere, aendere } from './speicher.js';
import { tag, tageBis, datumVon, alsZeit, kurzZeit, kurzesDatum, dauerText, inMinuten, jetztMinuten, istTag, TAGE_LANG } from './zeit.js';
import { blatt, formular, meldung } from './blatt.js';
import { loesche } from './eintraege.js';
import { schrittInfo, schritteVon, schrittUm, blockUm, istLernen } from './lernen.js';
import { zeiten, mitHaken, hakeUm, vomBlock } from './routinen.js';
import { festeZeiten, artVon, ablaufFuer } from './ablaeufe.js';
import { vorlageFuer, tagesTyp } from './vorlage.js';
import { ablaufBlatt } from './ablauffenster.js';
import { gymDaten, wegZumGym, trainingAm } from './gymdaten.js';
import { istGymTitel } from './gymplan.js';
import { UEBUNGSNAMEN } from './uebungsnamen.js';
import { plane } from './planer.js';
import { jetztStand } from './verteilen.js';
import { uebernimm } from './planwunsch.js';
import { klausurBlatt } from './klausur.js';
import { aktionen } from './akt.js';
import { blockForm } from './kacheln/plan.js';
import { terminForm } from './kacheln/termine.js';

const um = m => kurzZeit(alsZeit(m)), spanne = (a, e) => `${um(a)}–${um(e)}`;
export const tagText = t => { const n = tageBis(t), d = datumVon(t); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : n === -1 ? 'Gestern' : `${TAGE_LANG[d.getDay()]}, ${kurzesDatum(t)}`; };
const block = id => hole('plan').bloecke.find(b => b.id === id), termin = id => hole('termine').termine.find(x => x.id === id), klausur = id => hole('schule').klausuren.find(k => k.id === id);
const stand = () => ({ einstellungen: hole('einstellungen'), tage: hole('plan').tage, termine: hole('termine').termine, bloecke: hole('plan').bloecke });
export const festAm = t => festeZeiten(t, stand());

const kopf = (t, a, e) => html`<div class="infozeit"><b>${a == null ? 'Ganztägig' : e == null ? `${um(a)} Uhr` : spanne(a, e)}</b><span>${tagText(t)}${a != null && e != null ? ` · ${dauerText(e - a)}` : ''}</span></div>`;
/** Zeilen „Woher“, „Weg“ … Mit ziel antippbar: { was, text, ziel? } */
const zeilen = l => { l = l.filter(Boolean); return l.length ? html`<div class="gruppe infozeilen">${l.map(x => (x.ziel ? html`<button class="gzl" data-ziel="${x.ziel}"><span class="links"><small>${x.was}</small>${x.text}</span>${PFEIL}</button>` : html`<div class="gzl"><span class="links"><small>${x.was}</small>${x.text}</span></div>`))}</div>` : ''; };
/** Schritte mit genauer Uhrzeit zum Abhaken */
const schrittListe = (Z, jetzt) => (Z.schritte.length ? html`<h3>Schritte</h3><div class="gruppe">${Z.schritte.map((s, i) => { const laeuft = !s.fertig && Z.genau && jetzt >= s.a && jetzt < s.e; return html`<button class="gzl schrittz ${s.fertig ? 'fertig' : ''} ${laeuft ? 'jetztdran' : ''}" data-schritt="${i}" aria-pressed="${String(!!s.fertig)}"><span class="kreis">${ICON.haken}</span>${Z.genau ? html`<time>${um(s.a)}</time>` : ''}<span class="links text">${s.titel}<small>${[laeuft && 'jetzt', s.hinweis, s.minuten && `${s.minuten} Min`].filter(Boolean).join(' · ')}</small></span></button>`; })}</div>` : '');
const jetztAn = t => (t === tag() ? jetztMinuten() : -1);

/** Ordnet den Weg zu einem Termin oder Training zu: „20 Min hin, 20 Min zurück“ */
function wegText(t, { id, a, e, gym }) {
  if (gym) { const w = wegZumGym(); return w ? `${w} Min hin und zurück, ist in der Zeit schon drin` : ''; }
  const F = festAm(t).filter(v => id && v.von === id), hin = F.find(v => /anfahrt/i.test(v.titel)), heim = F.find(v => /heimweg/i.test(v.titel));
  return [hin && `${hin.e - hin.a} Min hin, los um ${um(hin.a)}`, heim && `${heim.e - heim.a} Min zurück`].filter(Boolean).join(' · ');
}
/** Übungen der Einheit aus der Gym-App */
const uebungen = (t, name) => { const x = trainingAm(t), e = gymDaten().plan?.einheiten?.find(e => (x ? e.id === x.einheit : false) || (name && e.name === name)); return (e?.uebungen ?? []).map(u => ({ name: UEBUNGSNAMEN[u.uebung] ?? String(u.uebung).replaceAll('_', ' '), text: [u.saetze && `${u.saetze} ×`, Array.isArray(u.wdh) ? u.wdh[0] >= 100 ? `${dauerText(u.wdh[0] / 60)}` : u.wdh.join('–') : u.wdh].filter(Boolean).join(' ') })); };
const uebungListe = l => (l.length ? html`<h3>Übungen</h3><div class="gruppe">${l.map(u => html`<div class="gzl"><span class="links">${u.name}</span><small>${u.text}</small></div>`)}</div>` : '');

const weg = html`<p class="hinweis">Das steht nicht mehr im Plan.</p>`;
const zu = (b, f) => { b.zu(); f(); };

// ── Eigener Block (auch Lernblöcke) ──────────────────────
function umschalten(id) { const x = block(id); if (!x) return; if (!x.erledigt) vibriere(12); aendere('plan', 'bloecke', id, blockUm(x)); }
/** ohneKlausur: Die Klausur ist schon darunter offen. waehle(id): Der Block liegt im Tagesplan und lässt sich dort ziehen. */
export function blockBlatt(id, { ohneKlausur = false, waehle } = {}) {
  const x0 = block(id);
  if (!x0) return;
  const b = blatt({
    titel: x0.titel || 'Block', dateien: ['plan', 'schule', 'einstellungen'],
    inhalt: () => {
      const x = block(id);
      if (!x) return weg;
      const a = inMinuten(x.start), e = inMinuten(x.ende), k = klausur(x.klausur), Z = zeiten(vomBlock(x, schrittInfo), a, e), gym = istGymTitel(x.titel ?? '');
      return html`${kopf(x.datum, a, e)}
        ${schrittListe(Z, x.erledigt ? -1 : jetztAn(x.datum))}
        ${gym ? uebungListe(uebungen(x.datum, x.titel.replace(/^(?:gym|laufen): /i, ''))) : ''}
        ${x.notiz ? html`<h3>Notiz</h3><p class="hinweis notiztext">${x.notiz}</p>` : ''}
        ${zeilen([k && { was: 'Gehört zu', text: `${k.fach} · ${tagText(k.datum)}`, ...(!ohneKlausur && { ziel: 'klausur' }) },
          gym && { was: 'Weg', text: wegText(x.datum, { gym }) || 'Kein Weg eingetragen', ziel: 'gym' },
          { was: 'Woher', text: istLernen(x) ? x.fest ? 'Lernblock, von dir hierher gelegt. Beim Neuverteilen bleibt er hier.' : 'Lernblock aus dem Lernplan' : istTag(x.von) && x.von < x.datum ? `Von ${tagText(x.von).toLowerCase().startsWith('heute') ? 'heute' : tagText(x.von)} hierher geschoben` : 'Eigener Block' }])}
        <div class="knoepfe umbruch"><button class="knopf ${x.erledigt ? 'zweit' : 'gruen'}" data-fertig>${x.erledigt ? 'Wieder offen' : 'Erledigt ✓'}</button><button class="knopf zweit" data-form>Bearbeiten</button>${waehle ? html`<button class="knopf zweit" data-schieb>Verschieben</button>` : ''}<button class="knopf zweit rot" data-weg>Löschen</button></div>`;
    },
  });
  b.el.addEventListener('click', e => {
    const x = block(id), z = e.target.closest('[data-schritt],[data-fertig],[data-form],[data-schieb],[data-weg],[data-ziel]'), d = z?.dataset;
    if (!x || !z) return;
    if (d.schritt) { vibriere(8); return void aendere('plan', 'bloecke', id, schrittUm({ ...x, schritte: schritteVon(x) }, Number(d.schritt))); }
    if ('fertig' in d) { umschalten(id); if (!x.erledigt) zu(b, () => meldung(istLernen(x) ? 'Stark, Lernblock geschafft!' : 'Stark, erledigt!', { text: 'Rückgängig', tu: () => aendere('plan', 'bloecke', id, x) })); return; }
    if ('form' in d) return zu(b, () => blockForm(x));
    if ('schieb' in d) return zu(b, () => waehle(id));
    if ('weg' in d) return zu(b, () => loesche([['block', id]]));
    if (d.ziel === 'klausur') return zu(b, () => klausurBlatt(x.klausur));
    if (d.ziel === 'gym') return zu(b, () => aktionen.gym());
  });
}

// ── Termin ───────────────────────────────────────────────
export function terminBlatt(id) {
  const x0 = termin(id);
  if (!x0) return;
  const b = blatt({
    titel: x0.titel, dateien: ['termine', 'plan', 'einstellungen'],
    inhalt: () => {
      const x = termin(id);
      if (!x) return weg;
      const a = inMinuten(x.zeit), F = a == null ? [] : festAm(x.datum).filter(v => v.von === id && !/anfahrt|heimweg/i.test(v.titel)), w = a == null ? '' : wegText(x.datum, { id });
      return html`${kopf(x.datum, a, inMinuten(x.ende))}
        ${F.length ? html`<h3>Gehört dazu</h3><div class="gruppe">${F.map(v => html`<button class="gzl schrittz" data-ziel="ablauf"><time>${um(v.a)}</time><span class="links">${v.titel}<small>${v.e - v.a} Min</small></span>${PFEIL}</button>`)}</div>` : ''}
        ${x.notiz ? html`<h3>Notiz</h3><p class="hinweis notiztext">${x.notiz}</p>` : ''}
        ${zeilen([w && { was: 'Weg', text: w }, { was: 'Woher', text: x.wichtig ? 'Wichtiger Termin aus deinem Kalender' : 'Termin aus deinem Kalender' }])}
        <div class="knoepfe umbruch"><button class="knopf blau" data-form>Bearbeiten</button><button class="knopf zweit rot" data-weg>Löschen</button></div>`;
    },
  });
  b.el.addEventListener('click', e => {
    const x = termin(id), d = e.target.closest('[data-form],[data-weg],[data-ziel]')?.dataset;
    if (!x || !d) return;
    zu(b, () => ('form' in d ? terminForm(x) : 'weg' in d ? loesche([['termin', id]]) : ablaufBlatt()));
  });
}

// ── Feste Zeiten: Vorlage, Schule, Hockey, Gym, Weg, Puffer, Ablauf-Schritte ──
const gleich = (v, x) => v.titel === x.titel && v.ab === x.ab && v.von === x.von;
/** Der Eintrag, wie er jetzt dasteht: gleicher Name, am nächsten an der alten Zeit */
const wieder = (t, x) => festAm(t).filter(v => gleich(v, x)).sort((p, q) => Math.abs(p.a - x.a) - Math.abs(q.a - x.a))[0] ?? null;

function woher(t, x) {
  if (x.training) return { was: 'Woher', text: `Aus der Gym-App${x.training.minuten ? ` · Training ${dauerText(x.training.minuten)}` : ''}`, ziel: 'gym' };
  if (x.ab) { const A = hole('einstellungen').ablaeufe?.find(a => a.id === x.ab.split('/')[0]); return { was: 'Woher', text: `Ablauf „${A?.name ?? 'Eigener'}“`, ziel: 'ablauf' }; }
  if (x.von) { const T = termin(x.von); return { was: 'Woher', text: T ? `Weg zu „${T.titel}“` : 'Weg zu einem Termin', ...(T && { ziel: 'termin' }) }; }
  const eigen = hole('plan').tage.some(d => d.id === t && Array.isArray(d.vorlage)), typ = tagesTyp(t, hole('einstellungen').ferien).name;
  return { was: 'Woher', text: `Tagesvorlage · ${typ}${eigen ? ' · an diesem Tag angepasst' : ''}` };
}
const ART = { spiel: 'Spiel', hockey: 'Hockey', gym: 'Gym', schule: 'Schule' };
/** Haken an einem Schritt der Tagesvorlage speichern. bis = auch alles davor */
export function hakeSchritt(t, x, i, bis) {
  const T = hole('plan').tage.find(d => d.id === t) ?? { id: t, befehle: [], vorlage: null, bloecke: [], weg: [] };
  speichere('plan', 'tage', { ...T, haken: hakeUm(T.haken, x.titel, x.schritte, i, undefined, bis) });
}
export const zeitenVon = (t, x) => zeiten(mitHaken(x.schritte ?? [], x.titel, t, hole('plan').tage), x.a, x.e);

export function festBlatt(t, x0) {
  let x = x0;
  const b = blatt({
    titel: x.titel || 'Eintrag', dateien: ['plan', 'termine', 'einstellungen'],
    inhalt: () => {
      const y = wieder(t, x);
      if (!y) return weg;
      x = y;
      const A = !x.ab && !x.von && ablaufFuer(x, hole('einstellungen').ablaeufe), dazu = A ? festAm(t).filter(v => v.ab?.startsWith(A.id + '/')) : [], art = ART[artVon(x)], w = x.training ? !x.training.lauf && wegText(t, { gym: true }) : [...dazu.filter(v => /anfahrt|heimweg/i.test(v.titel)).map(v => `${v.titel} ${spanne(v.a, v.e)}`)].join(' · ');
      const vor = t >= tag();
      return html`${kopf(t, x.a, x.e)}
        ${schrittListe(zeitenVon(t, x), jetztAn(t))}
        ${x.training ? uebungListe(uebungen(t, x.training.name)) : ''}
        ${dazu.some(v => !/anfahrt|heimweg/i.test(v.titel)) ? html`<h3>Gehört dazu</h3><div class="gruppe">${dazu.filter(v => !/anfahrt|heimweg/i.test(v.titel)).map(v => html`<button class="gzl schrittz" data-ziel="ablauf"><time>${um(v.a)}</time><span class="links">${v.titel}<small>${v.e - v.a} Min</small></span>${PFEIL}</button>`)}</div>` : ''}
        ${zeilen([w && { was: 'Weg', text: w }, art && !x.training && !x.ab && { was: 'Art', text: art }, woher(t, x)])}
        ${vor ? html`<div class="knoepfe umbruch"><button class="knopf blau" data-form>Bearbeiten</button><button class="knopf zweit rot" data-weg>Fällt ${tageBis(t) === 0 ? 'heute' : tageBis(t) === 1 ? 'morgen' : 'an dem Tag'} weg</button></div>` : ''}`;
    },
  });
  b.el.addEventListener('click', e => {
    const d = e.target.closest('[data-schritt],[data-form],[data-weg],[data-ziel]')?.dataset;
    if (!d) return;
    if (d.schritt) { vibriere(8); return hakeSchritt(t, x, Number(d.schritt)); }
    if ('form' in d) return zu(b, () => festForm(t, x));
    if ('weg' in d) return zu(b, () => aendereFest(t, x, null));
    zu(b, () => ({ gym: () => aktionen.gym(), ablauf: ablaufBlatt, termin: () => terminBlatt(x.von) })[d.ziel]());
  });
}
/** Uhrzeit nur an diesem Tag ändern */
function festForm(t, x) {
  formular({
    titel: x.titel, oben: html`<p class="hinweis">Gilt nur für ${tageBis(t) < 2 ? tagText(t).toLowerCase() : tagText(t)}. Alles andere bleibt stehen.</p>`,
    felder: [[], [{ name: 'start', text: 'Von', art: 'time' }, { name: 'ende', text: 'Bis', art: 'time' }]], werte: { start: alsZeit(x.a), ende: alsZeit(Math.min(x.e, 1439)) },
    speichern(w) {
      const a = inMinuten(w.start), e = inMinuten(w.ende);
      if (a == null || e == null || e <= a) return 'Das Ende muss nach dem Anfang liegen.';
      aendereFest(t, x, { a, e });
    },
  });
}
const alsVorlage = v => ({ start: alsZeit(v.a), ende: alsZeit(v.e), titel: v.titel, ...(v.von && { von: v.von }) });
/**
 * Eine feste Zeit an einem Tag ändern (neu = { a, e }) oder weglassen (null). Der Tag bekommt dafür seine eigene Fassung wie beim Ansagen,
 * mit „Rückgängig“. Schritte aus Abläufen haben keinen Platz in der Vorlage, dort ändert ein Befehl nur diesen Tag.
 */
export function aendereFest(t, x, neu) {
  if (x.ab) {
    const s = jetztStand(hole), r = plane(s, [neu ? { art: 'um', name: x.titel, um: neu.a, tag: t } : { art: 'weg', name: x.titel, tag: t }]);
    return r.leer ? meldung(r.hinweise[0] ?? 'Daran ändert sich nichts.') : uebernimm(r);
  }
  const E = hole('einstellungen'), alt = hole('plan').tage.find(d => d.id === t), V = vorlageFuer(t, E, hole('plan').tage), i = V.findIndex(v => gleich(v, x) && v.a <= x.a && v.e >= x.e), stelle = i >= 0 ? i : V.findIndex(v => gleich(v, x));
  if (stelle < 0) return meldung('Das steht nicht mehr im Plan.');
  const vorlage = V.flatMap((v, n) => (n === stelle ? (neu ? [{ ...v, ...neu }] : []) : [v])).sort((p, q) => p.a - q.a).map(alsVorlage), gym = istGymTitel(x.titel);
  // Termine mit Weg und geänderte Ablauf-Schritte dieses Tages bleiben gemerkt
  const S = new Set((E.ablaeufe ?? []).flatMap(a => a.schritte ?? []).map(s => s.titel?.toLowerCase())), merk = (alt?.befehle ?? []).filter(b => b.art === 'termin' || (['um', 'weg'].includes(b.art) && S.has(b.name?.toLowerCase())));
  const { geaendert: _, ...rest } = alt ?? { bloecke: [], weg: [] };
  uebernimm({ tage: [{ tag: t }], aenderung: { bloecke: [], bloeckeWeg: [], termine: [], termineWeg: [], tageWeg: [], tage: [{ ...rest, id: t, befehle: merk.length ? [{ art: 'vorlage', bloecke: vorlage.filter(v => !v.von) }, ...merk] : [], vorlage, ...(gym && !neu ? { gym: false } : {}) }] } });
}

// ── Freie Zeit ───────────────────────────────────────────
/** l = { a, e }, neu() legt dort einen Block an */
export function freiBlatt(t, l, neu) {
  const F = [...festAm(t).map(v => ({ titel: v.titel, a: v.a, e: v.e })), ...hole('plan').bloecke.filter(b => b.datum === t).map(b => ({ titel: b.titel, a: inMinuten(b.start), e: inMinuten(b.ende) })), ...hole('termine').termine.filter(x => x.datum === t && inMinuten(x.zeit) != null).map(x => ({ titel: x.titel, a: inMinuten(x.zeit), e: inMinuten(x.ende) ?? inMinuten(x.zeit) + 30 }))];
  const vor = F.filter(v => v.e <= l.a + 1).sort((p, q) => q.e - p.e)[0], nach = F.filter(v => v.a >= l.e - 1).sort((p, q) => p.a - q.a)[0];
  const b = blatt({ titel: 'Freizeit', inhalt: html`${kopf(t, l.a, l.e)}<p class="hinweis">Hier ist nichts geplant.</p>${zeilen([vor && { was: 'Davor', text: `${vor.titel}, bis ${um(vor.e)}` }, nach && { was: 'Danach', text: `${nach.titel}, ab ${um(nach.a)}` }])}
    <div class="knoepfe umbruch"><button class="knopf blau" data-neu>Block anlegen</button></div>` });
  b.el.addEventListener('click', e => { if (e.target.closest('[data-neu]')) zu(b, neu); });
}
