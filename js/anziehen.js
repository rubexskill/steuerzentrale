// Feste Regeln: aus dem Wetter der nächsten 3 Stunden wird ein Anzieh-Tipp.

/**
 * w = { gefuehlt, regen, schnee, wind, spaeterRegen } für die nächsten 3 Stunden
 *   gefuehlt: kleinste gefühlte Temperatur (°C) · wind: stärkster Wind (km/h)
 *   regen/schnee: fällt in den 3 Stunden etwas · spaeterRegen: danach, aber noch heute
 */
export function anziehen({ gefuehlt: g, regen = false, schnee = false, wind = 0, spaeterRegen = false }) {
  const nass = regen && !schnee;
  let jacke;
  if (g < 8) jacke = 'daunenjacke';
  else if (nass || (wind >= 40 && g < 18)) jacke = 'regenjacke';
  else if (g < 19) jacke = 'pulli';
  else jacke = 'tshirt';

  const muetze = g < 5 || (g < 8 && wind >= 25), schal = g < 4 || (g < 7 && wind >= 25);
  const kurz = g >= 22 && !nass;
  const NAME = { daunenjacke: 'Daunenjacke', regenjacke: 'Regenjacke', pulli: g < 13 ? 'dicker Pulli' : 'Pulli', tshirt: 'T-Shirt' };
  const teile = [NAME[jacke]];
  if (jacke === 'regenjacke' && g < 17) teile.push('Pulli');
  if (muetze) teile.push('Mütze');
  if (schal) teile.push('Schal');
  if (g < -1) teile.push('Handschuhe');
  if (kurz) teile.push('kurze Hose');
  const text = teile.join(', ');

  let extra = '';
  if (nass && jacke === 'daunenjacke') extra = '+ Regenjacke drüber';
  else if (schnee) extra = '+ feste Schuhe';
  else if (spaeterRegen && jacke !== 'regenjacke') extra = '+ Regenjacke einpacken';
  else if (jacke === 'tshirt' && g < 22) extra = '+ dünne Jacke für abends';
  else if (g >= 27) extra = '+ Trinken und Sonnencreme';

  return { jacke, muetze, schal, kurz, text: text[0].toUpperCase() + text.slice(1), extra };
}
