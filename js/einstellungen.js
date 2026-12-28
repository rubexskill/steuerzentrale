// Einstellungen: Zugangsschlüssel, Name, Version – und der Statuspunkt ganz unten
import { html, zeige, $, ICON, PFEIL, zahl } from './hilfe.js';
import { hole, setze, geraet } from './speicher.js';
import { schluessel, zentrale } from './github.js';
import { zustand, beiZustand, gleicheAlles, pruefeSchluessel, fehlerText } from './sync.js';
import { wannWar, uhr, alsZeit, kurzZeit, dauerText } from './zeit.js';
import { lernzeiten } from './verteilen.js';
import { lernzeitenForm } from './pool.js';
import { aktionen } from './akt.js';
import { blatt, meldung, formular } from './blatt.js';
import { wegZumGym } from './gymdaten.js';
import { ablaufZeile, ablaufBlatt } from './ablauffenster.js';
import { hoerZeilen, hoerTat, beiStand } from './hoerwahl.js';
import { beispiele, loesche } from './eintraege.js';
import { VERSION } from './version.js';
import { masseText } from './hoehe.js';
import { protokoll, leereProtokoll } from './protokoll.js';
import { gesundheitZeile } from './gesundheitsfenster.js';
import { vergissGesundheit } from './gesundheit.js';
import * as zentraleKachel from './kacheln/zentrale.js';

const TOKEN_SEITE = 'https://github.com/settings/personal-access-tokens/new?name=Steuerzentrale&description=Dashboard+auf+dem+iPad&target_name=rubexskill&expires_in=365&contents=write';

const stand = () => {
  const z = zustand.zeit && new Date(zustand.zeit), wann = z ? (wannWar(z) === 'heute' ? uhr(z) : wannWar(z)) : '';
  return {
    aus: ['', 'Nur auf diesem Gerät'], laeuft: ['laeuft', 'Gleicht ab …'], gut: ['gut', `Abgeglichen ${wann}`],
    offline: ['', wann ? `Offline · Stand ${wann}` : 'Offline'], fehler: ['fehler', zustand.text],
  }[zustand.art];
};

export function zeichneFuss() {
  const [k, t] = stand();
  zeige($('#fuss'), html`<button data-akt="einstellungen"><i class="${k}"></i><span>${t}</span><span>· Einstellungen · Version ${VERSION}</span></button>`);
  offen?.sanft();
}
beiZustand(zeichneFuss);
beiStand(() => { const g = offen && $('[data-hoergruppe]', offen.el); if (g) { const n = Object.assign(document.createElement('div'), { innerHTML: String(hoerZeilen()) }).querySelector('[data-hoergruppe]'); if (n) g.replaceChildren(...n.childNodes); } });

