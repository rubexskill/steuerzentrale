// Gym & Health: Körpermodell + vier Werte-Kacheln im Stil von Athlytic
import { html, zeige, $, klemme, zahl, ICON } from '../hilfe.js';
import { hole } from '../speicher.js';
import { aktuell, trainingsAus } from '../gesundheit.js';
import { tag, wochentage, tageBis, datumVon, TAGE, istTag, dauerText } from '../zeit.js';
import { aktionen } from '../akt.js';
import { blatt } from '../blatt.js';
import { arten, loesche } from '../eintraege.js';
import { koerper, belastet, fehlend } from '../koerper.js';

export const dateien = ['gym'];
arten.training = { datei: 'gym', feld: 'trainings', name: 'Training', titel: t => t.art || 'Training' };

const stufe = (n, liste) => (n == null ? '' : liste.find(([bis]) => n < bis)[1]);
const komma = n => n.toFixed(1).replace('.', ',');

/** Anzeige der vier Werte; eigene Untertitel aus den Daten gewinnen. */
export function werte(w) {
  const [e, s, b, k] = [zahl(w.erholung), zahl(w.schlaf), zahl(w.belastung), zahl(w.energie)];
  const ziel = Array.isArray(w.belastungZiel) ? w.belastungZiel.map(zahl) : [4, 6.5];
  return [
    { name: 'ERHOLUNG', z: e, e: '%', farbe: !e ? '#8E8E93' : e >= 60 ? '#7EE787' : e >= 35 ? '#FFD60A' : '#FF6961', u: w.erholungText || stufe(e, [[35, 'Pause'], [60, 'Mäßig'], [Infinity, 'Bereit']]), p: e, offen: e === 0 && !!w.erholungText },
    { name: 'SCHLAF', z: s, e: '%', farbe: '#B9B6FF', u: w.schlafText || (s == null ? '' : 'letzte Nacht'), p: s },
    { name: 'BELASTUNG', z: b == null ? null : komma(b), e: '/10', farbe: b == null || b < ziel[0] ? '#8E8E93' : b <= ziel[1] ? '#7EE787' : '#FF9F0A', u: w.belastungText || stufe(b, [[ziel[0] || 4, 'Niedrig'], [(ziel[1] || 6.5) + .01, 'Im Ziel'], [Infinity, 'Hoch']]), p: b == null ? null : b * 10, ziel },
    { name: 'ENERGIE', z: k == null ? null : Math.round(k), e: '', farbe: '#F7B26A', u: w.energieText || 'kcal', p: k == null ? null : k / (zahl(w.energieZiel) || 2600) * 100 },
  ];
}

const trainings = () => [...hole('gym').trainings, ...trainingsAus()];
/** Werte aus dem Kurzbefehl im Format der vier Felder. */
function ausHealth(g) {
  return { datum: g.datum, erholung: g.erholung, schlaf: g.schlaf, belastung: g.belastung, energie: g.energie, energieZiel: g.energieZiel, belastungZiel: g.ziel ?? [4, 6.5],
    erholungText: g.erholungOffen ? 'noch nicht berechnet' : '', schlafText: g.schlafMin ? `${Math.floor(g.schlafMin / 60)} h ${g.schlafMin % 60} min` : '', energieText: g.schritte != null ? `${g.schritte.toLocaleString('de-DE')} Schr.` : '' };
}

