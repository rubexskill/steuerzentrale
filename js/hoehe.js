// Echte Bildschirmhöhe und sichere Ränder.
// iOS-Eigenheit: Die App vom Home-Bildschirm startet um die Statusleiste zu kurz. Sie wächst nach etwa einer halben Sekunde auf den ganzen
// Bildschirm, aber nur, wenn die Seite selbst so hoch ist (100vh, siehe css/app.css). Bis dahin wird schon für die volle Höhe gezeichnet.
// Wächst sie nicht, malt iOS auf dem iPhone unten nichts mehr: Dann hört die App dort auf, wo man sie sieht.
// Außerdem kommen die Ränder beim Kaltstart manchmal zu spät (erst 0, dann richtig).

const IPAD_LEISTE = 32;   // höchste Statusleiste auf dem iPad (24 oder 32)
const GEDULD = 1700, KURZ = 'sz.geraet.kurz';

/** Reine Rechnung (siehe Tests). hoehe = null heißt: Fensterhöhe stimmt. klemmt = die App ist nicht gewachsen. */
export function masse({ breite, hoehe, schirm, oben, app, tablet, klemmt = false }) {
  if (!app) return { hoehe: null, oben: 0, fehlt: 0 };
  // iOS gibt den Bildschirm immer im Hochformat an.
  const [kurz, lang] = [Math.min(...schirm), Math.max(...schirm)], quer = breite > hoehe;
  const ganzeBreite = Math.abs(breite - (quer ? lang : kurz)) <= 2, fehlt = (quer ? kurz : lang) - hoehe;
  // Auf dem iPad nur, wenn oben ein sicherer Rand gemeldet ist: Sonst ist es ein kleineres Fenster.
  if (ganzeBreite && fehlt > 0 && (tablet ? oben > 0 && fehlt <= 64 : fehlt <= 110)) return klemmt && !tablet ? { hoehe, oben: 0, fehlt, unten0: true } : { hoehe: hoehe + fehlt, oben: 0, fehlt };
  if (ganzeBreite && tablet && !oben && Math.abs(fehlt) <= 1) return { hoehe: null, oben: IPAD_LEISTE, fehlt: 0 };
  return { hoehe: null, oben: 0, fehlt: 0 };
}

const wurzel = document.documentElement;
const fuehler = Object.assign(document.createElement('div'), { ariaHidden: 'true' });
fuehler.style.cssText = 'position:fixed;left:0;top:0;width:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)';
document.body.append(fuehler);
export const raender = () => { const c = getComputedStyle(fuehler); return { oben: parseFloat(c.paddingTop) || 0, unten: parseFloat(c.paddingBottom) || 0 }; };

