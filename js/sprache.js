// Spracherkennung, zwei Wege mit derselben Schnittstelle. Ablauf und Anzeige: mikro.js
// 1. Direkt auf dem Gerät (Ordner hoeren/), sobald das Modell geladen ist. 2. Sonst die Web Speech API des Browsers.
// Auf iPhone und iPad gibt es sie in Apps vom Home-Bildschirm nicht: Apple schaltet den Dienst dort ab (WebKit-Fehler 225298). Die Schnittstelle
// ist trotzdem da, das Mikro geht kurz an, dann kommt „service-not-allowed“. Deshalb dort nie versuchen. Bis Weg 1 bereit ist, geht nur das
// Diktieren mit der Tastatur. Meldet ein anderes Gerät dasselbe, merkt es sich das bis zum nächsten System-Update.
import { geraet, hole } from './speicher.js';
import { bereit, hoereZu as hoereAmGeraet } from '../hoeren/hoeren.js';

const Erkennung = window.SpeechRecognition ?? window.webkitSpeechRecognition, geraetText = navigator.userAgent;
export const kannBrowser = () => !!Erkennung && navigator.standalone !== true && geraet.hole('ohneSprache') !== geraetText;
export const kannSprache = () => bereit() || kannBrowser();
/** Eigene Wörter, die die Erkennung kennen soll: Fächer, Projekte, Gewohnheiten, Termine. Bleibt auf dem Gerät. */
function eigene() {
  const t = [...Object.keys(hole('schule').lehrer), ...hole('schule').klausuren.map(k => k.fach), ...hole('projekte').projekte.map(p => p.name), ...hole('gewohnheiten').gewohnheiten.map(g => g.name), ...hole('termine').termine.slice(-30).map(x => x.titel), ...hole('plan').bloecke.slice(-30).map(x => x.titel)];
  return [...new Set(t.filter(x => typeof x === 'string').flatMap(x => x.split(/[^\p{L}-]+/u)).filter(w => w.length > 4 && /^\p{Lu}/u.test(w)))];
}
export const merkeOhneSprache = () => geraet.setze('ohneSprache', geraetText);

/**
 * Startet die Aufnahme. los() sobald wirklich zugehört wird, zwischen(text) laufend, fertig({ text, fehler }) genau einmal und nie sofort.
 * Rückgabe: { stopp } beendet und liefert den Text noch aus, spätestens nach 2,5 s. { weg } bricht ab, dann kommt nichts mehr.
 */
export function hoereZu({ los, zwischen, fertig, laut, still, selbst }) {
  if (bereit()) return { ...hoereAmGeraet({ los, zwischen, fertig, laut, still, selbst, woerter: eigene() }), geraet: true };
  const r = new Erkennung();
  r.lang = 'de-DE';
  r.continuous = true;
  r.interimResults = true;
  let text = '', fehler = null, zu = false, uhr;
  const ende = () => { if (zu) return; zu = true; clearTimeout(uhr); fertig({ text: text.trim(), fehler }); };
  const abbruch = () => { try { r.abort(); } catch { /* egal */ } };
  r.onstart = r.onaudiostart = () => { if (!zu) los(); };
  r.onresult = e => { if (zu) return; text = [...e.results].map(x => x[0].transcript.trim()).join(' '); zwischen(text); };
  // Manche Safari-Versionen melden den Fehler, aber nie das Ende
  r.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') { fehler = e.error; clearTimeout(uhr); uhr = setTimeout(ende, 300); } };
  r.onend = ende;
  try { r.start(); } catch (e) { fehler = e.name === 'NotAllowedError' ? 'not-allowed' : e.name; uhr = setTimeout(ende); }
  return {
    stopp() { try { r.stop(); } catch { /* lief nicht mehr */ } clearTimeout(uhr); uhr = setTimeout(() => { abbruch(); ende(); }, 2500); },   // Safari meldet das Ende manchmal nicht
    weg() { zu = true; clearTimeout(uhr); abbruch(); },
  };
}

/**
 * Fragt nach dem Mikrofon. Muss direkt aus einem Tippen kommen, dann darf iOS auch nach einem Nein noch einmal fragen.
 * Antwort: 'ja' | 'nein' (abgelehnt) | 'gesperrt' (abgelehnt, und iOS sagt selbst: gesperrt) | 'keins' | 'zeit' | 'unbekannt'
 */
export async function frageMikrofon(grenze = 20e3) {
  if (!navigator.mediaDevices?.getUserMedia) return 'unbekannt';
  let uhr, spaet = false;
  const strom = navigator.mediaDevices.getUserMedia({ audio: true }).then(s => { s.getTracks().forEach(t => t.stop()); return 'ja'; });
  try { return await Promise.race([strom, new Promise(f => { uhr = setTimeout(() => { spaet = true; f('zeit'); }, grenze); })]); }
  catch (e) {
    if (e?.name === 'NotFoundError') return 'keins';
    if (e?.name !== 'NotAllowedError' && e?.name !== 'SecurityError') return 'unbekannt';
    try { return (await navigator.permissions.query({ name: 'microphone' })).state === 'denied' ? 'gesperrt' : 'nein'; } catch { return 'nein'; }
  } finally { clearTimeout(uhr); if (spaet) strom.catch(() => {}); }
}