export function zeichne() {
  const heute = tag(), woche = wochentage(heute), g = aktuell(heute), w = g ? ausHealth(g) : hole('gym').werte;
  const p = belastet(trainings(), woche[0], heute), fehlt = fehlend(p), etwas = Object.keys(p).length > 0;
  const leer = werte(w).every(x => x.z == null);
  const alt = istTag(w.datum) ? tageBis(heute, w.datum) : 0;
  const stand = alt <= 0 ? 'diese Woche' : alt === 1 ? 'Werte von gestern' : `Werte: vor ${alt} T.`;
  zeige($('#gym'), html`<div class="kopfzeile"><button class="titel gross" data-akt="gym">Gym &amp; Health</button><span class="neben">${stand}</span></div>
    <div class="gyminnen tipp" data-akt="gym" role="button" tabindex="0" aria-label="Gym-Werte und Trainings öffnen"><span class="koerper"></span>
    <div class="werte">${werte(w).map(x => html`<div class="wert"><span class="wn">${x.name}</span>
      <span class="wz" style="color:${x.farbe}">${x.z ?? '–'}${x.e && x.z != null ? html`<small>${x.e}</small>` : ''}</span><span class="wu ${x.offen ? 'zweizeilig' : 'eine'}">${x.z == null ? 'noch leer' : x.u}</span>
      <span class="balken" ${x.offen ? 'hidden' : ''}>${x.ziel ? html`<u style="left:${klemme(x.ziel[0] * 10, 0, 100)}%;width:${klemme((x.ziel[1] - x.ziel[0]) * 10, 0, 100)}%"></u>` : ''}<i style="width:${klemme(x.p ?? 0, 0, 100)}%;background:${x.farbe}"></i></span></div>`)}
      <p class="fehlt eine">${leer ? 'Kommt aus Apple Health' : !etwas ? 'Noch kein Training' : fehlt.length ? html`Fehlt: <b>${fehlt.slice(0, 2).join(', ')}${fehlt.length > 2 ? ` +${fehlt.length - 2}` : ''}</b>` : 'Alles trainiert diese Woche 💪'}</p></div></div>`);
  zeige($('#gym .koerper'), koerper(p));
  offen?.sanft();
}

let offen = null;
aktionen.gym = () => {
  if (offen) return;
  const inhalt = () => {
    const alle = trainings(), woche = wochentage(tag()), p = belastet(alle, woche[0], woche[6]), g = aktuell();
    const diese = alle.filter(t => t.datum >= woche[0] && t.datum <= woche[6]).sort((a, b) => b.datum.localeCompare(a.datum)), fehlt = fehlend(p);
    const schaetz = [g?.schlafGeschaetzt && g.schlaf != null && 'Schlaf', g?.erholungGeschaetzt && g.erholung != null && 'Erholung', g?.belastungGeschaetzt && g.belastung != null && 'Belastung'].filter(Boolean);
    return html`<div class="zweikoerper"><figure>${koerper(p)}vorne</figure><figure>${koerper(p, 'hinten')}hinten</figure></div>
      ${diese.length ? html`<p class="hinweis" style="text-align:center">${fehlt.length ? html`Fehlt diese Woche: <b style="color:var(--orange)">${fehlt.join(', ')}</b>` : 'Diese Woche war alles dran.'}</p>
      <h3>Diese Woche</h3><div class="gruppe">${diese.map(t => html`<div class="gzl"><span class="links">${t.name || t.art || 'Training'}<small>${TAGE[datumVon(t.datum).getDay()]}${t.min ? ` · ${dauerText(t.min)}` : ''}${t.notiz ? ' · ' + t.notiz : ''}</small></span>${t.auto ? '' : html`<button class="rund" data-weg="${t.id}" aria-label="Training löschen">${ICON.zu}</button>`}</div>`)}</div>` : ''}
      ${g ? html`<h3>Werte</h3><div class="gruppe">${[['Schlaf', g.schlafMin && `${Math.floor(g.schlafMin / 60)} h ${g.schlafMin % 60} min`], ['Schritte', g.schritte?.toLocaleString('de-DE')], ['Aktive Energie', g.energie != null && `${g.energie.toLocaleString('de-DE')} kcal`], ['HRV', g.hrv && `${g.hrv} ms`], ['Ruhepuls', g.ruhepuls && `${g.ruhepuls} Schläge/min`]].filter(([, v]) => v).map(([n, v]) => html`<div class="gzl"><span class="links">${n}</span><b>${v}</b></div>`)}</div>
      ${schaetz.length ? html`<p class="hinweis">${schaetz.join(', ').replace(/, ([^,]*)$/, ' und $1')}: vom Dashboard geschätzt, weil ein Wert von Athlytic fehlt. Unter „Kurzbefehl und Passwort“ → „Erkannte Felder“ siehst du, was ankommt.</p>` : ''}`
        : html`<p class="hinweis" style="text-align:center">Die Werte kommen automatisch aus Apple Health.</p>`}
      <button class="knopf zweit" data-akt="gesundheit" style="flex:none">${g ? 'Kurzbefehl und Passwort' : 'Einmal einrichten'}</button>`;
  };
  offen = blatt({ titel: 'Gym & Health', inhalt, beimZu: () => { offen = null; } });
  offen.el.addEventListener('click', e => { const k = e.target.closest('[data-weg]'); if (k) loesche([['training', k.dataset.weg]]); });
};
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('gyminnen')) { e.preventDefault(); aktionen.gym(); } });
