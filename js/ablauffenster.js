// Abläufe ansehen und ändern (Einstellungen → Abläufe). Rechnen und Verstehen: ablaeufe.js, Ansagen: planwunsch.js
import { html, PFEIL, zahl } from './hilfe.js';
import { hole, speichere } from './speicher.js';
import { blatt, meldung, formular } from './blatt.js';
import { ARTEN, belegt, leererAblauf, neueSchrittId, wannText } from './ablaeufe.js';

export const ablaeufe = () => hole('einstellungen').ablaeufe ?? [];
const alle = () => ablaeufe().filter(belegt);
/** „für jedes Spiel“, „für jeden Termin“ */
export const fuerJedes = a => ({ spiel: 'jedes Spiel', hockey: 'jedes Hockeytraining', gym: 'jedes Gym-Training', schule: 'jeden Schultag', termin: 'jeden Termin' }[a.id] ?? `jedes Mal ${a.name}`);
export const schrittText = s => `${s.dauer} Min · ${wannText(s)}`;
const sichere = a => speichere('einstellungen', 'ablaeufe', a);
/** Ganz löschen heißt leeren: Die Kennung („spiel“) muss wieder benutzbar bleiben. */
function leere(a) { sichere(leererAblauf(a.id)); meldung(`Ablauf „${a.name}“ gelöscht`, { text: 'Rückgängig', tu: () => sichere(a) }); }

export const ablaufZeile = () => {
  const l = alle();
  return html`<h3>Abläufe</h3><div class="gruppe"><button class="gzl" data-ablaeufe><span class="links">Was immer dazugehört<small>${l.length ? l.map(a => `${a.name}: ${[...a.schritte.map(s => s.titel), ...(a.weg ? [`${a.weg} Min Weg`] : [])].join(', ')}`).join(' · ') : 'z. B. vor jedem Spiel fertig machen'}</small></span>${PFEIL}</button></div>`;
};

export function ablaufBlatt() {
  const b = blatt({
    titel: 'Abläufe', art: 'gross', dateien: ['einstellungen'],
    inhalt: () => {
      const l = alle();
      return html`<p class="hinweis">Steht so ein Ereignis im Plan, kommen die Schritte von selbst dazu. Du kannst es auch sagen: „Vor einem Spiel brauche ich 15 Minuten zum Fertigmachen und muss 3 Stunden vorher Haare waschen.“</p>
        ${l.map(a => html`<h3>${a.name}</h3><div class="gruppe">
          ${a.schritte.map(s => html`<button class="gzl" data-schritt="${a.id}|${s.id}"><span class="links">${s.titel}<small>${schrittText(s)}</small></span>${PFEIL}</button>`)}
          <button class="gzl" data-weg="${a.id}"><span class="links">Weg<small>${a.weg ? `${a.weg} Min hin, danach Heimweg` : 'nicht festgelegt'}</small></span>${PFEIL}</button>
          <button class="gzl" data-dazu="${a.id}"><span class="links" style="color:#5EB0FF">Schritt dazu</span></button>
          <button class="gzl" data-leeren="${a.id}"><span class="links" style="color:#FF6961">Ablauf löschen</span></button></div>`)}
        <div class="knoepfe"><button class="knopf ${l.length ? 'zweit' : 'blau'}" data-neu>Neuer Ablauf</button></div>`;
    },
  });
  b.el.addEventListener('click', e => {
    const d = e.target.closest('button')?.dataset, finde = id => ablaeufe().find(a => a.id === id);
    if (!d) return;
    if (d.schritt) { const [id, s] = d.schritt.split('|'), a = finde(id); if (a) schrittForm(a, a.schritte.find(x => x.id === s)); }
    else if (d.weg) wegForm(finde(d.weg));
    else if (d.dazu) schrittForm(finde(d.dazu));
    else if (d.leeren) leere(finde(d.leeren));
    else if ('neu' in d) neuForm();
  });
}

