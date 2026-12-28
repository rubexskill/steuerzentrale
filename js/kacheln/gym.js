// Gym & Health: Körpermodell + vier Werte-Kacheln im Stil von Athlytic
import { html, zeige, $, klemme, zahl, ICON, PFEIL } from '../hilfe.js';
import { hole } from '../speicher.js';
import { aktuell, trainingsAus } from '../gesundheit.js';
import { tag, plusTage, wochentage, tageBis, datumVon, TAGE, TAGE_LANG, istTag, dauerText, alsZeit, kurzZeit, inMinuten, jetztMinuten, kurzesDatum } from '../zeit.js';
import { gymDaten, gymGelesen, naechstes, trainingAm, wegZumGym } from '../gymdaten.js';
import { hatPlan, istGymTitel } from '../gymplan.js';
import { vorlageFuer } from '../vorlage.js';
import { aktionen } from '../akt.js';
import { blatt, meldung } from '../blatt.js';
import { festAm, festBlatt, blockBlatt, tagText } from '../info.js';
import { arten, loesche } from '../eintraege.js';
import { koerper, belastet, fehlend } from '../koerper.js';

export const dateien = ['gym', 'plan', 'termine', 'einstellungen'];
// iOS kann aus einer App vom Home-Bildschirm keine andere solche App öffnen. Ein Link landet in einer halben Safari-Ansicht. Darum steht hier alles direkt,
// und den Link gibt es nur im normalen Browser.
const GYMAPP = '../gym/?von=dashboard#heute', alsApp = navigator.standalone === true;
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

const tagName = t => ({ 0: 'Heute', 1: 'Morgen' })[tageBis(t)] ?? TAGE[datumVon(t).getDay()];
/** Uhrzeit im Tagesplan: [von, bis] in Minuten, ohne Platz null */
function zeitAm(t) {
  const b = hole('plan').bloecke.find(b => b.datum === t && istGymTitel(b.titel ?? '')), v = !b && vorlageFuer(t, hole('einstellungen'), hole('plan').tage).find(v => istGymTitel(v.titel));
  return b ? [inMinuten(b.start), inMinuten(b.ende)] : v ? [v.a, v.e] : null;
}
/** Die Zeile zum Training: { kurz, name, zeit, lang } */
function training() {
  const g = gymDaten(), heute = tag();
  if (!hatPlan(g)) return null;
  const x = naechstes(), fertig = (g.stand?.letzteEinheiten ?? []).find(e => e?.datum === heute);
  if (fertig) return { wann: 'Heute geschafft', name: String(fertig.name ?? 'Training'), zeit: x ? `dann ${tagName(x.datum)} ${x.name}` : '' };
  if (!x) return { wann: '', name: 'Kein Training geplant', zeit: '' };
  const z = zeitAm(x.datum);
  return { wann: tagName(x.datum), name: x.name, zeit: z ? `${kurzZeit(alsZeit(z[0]))}–${kurzZeit(alsZeit(z[1]))}` : 'kein Platz im Plan', minuten: x.minuten, lauf: x.lauf, datum: x.datum, voll: !z };
}
const streak = () => { const s = gymDaten().stand, w = zahl(s?.wochenInFolge), n = zahl(s?.einheitenDieseWoche), z = zahl(gymDaten().plan?.regeln?.proWoche); return { w, n, z }; };
const erstesZiel = () => (gymDaten().ziele?.ziele ?? []).find(z => z?.titel && !z.fertig);
const zielText = z => [z.start != null && z.ziel != null ? `${String(z.start).replace('.', ',')} → ${String(z.ziel).replace('.', ',')}${z.einheit ? ' ' + z.einheit : ''}` : '', istTag(z.bis) ? `bis ${kurzesDatum(z.bis)}` : ''].filter(Boolean).join(' ');

