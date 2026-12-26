// iPhone: Leiste unten zum Springen. Heute · Plan · Inbox · Mehr
import { html, roh, zeige, $, $$, schmal } from './hilfe.js';
import { aktionen } from './akt.js';
import { menue } from './blatt.js';
import { rolle } from './rand.js';
import { jetztImPlan } from './kacheln/plan.js';

const s = innen => roh(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${innen}</svg>`);
const TABS = [
  ['heute', 'Heute', s('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M5.6 5.6L7 7M17 17l1.4 1.4M3 12h2M19 12h2M5.6 18.4L7 17M17 7l1.4-1.4"/>')],
  ['plan', 'Plan', s('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8.5 3v4M15.500 3v4M8 14h5"/>')],
  ['inbox', 'Inbox', s('<path d="M4 13l2.4-7.200A2 2 0 0 1 8.300 4.500h7.400a2 2 0 0 1 1.900 1.300L20 13v4.500a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 13h4.500a3.500 3.500 0 0 0 7 0H20"/>')],
  ['mehr', 'Mehr', s('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.2"/>')],
];
const MEHR = [['gewohnheiten', 'Gewohnheiten'], ['schule', 'Schule'], ['gym', 'Gym & Health'], ['wetter', 'Wetter'], ['projekte', 'Projekte'], ['zentrale', 'Zentrale']];

const box = $('#raster'), leiste = $('#leiste');
const oben = id => $('#' + id).getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
/** Kachel nach oben holen, mit etwas Luft. */
const springe = id => rolle(box, oben(id) - 4);

zeige(leiste, html`${TABS.map(([k, n, bild]) => html`<button data-akt="tab" data-tab="${k}">${bild}<span>${n}</span></button>`)}`);
aktionen.tab = el => {
  const k = el.dataset.tab;
  if (k === 'heute') return rolle(box, 0);
  // Der Plan ist länger als der Bildschirm: gleich zur aktuellen Uhrzeit, der Umschalter bleibt oben stehen.
  if (k === 'plan') return rolle(box, Math.max(oben('plan') - 4, box.scrollTop + jetztImPlan() - box.getBoundingClientRect().top - box.clientHeight * .4));
  if (k === 'inbox') return springe('inbox');
  const r = el.getBoundingClientRect();
  menue(r.right, r.top - 8, '', [...MEHR.map(([id, text]) => ({ text, tu: () => springe(id) })), { text: 'Einstellungen', tu: () => aktionen.einstellungen() }]);
};

/** Welcher Bereich steht gerade oben im Bild? */
function markiere() {
  if (!schmal.matches) return;
  const y = box.scrollTop + box.clientHeight * .35, ganzUnten = box.scrollTop > 40 && box.scrollTop + box.clientHeight >= box.scrollHeight - 4;
  const k = ganzUnten || y >= oben('schule') ? 'mehr' : y >= oben('inbox') ? 'inbox' : y >= oben('gewohnheiten') ? 'mehr' : y >= oben('plan') ? 'plan' : 'heute';
  $$('button', leiste).forEach(b => { if (b.dataset.tab === k) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
}
let wartet = false;
box.addEventListener('scroll', () => { if (!wartet) { wartet = true; requestAnimationFrame(() => { wartet = false; markiere(); }); } }, { passive: true });
schmal.addEventListener('change', markiere);
new ResizeObserver(markiere).observe($('#plan'));
