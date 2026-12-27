// Wetter: holen und auswerten, ohne Oberfläche.
//
// Vorhersage: Open-Meteo mit den ICON-Modellen des DWD. Jetzt und die nächsten 2 Stunden: Regenradar und Messstation des DWD
// (über Bright Sky). Beides kostenlos und ohne Schlüssel. Fällt der DWD aus, reicht Open-Meteo allein.
//
// Wichtig: Open-Meteo gibt Niederschlag und Wahrscheinlichkeit für die VERGANGENE Stunde an. Der Wert von 13:00 gilt für 12 bis 13 Uhr.
import { tag } from './zeit.js';
import { anziehen } from './anziehen.js';

const MIN = 6e4, STD = 36e5, WARTEN = 15e3;
const NASS_MM = .2, NASS_P = 50;             // Regen steht nur da, wenn beides erreicht ist
const RADAR_MM = .03, RADAR_SUMME = .1;      // Radar: ab so viel in 5 Minuten zählt es, ab so viel insgesamt ist es ein Schauer
const RADAR_ALT = 20 * MIN, STATION_ALT = 80 * MIN, STATION_WEIT = 25e3;

const istSchnee = c => (c >= 71 && c <= 77) || c === 85 || c === 86;
const zahl = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export async function holeVorhersage({ lat, lon }) {
  const a = await fetch('https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto', forecast_days: 3, models: 'icon_seamless',
    current: 'temperature_2m,weather_code,precipitation,cloud_cover,is_day',
    hourly: 'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m',
  }), { signal: AbortSignal.timeout(WARTEN) });
  if (!a.ok) throw new Error(a.status === 429 ? 'zu viele Anfragen' : 'Fehler ' + a.status);
  return a.json();
}

/** Radar als [[Beginn in ms, mm in 5 Minuten], …] und die letzte Messung der nächsten Station. Fehlt etwas, bleibt es leer. */
export async function holeMessung({ lat, lon }, jetzt = Date.now()) {
  const hol = async (was, q) => { const a = await fetch(`https://api.brightsky.dev/${was}?` + new URLSearchParams({ lat, lon, ...q }), { signal: AbortSignal.timeout(WARTEN) }); if (!a.ok) throw new Error(was); return a.json(); };
  const [r, s] = await Promise.allSettled([
    hol('radar', { distance: 1500, format: 'plain', date: new Date(jetzt - 15 * MIN).toISOString(), last_date: new Date(jetzt + 130 * MIN).toISOString() }),
    hol('current_weather', { max_dist: STATION_WEIT }),
  ]);
  if (r.status === 'rejected' && s.status === 'rejected') throw r.reason;
  const w = s.value?.weather;
  return { zeit: jetzt, radar: r.value ? liesRadar(r.value) : [], station: w ? { zeit: Date.parse(w.timestamp), wolken: zahl(w.cloud_cover), sonne: zahl(w.sunshine_30), sicht: zahl(w.visibility), art: w.condition ?? '' } : null };
}
/** Mittelwert der Felder rund um den Ort (je 1 km). Bright Sky zählt in Hundertstel Millimetern. */
export function liesRadar(d) {
  return (Array.isArray(d.radar) ? d.radar : []).map(x => {
    const f = (x.precipitation_5 ?? []).flat().map(zahl).filter(v => v != null);
    return f.length ? [Date.parse(x.timestamp), Math.round(f.reduce((a, b) => a + b, 0) / f.length) / 100] : null;
  }).filter(x => x && Number.isFinite(x[0])).sort((a, b) => a[0] - b[0]);
}

/** Zeiten mit Regen laut Radar, kleine Lücken geschlossen: [{ a, e, mm }] */
function schauer(radar, ab) {
  const l = [];
  for (const [t, mm] of radar) {
    const e = t + 5 * MIN, z = l.at(-1);
    if (mm < RADAR_MM || e <= ab) continue;
    if (z && t - z.e <= 10 * MIN) { z.e = e; z.mm += mm; } else l.push({ a: t, e, mm });
  }
  return l.filter(x => x.mm >= RADAR_SUMME);
}

const himmel = (wolken, tags) => (wolken < 25 ? (tags ? 'sonne' : 'mond') : wolken < 75 && tags ? 'halb' : 'wolke');

/** Bild für jetzt: Es regnet nur, wenn wirklich etwas fällt. Sonst zählen gemessene Sonne und Wolken, dann das Modell. */
function bildJetzt({ regnet, schnee, gewitter, station, current, tags }) {
  if (regnet) return gewitter ? 'gewitter' : schnee ? 'schnee' : 'regen';
  if (station) {
    if (station.art === 'fog' || (station.sicht != null && station.sicht < 1000)) return 'nebel';
    if (tags && station.sonne >= 18) return 'sonne';
    if (tags && station.sonne >= 5) return 'halb';
    if (station.wolken != null) return himmel(station.wolken, tags);
  }
  const c = current.weather_code;
  if (c === 45 || c === 48) return 'nebel';
  return himmel(zahl(current.cloud_cover) ?? (c >= 3 ? 100 : c === 2 ? 50 : 0), tags);
}

