// Farben wie im Entwurf. In den Daten steht ein Name ("blau") oder ein Hex-Wert.
export const FARBEN = {
  blau: { f: '#0A84FF', t: '#fff', name: 'Blau' },
  gruen: { f: '#30D158', t: '#06260F', name: 'Grün' },
  orange: { f: '#FF9F0A', t: '#2A1600', name: 'Orange' },
  lila: { f: '#BF5AF2', t: '#F5F5F7', name: 'Lila' },
  rot: { f: '#FF453A', t: '#fff', name: 'Rot' },
  hellblau: { f: '#64D2FF', t: '#00283A', name: 'Hellblau' },
  gelb: { f: '#FFD60A', t: '#1C1C1E', name: 'Gelb' },
  tuerkis: { f: '#5FE3D0', t: '#04302A', name: 'Türkis' },
  indigo: { f: '#5E5CE6', t: '#F5F5F7', name: 'Indigo' },
  grau: { f: 'rgba(255,255,255,0.16)', t: '#F5F5F7', name: 'Grau', punkt: '#AEAEB2', voll: '#3D3D41' },
  frei: { f: 'rgba(255,255,255,0.10)', t: '#F5F5F7', name: 'Frei', punkt: '#8E8E93', voll: '#2F2F33' },
};

const HEX = /^#[0-9a-f]{6}$/i;
const hell = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 140;
};

/** Fläche + Textfarbe für einen Block. */
export function flaeche(name) {
  if (Object.hasOwn(FARBEN, name ?? '')) return FARBEN[name];
  if (HEX.test(name ?? '')) return { f: name, t: hell(name) ? '#1C1C1E' : '#fff', name };
  return FARBEN.blau;
}
/** Lernblöcke haben ihre eigene Farbe, solange keine andere eingetragen ist. */
export const blockFarbe = b => b.farbe || (b.art === 'lernen' ? 'tuerkis' : '');
/** Kräftige Farbe für Punkte und Striche. */
export const punkt = name => { const f = flaeche(name); return f.punkt ?? f.f; };
