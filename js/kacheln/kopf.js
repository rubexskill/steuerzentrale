// Kopfzeile: Datum, Begrüßung, Claude-Limits, Claude-Code-Status
import { html, roh, zeige, $, ICON, PFEIL, sichererLink, zahl, klemme } from '../hilfe.js';
import { hole } from '../speicher.js';
import { langesDatum, tag, uhr, TAGE, tageBis } from '../zeit.js';
import { tagesTyp } from '../vorlage.js';
import { aktionen } from '../akt.js';
import { blatt } from '../blatt.js';

export const dateien = ['einstellungen', 'limits', 'status', 'projekte'];

export const gruss = h => (h < 5 || h >= 23 ? 'Gute Nacht' : h < 12 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend');

/** Zustand eines Limits: Prozent, Text darunter und wie blass der Ring wird (Alter des Werts). */
export function limit(l, jetzt = new Date()) {
  const p = zahl(l?.prozent);
  if (p == null) return { p: null, unter: 'noch kein Wert', blass: 1 };
  const zurueck = l.zurueck ? new Date(l.zurueck) : null;
  const gueltig = zurueck && !Number.isNaN(+zurueck);
  if (gueltig && zurueck <= jetzt) return { p: null, unter: 'neu seit ' + zeitText(zurueck, jetzt), blass: 1 };
  const alt = (jetzt - new Date(l.geaendert ?? 0)) / 36e5;
  const blass = !Number.isFinite(alt) || alt > 24 ? .35 : alt > 5 ? .55 : alt > 1 ? .8 : 1;
  let unter = gueltig ? zeitText(zurueck, jetzt) : '';
  if (l.hinweis) unter = [unter, l.hinweis].filter(Boolean).join(' · ');
  if (blass <= .55 && Number.isFinite(alt) && l.geaendert) unter = 'Stand: vor ' + (alt < 48 ? Math.round(alt) + ' Std' : Math.round(alt / 24) + ' T.');
  return { p: klemme(Math.round(p), 0, 100), unter, blass, uhr: gueltig };
}
const zeitText = (d, jetzt) => {
  const n = tageBis(tag(d), tag(jetzt));
  return n === 0 ? uhr(d) : `${TAGE[d.getDay()]} ${uhr(d)}`;
};

const ring = (p, blass) => {
  const farbe = p >= 90 ? '#FF453A' : p >= 75 ? '#FF9F0A' : '#4A8CF7';
  return roh(`<svg viewBox="0 0 24 24" aria-hidden="true" style="opacity:${blass}"><circle cx="12" cy="12" r="9" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="3.5"/>${p ? `<circle cx="12" cy="12" r="9" fill="none" stroke="${farbe}" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${(p * .5655).toFixed(1)} 56.5" transform="rotate(-90 12 12)"/>` : ''}<text x="12" y="12.300" text-anchor="middle" dominant-baseline="central" fill="#F5F5F7" font-size="7.6" font-weight="700">${p ?? '–'}</text></svg>`);
};

const LIMITS = [['sitzung', 'Sitzungslimit'], ['woche', 'Wochenlimit']];
const limitKnopf = (titel, l) => html`<button data-akt="limits" aria-label="${titel}: ${l.p == null ? 'noch kein Wert' : l.p + ' Prozent'}">${ring(l.p, l.blass)}<em>${titel.replace('limit', '\u00adlimit')}</em><span><b>${titel} ${l.p == null ? '–' : l.p + ' %'}</b><small class="ziffern">${l.uhr && l.blass > .55 ? 'neu ab ' : ''}${l.unter}</small></span></button>`;

const ALT = 40 * 60e3;   // ohne Lebenszeichen gilt eine Sitzung danach als beendet (wie in werkzeuge/melden.mjs)
const kurz = s => String(s ?? '').toLowerCase().replace(/\/+$/, '').split('/').at(-1);
/** Name aus der Projekt-Kachel, wenn das Repo dort vorkommt, sonst der Repo-Name */
const projektName = (repo, projekte) => projekte.find(p => repo && [p.repo, p.app].some(x => String(x ?? '').toLowerCase().split(/[/?#]/).includes(kurz(repo))))?.name ?? repo;
/** Laufende Claude-Code-Sitzungen: [{ name, link }], die neueste zuerst. */
export function sitzungen(s, projekte = [], jetzt = Date.now()) {
  if (s.sitzungen) return Object.values(s.sitzungen).filter(x => jetzt - Date.parse(x?.geaendert) < ALT).sort((a, b) => b.geaendert.localeCompare(a.geaendert)).map(x => ({ name: projektName(x.repo, projekte) || 'läuft', link: sichererLink(x.link), seit: x.seit }));
  // Von Hand gemeldet (melden.mjs baut …): Wer sich nicht abmeldet, gilt nach 24 Stunden als fertig.
  return s.laeuft === true && !(jetzt - Date.parse(s.geaendert) > 864e5) ? [{ name: s.titel || 'läuft', link: sichererLink(s.link) }] : [];
}
const laeuft = () => sitzungen(hole('status'), hole('projekte').projekte ?? []);

export function zeichne() {
  const d = new Date(), { profil, ferien } = hole('einstellungen');
  zeige($('#gruss'), html`<p>${langesDatum(d)} · ${tagesTyp(tag(d), ferien).name}</p><h1>${gruss(d.getHours())}, ${profil.name || 'Ruben'}</h1>`);

  const L = hole('limits'), S = laeuft(), [s] = S, namen = [...new Set(S.map(x => x.name))];
  const text = s ? html`<span class="eine"><span class="lang">Claude Code baut: </span>${namen.length > 1 ? `${namen[0]} +${namen.length - 1}` : namen[0]} ${s.link && S.length === 1 ? PFEIL : ''}</span>` : html`<span class="eine">Claude Code: frei</span>`;
  const inhalt = html`<i class="${s ? 'an' : ''}"></i>${text}`;
  $('#pille').classList.toggle('laeuft', !!s);
  zeige($('#pille'), html`${LIMITS.map(([k, titel]) => limitKnopf(titel, limit(L[k])))}
    ${S.length === 1 && s.link ? html`<a class="baut" href="${s.link}" target="_blank" rel="noopener">${inhalt}</a>` : html`<button class="baut" data-akt="limits">${inhalt}</button>`}`);
  zeige($('#mikro'), ICON.mikro);
}

/** Nur zum Nachsehen: Die Werte schreibt Claude Code selbst (werkzeuge/melden.mjs), eintragen muss man nichts. */
aktionen.limits = () => blatt({
  titel: 'Claude', dateien: ['limits', 'status', 'projekte'],
  inhalt: () => {
    const L = hole('limits'), S = laeuft();
    return html`<div class="gruppe">${LIMITS.map(([k, titel]) => { const l = limit(L[k]), g = new Date(L[k]?.geaendert ?? NaN); return html`<div class="gzl limitzl">${ring(l.p, l.blass)}<span class="links text">${titel}<small>${[l.uhr && `neu ab ${zeitText(new Date(L[k].zurueck), new Date())}`, L[k]?.hinweis, l.p != null && !Number.isNaN(+g) && `Stand ${zeitText(g, new Date())}`].filter(Boolean).join(' · ') || l.unter}</small></span><b>${l.p == null ? '–' : l.p + ' %'}</b></div>`; })}</div>
      <h3>Claude Code</h3><div class="gruppe">${S.length ? S.map(s => { const z = html`<i class="punkt an"></i><span class="links text">${s.name}${s.seit ? html`<small>seit ${zeitText(new Date(s.seit), new Date())}</small>` : ''}</span>`; return s.link ? html`<a class="gzl" href="${s.link}" target="_blank" rel="noopener">${z}${PFEIL}</a>` : html`<div class="gzl">${z}</div>`; }) : html`<div class="gzl"><i class="punkt"></i><span class="links">Frei</span></div>`}</div>
      <p class="hinweis">Kommt von selbst, sobald Claude Code läuft.</p>`;
  },
});
