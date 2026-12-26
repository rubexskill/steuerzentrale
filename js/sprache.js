// Spracherkennung (Web Speech API, Deutsch). Auf manchen iPads geht sie in der Home-Bildschirm-App nicht –
// dann melden wir das und die Inbox öffnet ein Textfeld für die Diktierfunktion der Tastatur.

const Erkennung = window.SpeechRecognition ?? window.webkitSpeechRecognition;
export const kannSprache = () => !!Erkennung;

/**
 * Startet die Aufnahme. zwischen(text) kommt laufend, fertig({ text, fehler }) genau einmal.
 * Rückgabe: stopp() beendet und liefert den Text noch aus.
 */
export function hoereZu({ zwischen, fertig }) {
  const r = new Erkennung();
  r.lang = 'de-DE';
  r.continuous = true;
  r.interimResults = true;
  let text = '', fehler = null, zu = false, uhr;
  const ende = () => { if (zu) return; zu = true; clearTimeout(uhr); fertig({ text: text.trim(), fehler }); };
  r.onresult = e => { text = [...e.results].map(x => x[0].transcript.trim()).join(' '); zwischen(text); };
  r.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') fehler = e.error; };
  r.onend = ende;
  try { r.start(); } catch (e) { fehler = e.name; ende(); }
  return () => {
    try { r.stop(); } catch { /* lief nicht mehr */ }
    uhr = setTimeout(() => { try { r.abort(); } catch { /* egal */ } ende(); }, 2500); // Safari meldet das Ende manchmal nicht
  };
}
