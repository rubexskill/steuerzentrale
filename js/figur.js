// Figur mit Kleidung. Jedes Kleidungsstück ist eine eigene Ebene, die je nach Anzieh-Tipp dazukommt.
// Selbst gezeichnet, gleiche Machart wie das Körpermodell: Flächen mit Verlauf und feinen dunklen Fugen.
import { roh } from './hilfe.js';

const FUGE = 'stroke="#0E0E10" stroke-width="1.4" stroke-linejoin="round"';
const beide = s => `<g>${s}</g><g transform="translate(240 0) scale(-1 1)">${s}</g>`;

function ebenen(v) {
  const haut = `fill="url(#${v}haut)" ${FUGE}`;
  const EBENE = {};

  // ── Körper ──
  EBENE.arme = beide(`<path d="M86 92Q68 93 63 112Q57 136 57 158Q53 184 55 214Q61 218 67 215Q73 190 76 162Q83 140 87 124Z" ${haut}/><path d="M57 160Q66 164 75 161" fill="none" stroke="#9C6B50" stroke-width="1" opacity=".6"/>`);
  EBENE.haende = beide(`<path d="M55 213Q61 216 67.5 214Q71 220 70 229Q74 232 73 239Q70 240 68 236Q66 243 60 243Q53 242 52 232Q51 221 55 213Z" ${haut}/><path d="M57 240V233M61.5 241.5V234" stroke="#9C6B50" stroke-width=".9" stroke-linecap="round" opacity=".7"/>`);
  EBENE.beine = beide(`<path d="M118 262L78 262Q77 285 83 302Q79 324 84 350Q87 372 89 392L107 392Q111 368 113 345Q116 322 112 302Q117 284 118 262Z" ${haut}/><path d="M88 300Q97 307 107 300M90 309Q97 313 105 309" stroke="#9C6B50" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".7"/><path d="M98 322Q104 345 99 372" stroke="#9C6B50" stroke-width="1" fill="none" opacity=".35"/>`);

  // ── Hosen, Schuhe ──
  EBENE.langeHose = beide(`<path d="M120 203L82 203Q74 232 76 264Q78 288 83 306Q80 332 84 358Q85 378 86 396Q100 400 114 396Q115 366 116 340Q119 318 116 300Q119 270 120 240Z" fill="url(#${v}jeans)" ${FUGE}/>
    <path d="M85 208Q86 222 78 232M88 300Q98 306 110 299M87 312Q97 316 108 311M88 384Q100 388 112 384" stroke="#16294A" stroke-width="1.2" fill="none" opacity=".75"/><path d="M96 236Q90 270 97 296M99 322Q95 350 99 380" stroke="#7FA6DD" stroke-width="5" fill="none" stroke-linecap="round" opacity=".17"/>`)
    + '<path d="M120 206V238M113 206Q113 228 120 234" stroke="#16294A" stroke-width="1.2" fill="none"/>';
  EBENE.kurzeHose = beide(`<path d="M120 203L82 203Q73 232 74 280Q94 287 116 283Q119 262 120 240Z" fill="url(#${v}short)" ${FUGE}/><path d="M85 208Q86 224 77 234M75 274Q95 281 116 277" stroke="#3A3420" stroke-width="1.1" fill="none" opacity=".5"/>`) + '<path d="M120 206V238" stroke="#3A3420" stroke-width="1.1"/>';
  EBENE.socken = beide(`<path d="M88 376Q98 380 109 376L108 398L89 398Z" fill="#E9E9EE" ${FUGE}/><path d="M89 382Q98 385 108 382" stroke="#B9B9C2" stroke-width="1" fill="none"/>`);
  EBENE.schuhe = beide(`<path d="M87 392Q100 397 113 392Q117 401 116 411L77 411Q74 405 79 400Q85 397 87 392Z" fill="url(#${v}schuh)" ${FUGE}/><path d="M76 409H116.5Q117 416 114 416H79Q75 416 76 409Z" fill="#fff" ${FUGE}/><path d="M91 400L100 398M89 404L99 402" stroke="#9A9AA3" stroke-width="1.3" stroke-linecap="round"/>`);

  // ── Oberteile ──
  EBENE.tshirt = beide(`<path d="M86 90Q67 91 62 112Q58 130 57 148Q67 153 79 150Q83 140 86 128Z" fill="url(#${v}shirt)" ${FUGE}/><path d="M58 143Q68 147 80 145" stroke="#B9B9C4" stroke-width="1" fill="none"/>`)
    + `<path d="M104 84Q93 87 85 91Q78 112 82 140Q84 178 81 210Q100 215 120 215Q140 215 159 210Q156 178 158 140Q162 112 155 91Q147 87 136 84Q120 100 104 84Z" fill="url(#${v}shirt)" ${FUGE}/><path d="M104 84Q120 104 136 84" fill="none" stroke="#C4C4CE" stroke-width="3"/><path d="M92 150Q98 180 93 206M148 150Q142 180 147 206" stroke="#9FA0AC" stroke-width="1.2" fill="none" opacity=".45"/>`;
  EBENE.pulli = beide(`<path d="M86 89Q65 90 60 112Q54 146 51 206Q60 211 70 208Q75 170 85 134Z" fill="url(#${v}pulli)" ${FUGE}/><path d="M50.5 204Q60 209 70.5 206L70 217Q60 221 50 216Z" fill="#9A3FD0" ${FUGE}/><path d="M55 207V217M60 208V219M65 208V218" stroke="#6E2A99" stroke-width="1"/><path d="M66 120Q61 150 60 180" stroke="#F0D2FF" stroke-width="5" fill="none" stroke-linecap="round" opacity=".22"/>`)
    + `<path d="M103 82Q92 86 84 90Q76 112 80 142Q82 176 79 203Q100 208 120 208Q140 208 161 203Q158 176 160 142Q164 112 156 90Q148 86 137 82Q120 98 103 82Z" fill="url(#${v}pulli)" ${FUGE}/><path d="M79 202Q100 207 120 207Q140 207 161 202V213Q141 218 120 218Q99 218 79 213Z" fill="#9A3FD0" ${FUGE}/><path d="M86 205V214M93 206V216M100 207V217M107 207.5V217.5M114 208V218M120 208V218M126 208V218M133 207.5V217.5M140 207V217M147 206V216M154 205V214" stroke="#6E2A99" stroke-width="1"/>
    <path d="M103 81Q120 103 137 81L140 87Q120 113 100 87Z" fill="#9A3FD0" ${FUGE}/><path d="M92 134Q120 142 148 134M92 142Q120 150 148 142" stroke="#F0D2FF" stroke-width="2.2" fill="none" opacity=".75"/>`;

  // Daunenjacke: gesteppte Wülste, von Hand gestaffelt
  const wulst = (y, h, x) => `<path d="M120 ${y}L${x + 5} ${y}Q${x - 3} ${y + h / 2} ${x + 5} ${y + h}L120 ${y + h}Z" fill="url(#${v}daune)" ${FUGE}/><path d="M${x + 8} ${y + 5}H112" stroke="#D6F4FF" stroke-width="2.6" stroke-linecap="round" opacity=".5"/>`;
  const armWulst = i => { const y = 100 + i * 20, x = 58 - i * 1.7, w = 26 - i * .8; return `<path d="M${x + 4} ${y}Q${x - 4} ${y + 10} ${x + 1} ${y + 20}Q${x + w / 2} ${y + 24} ${x + w - 1} ${y + 20}Q${x + w + 4} ${y + 9} ${x + w} ${y}Q${x + w / 2} ${y + 4} ${x + 4} ${y}Z" fill="url(#${v}aermel)" ${FUGE}/><path d="M${x + 5} ${y + 7}Q${x + 7} ${y + 5} ${x + 13} ${y + 7}" stroke="#D6F4FF" stroke-width="2.2" stroke-linecap="round" fill="none" opacity=".5"/>`; };
  EBENE.daunenjacke = beide(`${[5, 4, 3, 2, 1, 0].map(armWulst).join('')}<path d="M50.5 219Q61 224 70.5 219L70 226Q60 230 51 226Z" fill="#1E5F86" ${FUGE}/>
    <path d="M120 86L103 82Q82 84 71 94Q62 101 60 112Q76 118 90 112L120 112Z" fill="url(#${v}daune)" ${FUGE}/><path d="M74 98Q84 90 100 89" stroke="#D6F4FF" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".55"/>
    ${[[112, 21, 80], [133, 21, 78], [154, 21, 77], [175, 21, 76], [196, 20, 76]].map(a => wulst(...a)).join('')}
    <path d="M78 215Q98 220 120 220V227Q97 227 79 222Z" fill="#1E5F86" ${FUGE}/><path d="M90 178L104 172" stroke="#0E3A57" stroke-width="2.2" stroke-linecap="round"/>`)
    + `<path d="M100 70Q120 82 140 70L143 90Q120 102 97 90Z" fill="url(#${v}daune)" ${FUGE}/><path d="M99 80Q120 91 141 80" stroke="#0E3A57" stroke-width="1.2" fill="none"/><path d="M120 92V226" stroke="#0E3A57" stroke-width="3"/><path d="M120 92V226" stroke="#9ADFFF" stroke-width="1" stroke-dasharray="2 2"/><rect x="117.5" y="98" width="5" height="9" rx="2" fill="#E5E5EA"/>`;

  EBENE.regenjacke = `<path d="M94 78Q92 58 104 52L136 52Q148 58 146 78Q134 96 120 96Q106 96 94 78Z" fill="#B98700" ${FUGE}/>` + beide(`<path d="M86 89Q64 90 58 113Q52 150 48 212Q59 218 71 214Q76 172 86 136Z" fill="url(#${v}regen)" ${FUGE}/><path d="M49 204Q60 209 71.5 206" stroke="#A67900" stroke-width="1.4" fill="none"/><path d="M120 91Q107 90 102 82Q90 85 83 89Q74 112 77 146Q77 190 73 226Q97 234 120 234Z" fill="url(#${v}regen)" ${FUGE}/><path d="M81 178L105 183L104 207L80 203Z" fill="#F2BE00" ${FUGE}/><path d="M80 184L105 189" stroke="#A67900" stroke-width="1.4"/><path d="M65 118Q59 150 57 186M88 112Q84 140 86 166" stroke="#FFF6C8" stroke-width="4.5" fill="none" stroke-linecap="round" opacity=".4"/>`)
    + `<path d="M99 78Q120 100 141 78L144 87Q121 110 96 87Z" fill="#F2BE00" ${FUGE}/><path d="M114 96H126V233.5H114Z" fill="#F2BE00" ${FUGE}/>${[110, 138, 166, 194, 221].map(y => `<circle cx="120" cy="${y}" r="2.6" fill="#FFF6C8" stroke="#8A6400" stroke-width=".9"/>`).join('')}<path d="M108 92V112M132 92V112" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>`;

  // ── Kopf ──
  EBENE.hals = `<path d="M108 58H132V80Q134 88 120 93Q106 88 108 80Z" fill="url(#${v}hals)" ${FUGE}/>`;
  EBENE.kopf = beide(`<path d="M99 40Q93 37 93.5 45Q94.5 54 101 54Z" ${haut}/>`)
    + `<path d="M98 38Q97 14 120 14Q143 14 142 38Q142 52 136 61Q128 71 120 71Q112 71 104 61Q98 52 98 38Z" ${haut}/>
    <ellipse cx="106.5" cy="52" rx="4.5" ry="3" fill="#F08080" opacity=".32"/><ellipse cx="133.5" cy="52" rx="4.5" ry="3" fill="#F08080" opacity=".32"/>
    <path d="M104.5 35.5Q109.5 32 114.5 34.800M125.5 34.800Q130.5 32 135.5 35.5" stroke="#3B2418" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    ${[110, 130].map(x => `<ellipse cx="${x}" cy="42.5" rx="4.4" ry="3.900" fill="#fff"/><circle cx="${x}" cy="42.700" r="2.900" fill="#4B3527"/><circle cx="${x}" cy="42.700" r="1.5" fill="#120C08"/><circle cx="${x + 1}" cy="41.5" r=".95" fill="#fff"/><path d="M${x - 4.700} 41.5Q${x} 36.800 ${x + 4.700} 41.5" stroke="#2A1910" stroke-width="1.3" fill="none" stroke-linecap="round"/>`).join('')}
    <path d="M120.5 43Q123.5 50 121.5 51.5Q119.5 52.300 117.5 51" stroke="#A9714F" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <path d="M111 57.5Q120 65.5 129 57.5Q120 60.5 111 57.5Z" fill="#fff" stroke="#8C4A3A" stroke-width="1.5" stroke-linejoin="round"/>`;
  EBENE.haare = `<path d="M96.5 40Q91 9 119 7.5Q149 6 143.5 40Q141 35 139.5 27Q130 26 122 20.5Q114 27 102 26Q99.5 33 96.5 40Z" fill="url(#${v}haar)" ${FUGE}/><path d="M105 18Q113 11 123 13M128 14Q136 16 139 23" stroke="#A5744F" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".6"/>`;
  EBENE.muetze = `<path d="M97 25Q95-7 120-8Q145-7 143 25Z" fill="url(#${v}muetze)" ${FUGE}/><path d="M108 20Q105 4 112-5M120 20V-7M132 20Q135 4 128-5" stroke="#4644B8" stroke-width="1.3" fill="none" opacity=".7"/><rect x="93.5" y="16" width="53" height="14" rx="6.5" fill="#6A67F0" ${FUGE}/><path d="M101 18V28M108 18V28.5M116 18V29M124 18V29M132 18V28.5M139 18V28" stroke="#4644B8" stroke-width="1.2"/><circle cx="120" cy="-12" r="8" fill="#C4BBFF" ${FUGE}/><path d="M115-15L125-9M116-8L124-16M120-19V-5" stroke="#8E84E8" stroke-width="1.2" stroke-linecap="round"/>`;
  EBENE.schal = `<path d="M128 86L143 84L147 146Q139 150 130 147Z" fill="#E98500" ${FUGE}/><path d="M130 136L146 134.5M130 129L145.5 127.5" stroke="#FFD08A" stroke-width="2.2"/><path d="M132 147V155M137 148V157M142 147V155" stroke="#E98500" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M97 70Q120 86 143 70Q149 80 145 90Q120 107 95 90Q91 80 97 70Z" fill="url(#${v}schal)" ${FUGE}/><path d="M96 80Q120 97 144 80" stroke="#C46E00" stroke-width="1.4" fill="none"/>`;
  return EBENE;
}