const WANN = [['direkt', 'Direkt davor'], ['vorher', 'Früher davor'], ['vortag', 'Abend davor'], ['danach', 'Danach']];
const FELDER = [{ name: 'titel', text: 'Was?', platz: 'Haare waschen' }, { name: 'dauer', text: 'Dauer in Minuten', zahl: true, platz: '15' }, { name: 'wann', text: 'Wann?', art: 'wahl', optionen: WANN }, { name: 'stunden', text: 'Stunden vorher (nur „Früher davor“)', zahl: true, platz: '3' }];
/** Eingaben → Schritt oder Fehlertext */
function lies(w, alt) {
  const dauer = zahl(w.dauer || '15'), std = zahl(w.stunden);
  if (!w.titel) return 'Was gehört dazu? Schreib es oben rein.';
  if (dauer == null || dauer < 5 || dauer > 300) return 'Dauer von 5 bis 300 Minuten.';
  if (w.wann === 'vorher' && (std == null || std <= 0 || std > 12)) return 'Wie viele Stunden vorher? Bis 12, auch 1,5 geht.';
  return { ...(alt?.id && { id: alt.id }), titel: w.titel, dauer: Math.round(dauer), lage: w.wann === 'danach' ? 'nach' : 'vor', ...(w.wann === 'vorher' && { abstand: Math.round(std * 60) }), ...(w.wann === 'danach' && alt?.lage === 'nach' && alt.abstand != null && { abstand: alt.abstand }), ...(w.wann === 'vortag' && { vortag: true }) };
}
const alsWerte = s => ({ titel: s?.titel ?? '', dauer: s?.dauer ?? 15, wann: !s ? 'direkt' : s.vortag ? 'vortag' : s.lage === 'nach' ? 'danach' : s.abstand != null ? 'vorher' : 'direkt', stunden: s?.abstand != null && s.lage !== 'nach' ? String(Math.round(s.abstand / 6) / 10).replace('.', ',') : '' });
function schrittForm(a, s) {
  if (!a) return;
  const jetzt = () => ablaeufe().find(x => x.id === a.id) ?? a;
  formular({
    titel: a.name, felder: FELDER, werte: alsWerte(s),
    speichern(w) {
      const n = lies(w, s), A = jetzt();
      if (typeof n === 'string') return n;
      sichere({ ...A, schritte: s ? A.schritte.map(x => (x.id === s.id ? n : x)) : [...A.schritte, { ...n, id: neueSchrittId(A.schritte) }] });
    },
    ...(s && { loeschen() { const A = jetzt(); sichere({ ...A, schritte: A.schritte.filter(x => x.id !== s.id) }); meldung(`„${s.titel}“ gelöscht`, { text: 'Rückgängig', tu: () => sichere(A) }); } }),
  });
}
function wegForm(a) {
  if (!a) return;
  formular({
    titel: 'Weg', oben: html`<p class="hinweis">Gilt, wenn du beim Termin keinen anderen Weg nennst.</p>`,
    felder: [[{ name: 'weg', text: 'Minuten hin', zahl: true, platz: '20' }]], werte: { weg: a.weg ?? '' },
    speichern(w) { const n = w.weg ? zahl(w.weg) : 0; if (n == null || n < 0 || n > 300) return 'Minuten von 0 bis 300.'; const { weg, ...r } = a; sichere({ ...r, ...(n && { weg: Math.round(n) }) }); },
  });
}
function neuForm() {
  const frei = Object.entries(ARTEN).filter(([id]) => !alle().some(a => a.id === id));
  formular({
    titel: 'Neuer Ablauf', felder: [FELDER[0], ...(frei.length ? [{ name: 'art', text: 'Bei welchem Ereignis?', art: 'wahl', optionen: [...frei, ['', 'Anderes']] }] : []), { name: 'eigen', text: 'Anderes Ereignis', platz: 'Klavierunterricht' }, ...FELDER.slice(1)],
    werte: { ...alsWerte(), art: frei[0]?.[0] ?? '' },
    speichern(w) {
      const n = lies(w);
      if (typeof n === 'string') return n;
      const id = w.art || w.eigen.toLowerCase();
      if (id.length < 3) return 'Bei welchem Ereignis? Schreib es rein, z. B. Klavierunterricht.';
      const A = ablaeufe().find(a => a.id === id) ?? { ...leererAblauf(id), name: ARTEN[id] ?? w.eigen };
      sichere({ ...A, schritte: [...A.schritte, { ...n, id: neueSchrittId(A.schritte) }] });
    },
  });
}
