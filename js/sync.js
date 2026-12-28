// Abgleich mit dem privaten Repo: zentrale/dashboard-daten/*.json
import { DATEIEN, LEER, hole, holeBasis, istOffen, uebernimm, kopie, pruefe, beiAenderung, geraet } from './speicher.js';
import { mische, gleich } from './mischen.js';
import { frage, inBase64, schluessel, zentrale, zweig } from './github.js';
import { tresor, verschluessle, entschluessle, istHuelle } from './tresor.js';
import { uebernimmGesundheit } from './gesundheit.js';
import { gleicheGym } from './gymdaten.js';

const ORDNER = 'dashboard-daten';
/** art: 'aus' | 'laeuft' | 'gut' | 'fehler' | 'offline' */
export let zustand = { art: schluessel() ? 'laeuft' : 'aus', text: '', zeit: geraet.hole('syncZeit') };
const hoerer = new Set();
export const beiZustand = f => hoerer.add(f);
const melde = (art, text = '') => {
  zustand = { art, text, zeit: art === 'gut' ? new Date().toISOString() : zustand.zeit };
  if (art === 'gut') geraet.setze('syncZeit', zustand.zeit);
  hoerer.forEach(f => f(zustand));
};

const pfad = name => `/repos/${zentrale()}/contents/${ORDNER}${name ? `/${name}.json` : ''}`;
const ref = () => '?ref=' + encodeURIComponent(zweig());

/** Datei im Repo lesen. Kaputtes JSON wird gemeldet und nie überschrieben. */
async function lies(name, sha) {
  const text = await frage(`/repos/${zentrale()}/git/blobs/${sha}`, { art: 'application/vnd.github.raw+json' });
  try { return JSON.parse(text); }
  catch { throw new Error(`${name}.json ist kein gültiges JSON`); }
}

/** Diese Dateien gehen nur verschlüsselt in die Zentrale. Ohne Passwort bleiben sie auf dem Gerät. */
const GEHEIM = new Set(['gym']);

/** Leere Felder, die nur diese App-Version kennt, sind kein Grund zum Schreiben */
const nurNeues = (neu, alt) => Object.fromEntries(Object.entries(neu).filter(([k, v]) => k in alt || Object.keys(v ?? {}).length || (v != null && typeof v !== 'object')));

async function gleicheAb(name, shaVonListe) {
  const geheim = GEHEIM.has(name);
  if (geheim && !tresor()) return;
  const merk = geraet.hole('sha', {});
  let sha = shaVonListe;
  for (let versuch = 0; ; versuch++) {
    // Nichts Neues auf beiden Seiten
    if (sha && sha === merk[name] && !istOffen(name)) return;
    const vorher = kopie(hole(name));
    let fern = !sha ? null : sha === merk[name] && holeBasis(name) ? holeBasis(name) : await lies(name, sha), offenDa = false;
    if (geheim && istHuelle(fern)) fern = await entschluessle(name, fern);
    else if (geheim && sha !== merk[name]) offenDa = true;     // liegt noch unverschlüsselt da (oder gar nicht): jetzt verschlüsselt schreiben
    const ergebnis = fern ? mische(holeBasis(name), vorher, pruefe(name, fern)) : vorher;
    // Datei fehlt im Repo: nur anlegen, wenn hier schon etwas drinsteht
    if (!fern && gleich(vorher, LEER[name]) && !geheim) return;
    if (!fern || offenDa || !gleich(nurNeues(ergebnis, fern), fern)) {
      try {
        const a = await frage(pfad(name), {
          methode: 'PUT',
          daten: { message: `Dashboard-Sync: ${name}`, content: inBase64(JSON.stringify(geheim ? await verschluessle(name, ergebnis) : ergebnis, null, 2) + '\n'), branch: zweig(), ...(sha && { sha }) },
        });
        sha = a.content.sha;
      } catch (e) {
        // Jemand war schneller → neuen Stand holen und nochmal mischen
        if (versuch < 3 && (e.status === 409 || e.status === 422)) {
          sha = (await liste())[name];
          continue;
        }
        throw e;
      }
    }
    uebernimm(name, vorher, ergebnis);
    geraet.setze('sha', { ...geraet.hole('sha', {}), [name]: sha });
    return;
  }
}

