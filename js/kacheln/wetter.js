// Wetter-Kachel mit Anzieh-Tipp und Figur. Woher die Daten kommen und wie sie gelesen werden: ../wetterdaten.js
import { html, roh, zeige, $, ICON } from '../hilfe.js';
import { hole, setze, geraet, lager } from '../speicher.js';
import { uhr } from '../zeit.js';
import { aktionen } from '../akt.js';
import { blatt, meldung } from '../blatt.js';
import { auswerten, holeVorhersage, holeMessung } from '../wetterdaten.js';
import { figur } from '../figur.js';

export const dateien = ['einstellungen'];
const ALLE_MS = 30 * 60e3, MESSUNG_MS = 9 * 60e3;   // Vorhersage alle halbe Stunde, Radar und Messstation alle 10 Minuten
const fotos = lager('fotos');

const s = (innen, farbe, breite = 1.8) => roh(`<svg viewBox="0 0 24 24" fill="none" stroke="${farbe}" stroke-width="${breite}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${innen}</svg>`);
const WOLKE = '<path d="M7 17a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.3 3.3 0 0 1 17 17H7z"/>', WOLKE_HOCH = '<path d="M7 14a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.3 3.3 0 0 1 17 14H7z"/>';
const BILD = {
  sonne: s('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', '#FFD60A'),
  mond: s('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>', '#C9C6FF'),
  halb: roh('<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path stroke="#FFD60A" d="M8 3v1.500M3.8 4.800l1 1M2 9h1.500M12.3 4.800l-1 1M5 9.500a3.2 3.2 0 0 1 5.6-2.3"/><path stroke="#D1D1D6" d="M8.5 20a3.7 3.7 0 0 1 .4-7.4 4.6 4.6 0 0 1 8.8 1.400A3 3 0 0 1 17.7 20H8.500z"/></svg>'),
  wolke: s(WOLKE, '#D1D1D6'),
  nebel: s('<path d="M4 8h12M7 12h13M4 16h10M17 16h3M9 20h8"/>', '#AEAEB2'),
  regen: s(WOLKE_HOCH + '<path d="M9 17l-1 3M13 17l-1 3M17 17l-1 3"/>', '#64D2FF'),
  schnee: s(WOLKE_HOCH + '<path d="M8 18h.01M12 18h.01M16 18h.01M10 21h.01M14 21h.01"/>', '#DFF5FF', 2),
  gewitter: s(WOLKE_HOCH + '<path d="M12.5 14l-2.5 4h4l-2.5 4"/>', '#FFD60A'),
};
const REGEN_KLEIN = roh('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 15a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.5 3.5 0 0 1 17 15H7z"/><path d="M9 18l-1 2M13 18l-1 2M17 18l-1 2"/></svg>');
const TROCKEN = roh('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.5 4.500L19 7.5"/></svg>');

let laedt = false, fehler = '';
export async function lade(erzwingen = false) {
  const { ort } = hole('einstellungen');
  if (ort.lat == null || ort.lon == null || laedt) return;
  const stelle = `${ort.lat},${ort.lon}`, da = geraet.hole('wetter'), alt = da?.stelle === stelle ? da : null, jetzt = Date.now();
  const vorhersage = erzwingen || !alt?.daten || jetzt - alt.zeit >= ALLE_MS, messung = erzwingen || jetzt - (alt?.messung?.zeit ?? 0) >= MESSUNG_MS;
  if (!vorhersage && !messung) return;
  if (!erzwingen && fehler && jetzt - letzterVersuch < 10 * 60e3) return;
  laedt = true; letzterVersuch = jetzt; zeichne();
  const [v, m] = await Promise.allSettled([vorhersage ? holeVorhersage(ort) : null, messung ? holeMessung(ort) : null]);
  if (vorhersage) fehler = v.status === 'fulfilled' ? '' : v.reason instanceof TypeError ? 'keine Verbindung' : v.reason.message;
  const neu = { stelle, zeit: v.value ? Date.now() : alt?.zeit, daten: v.value ?? alt?.daten, messung: m.value ?? alt?.messung };
  if (neu.daten) geraet.setze('wetter', neu);
  laedt = false;
  zeichne();
}
let letzterVersuch = 0;

export const outfitName = t => (t.kurz && t.jacke === 'tshirt' ? 'sommer' : t.jacke);
const OUTFITS = [['daunenjacke', 'Daunenjacke', { jacke: 'daunenjacke', muetze: true, schal: true }], ['regenjacke', 'Regenjacke', { jacke: 'regenjacke' }], ['pulli', 'Pulli', { jacke: 'pulli' }], ['tshirt', 'T-Shirt', { jacke: 'tshirt' }], ['sommer', 'Sommer', { jacke: 'tshirt', kurz: true }]];
const bildUrl = new Map();
async function fotoUrl(name) {
  if (!bildUrl.has(name)) { const b = await fotos.hole(name).catch(() => null); bildUrl.set(name, b ? URL.createObjectURL(b) : ''); }
  return bildUrl.get(name);
}