let offen = null;
aktionen.einstellungen = () => {
  if (offen) return;
  offen = blatt({
    titel: 'Einstellungen', dateien: ['einstellungen'],
    beimZu: () => { offen = null; },
    inhalt: () => {
      const da = !!schluessel(), [, t] = stand(), L = lernzeiten(hole('einstellungen'));
      return html`<h3>Verbindung zur Zentrale</h3>
        ${da ? html`<div class="gruppe"><div class="gzl"><span class="links">Verbunden<small>${t}</small></span></div>
            <button class="gzl" data-jetzt><span class="links" style="color:#5EB0FF">Jetzt abgleichen</span></button>
            <button class="gzl" data-raus><span class="links" style="color:#FF6961">Zugangsschlüssel entfernen</span></button></div>
            <p class="hinweis">Der Schlüssel liegt nur auf diesem Gerät.</p>`
        : html`<form data-token style="display:flex;flex-direction:column;gap:12px">
            <p class="hinweis">1. Tipp auf „Schlüssel holen“ und melde dich bei GitHub an.<br>2. Bei „Repository access“ wähle „Only select repositories“ und dann nur <b>zentrale</b>.<br>3. Bei „Permissions“ muss „Contents“ auf „Read and write“ stehen.<br>4. Ganz unten „Generate token“, dann kopieren und hier einfügen.</p>
            <a class="knopf zweit" href="${TOKEN_SEITE}" target="_blank" rel="noopener" style="flex:none">Schlüssel holen ›</a>
            <input class="eingabe" type="password" name="token" placeholder="github_pat_…" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Zugangsschlüssel">
            <p class="hinweis" data-fehler hidden style="color:#FF6961"></p>
            <button class="knopf blau" style="flex:none">Verbinden</button>
            <p class="hinweis">Er wird nur auf diesem Gerät gespeichert und geht nur an GitHub. Nie in einen Chat schicken.</p></form>`}
        ${da ? gesundheitZeile() : ''}
        <h3>Name</h3><form class="anlegen" data-name><input class="eingabe" name="name" value="${hole('einstellungen').profil.name || 'Ruben'}" autocomplete="off" aria-label="Name"></form>
        <h3>Lernen</h3><div class="gruppe"><button class="gzl" data-lernzeiten><span class="links">Lernzeiten<small>${kurzZeit(alsZeit(L.von))}–${kurzZeit(alsZeit(L.bis))} · Ferien ${dauerText(L.maxFerien)}, Schultag ${dauerText(L.maxSchule)} am Tag</small></span>${PFEIL}</button></div>
        <h3>Training</h3><div class="gruppe"><button class="gzl" data-gymweg><span class="links">Weg zum Gym<small>${wegZumGym()} Min je Richtung${hole('einstellungen').gym?.weg == null ? ', geschätzt' : ''}</small></span>${PFEIL}</button></div>
        <h3>Tagesplan</h3><div class="gruppe"><label class="gzl"><span class="links">Freizeit anzeigen<small>Leere Zeit im Plan wird grün</small></span><input class="schalter" type="checkbox" role="switch" name="freizeit" ${hole('einstellungen').anzeige?.freizeit === false ? '' : 'checked'}></label></div>
        ${ablaufZeile()}
        ${hoerZeilen()}
        <h3>Daten</h3><div class="gruppe"><button class="gzl" data-beispiele><span class="links" style="color:#FF6961">Beispiel- und Testdaten löschen</span></button></div>
        <p class="hinweis" style="text-align:center">Steuerzentrale · Version ${VERSION}<br><small>${masseText()}</small></p>${protokoll().length ? html`<button class="leise" data-protokoll>Fehlerprotokoll (${protokoll().length})</button>` : ''}`;
    },
  });
  const b = offen;
  b.el.addEventListener('click', e => {
    if (e.target.closest('[data-jetzt]')) { gleicheAlles(); zentraleKachel.lade(); }
    if (e.target.closest('[data-lernzeiten]')) lernzeitenForm();
    if (e.target.closest('[data-gymweg]')) gymWegForm();
    if (e.target.closest('[data-ablaeufe]')) ablaufBlatt();
    const h = e.target.closest('[data-hoer]'); if (h) hoerTat(h.dataset.hoer);
    if (e.target.closest('[data-protokoll]')) protokollBlatt();
    if (e.target.closest('[data-beispiele]')) frageBeispiele();
    if (e.target.closest('[data-raus]')) {
      geraet.setze('token', null);
      zentraleKachel.vergiss();
      gleicheAlles();
      b.neu();
      vergissGesundheit();
      meldung('Schlüssel entfernt. Deine Daten bleiben auf dem Gerät.');
    }
  });
  b.el.addEventListener('change', e => {
    if (e.target.name === 'freizeit') setze('einstellungen', 'anzeige', { ...hole('einstellungen').anzeige, freizeit: e.target.checked });
    if (e.target.name === 'name') setze('einstellungen', 'profil', { ...hole('einstellungen').profil, name: e.target.value.trim() });
  });
  b.el.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    if ('name' in f.dataset) return f.elements.name.blur();   // sichert über „change“
    const t = f.elements.token.value.trim(), fehler = $('[data-fehler]', f), knopf = $('.knopf.blau', f);
    const melde = s => { fehler.textContent = s; fehler.hidden = !s; };
    if (!/^(github_pat_|gh[a-z]_)\w+$/.test(t)) return melde('Das sieht nicht nach einem GitHub-Schlüssel aus (fängt mit github_pat_ an).');
    knopf.disabled = true;
    try {
      await pruefeSchluessel(t, zentrale());
      f.elements.token.value = '';
      geraet.setze('token', t);
      b.zu();
      meldung('Verbunden ✓');
      await gleicheAlles();
      zentraleKachel.lade();
    } catch (x) { melde(fehlerText(x)); }
    knopf.disabled = false;
  });
};

