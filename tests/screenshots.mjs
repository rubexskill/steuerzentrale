// Bilder für screenshots/ – nur erfundene Platzhalter. Start: node tests/screenshots.mjs [Ordner] [Dichte]
import fs from 'node:fs';
import path from 'node:path';
import { chromium, server, seite, FalschesGitHub, falschesWetter, WURZEL } from './hilfen.mjs';
import { daten, notizen, COMMITS, ZEIT, HEUTE } from './platzhalter.mjs';

const aus = path.resolve(process.argv[2] ?? path.join(WURZEL, 'screenshots')), dichte = +(process.argv[3] ?? 1);
fs.mkdirSync(aus, { recursive: true });
const s = await server(), b = await chromium.launch();
const wetter = falschesWetter({ tag: HEUTE, temp: 3, gefuehlt: 0, regenAb: 16 });
const bild = async (name, groesse, { leer, tu, ganz } = {}) => {
  const p = await seite(b, s.url, { groesse, dichte, touch: groesse[0] < 1100 && groesse[1] > groesse[0], zeit: ZEIT, daten: leer ? {} : daten(), wetter: leer ? undefined : wetter, github: new FalschesGitHub(notizen(), { commits: COMMITS }), token: leer ? undefined : 'github_pat_test' });
  for (let i = 0; i < 4; i++) { await p.clock.runFor(700); await p.waitForTimeout(80); }
  if (tu) { await tu(p); for (let i = 0; i < 3; i++) { await p.clock.runFor(500); await p.waitForTimeout(80); } }
  await p.screenshot({ path: path.join(aus, name + '.jpg'), type: 'jpeg', quality: 82, fullPage: !!ganz });
  if (p.fehler.length) console.log(name, p.fehler);
  await p.context().close();
};
const quer = [1366, 1024], klick = sel => p => p.click(sel);
const auftraege = [
  ['ipad-1366x1024', quer], ['ipad-1180x820', [1180, 820]], ['ipad-hochformat', [820, 1180], { ganz: true }], ['iphone', [393, 852], { ganz: true }], ['leer-1366x1024', quer, { leer: true }],
  ['block-details', quer, { tu: klick('[data-block=b4]') }], ['woche', quer, { tu: klick('#termine [data-akt=woche]') }], ['gym', quer, { tu: klick('.gyminnen') }], ['netz', quer, { tu: klick('.netz') }],
  ['wetter', quer, { tu: klick('.figur') }], ['einstellungen', quer, { leer: true, tu: klick('#fuss button') }], ['todos', quer, { tu: klick('#todos .titel') }],
  ['block-ziehen', quer, { tu: async p => { const r = await p.locator('[data-block=b4]').boundingBox(); await p.mouse.move(r.x + 50, r.y + 15); await p.mouse.down(); await p.clock.runFor(350); await p.mouse.move(r.x + 140, r.y + 25, { steps: 5 }); } }],
];
await Promise.all(Array.from({ length: 3 }, async () => { for (let a; (a = auftraege.shift());) await bild(...a).catch(e => { console.log(a[0], e.message.slice(0, 400)); process.exitCode = 1; }); }));
await b.close(); s.zu();
