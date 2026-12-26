// Erzeugt die App-Icons: node werkzeuge/icon.mjs
import { chromium } from '../tests/hilfen.mjs';
const f = [['#0A84FF', '#3BA0FF'], ['#30D158', '#6BE585'], ['#FF9F0A', '#FFBE55'], ['#BF5AF2', '#D68BFA']];
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%"><defs><radialGradient id="g" cx=".8" cy="0" r="1.1"><stop offset="0" stop-color="#2A3550"/><stop offset="1" stop-color="#0B0B0D"/></radialGradient>
${f.map(([a, b], i) => `<linearGradient id="f${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient>`).join('')}</defs>
<rect width="512" height="512" fill="url(#g)"/><rect x="112" y="112" width="288" height="82" rx="30" fill="url(#f0)"/><rect x="112" y="214" width="134" height="186" rx="30" fill="url(#f1)"/><rect x="266" y="214" width="134" height="83" rx="30" fill="url(#f2)"/><rect x="266" y="317" width="134" height="83" rx="30" fill="url(#f3)"/></svg>`;
const b = await chromium.launch();
for (const n of [180, 192, 512]) {
  const s = await b.newPage({ viewport: { width: n, height: n } });
  await s.setContent(`<body style="margin:0;overflow:hidden">${svg}`);
  await s.screenshot({ path: new URL(`../icons/icon-${n}.png`, import.meta.url).pathname });
}
await b.close();
