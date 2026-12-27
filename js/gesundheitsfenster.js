// Einrichten: Gesundheits-Passwort und Kurzbefehl
import { html, $, PFEIL } from './hilfe.js';
import { geraet, hole, setze } from './speicher.js';
import { schluessel } from './github.js';
import { gleicheAlles, pruefeTresor, fehlerText } from './sync.js';
import { tresor, leiteAb } from './tresor.js';
import { kurzbefehlAdresse, vergissGesundheit, aktuell, beiGesundheit, felder, energieArt, neuZeigen } from './gesundheit.js';
import { wannWar, uhr } from './zeit.js';
import { aktionen } from './akt.js';
import { blatt, meldung } from './blatt.js';

const stand = () => {
  const g = aktuell(), z = g?.stand && new Date(g.stand);
  return !tresor() ? 'Noch nicht eingerichtet' : !z ? 'Passwort da, noch keine Werte' : `Zuletzt ${wannWar(z)}, ${uhr(z)}`;
};
export const gesundheitZeile = () => html`<h3>Gesundheit</h3><div class="gruppe"><button class="gzl" data-akt="gesundheit"><span class="links">Passwort und Kurzbefehl<small>${stand()}</small></span>${PFEIL}</button></div>`;

let offen = null, zweimal = false;
aktionen.gesundheit = () => {
  if (offen) return;
  zweimal = false;
  offen = blatt({
    titel: 'Gesundheit', beimZu: () => { offen = null; },
    inhalt: () => !schluessel() ? html`<p class="hinweis">Verbinde zuerst die Zentrale: Einstellungen → Verbindung zur Zentrale.</p>`
      : !tresor() ? html`<p class="hinweis">Deine Werte werden auf dem Gerät verschlüsselt, bevor sie in die Zentrale gehen. Lesen kann sie nur, wer das Passwort hat. Auf jedem Gerät einmal dasselbe eintragen.</p>
        <form data-passwort style="display:flex;flex-direction:column;gap:12px">
          <input class="eingabe" type="password" name="passwort" placeholder="Passwort (mindestens 10 Zeichen)" autocomplete="${zweimal ? 'new-password' : 'current-password'}" autocapitalize="off" spellcheck="false" aria-label="Gesundheits-Passwort">
          <input class="eingabe" type="password" name="nochmal" placeholder="Noch einmal" autocomplete="new-password" autocapitalize="off" spellcheck="false" aria-label="Passwort wiederholen" hidden>
          <p class="hinweis" data-fehler hidden></p>
          <button class="knopf blau" style="flex:none">Sichern</button></form>
        <p class="hinweis">Speichere es im iPhone-Passwortmanager. Zurücksetzen kann es niemand. Nie in einen Chat schicken.</p>`
      : html`<div class="gruppe"><div class="gzl"><span class="links">Verschlüsselung ist an<small>${stand()}</small></span></div>
          <button class="gzl" data-akt="felder"><span class="links">Erkannte Felder<small>Was aus Athlytic ankommt, nur Namen</small></span>${PFEIL}</button>
          <button class="gzl" data-adresse><span class="links" style="color:#5EB0FF">Adresse für den Kurzbefehl kopieren</span></button>
          <button class="gzl" data-weg><span class="links" style="color:#FF6961">Passwort von diesem Gerät entfernen</span></button></div>
        <p class="hinweis">Die Adresse enthält deine Schlüssel. Setz sie nur in den Kurzbefehl auf deinem iPhone ein, nie in einen Chat, und teile den Kurzbefehl nicht.</p>
        <p class="hinweis">Die Schritt-für-Schritt-Anleitung steht auf GitHub in <a href="https://github.com/rubexskill/steuerzentrale/blob/main/FORTSCHRITT.md#gesundheit-einrichten" target="_blank" rel="noopener" style="color:#5EB0FF">FORTSCHRITT.md</a>.</p>`,
  });
  const b = offen;
  b.el.addEventListener('click', async e => {
    if (e.target.closest('[data-adresse]')) {
      try { await navigator.clipboard.writeText(kurzbefehlAdresse()); meldung('Kopiert. Jetzt im Kurzbefehl einsetzen.'); }
      catch { meldung('Kopieren ging nicht. Tipp noch einmal.'); }
    }
    if (e.target.closest('[data-weg]')) { vergissGesundheit(); b.neu(); meldung('Entfernt. In der Zentrale bleibt alles verschlüsselt liegen.'); }
  });
  b.el.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, { passwort, nochmal } = f.elements, fehler = $('[data-fehler]', f), knopf = $('.knopf', f);
    const melde = (s, rot = true) => { fehler.textContent = s; fehler.hidden = !s; fehler.style.color = rot ? '#FF6961' : ''; };
    if (passwort.value.length < 10) return melde('Nimm mindestens 10 Zeichen.');
    if (!nochmal.hidden && nochmal.value !== passwort.value) return melde('Die beiden Passwörter sind verschieden.');
    knopf.disabled = true;
    try {
      const t = await leiteAb(passwort.value), passt = await pruefeTresor(t);
      if (passt === false) melde('Das ist nicht das Passwort von deinem anderen Gerät.');
      else if (passt === null && nochmal.hidden) { nochmal.hidden = false; nochmal.focus(); melde('Du legst das Passwort gerade neu fest. Gib es zur Sicherheit noch einmal ein.', false); }
      else {
        geraet.setze('tresor', t);
        const { gym, ...sha } = geraet.hole('sha', {});   // gym.json neu lesen und verschlüsselt schreiben
        geraet.setze('sha', sha);
        b.neu();
        meldung('Verschlüsselung ist an ✓');
        gleicheAlles();
      }
    } catch (x) { melde(fehlerText(x)); }
    knopf.disabled = false;
  });
};