const VERLAUF = {
  haut: ['#F0C4A5', '#D69E7C'], hals: ['#C98F6E', '#DDA684'], haar: ['#6E4830', '#3E2618'], jeans: ['#4C78B8', '#294A80'], short: ['#D9C89A', '#B09C66'],
  schuh: ['#FFFFFF', '#D3D3DB'], shirt: ['#FFFFFF', '#CFCFDA'], pulli: ['#D489FF', '#A448DB'], daune: ['#8BE0FF', '#2B87C6'], aermel: ['#79D3FA', '#2779B5'],
  regen: ['#FFE24A', '#F0B400'], muetze: ['#B0A6FF', '#5E5CE6'], schal: ['#FFB13D', '#F08A00'],
};

/** outfit = { jacke, muetze, schal, kurz } – so wie anziehen() es liefert */
export function figur({ jacke = 'pulli', muetze = false, schal = false, kurz = false }) {
  const v = `f${jacke}${+muetze}${+schal}${+kurz}`, E = ebenen(v);
  const an = ['haende', jacke === 'tshirt' && 'arme', kurz && 'beine', kurz && 'socken', kurz ? 'kurzeHose' : 'langeHose', 'schuhe', jacke !== 'regenjacke' && 'hals', jacke in E ? jacke : 'pulli', jacke === 'regenjacke' && 'hals', 'kopf', schal && 'schal', muetze ? 'muetze' : 'haare'].filter(Boolean);
  const oben = muetze ? -26 : 0;
  return roh(`<svg viewBox="40 ${oben} 160 ${422 - oben}" role="img" aria-label="Figur mit passender Kleidung"><defs>${Object.entries(VERLAUF).map(([k, [a, b]]) => `<linearGradient id="${v}${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')}</defs>
    <ellipse cx="120" cy="416" rx="54" ry="5" fill="#000" opacity=".35"/>${an.map(n => `<g data-ebene="${n}">${E[n]}</g>`).join('')}</svg>`);
}
