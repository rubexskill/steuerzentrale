// Sprechen → Text, direkt auf dem Gerät. Ohne Tastatur, ohne Internet, ohne Kosten. Der Ton verlässt das Gerät nie und wird nicht gespeichert.
// Gemeinsam für Dashboard, Gym- und Schul-App. Benutzung: README.md in diesem Ordner. Braucht nichts von der App, die sie benutzt.
import * as modell from './modell.js';
import { WOERTER } from './wortliste.js';

export const GROESSE = modell.GROESSE;
const LS = 'hoeren.';
const lies = (k, sonst = null) => { try { return JSON.parse(localStorage.getItem(LS + k)) ?? sonst; } catch { return sonst; } };
const merke = (k, v) => { try { v == null ? localStorage.removeItem(LS + k) : localStorage.setItem(LS + k, JSON.stringify(v)); } catch { /* voll */ } };
const melder = new Set();
export const beiStand = f => { melder.add(f); return () => melder.delete(f); };
let laedt = null, anteil = 0, fehler = '', technik = '';
const melde = () => melder.forEach(f => f(stand()));

/** Kann dieses Gerät das überhaupt? */
export const geht = () => typeof WebAssembly === 'object' && typeof AudioWorkletNode === 'function' && typeof indexedDB === 'object' && !!navigator.mediaDevices?.getUserMedia && !!globalThis.crypto?.subtle;
/** Ist die App beim Rechnen zweimal abgestürzt, hat das Gerät zu wenig Speicher. Nach einem System-Update zählt es neu. */
const schwach = () => { const a = lies('absturz'); return !!a && a.n >= 2 && a.geraet === navigator.userAgent; };
/** { art: 'nie' | 'schwach' | 'da' | 'laedt' | 'fehlt', anteil, fehler (für Menschen), technik (fürs Protokoll) } */
export function stand() {
  const art = !geht() ? 'nie' : schwach() ? 'schwach' : lies('da') === modell.STAND ? 'da' : laedt ? 'laedt' : 'fehlt';
  return { art, anteil: art === 'da' ? 1 : anteil, fehler, technik };
}
export const bereit = () => stand().art === 'da';
/** Letzte Messungen: [{ sekunden, ms }], neueste zuerst. start = ms bis das Modell geladen war */
export const messungen = () => lies('zeiten', { start: null, liste: [] });

/** Modell einmal laden. Mehrfach aufrufen schadet nicht. Geht nach einem Abbruch dort weiter. */
export function lade() {
  if (!['fehlt'].includes(stand().art)) return laedt?.fertig ?? Promise.resolve(bereit());
  const c = new AbortController();
  fehler = technik = '';
  const weiter = a => { anteil = a; melde(); };
  const tu = async () => {
    // Bitte an iOS, das Modell nicht von selbst wegzuräumen. Darf nie das Laden aufhalten.
    try { navigator.storage?.persist?.().catch(() => {}); } catch { /* egal */ }
    await modell.lade({ signal: c.signal, fortschritt: weiter });
    merke('da', modell.STAND);
  };
  laedt = { c };
  // Nur ein Fenster lädt zur selben Zeit. Lädt schon eines, zeigt dieses hier dessen Fortschritt.
  const wartend = setInterval(() => { if (warten) modell.anteilDa().then(a => { if (warten && a > anteil) weiter(a); }, () => {}); }, 1500);
  let warten = true;
  const los = () => { warten = false; return tu(); };
  laedt.fertig = (navigator.locks ? navigator.locks.request('hoeren-laden', { signal: c.signal }, los) : los())
    .then(() => true, e => { fehler = c.signal.aborted ? '' : e instanceof modell.Ladefehler ? e.message : 'Laden hat nicht geklappt'; technik = c.signal.aborted ? '' : `${e?.art ?? e?.name}: ${e?.technik || e?.message}`; return false; })
    .finally(() => { clearInterval(wartend); laedt = null; melde(); });
  melde();
  return laedt.fertig;
}
/** Nach „zu schwach“ doch noch einmal versuchen */
export const nochmal = () => { merke('absturz'); melde(); };
export const halteAn = () => laedt?.c.abort();
export async function loesche() { halteAn(); ruhe(); merke('da'); merke('absturz'); merke('zeiten'); anteil = 0; await modell.loesche(); melde(); }

