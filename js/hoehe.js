// Echte Bildschirmhöhe und sichere Ränder.
// iOS-Eigenheit: In der App vom Home-Bildschirm meldet das Fenster oft eine Höhe ohne Statusleiste, zeichnet aber ab ganz oben.
// Dann bleibt unten ein leerer Streifen. Außerdem kommen die Ränder beim Kaltstart manchmal zu spät (erst 0, dann richtig).

const IPAD_LEISTE = 32;   // höchste Statusleiste auf dem iPad (24 oder 32)

/** Reine Rechnung (siehe Tests). hoehe = null heißt: Fensterhöhe stimmt. */
export function masse({ breite, hoehe, schirm, oben, app, tablet }) {
  if (!app) return { hoehe: null, oben: 0 };
  // iOS gibt den Bildschirm immer im Hochformat an.
  const [kurz, lang] = [Math.min(...schirm), Math.max(...schirm)], quer = breite > hoehe;
  const ganzeBreite = Math.abs(breite - (quer ? lang : kurz)) <= 2, fehlt = (quer ? kurz : lang) - hoehe;
  // Nur wenn oben ein sicherer Rand gemeldet ist, liegt die App wirklich unter der Statusleiste.
  if (ganzeBreite && oben > 0 && fehlt > 0 && fehlt <= 64) return { hoehe: hoehe + fehlt, oben: 0 };
  if (ganzeBreite && tablet && !oben && Math.abs(fehlt) <= 1) return { hoehe: null, oben: IPAD_LEISTE };
  return { hoehe: null, oben: 0 };
}

const wurzel = document.documentElement;
const fuehler = Object.assign(document.createElement('div'), { ariaHidden: 'true' });
fuehler.style.cssText = 'position:fixed;left:0;top:0;width:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)';
document.body.append(fuehler);
export const raender = () => { const c = getComputedStyle(fuehler); return { oben: parseFloat(c.paddingTop) || 0, unten: parseFloat(c.paddingBottom) || 0 }; };

let letzte = '', breite = 0;
const tippt = () => document.activeElement?.matches?.('input,textarea,[contenteditable]');
function miss() {
  // Eine Tastatur macht auf manchen Geräten auch das Fenster kleiner. Dann nichts neu setzen, sonst springt das ganze Dashboard.
  if (tippt() && innerWidth === breite) return;
  breite = innerWidth;
  const m = masse({ breite: innerWidth, hoehe: innerHeight, schirm: [screen.width, screen.height], oben: raender().oben, app: navigator.standalone === true, tablet: Math.min(screen.width, screen.height) >= 700 });
  const neu = JSON.stringify(m);
  if (neu === letzte) return;
  letzte = neu;
  if (m.hoehe) wurzel.style.setProperty('--hoehe', m.hoehe + 'px'); else wurzel.style.removeProperty('--hoehe');
  if (m.oben) wurzel.style.setProperty('--oben', m.oben + 'px'); else wurzel.style.removeProperty('--oben');
  dispatchEvent(new Event('masse'));
}
miss();
for (const n of ['resize', 'orientationchange', 'pageshow']) addEventListener(n, miss);
document.addEventListener('focusout', () => setTimeout(miss, 400));
for (const ms of [120, 500, 1500]) setTimeout(miss, ms);

/** Für die Einstellungen: hilft beim Nachsehen, wenn auf einem Gerät etwas nicht passt. */
export const masseText = () => { const r = raender(); return `Bildschirm ${screen.width}×${screen.height} · Fenster ${innerWidth}×${innerHeight} · App ${document.querySelector('#app').offsetHeight} · Rand ${r.oben}/${r.unten}`; };