export function zeichne() {
  const heute = tag(), woche = wochentage(heute), g = aktuell(heute), w = g ? ausHealth(g) : hole('gym').werte;
  const p = belastet(trainings(), woche[0], heute), fehlt = fehlend(p), etwas = Object.keys(p).length > 0;
  const leer = werte(w).every(x => x.z == null);
  const alt = istTag(w.datum) ? tageBis(heute, w.datum) : 0;
  const stand = alt <= 0 ? 'diese Woche' : alt === 1 ? 'Werte von gestern' : `Werte: vor ${alt} T.`;
  const T = training(), S = streak(), Z = erstesZiel(), prio = (gymDaten().ziele?.prioritaeten ?? []).map(p => p?.name).filter(Boolean);
  zeige($('#gym'), html`<div class="kopfzeile"><button class="titel gross" data-akt="gym">Gym &amp; Health</button><button class="neben gross" data-akt="gym">${S.w ? html`🔥 ${S.w} Wo. in Folge` : S.n != null && S.z ? `${S.n} von ${S.z} diese Woche` : !T && gymGelesen() && !alt ? 'Plan fehlt ›' : stand}</button></div>
    ${T ? html`<button class="gymheute" data-akt="gym"><span class="eine"><b>${T.wann ? T.wann + ': ' : ''}${T.name}</b></span><small class="${T.voll ? 'voll' : ''}">${T.zeit}</small></button>
      ${Z || prio.length ? html`<p class="gymziel eine">${Z ? html`Ziel: <b>${Z.titel}</b> ${zielText(Z)}` : html`Zuerst: <b>${prio.slice(0, 3).join(', ')}</b>`}</p>` : ''}` : ''}
    <div class="gyminnen tipp" data-akt="gym" role="button" tabindex="0" aria-label="Training und Werte ansehen"><span class="koerper"></span>
    <div class="werte">${werte(w).map(x => html`<div class="wert"><span class="wn">${x.name}</span>
      <span class="wz" style="color:${x.farbe}">${x.z ?? '–'}${x.e && x.z != null ? html`<small>${x.e}</small>` : ''}</span><span class="wu ${x.offen ? 'zweizeilig' : 'eine'}">${x.z == null ? 'noch leer' : x.u}</span>
      <span class="balken" ${x.offen ? 'hidden' : ''}>${x.ziel ? html`<u style="left:${klemme(x.ziel[0] * 10, 0, 100)}%;width:${klemme((x.ziel[1] - x.ziel[0]) * 10, 0, 100)}%"></u>` : ''}<i style="width:${klemme(x.p ?? 0, 0, 100)}%;background:${x.farbe}"></i></span></div>`)}
      <p class="fehlt eine">${leer ? 'Kommt aus Apple Health' : !etwas ? 'Noch kein Training' : fehlt.length ? html`Fehlt: <b>${fehlt.slice(0, 2).join(', ')}${fehlt.length > 2 ? ` +${fehlt.length - 2}` : ''}</b>` : 'Alles trainiert diese Woche 💪'}</p></div></div>`);
  zeige($('#gym .koerper'), koerper(p));
  offen?.sanft();
}

/** Alles aus der Gym-App fürs Fenster: Woche, Streak, Ziele, Prioritäten, Fortschritt */
function ausGymApp() {
  const g = gymDaten(), S = streak(), heute = tag();
  if (!hatPlan(g)) return html`<p class="hinweis">In der Gym-App liegt noch kein eigener Plan. Übernimm dort den Plan aus dem Trainer-Chat oder ändere den Beispielplan. Danach stehen deine Trainings hier und im Tagesplan, mit passender Uhrzeit.</p>`;
  const tage = Array.from({ length: 7 }, (_, i) => plusTage(heute, i)).map(t => ({ t, x: trainingAm(t) })).filter(y => y.x), Z = (g.ziele?.ziele ?? []).filter(z => z?.titel && !z.fertig), P = (g.ziele?.prioritaeten ?? []).filter(p => p?.name), U = [...(g.stand?.uebungen ?? [])].filter(u => zahl(u?.trendProzent) != null).sort((a, b) => b.trendProzent - a.trendProzent);
  return html`<h3>Training</h3><div class="gruppe">${tage.map(({ t, x }) => { const z = zeitAm(t); return html`<button class="gzl" data-training="${t}"><span class="links">${x.name}<small>${tageBis(t) < 2 ? tagName(t) : TAGE_LANG[datumVon(t).getDay()]} · ${z ? `${kurzZeit(alsZeit(z[0]))}–${kurzZeit(alsZeit(z[1]))}` : 'kein Platz im Plan'}</small></span><small>${dauerText(x.minuten)}${x.lauf ? '' : ` + Weg`}</small></button>`; })}${tage.length ? '' : html`<div class="gzl"><span class="links">Die nächsten 7 Tage ist nichts geplant</span></div>`}</div>
    ${S.w != null || S.n != null ? html`<h3>Streak</h3><div class="gruppe"><div class="gzl"><span class="links">${S.w ? `🔥 ${S.w} ${S.w === 1 ? 'Woche' : 'Wochen'} in Folge` : 'Diese Woche zählt'}</span><small>${S.n ?? 0}${S.z ? ` von ${S.z}` : ''} diese Woche</small></div></div>` : ''}
    ${Z.length ? html`<h3>Ziele</h3><div class="gruppe">${Z.slice(0, 4).map(z => html`<div class="gzl"><span class="links">${z.titel}<small>${zielText(z)}</small></span></div>`)}</div>` : ''}
    ${P.length ? html`<h3>Prioritäten</h3><div class="gruppe">${P.slice(0, 5).map((p, i) => html`<div class="gzl"><span class="links">${i + 1}. ${p.name}</span></div>`)}</div>` : ''}
    ${U.length ? html`<h3>Fortschritt</h3><div class="gruppe">${U.slice(0, 5).map(u => html`<div class="gzl"><span class="links">${u.uebung}</span><b style="color:${u.trendProzent > 0 ? '#30D158' : 'var(--grau)'}">${u.trendProzent > 0 ? '+' : ''}${String(u.trendProzent).replace('.', ',')} %</b></div>`)}</div>` : ''}`;
}