/** Aus der Vorhersage d und der Messung m (oder null) wird genau das, was die Kachel zeigt. */
export function auswerten(d, m = null, jetzt = new Date()) {
  const h = d?.hourly, jetztMs = +jetzt;
  if (!h?.time?.length) return null;
  const stunden = h.time.map((t, i) => ({
    a: +new Date(t), t: h.temperature_2m[i], g: h.apparent_temperature[i], wind: h.wind_speed_10m[i], code: h.weather_code[i],
    // Regen dieser Stunde steht beim nächsten Eintrag
    mm: h.precipitation[i + 1] ?? 0, p: h.precipitation_probability?.[i + 1] ?? null, regenCode: h.weather_code[i + 1] ?? h.weather_code[i],
  })).filter(x => x.a + STD > jetztMs).slice(0, 24);
  if (!stunden.length) return null;
  const c = d.current ?? {}, frisch = c.time && Math.abs(jetztMs - new Date(c.time)) < STD, current = frisch ? c : { temperature_2m: stunden[0].t, weather_code: stunden[0].code };
  const nass = x => x.mm >= (x.p == null ? NASS_MM + .1 : NASS_MM) && (x.p ?? 100) >= NASS_P;

  // Bis zum Ende des Radars zählt das Radar, danach das Modell
  const radar = m?.radar?.length && jetztMs - m.zeit < RADAR_ALT ? m.radar : [], radarBis = radar.length ? radar.at(-1)[0] + 5 * MIN : 0, genau = radarBis > jetztMs + 30 * MIN;
  const nasse = [...(genau ? schauer(radar, jetztMs).map(x => ({ ...x, genau: true })) : []), ...stunden.filter(nass).map(x => ({ a: genau ? Math.max(x.a, radarBis) : x.a, e: x.a + STD })).filter(x => x.e - x.a >= 10 * MIN)];
  if (!genau && zahl(current.precipitation) >= .1 && !nasse.some(x => x.a <= jetztMs)) nasse.unshift({ a: jetztMs, e: stunden[0].a + STD });
  const zeiten = [];
  for (const x of nasse.sort((p, q) => p.a - q.a)) { const z = zeiten.at(-1); if (z && x.a - z.e <= 15 * MIN) { if (x.e > z.e) { z.e = x.e; z.endeGenau = x.genau; } } else zeiten.push({ a: x.a, e: x.e, genau: x.genau, endeGenau: x.genau }); }

  const beiZeit = ms => stunden.find(x => ms < x.a + STD) ?? stunden.at(-1), heute = tag(jetzt);
  const schneit = ms => { const x = beiZeit(ms); return istSchnee(x.regenCode) || (x.regenCode < 51 && x.t <= .5); };
  const wort = ms => (beiZeit(ms).regenCode >= 95 ? 'Gewitter' : schneit(ms) ? 'Schnee' : 'Regen');
  const um = (ms, gen) => { const z = new Date(gen ? Math.round(ms / (5 * MIN)) * 5 * MIN : ms), min = z.getMinutes(); return `${z.getHours()}${gen && min ? ':' + String(min).padStart(2, '0') : ''}\u00a0Uhr`; };
  const [z] = zeiten, regnet = !!z && z.a <= jetztMs + 5 * MIN;
  let regen, vor = '';
  if (!z) regen = 'heute trocken';
  else if (regnet) regen = z.e >= stunden.at(-1).a + STD ? `${wort(jetztMs)} den ganzen Tag` : `${wort(jetztMs)} bis\u00a0${um(z.e, z.endeGenau)}`;
  else {
    regen = `ab\u00a0${um(z.a, z.genau)} ${wort(z.a)}`;
    if (tag(new Date(z.a)) !== heute) vor = new Date(z.a).getHours() < 5 ? 'nachts' : 'morgen';
  }

  const s = m?.station && jetztMs - m.station.zeit < STATION_ALT ? m.station : null, std = jetzt.getHours();
  const naechste = stunden.slice(0, 3), bald = jetztMs + 3 * STD, trifft = zeiten.filter(x => x.a < bald), ab = Math.max(z?.a ?? 0, jetztMs);
  return {
    grad: Math.round(zahl(current.temperature_2m) ?? stunden[0].t), vor, regen, trocken: !z, regnet,
    bild: bildJetzt({ regnet, schnee: schneit(jetztMs), gewitter: beiZeit(jetztMs).regenCode >= 95, station: s, current, tags: frisch && c.is_day != null ? !!c.is_day : std >= 7 && std < 19 }),
    tipp: anziehen({
      gefuehlt: Math.min(...naechste.map(x => x.g)), wind: Math.max(...naechste.map(x => x.wind)), regen: trifft.length > 0, schnee: trifft.length > 0 && schneit(ab),
      spaeterRegen: zeiten.some(x => x.a >= bald && tag(new Date(x.a)) === heute && !schneit(x.a)),
    }),
    von: std, bis: (std + 3) % 24,
  };
}