// ── Arbeiter ─────────────────────────────────────────────
let arbeiter = null, wartet = new Map(), nr = 0, ruheUhr, erster = null;
function ruhe() { clearTimeout(ruheUhr); arbeiter?.terminate(); arbeiter = null; erster = null; wartet.forEach(w => w.schlecht(new Error('beendet'))); wartet.clear(); merke('wacht'); }
function wecke() {
  clearTimeout(ruheUhr);
  ruheUhr = setTimeout(ruhe, 4 * 60e3);                  // Nach vier Minuten den Speicher wieder freigeben
  if (arbeiter) return erster;
  // Bricht iOS die App beim Laden oder Rechnen ab, steht die Marke beim nächsten Start noch da
  merke('wacht', Date.now());
  const a = arbeiter = new Worker(new URL('arbeiter.js', import.meta.url), { type: 'module' });
  erster = new Promise((gut, schlecht) => wartet.set('bereit', { gut, schlecht }));
  erster.catch(() => {});
  a.onmessage = ({ data: d }) => {
    const k = d.art === 'bereit' ? 'bereit' : d.nr ?? 'bereit', w = wartet.get(k);
    wartet.delete(k);
    if (d.art === 'bereit') { merke('zeiten', { ...messungen(), start: Math.round(d.ms) }); }
    if (!wartet.size) merke('wacht');
    if (d.art !== 'fehler') return w?.gut(d);
    if (d.fehlt) { merke('da'); anteil = 0; melde(); }
    w?.schlecht(Object.assign(new Error(d.text), { fehlt: d.fehlt }));
    if (k === 'bereit') ruhe();
  };
  a.onerror = e => { e.preventDefault?.(); const l = [...wartet.values()]; wartet = new Map(); l.forEach(w => w.schlecht(new Error(e.message || 'Arbeiter startet nicht'))); ruhe(); };
  a.postMessage({ art: 'bereit' });
  return erster;
}
if (lies('wacht')) { const a = lies('absturz'); merke('absturz', { n: (a?.geraet === navigator.userAgent ? a.n : 0) + 1, geraet: navigator.userAgent }); merke('wacht'); }
globalThis.addEventListener?.('pagehide', () => merke('wacht'));

const rechne = (ton, rate, woerter) => new Promise((gut, schlecht) => { const n = ++nr; merke('wacht', Date.now()); wartet.set(n, { gut, schlecht }); arbeiter.postMessage({ art: 'ton', nr: n, ton, rate, woerter }, [ton.buffer]); });

// ── Zuhören ──────────────────────────────────────────────
const PAUSE = 2000, NICHTS = 9000, LAENGSTE = 90e3;
/**
 * Hört zu, bis gesprochen und dann zwei Sekunden still war, oder bis stopp(). Muss direkt aus einem Tippen kommen, sonst bleibt iOS stumm.
 *   los()              jetzt wird aufgenommen
 *   zwischen(text)     was bisher verstanden wurde
 *   laut(0–1)          Lautstärke, für die Anzeige
 *   still()            Pause erkannt, gleich kommt der Text (nur mit `selbst`)
 *   fertig({ text, fehler })   genau einmal. fehler wie bei der Web Speech API: 'not-allowed', 'audio-capture', … oder 'geraet', 'fehlt'
 *   woerter: [Text]    eigene Fachwörter, z. B. Fächer
 *   selbst: true       Ende selbst erkennen
 * Rückgabe: { stopp() liefert den Text noch aus, weg() bricht ab, wach() bei jedem weiteren Tippen: gibt auf iOS den Ton frei }
 */