let offen = null;
aktionen.gym = () => {
  if (offen) return;
  const inhalt = () => {
    const alle = trainings(), woche = wochentage(tag()), p = belastet(alle, woche[0], woche[6]), g = aktuell();
    const diese = alle.filter(t => t.datum >= woche[0] && t.datum <= woche[6]).sort((a, b) => b.datum.localeCompare(a.datum)), fehlt = fehlend(p);
    const schaetz = [g?.schlafGeschaetzt && g.schlaf != null && 'Schlaf', g?.erholungGeschaetzt && g.erholung != null && 'Erholung', g?.belastungGeschaetzt && g.belastung != null && 'Belastung'].filter(Boolean);
    return html`${ausGymApp()}${alsApp ? html`<p class="hinweis">Trainieren und eintragen: Öffne die Gym-App über ihr Symbol auf dem Home-Bildschirm.</p>` : html`<a class="knopf zweit" style="flex:none" href="${GYMAPP}">In der Gym-App öffnen</a>`}<div class="zweikoerper"><figure>${koerper(p)}vorne</figure><figure>${koerper(p, 'hinten')}hinten</figure></div>
      ${diese.length ? html`<p class="hinweis" style="text-align:center">${fehlt.length ? html`Fehlt diese Woche: <b style="color:var(--orange)">${fehlt.join(', ')}</b>` : 'Diese Woche war alles dran.'}</p>
      <h3>Diese Woche</h3><div class="gruppe">${diese.map(t => html`<div class="gzl"><span class="links">${t.name || t.art || 'Training'}<small>${TAGE[datumVon(t.datum).getDay()]}${t.min ? ` · ${dauerText(t.min)}` : ''}${t.notiz ? ' · ' + t.notiz : ''}</small></span>${t.auto ? '' : html`<button class="rund" data-weg="${t.id}" aria-label="Training löschen">${ICON.zu}</button>`}</div>`)}</div>` : ''}
      ${g ? html`<h3>Werte</h3><div class="gruppe">${[['Schlaf', g.schlafMin && `${Math.floor(g.schlafMin / 60)} h ${g.schlafMin % 60} min`], ['Schritte', g.schritte?.toLocaleString('de-DE')], [g.energieName, g.energie != null && `${g.energie.toLocaleString('de-DE')} kcal`], ['HRV', g.hrv && `${g.hrv} ms`], ['Ruhepuls', g.ruhepuls && `${g.ruhepuls} Schläge/min`]].filter(([, v]) => v).map(([n, v]) => html`<div class="gzl"><span class="links">${n}</span><b>${v}</b></div>`)}</div>
      ${schaetz.length ? html`<p class="hinweis">${schaetz.join(', ').replace(/, ([^,]*)$/, ' und $1')}: vom Dashboard geschätzt, weil ein Wert von Athlytic fehlt. Unter „Kurzbefehl und Passwort“ → „Erkannte Felder“ siehst du, was ankommt.</p>` : ''}`
        : html`<p class="hinweis" style="text-align:center">Die Werte kommen automatisch aus Apple Health.</p>`}
      <button class="knopf zweit" data-akt="gesundheit" style="flex:none">${g ? 'Kurzbefehl und Passwort' : 'Einmal einrichten'}</button>`;
  };
  offen = blatt({ titel: 'Gym & Health', art: 'gross', dateien: ['plan', 'termine', 'einstellungen'], inhalt, beimZu: () => { offen = null; } });
  offen.el.addEventListener('click', e => {
    const n = e.target.closest('[data-training]')?.dataset.training, x = n && festAm(n).find(x => istGymTitel(x.titel));
    const eigen = n && hole('plan').bloecke.find(b => b.datum === n && istGymTitel(b.titel ?? ''));
    if (eigen) return blockBlatt(eigen.id);
    if (n) return x ? festBlatt(n, x) : meldung(`Dafür ist ${tagText(n)} kein Platz. Mach im Tagesplan etwas frei.`);
    const k = e.target.closest('[data-weg]'); if (k) loesche([['training', k.dataset.weg]]);
  });
};
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('gyminnen')) { e.preventDefault(); aktionen.gym(); } });
