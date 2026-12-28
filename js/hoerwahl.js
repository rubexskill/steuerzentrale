// Spracherkennung auf dem Gerät (Ordner hoeren/): im Hintergrund laden, Stand in den Einstellungen, ausprobieren
import { html, $ } from './hilfe.js';
import { geraet } from './speicher.js';
import { tag } from './zeit.js';
import { blatt, meldung } from './blatt.js';
import { SPRICHKNOPF } from './mikro.js';
import { kannBrowser } from './sprache.js';
import { notiere } from './protokoll.js';
import { stand, lade, halteAn, loesche, nochmal, beiStand, messungen, bereit, waermeVor, GROESSE } from '../hoeren/hoeren.js';

const MB = Math.round(GROESSE / 1e6), komma = n => String(Math.round(n * 10) / 10).replace('.', ',');
const messText = () => { const m = messungen().liste[0]; return m ? `Zuletzt: ${komma(m.sekunden)} s gesprochen, ${komma(m.ms / 1000)} s gerechnet` : 'Ohne Tastatur, ohne Internet'; };

/** Im Hintergrund laden, wo es sonst nur die Tastatur gäbe. Beim ersten Mal mit kurzer Erklärung. */
async function vonSelbst() {
  if (bereit() || kannBrowser() || stand().art !== 'fehlt' || !navigator.onLine || geraet.hole('hoerenSpaeter') === tag() || geraet.hole('hoerenAus')) return;
  if (!geraet.hole('hoerenErklaert')) {
    geraet.setze('hoerenErklaert', true);
    meldung(`Einmalig lädt jetzt die Spracherkennung (${MB} MB). Danach sprichst du ohne Tastatur.`, { text: 'Später', tu: () => { geraet.setze('hoerenSpaeter', tag()); halteAn(); } }, 9000);
  }
  if (await lade()) meldung('Sprechen ist bereit. Tipp aufs Mikro und sprich.', null, 6000);
  
}
export function richteEin() {
  let zuletzt = '';
  beiStand(s => { if (s.fehler && s.technik !== zuletzt) { zuletzt = s.technik; notiere(`Spracherkennung laden: ${s.fehler} (${s.technik})`); } });
  setTimeout(vonSelbst, 6000);
  addEventListener('online', () => setTimeout(vonSelbst, 3000));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(vonSelbst, 4000); });
}

/** Zeilen für die Einstellungen */
export function hoerZeilen() {
  const s = stand();
  if (s.art === 'nie') return '';
  return html`<h3>Sprechen</h3><div class="gruppe" data-hoergruppe>${s.art === 'da'
    ? html`<button class="gzl" data-hoer="probe"><span class="links" style="color:#5EB0FF">Ausprobieren<small>${messText()}</small></span></button>
      <button class="gzl" data-hoer="weg"><span class="links" style="color:#FF6961">Spracherkennung löschen<small>Macht ${MB} MB frei, danach diktierst du mit der Tastatur</small></span></button>`
    : s.art === 'laedt' ? html`<button class="gzl" data-hoer="halt"><span class="links">Lädt: ${Math.round(s.anteil * 100)} % von ${MB} MB<small>Einmalig. Tippen hält an.</small><i class="hoerbalken"><i style="width:${Math.round(s.anteil * 100)}%"></i></i></span></button>`
    : s.art === 'schwach' ? html`<button class="gzl" data-hoer="nochmal"><span class="links">Zu wenig Speicher auf diesem Gerät<small>Du diktierst mit der Tastatur. Tippen versucht es noch einmal.</small></span></button>`
    : html`<button class="gzl" data-hoer="lade"><span class="links" style="color:#5EB0FF">Spracherkennung laden (${MB} MB)<small>${s.fehler ? `${s.fehler}. Tippen macht${s.anteil ? ` bei ${Math.round(s.anteil * 100)} %` : ''} weiter.` : 'Einmalig, am besten im WLAN. Danach ohne Tastatur und ohne Internet.'}</small></span></button>`}</div>`;
}
export function hoerTat(d) {
  if (d === 'lade') { geraet.setze('hoerenAus', null); geraet.setze('hoerenSpaeter', null); lade(); }
  if (d === 'halt') { geraet.setze('hoerenSpaeter', tag()); halteAn(); }
  if (d === 'nochmal') { nochmal(); lade(); }
  if (d === 'weg') { geraet.setze('hoerenAus', true); loesche(); meldung('Spracherkennung gelöscht'); }
  if (d === 'probe') probe();
}
function probe() {
  waermeVor();
  const b = blatt({ titel: 'Sprechen ausprobieren', art: 'gross', inhalt: html`<p class="hinweis">Tipp auf den Knopf und sag zum Beispiel: „Ich will morgen früh Basketball spielen, deshalb heute früher ins Bett.“ Nichts davon wird gespeichert.</p>
    <textarea class="eingabe" rows="4" data-diktat readonly aria-label="Verstandener Text"></textarea>${SPRICHKNOPF()}<p class="hinweis" data-zeit></p>` });
  b.el.addEventListener('diktat', e => { $('textarea', b.el).value = e.detail; $('[data-zeit]', b.el).textContent = messText(); });
}
export { beiStand };
