// Kein Gummiband: Beim Wischen bewegt sich nur, was wirklich rollen kann, und nur bis zu seinem Rand.
// Hauptarbeit macht CSS (touch-action, overscroll-behavior). Das hier fängt den Rest ab, z. B. kurze Fenster ohne Überlänge.
import { klemme } from './hilfe.js';

const EINGABE = 'input,textarea,select';
let start = null, frei = null;

/** Gibt es über dem Ziel etwas, das in diese Richtung noch rollen kann? */
function kannRollen(el, dx, dy) {
  const quer = Math.abs(dx) > Math.abs(dy);
  for (; el && el !== document.documentElement; el = el.parentElement) {
    const st = getComputedStyle(el);
    if (!/auto|scroll/.test(quer ? st.overflowX : st.overflowY)) continue;
    const [ort, sicht, ganz] = quer ? [el.scrollLeft, el.clientWidth, el.scrollWidth] : [el.scrollTop, el.clientHeight, el.scrollHeight];
    if ((quer ? dx : dy) > 0 ? ort > 0 : ort + sicht < ganz - 1) return true;
  }
  return false;
}

document.addEventListener('touchstart', e => { start = [e.touches[0].clientX, e.touches[0].clientY]; frei = null; }, { passive: true });
document.addEventListener('touchmove', e => {
  if (!start || !e.cancelable) return;
  if (e.touches.length > 1) return e.preventDefault();               // kein Zoomen aus Versehen
  const dx = e.touches[0].clientX - start[0], dy = e.touches[0].clientY - start[1];
  if (Math.hypot(dx, dy) < 5) return;                                 // Wackeln beim Tippen
  document.documentElement.classList.add('wischt');
  if (e.target.closest?.(EINGABE)) return;
  frei ??= kannRollen(e.target, dx, dy);
  if (!frei) e.preventDefault();
}, { passive: false });
const ende = () => { start = null; document.documentElement.classList.remove('wischt'); };
document.addEventListener('touchend', ende);
document.addEventListener('touchcancel', ende);

// Bilder nicht herausziehen, Text nur in Eingabefeldern markieren
for (const n of ['dragstart', 'selectstart']) document.addEventListener(n, e => { if (!(e.target.closest ? e.target : e.target.parentElement)?.closest(EINGABE)) e.preventDefault(); });
// iOS schiebt die Seite für die Tastatur hoch und lässt sie manchmal so stehen.
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches(EINGABE)) scrollTo(0, 0); }, 60));

/** Weich zu einer Stelle rollen, nie über den Rand hinaus. */
export function rolle(box, y) {
  const ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches;
  box.scrollTo({ top: klemme(y, 0, box.scrollHeight - box.clientHeight), behavior: ruhig ? 'auto' : 'smooth' });
}
