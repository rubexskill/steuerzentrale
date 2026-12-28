// Bildschirmtastatur: Wie viel deckt sie unten ab? Alle, die Platz machen müssen, hängen sich mit beiTasten() ein.
//
// iOS meldet die Tastatur erst, wenn sie schon hochfährt. Damit das Fenster nicht hinterherspringt, zählt ab dem Antippen
// eines Textfelds die Höhe vom letzten Mal (je Lage gemerkt). Kommt es anders, wird das Ziel nur leise nachgestellt.
import { geraet } from './speicher.js';

const FELD = 'textarea,[contenteditable],input:not([type=checkbox],[type=radio],[type=file],[type=button],[type=submit],[type=range],[type=color])';
const MIT_TASTEN = 'textarea,[contenteditable],input:not([type=date],[type=time],[type=month],[type=week],[type=datetime-local])';
const RUHE = 160, FRIST = 900;       // so lange (ms) muss eine kleinere Höhe gelten; so lange wartet die Vorhersage auf die echte Tastatur
export const aktivesFeld = () => { const a = document.activeElement; return a?.matches?.(FELD) ? a : null; };

const v = globalThis.visualViewport, app = document.querySelector('#app'), hoerer = new Set();
export const beiTasten = f => { hoerer.add(f); return () => hoerer.delete(f); };
let hoehe = 0, geahnt = false, uhr, kleiner, luecke = 0;
/** Verdeckte Höhe in Pixeln, 0 = keine Tastatur */
export const tasten = () => hoehe;
const lage = () => (innerWidth > app.offsetHeight ? 'quer' : 'hoch');
const gemerkt = () => geraet.hole('tasten', {})[lage()] ?? 0;
const merke = h => { if (Math.abs(gemerkt() - h) > 1) geraet.setze('tasten', { ...geraet.hole('tasten', {}), [lage()]: h }); };

function setze(h) {
  if (Math.abs(h - hoehe) < 1) return;
  hoehe = h;
  hoerer.forEach(f => f(h));
}
/** Was gerade wirklich fehlt. `luecke`: So viel fehlt auf manchen iPads auch ohne Tastatur (Statusleiste, siehe hoehe.js). */
const gemessen = () => { const z = Math.round(app.offsetHeight - v.height - luecke); return z > 30 ? z : 0; };

function schau() {
  if (!v || v.scale > 1.05) return;
  if (innerHeight >= app.offsetHeight) luecke = 0;           // inzwischen auf den ganzen Bildschirm gewachsen
  if (v.offsetTop > 0 || scrollY > 0) scrollTo(0, 0);       // iOS schiebt sonst die ganze Seite hoch
  if (!aktivesFeld()) { const l = app.offsetHeight - v.height; if (!hoehe && l >= 0 && l < 100) luecke = l; return; }
  const m = gemessen();
  clearTimeout(kleiner);
  if (m >= hoehe - 1 && m) { geahnt = false; clearTimeout(uhr); setze(m); merke(m); }
  // Kleiner heißt oft nur: Sie fährt noch hoch. Erst wenn es dabei bleibt, gilt es.
  else kleiner = setTimeout(() => { if (!aktivesFeld()) return; const j = gemessen(); if (j) { geahnt = false; clearTimeout(uhr); merke(j); } if (j || !geahnt) setze(j); }, RUHE);
}

if (v) {
  v.addEventListener('resize', schau);
  v.addEventListener('scroll', schau);
  addEventListener('masse', schau);
  document.addEventListener('focusin', e => {
    if (!e.target.matches?.(FELD)) return;
    const h = gemerkt();
    if (!hoehe && h && e.target.matches(MIT_TASTEN) && matchMedia('(any-pointer:coarse)').matches) {
      geahnt = true;
      setze(h);
      clearTimeout(uhr);
      // Es kam keine: Tastatur zum Anstecken oder schwebende. Nächstes Mal nicht mehr damit rechnen.
      uhr = setTimeout(() => { if (geahnt) { geahnt = false; const m = gemessen(); merke(m); setze(m); } }, FRIST);
    } else hoerer.forEach(f => f(hoehe));                    // gleiche Tastatur, anderes Feld
    schau();
  });
  document.addEventListener('focusout', () => setTimeout(() => {
    if (aktivesFeld()) return;
    geahnt = false; clearTimeout(uhr); clearTimeout(kleiner);
    setze(0);
    setTimeout(schau, 500);
  }, 30));
  // Schwebende Tastatur: iOS meldet sie nicht. Tippt jemand auf dem Bildschirm, ohne dass etwas verdeckt scheint, rückt das Feld in die obere Hälfte.
  document.addEventListener('keydown', e => { if (!hoehe && !geahnt && e.isTrusted && (!e.code || e.code === 'Unidentified') && e.target.matches?.(MIT_TASTEN)) setze(Math.round(app.offsetHeight * .45)); });
  schau();
}
