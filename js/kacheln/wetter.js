// Wetter von Open-Meteo (kostenlos, ohne Schlüssel) mit Anzieh-Tipp und Figur
import { html, roh, zeige, $, ICON } from '../hilfe.js';
import { hole, setze, geraet, lager } from '../speicher.js';
import { uhr, tag } from '../zeit.js';
import { aktionen } from '../akt.js';
import { blatt, meldung } from '../blatt.js';
import { anziehen } from '../anziehen.js';
import { figur } from '../figur.js';

export const dateien = ['einstellungen'];
const ALLE_MS = 3 * 36e5;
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

export const bildFuer = (code, tagsueber) =>
  code >= 95 ? 'gewitter' : (code >= 71 && code <= 77) || code === 85 || code === 86 ? 'schnee' : code >= 51 ? 'regen' :
  code >= 45 ? 'nebel' : code === 3 ? 'wolke' : code === 2 ? (tagsueber ? 'halb' : 'wolke') : tagsueber ? 'sonne' : 'mond';
const istSchnee = c => (c >= 71 && c <= 77) || c === 85 || c === 86;

/** Aus der Antwort von Open-Meteo wird genau das, was die Kachel zeigt. */
export function auswerten(d, jetzt = new Date()) {
  const h = d.hourly, start = new Date(jetzt); start.setMinutes(0, 0, 0);
  const stunden = h.time.map((t, i) => ({
    zeit: new Date(t), g: h.apparent_temperature[i], t: h.temperature_2m[i], p: h.precipitation_probability?.[i] ?? 0, mm: h.precipitation[i], code: h.weather_code[i], wind: h.wind_speed_10m[i],
  })).filter(x => x.zeit >= start).slice(0, 24);
  if (!stunden.length) return null;
  const nass = x => x.mm >= 0.1 && x.p >= 40;
  const naechste = stunden.slice(0, 3), heute = tag(jetzt);
  const wort = x => (istSchnee(x.code) ? 'Schnee' : x.code >= 95 ? 'Gewitter' : 'Regen');
  const i = stunden.findIndex(nass);
  let regen;
  if (i < 0) regen = 'heute trocken';
  else if (i === 0) {
    const e = stunden.findIndex(x => !nass(x));
    regen = e < 0 ? `${wort(stunden[0])} den ganzen Tag` : `${wort(stunden[0])} bis ${stunden[e].zeit.getHours()} Uhr`;
  } else regen = `${tag(stunden[i].zeit) === heute ? '' : 'morgen '}ab ${stunden[i].zeit.getHours()} Uhr ${wort(stunden[i])}`;
  if (i > 0 && tag(stunden[i].zeit) !== heute && stunden[i].zeit.getHours() < 5) regen = `nachts ab ${stunden[i].zeit.getHours()} Uhr ${wort(stunden[i])}`;
  return {
    grad: Math.round(naechste[0].t), code: naechste[0].code, regen, trocken: i < 0,
    tipp: anziehen({
      gefuehlt: Math.min(...naechste.map(x => x.g)), wind: Math.max(...naechste.map(x => x.wind)),
      regen: naechste.some(nass), schnee: naechste.some(x => nass(x) && istSchnee(x.code)),
      spaeterRegen: stunden.slice(3).some(x => nass(x) && !istSchnee(x.code) && tag(x.zeit) === heute),
    }),
    von: jetzt.getHours(), bis: (jetzt.getHours() + 3) % 24,
  };
}

let laedt = false, fehler = '';
export async function lade(erzwingen = false) {
  const { ort } = hole('einstellungen');
  if (ort.lat == null || ort.lon == null || laedt) return;
  const alt = geraet.hole('wetter'), stelle = `${ort.lat},${ort.lon}`;
  if (!erzwingen && alt?.stelle === stelle && Date.now() - alt.zeit < ALLE_MS) return;
  if (!erzwingen && fehler && Date.now() - letzterVersuch < 10 * 60e3) return;
  laedt = true; letzterVersuch = Date.now(); zeichne();
  try {
    const q = new URLSearchParams({
      latitude: ort.lat, longitude: ort.lon, timezone: 'auto', forecast_days: 3,
      current: 'temperature_2m,weather_code,is_day',
      hourly: 'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m',
    });
    const a = await fetch('https://api.open-meteo.com/v1/forecast?' + q);
    if (!a.ok) throw new Error(a.status === 429 ? 'zu viele Anfragen' : 'Fehler ' + a.status);
    geraet.setze('wetter', { zeit: Date.now(), stelle, daten: await a.json() });
    fehler = '';
  } catch (e) { fehler = e instanceof TypeError ? 'keine Verbindung' : e.message; }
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
  if (ort.lat == null) return void zeige(el, html`${kopf}<button class="leer" data-akt="wetter" style="text-align:left"><b>Ort fehlt</b>Kommt mit dem Zugangsschlüssel automatisch aus der Zentrale. Oder hier antippen und eintragen.</button>`);
  const w = geraet.hole('wetter');
  const passt = w?.stelle === `${ort.lat},${ort.lon}`, x = passt ? auswerten(w.daten) : null;
  if (!x) return void zeige(el, html`${kopf}<p class="leer"><b>${laedt ? 'Lädt …' : 'Kein Wetter da'}</b>${laedt ? '' : fehler || 'Tipp oben rechts zum Aktualisieren.'}</p>`);
  const zeit = new Date(w.zeit), naechstes = new Date(w.zeit + ALLE_MS), std = new Date().getHours();
  zeige(el, html`${kopf}<div class="wetterinnen"><div class="wetterlinks">
      <div class="wgross">${BILD[bildFuer(x.code, std >= 7 && std < 19)]}<span>${x.grad}°</span></div>
      <div class="wregen">${x.trocken ? TROCKEN : REGEN_KLEIN}<span class="eine">${x.regen}</span></div>
      <div class="wtipp"><small>Anziehen · ${x.von}–${x.bis} Uhr</small><b>${x.tipp.text}</b>${x.tipp.extra ? html`<span>${x.tipp.extra}</span>` : ''}</div>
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
      <p class="hinweis">Fotos bleiben nur auf diesem Gerät. Wetterdaten: Open-Meteo.com</p>`; },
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