let letzte = '', breite = 0, klemmt = false, uhr;
try { klemmt = localStorage.getItem(KURZ) === '1'; } catch { /* ohne Speicher einfach warten */ }
const merke = k => { klemmt = k; try { if (k) localStorage.setItem(KURZ, '1'); else localStorage.removeItem(KURZ); } catch { /* egal */ } };
const tippt = () => document.activeElement?.matches?.('input,textarea,[contenteditable]');
function miss() {
  // Eine Tastatur macht auf manchen Geräten auch das Fenster kleiner. Dann nichts neu setzen, sonst springt das ganze Dashboard.
  if (tippt() && innerWidth === breite) return;
  breite = innerWidth;
  const m = masse({ breite: innerWidth, hoehe: innerHeight, schirm: [screen.width, screen.height], oben: raender().oben, app: navigator.standalone === true, tablet: Math.min(screen.width, screen.height) >= 700, klemmt });
  // Gewachsen: gemerkt. Noch zu kurz: etwas warten, dann aufhören, wo man es sieht.
  if (!m.fehlt && klemmt && navigator.standalone === true) merke(false);
  if (!m.fehlt) { clearTimeout(uhr); uhr = 0; } else if (!klemmt) uhr ||= setTimeout(() => { if (tippt()) { uhr = 0; return; } anstoss(true); uhr = setTimeout(() => { uhr = 0; if (tippt() || !zuKurz()) return; merke(true); miss(); }, 900); }, GEDULD);
  const neu = JSON.stringify(m);
  if (neu === letzte) return;
  letzte = neu;
  if (m.hoehe) wurzel.style.setProperty('--hoehe', m.hoehe + 'px'); else wurzel.style.removeProperty('--hoehe');
  if (m.oben) wurzel.style.setProperty('--oben', m.oben + 'px'); else wurzel.style.removeProperty('--oben');
  if (m.unten0) wurzel.style.setProperty('--unten', '0px'); else wurzel.style.removeProperty('--unten');   // der Home-Balken liegt dann im Streifen darunter
  if (m.unten0) wurzel.style.setProperty('--schirm', `max(100vh,${m.hoehe + m.fehlt}px)`); else wurzel.style.removeProperty('--schirm');   // die Seite selbst bleibt hoch, damit iOS sie noch wachsen lassen kann
  dispatchEvent(new Event('masse'));
}
/**
 * Zu kurz, obwohl die App schon ganz groß war (zurück aus einer Safari-Ansicht oder einer anderen App): iOS rechnet die Größe nur neu, wenn sich an
 * der Seite etwas ändert. Erst sanft (die Seite ist kurz einen Pixel höher, das sieht man nicht), hilft das nicht, auch der Viewport.
 */
const sicht = document.querySelector('meta[name=viewport]'), SICHT = sicht?.content ?? '';
function anstoss(stark) {
  if (navigator.standalone !== true || tippt() || !sicht || wurzel.style.minHeight) return;
  wurzel.style.minHeight = 'calc(100vh + 1px)';
  if (stark) sicht.content = SICHT.replace('maximum-scale=1', 'maximum-scale=1.001');
  requestAnimationFrame(() => requestAnimationFrame(() => { sicht.content = SICHT; wurzel.style.minHeight = ''; scrollTo(0, 0); setTimeout(miss, 60); }));
}
const zuKurz = () => !!letzte && JSON.parse(letzte).fehlt > 0;
miss();
for (const n of ['resize', 'orientationchange', 'pageshow']) addEventListener(n, miss);
document.addEventListener('focusout', () => setTimeout(miss, 400));
const nochmal = () => { for (const ms of [120, 500, 1500]) setTimeout(miss, ms); };
nochmal();
// Zurück aus dem Hintergrund: iOS stellt Höhe und Rollstand manchmal erst nach und nach wieder her
// Eine Safari-Ansicht über der App meldet sich beim Schließen je nach iOS mit visibilitychange, pageshow, focus oder erst mit dem nächsten Tippen.
let draussen = false, zuletzt = 0;
const raus = () => { draussen = true; };
addEventListener('blur', raus);
document.addEventListener('click', e => { if (e.target.closest?.('a[target=_blank]')) raus(); }, true);
function zurueck() {
  if (document.hidden) return;
  if (!tippt()) scrollTo(0, 0);
  miss(); nochmal();
  if (performance.now() < 3000 || !(draussen || zuKurz()) || Date.now() - zuletzt < 1000) return;    // beim Start wächst sie von selbst
  zuletzt = Date.now(); draussen = false;
  anstoss();
  for (const ms of [400, 1100]) setTimeout(() => { if (zuKurz()) anstoss(true); }, ms);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) raus(); else zurueck(); });
for (const n of ['pageshow', 'focus']) addEventListener(n, zurueck);
document.addEventListener('pointerdown', () => { if (draussen) setTimeout(zurueck, 350); }, { passive: true });

/** Für die Einstellungen: hilft beim Nachsehen, wenn auf einem Gerät etwas nicht passt. */
export const masseText = () => { const r = raender(); return `Bildschirm ${screen.width}×${screen.height} · Fenster ${innerWidth}×${innerHeight} · Seite ${wurzel.offsetHeight} · App ${document.querySelector('#app').offsetHeight} · Rand ${r.oben}/${r.unten}`; };
