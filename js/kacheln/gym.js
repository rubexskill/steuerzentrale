// Gym & Health: Körpermodell + vier Werte-Kacheln im Stil von Athlytic
import { html, zeige, $, klemme, zahl, ICON } from '../hilfe.js';
import { hole, setze, speichere, entferne } from '../speicher.js';
import { tag, wochentage, tageBis, datumVon, TAGE, istTag } from '../zeit.js';
import { aktionen } from '../akt.js';
import { blatt, formular, meldung } from '../blatt.js';
import { arten, loesche } from '../eintraege.js';
import { koerper, belastet, fehlend, TRAININGS } from '../koerper.js';

export const dateien = ['gym'];
arten.training = { datei: 'gym', feld: 'trainings', name: 'Training', titel: t => t.art || 'Training' };

const stufe = (n, liste) => (n == null ? '' : liste.find(([bis]) => n < bis)[1]);
const komma = n => n.toFixed(1).replace('.', ',');

/** Anzeige der vier Werte; eigene Untertitel aus den Daten gewinnen. */
export function werte(w) {
  const [e, s, b, k] = [zahl(w.erholung), zahl(w.schlaf), zahl(w.belastung), zahl(w.energie)];
  const ziel = Array.isArray(w.belastungZiel) ? w.belastungZiel.map(zahl) : [4, 6.5];
  return [
    { name: 'ERHOLUNG', z: e, e: '%', farbe: e == null ? '#8E8E93' : e >= 60 ? '#7EE787' : e >= 35 ? '#FFD60A' : '#FF6961', u: w.erholungText || stufe(e, [[35, 'Pause'], [60, 'Mäßig'], [Infinity, 'Bereit']]), p: e },
    { name: 'SCHLAF', z: s, e: '%', farbe: '#B9B6FF', u: w.schlafText || (s == null ? '' : 'letzte Nacht'), p: s },
    { name: 'BELASTUNG', z: b == null ? null : komma(b), e: '/10', farbe: b == null || b < ziel[0] ? '#8E8E93' : b <= ziel[1] ? '#7EE787' : '#FF9F0A', u: w.belastungText || stufe(b, [[ziel[0] || 4, 'Niedrig'], [(ziel[1] || 6.5) + .01, 'Im Ziel'], [Infinity, 'Hoch']]), p: b == null ? null : b * 10, ziel },
    { name: 'ENERGIE', z: k == null ? null : Math.round(k), e: '', farbe: '#F7B26A', u: 'kcal', p: k == null ? null : k / (zahl(w.energieZiel) || 2600) * 100 },
  ];
}

export function zeichne() {
  const { werte: w, trainings } = hole('gym'), heute = tag(), woche = wochentage(heute);
  const p = belastet(trainings, woche[0], heute), fehlt = fehlend(p), etwas = Object.keys(p).length > 0;
  const alt = istTag(w.datum) ? tageBis(heute, w.datum) : 0;
  const stand = alt <= 0 ? 'diese Woche' : alt === 1 ? 'Werte von gestern' : `Werte: vor ${alt} T.`;
  zeige($('#gym'), html`<div class="kopfzeile"><button class="titel gross" data-akt="gym">Gym &amp; Health</button><span class="neben">${stand}</span></div>
    <div class="gyminnen tipp" data-akt="gym" role="button" tabindex="0" aria-label="Gym-Werte und Trainings öffnen"><span class="koerper"></span>
    <div class="werte">${werte(w).map(x => html`<div class="wert"><span class="wn">${x.name}</span>
      <span class="wz" style="color:${x.farbe}">${x.z ?? '–'}${x.e && x.z != null ? html`<small>${x.e}</small>` : ''}</span><span class="wu eine">${x.z == null ? 'eintragen' : x.u}</span>
      <span class="balken">${x.ziel ? html`<u style="left:${klemme(x.ziel[0] * 10, 0, 100)}%;width:${klemme((x.ziel[1] - x.ziel[0]) * 10, 0, 100)}%"></u>` : ''}<i style="width:${klemme(x.p ?? 0, 0, 100)}%;background:${x.farbe}"></i></span></div>`)}
      <p class="fehlt eine">${!etwas ? 'Noch kein Training' : fehlt.length ? html`Fehlt: <b>${fehlt.slice(0, 2).join(', ')}${fehlt.length > 2 ? ` +${fehlt.length - 2}` : ''}</b>` : 'Alles trainiert diese Woche 💪'}</p></div></div>`);
  zeige($('#gym .koerper'), koerper(p));
  offen?.sanft();
}

