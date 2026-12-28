// Start: Kacheln zeichnen, auf Änderungen reagieren, Uhr, Abgleich, Service Worker
import './hoehe.js';
import { $, passend } from './hilfe.js';
import { beiAenderung } from './speicher.js';
import { tag } from './zeit.js';
import { starteSync, beiZustand } from './sync.js';
import { beiGesundheit } from './gesundheit.js';
import { laeuft, spaeter } from './geste.js';
import { istOffen, meldung } from './blatt.js';
import { zeichneFuss } from './einstellungen.js';
import { raeumeAuf } from './pool.js';
import { pflege } from './planwunsch.js';
import * as hoerwahl from './hoerwahl.js';
import { stelleWiederHer } from './entwurf.js';
import './woche.js';
import './wischen.js';
import './rand.js';
import './leiste.js';
import * as kopf from './kacheln/kopf.js';
import * as schritt from './kacheln/schritt.js';
import * as termine from './kacheln/termine.js';
import * as todos from './kacheln/todos.js';
import * as plan from './kacheln/plan.js';
import * as projekte from './kacheln/projekte.js';
import * as schule from './kacheln/schule.js';
import * as gym from './kacheln/gym.js';
import * as gewohnheiten from './kacheln/gewohnheiten.js';
import { beiGym } from './gymdaten.js';
import * as inbox from './kacheln/inbox.js';
import * as zentrale from './kacheln/zentrale.js';
import * as wetter from './kacheln/wetter.js';

const KACHELN = { kopf, schritt, termine, todos, plan, projekte, schule, gym, gewohnheiten, inbox, zentrale, wetter };

/** Eine kaputte Kachel darf nie die anderen mitreißen. Während einer Geste wird gesammelt und danach gezeichnet. */
const wartet = new Set();
const holeNach = () => { const l = [...wartet]; wartet.clear(); l.forEach(zeichne); };
function zeichne(name) {
  if (laeuft()) { wartet.add(name); return void spaeter(holeNach); }
  try { KACHELN[name].zeichne(); }
  catch (e) { console.error(`Kachel ${name}`, e); }
}
const alle = () => { Object.keys(KACHELN).forEach(zeichne); zeichneFuss(); };

alle();
plan.zuJetzt();
/** Verpasste Lernblöcke zurück in den Pool. Nie mitten in einer Geste oder über einem offenen Fenster. */
const ordnung = () => { if (!istOffen() && !document.querySelector('.zieht,.aufnahme')) try { raeumeAuf(); pflege(); } catch (e) { console.error('Lern-Pool', e); } };

beiAenderung(datei => {
  for (const [n, k] of Object.entries(KACHELN)) if (k.dateien.includes(datei) || (n === 'projekte' && datei === 'status')) zeichne(n);
  if (datei === 'einstellungen') wetter.lade();
  if (datei === 'projekte') projekte.lade();
});

beiGesundheit(() => zeichne('gym'));
beiGym(alle);

// Uhr: jede halbe Minute alles Zeitabhängige auffrischen (zeichnet nur, was sich geändert hat)
let heute = tag();
setInterval(() => {
  if (document.hidden) return;
  alle();
  ordnung();
  if (tag() !== heute) { heute = tag(); plan.zuJetzt(); }
}, 30e3);
setInterval(() => { if (!document.hidden) wetter.lade(); }, 5 * 60e3);
setInterval(() => { if (!document.hidden) { zentrale.lade(); projekte.lade(); } }, 15 * 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { alle(); wetter.lade(); } });

let groesse, masse = '';
for (const n of ['resize', 'masse']) addEventListener(n, () => {
  const neu = innerWidth + '×' + $('#app').offsetHeight;
  if (neu === masse) return;     // nur die Tastatur
  masse = neu;
  // Gleich, noch vor dem ersten Bild: Sonst rücken die Listen nach dem Drehen sichtbar nach. Danach einmal nachsehen, falls iOS nachbessert.
  const neuEinpassen = () => { passend($('#raster')); plan.zuJetzt(); };
  neuEinpassen(); clearTimeout(groesse); groesse = setTimeout(neuEinpassen, 250); });
document.fonts?.ready.then(() => passend($('#raster')));

beiZustand(z => { if (z.art === 'gut') setTimeout(ordnung); });
ordnung();
stelleWiederHer();
starteSync().then(() => { projekte.lade(); zentrale.lade(); });
wetter.lade();

// Neue Versionen kommen sofort an: im Hintergrund laden, dann neu starten, sobald nichts offen ist.
if ('serviceWorker' in navigator) {
  let hatte = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    const pruefe = () => r?.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pruefe(); });
    setInterval(pruefe, 30 * 60e3);
  }).catch(e => console.warn('Service Worker', e));
  let neu = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hatte) { hatte = true; return; }   // allererste Installation
    if (neu) return;
    neu = true;
    if (istOffen() || document.querySelector('.zieht,.aufnahme')) meldung('Neue Version da', { text: 'Neu laden', tu: () => location.reload() });
    else location.reload();
  });
}

hoerwahl.richteEin();
hoerwahl.beiStand(s => { if (s.art === 'da' || s.art === 'fehlt') inbox.zeichne(); });
