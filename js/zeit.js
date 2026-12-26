// Datum und Uhrzeit – alles in Ortszeit, Tage als "2026-01-31", Zeiten als "09:15".

export const TAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const TAGE_LANG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MONATE_KURZ = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];

const zz = n => String(n).padStart(2, '0');

export const tag = (d = new Date()) => `${d.getFullYear()}-${zz(d.getMonth() + 1)}-${zz(d.getDate())}`;
export const datumVon = t => { const [j, m, d] = String(t).split('-').map(Number); return new Date(j, m - 1, d, 12); };
export const istTag = t => /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(datumVon(t).getTime());
export const plusTage = (t, n) => { const d = datumVon(t); d.setDate(d.getDate() + n); return tag(d); };
export const tageBis = (t, von = tag()) => Math.round((datumVon(t) - datumVon(von)) / 864e5);
/** Montag der Woche, in der t liegt. */
export const montag = t => plusTage(t, -((datumVon(t).getDay() + 6) % 7));
export const wochentage = t => { const m = montag(t); return Array.from({ length: 7 }, (_, i) => plusTage(m, i)); };

export const inMinuten = z => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(z ?? '').trim());
  return m && +m[1] <= 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
};
export const alsZeit = m => `${zz(Math.floor(m / 60))}:${zz(Math.round(m % 60))}`;
/** Anzeige ohne führende Null: "9:00" */
export const kurzZeit = z => String(z ?? '').replace(/^0(?=\d:)/, '');
export const jetztMinuten = (d = new Date()) => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
export const uhr = d => `${d.getHours()}:${zz(d.getMinutes())}`;

export const langesDatum = d => `${TAGE_LANG[d.getDay()]}, ${d.getDate()}. ${MONATE[d.getMonth()]}`;
export const kurzesDatum = t => { const d = datumVon(t); return `${d.getDate()}. ${MONATE_KURZ[d.getMonth()]}`; };

export function dauerText(min) {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} Min`;
  return m % 60 ? `${Math.floor(m / 60)} Std ${m % 60} Min` : `${m / 60} Std`;
}

/** "heute", "gestern", "vor 4 T." */
export function wannWar(zeitpunkt, jetzt = new Date()) {
  const d = new Date(zeitpunkt);
  if (!zeitpunkt || Number.isNaN(d.getTime())) return '';
  const n = tageBis(tag(jetzt), tag(d));
  return n <= 0 ? 'heute' : n === 1 ? 'gestern' : `vor ${n} T.`;
}

/** Frist: "bis heute", "bis Mo", "bis 11. Jan." */
export function frist(t, heute = tag()) {
  if (!istTag(t)) return '';
  const n = tageBis(t, heute);
  if (n < 0) return 'überfällig';
  if (n === 0) return 'bis heute';
  if (n === 1) return 'bis morgen';
  return n < 7 ? `bis ${TAGE[datumVon(t).getDay()]}` : `bis ${kurzesDatum(t)}`;
}