export function hoereZu({ los = () => {}, zwischen = () => {}, laut = () => {}, still = () => {}, fertig, woerter = [], selbst = true }) {
  const W = [...new Set([...woerter.filter(w => typeof w === 'string' && /^[\p{L}-]{4,24}$/u.test(w)).slice(0, 60), ...WOERTER])], teile = [];
  let zu = false, endet = false, strom = null, ctx = null, laeuft = false, menge = 0, uhr, letzter = '', rechnet = null, naechstes = 0, sprachBis = 0, gerechnetBis = 0;
  let grund = .004, sprach = 0, stumm = 0, seit = 0, rate = 48000;
  const aufraeumen = () => { clearTimeout(uhr); strom?.getTracks().forEach(t => t.stop()); strom = null; ctx?.close().catch(() => {}); ctx = null; };
  const ende = e => { if (zu) return; zu = true; aufraeumen(); fertig({ text: '', fehler: null, ...e }); };
  const ganz = () => { const t = new Float32Array(menge); let o = 0; for (const x of teile) { t.set(x, o); o += x.length; } return t; };
  const miss = d => { const m = messungen(); merke('zeiten', { ...m, liste: [{ sekunden: Math.round(d.sekunden * 10) / 10, ms: Math.round(d.ms) }, ...m.liste].slice(0, 10) }); };

  async function vorschau() {
    // Kurz nach dem letzten Wort gleich rechnen: Ist danach wirklich Schluss, steht der Text schon da
    const satzEnde = stumm > 550 && gerechnetBis < sprachBis + rate * .5;
    if (rechnet || endet || zu || !sprach || (!satzEnde && performance.now() < naechstes) || menge < rate * .8) return;
    const bis = menge;
    rechnet = rechne(ganz(), rate, W);
    try { const d = await rechnet; gerechnetBis = bis; if (bis >= sprachBis + rate * .5) miss(d); naechstes = performance.now() + Math.max(700, d.ms * 2.5); if (!zu && d.text && d.text !== letzter) { letzter = d.text; if (!endet) zwischen(d.text); } } catch { naechstes = Infinity; }
    rechnet = null;
  }
  function paket(p) {
    if (zu || endet) return;
    if (!laeuft) { laeuft = true; los(); }
    teile.push(p); menge += p.length;
    let s = 0;
    for (const x of p) s += x * x;
    const pegel = Math.sqrt(s / p.length), ms = p.length / rate * 1000;
    seit += ms;
    // Grundrauschen lernt mit: schnell nach unten, langsam nach oben
    grund = pegel < grund ? grund * .7 + pegel * .3 : Math.min(.03, grund * 1.004);
    const spricht = pegel > Math.max(.006, grund * 2.8);
    laut(Math.min(1, pegel * 9));
    if (spricht) { sprach += ms; stumm = 0; sprachBis = menge; } else stumm += ms;
    if (bereitGemeldet) vorschau();
    if (seit > LAENGSTE || (selbst && ((sprach > 250 && stumm > PAUSE) || (sprach <= 250 && seit > NICHTS)))) { still(); stopp(); }
  }
  let bereitGemeldet = false;
  const start = wecke();
  start.then(() => { bereitGemeldet = true; }, () => {});

  async function stopp() {
    if (endet || zu) return;
    endet = true;
    aufraeumen();
    if (!menge || sprach <= 100) return ende({});
    uhr = setTimeout(() => ende(letzter ? { text: letzter } : { fehler: 'geraet' }), 25e3);
    try { await start; await rechnet?.catch(() => {}); if (letzter && gerechnetBis >= sprachBis + rate * .5) return ende({ text: letzter }); const d = await rechne(ganz(), rate, W); miss(d); ende({ text: d.text }); }
    catch (e) { ende(letzter ? { text: letzter } : { fehler: e.fehlt ? 'fehlt' : 'geraet', text2: String(e.message).slice(0, 120) }); }
  }
  (async () => {
    try {
      // Beides noch im Tippen anstoßen: iOS gibt den Ton sonst nicht frei
      ctx = new (globalThis.AudioContext ?? globalThis.webkitAudioContext)();
      rate = ctx.sampleRate;
      const frage = navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      frage.then(s => { if (zu || endet) s.getTracks().forEach(t => t.stop()); }, () => {});
      ctx.resume().catch(() => {});
      const datei = ctx.audioWorklet.addModule(new URL('mitschnitt.js', import.meta.url));
      strom = await frage;
      await datei;
      if (zu || endet) return aufraeumen();
      ctx.resume().catch(() => {});                        // Sobald das Mikro läuft, darf iOS auch ohne Tippen
      const quelle = ctx.createMediaStreamSource(strom), knoten = new AudioWorkletNode(ctx, 'mitschnitt', { numberOfOutputs: 1 }), leise = ctx.createGain();
      leise.gain.value = 0;
      knoten.port.onmessage = e => paket(e.data);
      quelle.connect(knoten).connect(leise).connect(ctx.destination);
      strom.getTracks()[0].onended = () => stopp();        // Anruf oder iOS nimmt das Mikro weg: Gesagtes trotzdem nehmen
    } catch (e) {
      ende({ fehler: { NotAllowedError: 'not-allowed', SecurityError: 'not-allowed', NotFoundError: 'keins', NotReadableError: 'audio-capture', AbortError: 'audio-capture' }[e?.name] ?? 'geraet', text2: `${e?.name}: ${e?.message}`.slice(0, 120) });
    }
  })();
  return { stopp, weg() { zu = true; aufraeumen(); }, wach() { ctx?.resume().catch(() => {}); } };
}
/** Schon mal ins Gedächtnis holen, z. B. wenn ein Fenster mit Mikro aufgeht. Dann ist der erste Satz sofort da. */
export const waermeVor = () => { if (bereit()) wecke(); };