/** Lange Namen brechen nach einem Punkt um. */
const umbruch = n => n.split('.').map((s, i) => html`${i ? html`.<wbr>` : ''}${s}`);
/** Welche Felder aus dem Export benutzt werden: [Name, Feld oder '', Erklärung] */
function zuordnung(f) {
  const g = f.genutzt ?? {}, aktiv = g.energieAktiv && (energieArt() === 'aktiv' || !g.energieGesamt);
  return [
    ['Erholung', g.erholung, 'Kein Feld gefunden, wird geschätzt'],
    ['Schlaf', g.schlaf, g.schlafMin ? `Kein eigener Wert gefunden, aus der Dauer gerechnet: ${g.schlafMin}` : 'Kein Feld gefunden'],
    ['Belastung', g.belastung, 'Kein Feld gefunden, wird geschätzt'],
    [aktiv ? 'Energie (aktiv)' : g.energieGesamt ? 'Energie (gesamt)' : 'Energie', aktiv ? g.energieAktiv : g.energieGesamt, 'Athlytic liefert keine Kalorien, deshalb „Aktive Energie“ aus Apple Health'],
  ];
}
const alsText = f => `Erkannte Felder (nur Namen, keine Werte)\n${zuordnung(f).map(([n, feld, sonst]) => `${n}: ${feld || sonst}`).join('\n')}\n\nAlle Felder:\n${f.namen.join('\n')}`;
let felderOffen = null;
aktionen.felder = () => {
  if (felderOffen) return;
  felderOffen = blatt({
    titel: 'Erkannte Felder', beimZu: () => { felderOffen = null; },
    inhalt: () => {
      const f = felder();
      if (!f?.namen) return html`<p class="hinweis">Noch nichts da. Lass den Kurzbefehl auf dem iPhone einmal laufen und gleich danach hier ab. Dann stehen hier die Feldnamen aus Athlytic.</p>`;
      const z = new Date(f.stand);
      return html`<p class="hinweis">Nur die Namen aus dem Athlytic-Export, keine Werte. Stand: ${wannWar(z)}, ${uhr(z)}</p>
        <h3>Benutzt für</h3><div class="gruppe">${zuordnung(f).map(([n, feld, sonst]) => html`<div class="gzl"><span class="links">${n}<small class="${feld ? 'feldname' : ''}">${feld ? umbruch(feld) : sonst}</small></span></div>`)}</div>
        ${f.genutzt?.energieGesamt && f.genutzt?.energieAktiv ? html`<h3>Energie in der Kachel</h3><div class="auswahl">${[['gesamt', 'Gesamt'], ['aktiv', 'Aktiv']].map(([k, t]) => html`<button type="button" data-energie="${k}" aria-pressed="${String(energieArt() === k)}">${t}</button>`)}</div>
        <p class="hinweis">Athlytic liefert beides. Nimm das, was zur Zahl in Athlytic passt.</p>` : ''}
        <button class="knopf blau" data-kopieren style="flex:none">Feldnamen kopieren</button>
        <h3>Alle Felder (${f.namen.length})</h3><div class="gruppe feldliste">${f.namen.map(n => html`<p class="feldname">${umbruch(n)}</p>`)}</div>`;
    },
  });
  felderOffen.el.addEventListener('click', async e => {
    const art = e.target.closest('[data-energie]')?.dataset.energie;
    if (art) { setze('einstellungen', 'anzeige', { ...hole('einstellungen').anzeige, energie: art }); neuZeigen(); return; }
    if (!e.target.closest('[data-kopieren]')) return;
    try { await navigator.clipboard.writeText(alsText(felder())); meldung('Kopiert. Nur Namen, keine Werte.'); }
    catch { meldung('Kopieren ging nicht. Tipp noch einmal.'); }
  });
};
beiGesundheit(() => { offen?.sanft(); felderOffen?.sanft(); });