const wannText = z => { const d = new Date(z), n = x => String(x).padStart(2, '0'); return `${n(d.getDate())}.${n(d.getMonth() + 1)}. ${n(d.getHours())}:${n(d.getMinutes())}`; };
function protokollBlatt() {
  const b = blatt({ titel: 'Fehlerprotokoll', art: 'gross', inhalt: () => html`<p class="hinweis">Nur auf diesem Gerät. Nur technische Angaben, keine Inhalte. Mach ein Bildschirmfoto davon, wenn etwas nicht klappt.</p>
    <div class="gruppe">${protokoll().map(x => html`<div class="gzl"><span class="links text">${x.text}<small>${wannText(x.zeit)} · Version ${x.v}${x.mal > 1 ? ` · ${x.mal}-mal` : ''}</small></span></div>`)}</div><button class="leise" data-leer>Leeren</button>` });
  b.el.addEventListener('click', e => { if (e.target.closest('[data-leer]')) { leereProtokoll(); b.zu(); } });
}

function gymWegForm() {
  formular({
    titel: 'Weg zum Gym', oben: html`<p class="hinweis">Der Tagesplan hält diese Zeit vor und nach dem Training frei.</p>`,
    felder: [[{ name: 'weg', text: 'Minuten je Richtung', zahl: true, platz: '15' }]], werte: { weg: hole('einstellungen').gym?.weg ?? '' },
    speichern(w) { const n = zahl(w.weg); if (n == null || n < 0 || n > 120) return 'Minuten von 0 bis 120.'; setze('einstellungen', 'gym', { ...hole('einstellungen').gym, weg: Math.round(n) }); },
  });
}

/** Sicherheitsfrage: zeigt genau, was wegkommt. Einzelnes lässt sich abwählen. */
function frageBeispiele() {
  const l = beispiele();
  if (!l.length) return meldung('Keine Beispiel- oder Testdaten gefunden');
  const bleibt = new Set();
  const b = blatt({
    titel: 'Wirklich löschen?', abbruch: true,
    inhalt: () => {
      const n = l.length - bleibt.size;
      return html`<p class="hinweis">${l.length === 1 ? 'Dieser Eintrag sieht' : 'Diese Einträge sehen'} nach Beispiel oder Test aus. Tipp an, was bleiben soll.</p>
        <div class="gruppe">${l.map((e, i) => html`<button class="gzl ${bleibt.has(i) ? '' : 'weg'}" data-i="${i}" aria-pressed="${bleibt.has(i) ? 'false' : 'true'}"><span class="kreis">${ICON.haken}</span><span class="links eine">${e.titel}</span><small>${e.name}</small></button>`)}</div>
        <p class="hinweis">Sie verschwinden auch in der Zentrale und auf deinen anderen Geräten.</p>
        <div class="knoepfe"><button class="knopf rot voll" data-los ${n ? '' : 'disabled'}>${n === 1 ? '1 Eintrag' : n + ' Einträge'} löschen</button></div>`;
    },
  });
  b.el.addEventListener('click', e => {
    const z = e.target.closest('[data-i]');
    if (z) { const i = Number(z.dataset.i); if (!bleibt.delete(i)) bleibt.add(i); b.neu(); }
    if (e.target.closest('[data-los]')) { b.zu(); loesche(l.filter((_, i) => !bleibt.has(i)).map(x => [x.art, x.id])); }
  });
}