async function liste() {
  try {
    const l = await frage(pfad('') + ref());
    return Object.fromEntries(l.filter(d => d.type === 'file' && d.name.endsWith('.json')).map(d => [d.name.slice(0, -5), d.sha]));
  } catch (e) {
    if (e.status !== 404) throw e;
    // Ordner gibt es noch nicht – oder der Schlüssel sieht das Repo nicht?
    await frage(`/repos/${zentrale()}`);
    return {};
  }
}

export const fehlerText = e =>
  e.status === 401 ? 'Zugangsschlüssel ungültig oder abgelaufen' :
  e.status === 403 ? 'Der Schlüssel darf hier nicht schreiben (Contents: Read and write)' :
  e.status === 404 ? 'Repo nicht gefunden – hat der Schlüssel Zugriff auf „zentrale“?' :
  e instanceof TypeError ? 'Keine Verbindung' : e.message;

let laeuft = null, nochmal = false;
export function gleicheAlles() {
  if (!schluessel()) { melde('aus'); return Promise.resolve(); }
  if (laeuft) { nochmal = true; return laeuft; }
  laeuft = (async () => {
    melde('laeuft');
    const fehler = [];
    try {
      const da = await liste();
      for (const n of DATEIEN) {
        try { await gleicheAb(n, da[n]); }
        catch (e) { if (e instanceof TypeError || e.status === 401) throw e; fehler.push(e); }
      }
      try { await uebernimmGesundheit(da.gesundheit, () => lies('gesundheit', da.gesundheit)); }
      catch (e) { if (e instanceof TypeError || e.status === 401) throw e; fehler.push(e); }
      try { await gleicheGym(); } catch (e) { if (e instanceof TypeError || e.status === 401) throw e; fehler.push(e); }
      if (fehler.length) melde('fehler', fehlerText(fehler[0])); else melde('gut');
    } catch (e) { melde(e instanceof TypeError ? 'offline' : 'fehler', fehlerText(e)); }
  })().finally(() => {
    laeuft = null;
    if (nochmal) { nochmal = false; setTimeout(gleicheAlles, 500); }
  });
  return laeuft;
}

/** Liegt schon etwas Verschlüsseltes in der Zentrale? null = nein, true/false = Schlüssel passt / passt nicht. */
export async function pruefeTresor(t) {
  const da = await liste();
  for (const n of ['gym', 'gesundheit']) {
    const h = da[n] && await lies(n, da[n]);
    if (istHuelle(h)) try { await entschluessle(n, h, t); return true; } catch { return false; }
  }
  return null;
}

/** Schlüssel ausprobieren, bevor er gespeichert wird. */
export async function pruefeSchluessel(t, repo = zentrale()) {
  const r = await frage(`/repos/${repo}`, { mit: t });
  if (r.private === false) throw new Error('Dieses Repo ist öffentlich. Persönliche Daten gehören nur in ein privates.');
  if (r.permissions && !r.permissions.push) throw new Error('Der Schlüssel darf nur lesen. Er braucht „Contents: Read and write“.');
}

let uhr;
export function starteSync() {
  beiAenderung((_, quelle) => {
    if (quelle !== 'hier' || !schluessel()) return;
    clearTimeout(uhr);
    uhr = setTimeout(gleicheAlles, 4000);   // kurz sammeln, damit nicht jeder Haken ein Commit wird
  });
  setInterval(() => { if (!document.hidden) gleicheAlles(); }, 5 * 60e3);
  let zuletzt = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (DATEIEN.some(istOffen)) gleicheAlles(); zuletzt = Date.now(); }
    else if (Date.now() - zuletzt > 20e3) gleicheAlles();
  });
  addEventListener('online', gleicheAlles);
  return gleicheAlles();
}
