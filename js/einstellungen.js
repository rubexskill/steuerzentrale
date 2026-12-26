// Einstellungen: Zugangsschlüssel, Name, Version – und der Statuspunkt ganz unten
import { html, zeige, $ } from './hilfe.js';
import { hole, setze, geraet } from './speicher.js';
import { schluessel, zentrale } from './github.js';
import { zustand, beiZustand, gleicheAlles, pruefeSchluessel, fehlerText } from './sync.js';
import { wannWar, uhr } from './zeit.js';
import { aktionen } from './akt.js';
import { blatt, meldung } from './blatt.js';
import { VERSION } from './version.js';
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

let offen = null;
aktionen.einstellungen = () => {
  if (offen) return;
  offen = blatt({
    titel: 'Einstellungen',
    beimZu: () => { offen = null; },
    inhalt: () => {
      const da = !!schluessel(), [, t] = stand();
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
        <h3>Name</h3><form class="anlegen" data-name><input class="eingabe" name="name" value="${hole('einstellungen').profil.name || 'Ruben'}" autocomplete="off" aria-label="Name"><button class="knopf zweit kurz">Sichern</button></form>
        <p class="hinweis" style="text-align:center">Steuerzentrale · Version ${VERSION}</p>`;
    },
  });
  const b = offen;
  b.el.addEventListener('click', e => {
    if (e.target.closest('[data-jetzt]')) { gleicheAlles(); zentraleKachel.lade(); }
    if (e.target.closest('[data-raus]')) {
      geraet.setze('token', null);
      zentraleKachel.vergiss();
      gleicheAlles();
      b.neu();
      meldung('Schlüssel entfernt. Deine Daten bleiben auf dem Gerät.');
    }
  });
  b.el.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    if ('name' in f.dataset) { setze('einstellungen', 'profil', { ...hole('einstellungen').profil, name: f.elements.name.value.trim() }); return meldung('Gesichert'); }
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