let offen = null;
aktionen.gym = () => {
  if (offen) return;
  const inhalt = () => {
    const { trainings } = hole('gym'), woche = wochentage(tag()), p = belastet(trainings, woche[0], woche[6]);
    const diese = trainings.filter(t => t.datum >= woche[0] && t.datum <= woche[6]).sort((a, b) => b.datum.localeCompare(a.datum)), fehlt = fehlend(p);
    return html`<div class="zweikoerper"><figure>${koerper(p)}vorne</figure><figure>${koerper(p, 'hinten')}hinten</figure></div>
      <p class="hinweis" style="text-align:center">${fehlt.length ? html`Fehlt diese Woche: <b style="color:var(--orange)">${fehlt.join(', ')}</b>` : 'Diese Woche war alles dran.'}</p>
      <h3>Training heute eintragen</h3><div class="auswahl">${Object.keys(TRAININGS).map(a => html`<button data-art="${a}">${a}</button>`)}</div>
      ${diese.length ? html`<h3>Diese Woche</h3><div class="gruppe">${diese.map(t => html`<div class="gzl"><span class="links">${t.art || 'Training'}<small>${TAGE[datumVon(t.datum).getDay()]}${t.notiz ? ' · ' + t.notiz : ''}</small></span><button class="rund" data-weg="${t.id}" aria-label="Training löschen">${ICON.zu}</button></div>`)}</div>` : ''}
      <button class="knopf zweit" data-werte style="flex:none">Werte aus Athlytic eintragen</button>
      <p class="hinweis">Am einfachsten: Schick Claude einen Screenshot aus Athlytic, dann stehen die Werte beim nächsten Abgleich hier.</p>`;
  };
  offen = blatt({ titel: 'Gym & Health', inhalt, beimZu: () => { offen = null; } });
  const b = offen;
  b.el.addEventListener('click', e => {
    const k = e.target.closest('[data-art],[data-weg],[data-werte]');
    if (!k) return;
    if (k.dataset.art) { const t = speichere('gym', 'trainings', { datum: tag(), art: k.dataset.art }); meldung(`${k.dataset.art} eingetragen`, { text: 'Rückgängig', tu: () => entferne('gym', 'trainings', t.id) }); }
    else if (k.dataset.weg) loesche([['training', k.dataset.weg]]);
    else { b.zu(); werteForm(); }
  });
};

function werteForm() {
  const w = hole('gym').werte, frisch = w.datum === tag();
  const m = /^(\d+) h(?: (\d+) min)?$/.exec(w.schlafText ?? '');
  formular({
    titel: 'Werte von heute',
    felder: [[{ name: 'erholung', text: 'Erholung %', zahl: true }, { name: 'belastung', text: 'Belastung /10', zahl: true }],
      [{ name: 'schlaf', text: 'Schlaf %', zahl: true }, { name: 'h', text: 'Stunden', zahl: true }, { name: 'min', text: 'Minuten', zahl: true }],
      [{ name: 'energie', text: 'Energie kcal', zahl: true }, { name: 'energieZiel', text: 'Ziel kcal', zahl: true }]],
    werte: { ...(frisch ? { ...w, h: m?.[1], min: m?.[2] } : { energieZiel: w.energieZiel }) },
    speichern(x) {
      const n = Object.fromEntries(Object.entries(x).map(([k, v]) => [k, zahl(v)]));
      for (const [k, max] of [['erholung', 100], ['schlaf', 100], ['belastung', 10]]) if (n[k] != null && (n[k] < 0 || n[k] > max)) return `${k[0].toUpperCase() + k.slice(1)} geht von 0 bis ${max}.`;
      if (Object.entries(x).some(([k, v]) => v !== '' && n[k] == null)) return 'Bitte nur Zahlen eintragen.';
      const { erholung, schlaf, belastung, energie, energieZiel } = n;
      setze('gym', 'werte', { belastungZiel: w.belastungZiel ?? [4, 6.5], datum: tag(), erholung, schlaf, belastung, energie, energieZiel, schlafText: n.h != null ? `${n.h} h${n.min ? ` ${n.min} min` : ''}` : '' });
    },
  });
}
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('gyminnen')) { e.preventDefault(); aktionen.gym(); } });