export function zeichne() {
  const { ort } = hole('einstellungen'), el = $('#wetter');
  const kopf = html`<div class="kopfzeile"><button class="titel gross" data-akt="wetter">Wetter</button><button class="frisch ${laedt ? 'dreht' : ''}" data-akt="wetterNeu" aria-label="Wetter aktualisieren">${ICON.neu}</button></div>`;
  if (ort.lat == null) return void zeige(el, html`${kopf}<button class="leer" data-akt="wetter" style="text-align:left"><b>Ort fehlt</b>Antippen, um ihn einzutragen.</button>`);
  const w = geraet.hole('wetter');
  const passt = w?.stelle === `${ort.lat},${ort.lon}`, x = passt ? auswerten(w.daten, w.messung) : null;
  if (!x) return void zeige(el, html`${kopf}<p class="leer"><b>${laedt ? 'Lädt …' : 'Kein Wetter da'}</b>${laedt ? '' : fehler || 'Tipp oben rechts zum Aktualisieren.'}</p>`);
  const zeit = new Date(Math.max(w.zeit, w.messung?.zeit ?? 0)), naechstes = new Date(Math.min(w.zeit + ALLE_MS, (w.messung?.zeit ?? 1 / 0) + 10 * 60e3));
  zeige(el, html`${kopf}<div class="wetterinnen"><div class="wetterlinks">
      <div class="wgross">${BILD[x.bild]}<span>${String(x.grad).replace('-', '−')}°</span></div>
      <div class="wregen">${x.trocken ? TROCKEN : REGEN_KLEIN}<span>${x.regen}${x.vor ? html`<small>${x.vor}</small>` : ''}</span></div>
      <div class="wtipp"><small>Anziehen · ${x.von}–${x.bis}\u00a0Uhr</small><b>${x.tipp.text}</b>${x.tipp.extra ? html`<span>${x.tipp.extra}</span>` : ''}</div>
      <p class="wstand">Stand ${uhr(zeit)} · ${fehler ? fehler : `neu um ${uhr(naechstes)}`}</p></div>
    <button class="figur" data-akt="wetter" aria-label="Outfits und Ort">${figur(x.tipp)}</button></div>`);
  const name = outfitName(x.tipp);
  fotoUrl(name).then(u => { const f = $('.figur', el); if (u && f && !$('img', f)) f.replaceChildren(Object.assign(new Image(), { src: u, alt: 'Dein Outfit: ' + x.tipp.text })); });
}
aktionen.wetterNeu = async () => { await lade(true); if (fehler) meldung('Wetter: ' + fehler); };

async function verkleinert(datei) {
  const b = await createImageBitmap(datei), f = Math.min(1, 900 / Math.max(b.width, b.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(b.width * f), height: Math.round(b.height * f) });
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', .86));
}

aktionen.wetter = async () => {
  await Promise.all(OUTFITS.map(([k]) => fotoUrl(k)));
  let treffer = null;
  const b = blatt({
    titel: 'Wetter & Outfits',
    inhalt: () => { const { ort } = hole('einstellungen'); return html`<h3>Ort</h3><form class="anlegen"><input class="eingabe" name="ort" placeholder="${ort.name || 'Stadt suchen'}" autocomplete="off" enterkeyhint="search"><button class="knopf zweit kurz">Suchen</button></form>
      ${treffer ? html`<div class="gruppe">${treffer.length ? treffer.map((t, i) => html`<button class="gzl" data-ort="${i}"><span class="links">${t.name}<small>${[t.admin1, t.country].filter(Boolean).join(', ')}</small></span></button>`) : html`<p class="gzl">Nichts gefunden.</p>`}</div>` : ''}
      <h3>Eigene Fotos pro Outfit</h3><div class="fotos">${OUTFITS.map(([k, n, t]) => html`<div><div class="bild">${bildUrl.get(k) ? html`<img src="${bildUrl.get(k)}" alt="${n}">` : figur(t)}</div>${n}
        <label>${bildUrl.get(k) ? 'Ändern' : 'Foto wählen'}<input type="file" accept="image/*" data-foto="${k}"></label>${bildUrl.get(k) ? html`<button data-ohne="${k}">Entfernen</button>` : ''}</div>`)}</div>
      <p class="hinweis">Fotos bleiben nur auf diesem Gerät. Vorhersage: Open‑Meteo (DWD‑Modell ICON). Regenradar und Messstation: DWD über Bright Sky.</p>`; },
  });
  b.el.addEventListener('submit', async e => {
    e.preventDefault();
    const name = $('[name=ort]', b.el).value.trim();
    if (!name) return;
    try { treffer = (await (await fetch('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name, count: 5, language: 'de' }))).json()).results ?? []; b.neu(); }
    catch { meldung('Suche geht gerade nicht.'); }
  });
  b.el.addEventListener('click', async e => {
    const k = e.target.closest('[data-ort],[data-ohne]');
    if (!k) return;
    if (k.dataset.ort) { const t = treffer[k.dataset.ort]; setze('einstellungen', 'ort', { name: t.name, lat: +t.latitude.toFixed(2), lon: +t.longitude.toFixed(2) }); b.zu(); lade(true); }
    else { await fotos.weg(k.dataset.ohne); bildUrl.set(k.dataset.ohne, ''); zeige($('#wetter'), ''); zeichne(); b.neu(); }
  });
  b.el.addEventListener('change', async e => {
    const k = e.target.dataset?.foto, datei = e.target.files?.[0];
    if (!k || !datei) return;
    try { const bild = await verkleinert(datei); await fotos.setze(k, bild); bildUrl.set(k, URL.createObjectURL(bild)); zeige($('#wetter'), ''); zeichne(); b.neu(); }
    catch { meldung('Das Bild konnte ich nicht lesen.'); }
  });
};
