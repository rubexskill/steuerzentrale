// Kopfzeile: Datum, Begrüßung, Claude-Limits, Claude-Code-Status
import { html, roh, zeige, $, ICON, PFEIL, sichererLink, zahl, klemme } from '../hilfe.js';
import { hole, setze } from '../speicher.js';
import { langesDatum, tag, uhr, TAGE, tageBis, plusTage, istTag } from '../zeit.js';
import { aktionen } from '../akt.js';
import { formular } from '../blatt.js';

export const dateien = ['einstellungen', 'limits', 'status'];

export function tagesArt(t, ferien) {
  const f = ferien.find(x => istTag(x.von) && istTag(x.bis) && t >= x.von && t <= x.bis);
  if (f) return f.name || 'Ferien';
  return [0, 6].includes(new Date(t + 'T12:00').getDay()) ? 'Wochenende' : 'Schultag';
}
export const gruss = h => (h >= 5 && h < 12 ? 'Guten Morgen' : h >= 12 && h < 18 ? 'Guten Tag' : 'Guten Abend');

/** Zustand eines Limits: Prozent, Text darunter und wie blass der Ring wird (Alter des Werts). */
export function limit(l, jetzt = new Date()) {
  const p = zahl(l?.prozent);
  if (p == null) return { p: null, unter: 'antippen', blass: 1 };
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

const limitKnopf = (name, titel, l, mitZurueck) => html`<button data-akt="limits" aria-label="${titel} eintragen">${ring(l.p, l.blass)}<em>${titel}</em><span><b>${titel} ${l.p == null ? '–' : l.p + ' %'}</b><small class="ziffern">${mitZurueck && l.uhr && l.blass > .55 ? 'zurück um ' : ''}${l.unter}</small></span></button>`;

export function zeichne() {
  const d = new Date(), { profil, ferien } = hole('einstellungen');
  zeige($('#gruss'), html`<p>${langesDatum(d)} · ${tagesArt(tag(d), ferien)}</p><h1>${gruss(d.getHours())}, ${profil.name || 'Ruben'}</h1>`);

  const L = hole('limits'), s = hole('status');
  // Wenn ein Agent vergisst, sich abzumelden, gilt er nach 24 Stunden als fertig.
  const an = s.laeuft === true && !(Date.now() - Date.parse(s.geaendert) > 864e5);
  const link = sichererLink(s.link);
  const text = an ? html`<span class="eine"><span class="lang">Claude Code baut: </span>${s.titel || 'läuft'} ${link ? PFEIL : ''}</span>` : html`<span class="eine">Claude Code: frei</span>`;
  const inhalt = html`<i class="${an ? 'an' : ''}"></i>${text}`;
  zeige($('#pille'), html`${limitKnopf('sitzung', 'Sitzung', limit(L.sitzung), true)}${limitKnopf('woche', 'Woche', limit(L.woche))}
    ${link ? html`<a class="baut" href="${link}" target="_blank" rel="noopener">${inhalt}</a>` : html`<span class="baut">${inhalt}</span>`}`);
  zeige($('#mikro'), ICON.mikro);
}

aktionen.limits = () => {
  const { sitzung, woche } = hole('limits');
  const zeit = l => { const d = new Date(l.zurueck ?? NaN); return Number.isNaN(+d) || d < new Date() ? '' : uhr(d).padStart(5, '0'); };
  const wd = new Date(woche.zurueck ?? NaN);
  formular({
    titel: 'Claude-Limits',
    oben: html`<p class="hinweis">Steht in der Claude-App unter Einstellungen → Nutzung. Claude Code auf dem Surface kann das auch selbst eintragen (siehe werkzeuge/README).</p>`,
    felder: [
      [{ name: 'sp', text: 'Sitzung in %', zahl: true, platz: '27' }, { name: 'sz', text: 'Zurück um', art: 'time' }],
      [{ name: 'wp', text: 'Woche in %', zahl: true, platz: '40' }, { name: 'wz', text: 'Zurück um', art: 'time' }],
      { name: 'wt', text: 'Woche zurück am', art: 'wahl', optionen: [1, 2, 3, 4, 5, 6, 0].map(n => [n, TAGE[n]]) },
      { name: 'wh', text: 'Hinweis (z. B. „2× bis 4. Jan.“)' },
    ],
    werte: { sp: sitzung.prozent, sz: zeit(sitzung), wp: woche.prozent, wz: zeit(woche), wt: Number.isNaN(+wd) ? 0 : wd.getDay(), wh: woche.hinweis },
    speichern(w) {
      const [sp, wp] = [zahl(w.sp), zahl(w.wp)];
      if ([sp, wp].some(x => x != null && (x < 0 || x > 100))) return 'Prozent bitte zwischen 0 und 100.';
      const jetzt = new Date();
      const am = (t, z) => new Date(`${t}T${z}`);
      let s = null, wo = null;
      if (w.sz) { s = am(tag(), w.sz); if (s <= jetzt) s = am(plusTage(tag(), 1), w.sz); }
      if (w.wz) {
        const n = (Number(w.wt) - jetzt.getDay() + 7) % 7;
        wo = am(plusTage(tag(), n), w.wz);
        if (wo <= jetzt) wo = am(plusTage(tag(), n + 7), w.wz);
      }
      setze('limits', 'sitzung', { prozent: sp, zurueck: s?.toISOString() ?? null });
      setze('limits', 'woche', { prozent: wp, zurueck: wo?.toISOString() ?? null, hinweis: w.wh });
    },
  });
};
