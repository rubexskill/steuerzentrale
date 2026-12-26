// Das Netz im Raum als Gehirn: Punktwolke, Notizen und Nervenbahnen mit WebGL, ohne fremde Bibliothek.
// Die Kamera gleitet von einer zuletzt bearbeiteten Notiz zur nächsten, ein Lichtimpuls läuft voraus.
// Drehen mit einem Finger, zoomen mit zweien. Ohne WebGL zeichnet netz.js flach.
import { laeuft } from './geste.js';
import { klemme } from './hilfe.js';
import { male, schleife } from './netz.js';
import { gehirn, setzeEin, faerbe, GLUT, farbeAls } from './gehirn.js';

const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const ABSTAND = 3.4;                       // Kamera bis Mitte; das Gehirn hat etwa Radius 1
const WEISS = [1, 1, 1], HALT = 2600, FAHRT = 3800;   // so lange bleibt die Kamera stehen bzw. gleitet sie weiter

// Gemeinsam: Punkt im Raum → Bild. sicht = (Brennweite x, y, Verschiebung x, y)
const LAGE = `
uniform mat3 dreh; uniform vec4 sicht; uniform vec3 ziel;
vec4 lage(vec3 r) { r = dreh * (r - ziel); float w = max(${ABSTAND.toFixed(1)} - r.z, .12); return vec4(r.xy * sicht.xy + sicht.zw * w, 0., w); }
float naehe(float w) { return clamp((${(ABSTAND + .8).toFixed(1)} - w) / 1.6, 0., 1.); }`;
// Wolke: vorne deutlich, hinten schwach, am Umriss heller. So liest man Windungen und Silhouette.
const WOLKE_V = `precision highp float; attribute vec3 r, n; attribute vec4 f; uniform float masz, zeit; varying vec3 farbe;${LAGE}
void main() { gl_Position = lage(r); float z = (dreh * n).z, rand = 1. - abs(z), vorn = smoothstep(-.3, .35, z);
  float funkel = .86 + .14 * sin(zeit + dot(r, vec3(37., 91., 53.)) * 9.); farbe = f.rgb * mix(.1, 1., vorn) * (.95 + .75 * rand * rand * rand) * funkel;
  gl_PointSize = max(1., f.a * masz / gl_Position.w); }`;
const WOLKE_F = `precision mediump float; varying vec3 farbe; void main() { vec2 p = gl_PointCoord * 2. - 1.; gl_FragColor = vec4(farbe * (1. - smoothstep(.45, 1., dot(p, p))), 0.); }`;
const LINIE_V = `precision highp float; attribute vec3 a, b; attribute vec4 e; uniform vec2 bild; uniform float breite; varying float hell, seite, art;${LAGE}
void main() { vec4 p = lage(a), q = lage(b), m = e.x < .5 ? p : q; vec2 d = (q.xy / q.w - p.xy / p.w) * bild; d = length(d) > .001 ? normalize(d) : vec2(1., 0.);
  seite = e.y; art = e.w; hell = e.z * mix(.2, 1., naehe(m.w)); m.xy += vec2(-d.y, d.x) * e.y * breite / bild * m.w; gl_Position = m; }`;
const LINIE_F = `precision mediump float; varying float hell, seite, art; void main() { float s = hell * (1. - abs(seite)); gl_FragColor = vec4(mix(vec3(.27, .5, 1.), vec3(.75, .85, 1.), art) * s, 0.); }`;
const KUGEL_V = `precision highp float; attribute vec3 r; attribute float gross; attribute vec4 farbe; uniform float masz; varying vec4 f; varying float nah;${LAGE}
void main() { gl_Position = lage(r); nah = naehe(gl_Position.w); f = farbe; gl_PointSize = clamp(gross * masz / gl_Position.w, 5., 420.); }`;
const KUGEL_F = `precision mediump float; varying vec4 f; varying float nah;
void main() { vec2 p = (gl_PointCoord * 2. - 1.) * 3.; float d = length(p), l = f.a > .99 ? 1. : mix(.35, 1., nah);
  float hof = exp(-d * 1.3) * .7 * (1. - smoothstep(2.2, 3., d)), rand = 1. - smoothstep(.8, 1.05, d);
  gl_FragColor = (vec4(f.rgb * hof * l, 0.) * (1. - rand) + vec4(mix(f.rgb, vec3(1.), .35) * l, 1.) * rand) * f.a; }`;

function programm(gl, v, f) {
  const p = gl.createProgram();
  for (const [art, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(art); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('WebGL: ' + gl.getProgramInfoLog(p));
  return { p, u: n => gl.getUniformLocation(p, n), a: n => gl.getAttribLocation(p, n) };
}

/** Zeichner für ein Netz auf einem Canvas, oder null ohne WebGL. */
function zeichner(canvas, netz) {
  let gl;
  try { gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' }); } catch { /* gibt es nicht */ }
  if (!gl) return null;
  const { punkte, kanten } = netz, n = punkte.length, G = gehirn();
  const dicke = punkte.map(p => (p.aktuell >= 0 ? .021 : .0085 + Math.min(p.grad, 12) * .0004));
  const folge = new Uint16Array(n), tiefe = new Float32Array(n);
  for (let i = 0; i < n; i++) folge[i] = i;
  const strecken = [...G.netz.map(([a, b]) => [a, b, .3, 0]), ...kanten.map(([i, j]) => [punkte[i].r, punkte[j].r, .17, 1, i, j])];
  const glut = punkte.filter(p => p.aktuell >= 0).map(p => ({ r: p.r, farbe: GLUT[p.aktuell] ?? GLUT.at(-1), kraft: 1 - p.aktuell * .09, weit: .3 - p.aktuell * .015 }));
  let W, L, K, puffer, verloren = false, passt = [0, 0, 0, 0], passtFuer = '';

  function farben(wahl) {
    const nah = wahl == null ? null : new Set(kanten.filter(k => k.includes(wahl)).flat());
    const f = new Float32Array(n * 4), e = new Float32Array(strecken.length * 24);
    punkte.forEach((p, i) => f.set([...(i === wahl || p.aktuell >= 0 ? WEISS : p.farbe), nah && !nah.has(i) && i !== wahl ? .3 : p.aktuell >= 0 ? 1 : .85], i * 4));
    strecken.forEach(([, , hell, art, a, b], i) => { const h = !nah || !art ? hell : a === wahl || b === wahl ? 1.6 : .08; [[0, -1], [0, 1], [1, -1], [1, -1], [0, 1], [1, 1]].forEach(([x, y], j) => e.set([x, y, h, art], i * 24 + j * 4)); });
    gl.bindBuffer(gl.ARRAY_BUFFER, puffer.farbe); gl.bufferData(gl.ARRAY_BUFFER, f, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, puffer.ecke); gl.bufferData(gl.ARRAY_BUFFER, e, gl.DYNAMIC_DRAW);
  }
  let gewaehlt = null;
  const wolkenfarbe = faerbe(glut);
  function baue() {
    W = programm(gl, WOLKE_V, WOLKE_F); L = programm(gl, LINIE_V, LINIE_F); K = programm(gl, KUGEL_V, KUGEL_F);
    puffer = Object.fromEntries(['wort', 'wnorm', 'wfarbe', 'a', 'b', 'ecke', 'ort', 'gross', 'farbe', 'folge'].map(k => [k, gl.createBuffer()]));
    const fest = (b, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); };
    fest(puffer.wort, G.ort); fest(puffer.wnorm, G.normale); fest(puffer.wfarbe, wolkenfarbe);
    fest(puffer.a, strecken.flatMap(([a]) => Array(6).fill(a).flat())); fest(puffer.b, strecken.flatMap(([, b]) => Array(6).fill(b).flat()));
    fest(puffer.ort, punkte.flatMap(p => p.r)); fest(puffer.gross, dicke);
    farben(gewaehlt);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
  }
  baue();
  // iOS nimmt im Hintergrund manchmal die Grafik weg und gibt sie später zurück.
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); verloren = true; });
  canvas.addEventListener('webglcontextrestored', () => { baue(); verloren = false; });

  const feld = (p, name, puf, zahl) => { const o = p.a(name); gl.bindBuffer(gl.ARRAY_BUFFER, puf); gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, zahl, gl.FLOAT, false, 0, 0); return o; };
  return {
    waehle(i) { gewaehlt = i; if (!verloren) farben(i); },
    weg() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
    /** Rückgabe: [x, y, Radius, Nähe 0–1] je Punkt, in CSS-Pixeln. pos.wohin(r) rechnet jeden anderen Punkt um. */
    male({ gier, nick, zoom, naeher = 1, sx, sy, ziel, mittig = 1 }, gross, dt = 16, zeit = 0) {
      const b = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
      if (!b || !h) return [];
      const [w, hh] = [Math.round(b * dpr), Math.round(h * dpr)];
      if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; }
      const [cg, sg, cn, sn] = [Math.cos(gier), Math.sin(gier), Math.cos(nick), Math.sin(nick)];
      const m = [cg, sn * sg, -cn * sg, 0, cn, sn, sg, -sn * cg, cn * cg];          // spaltenweise: erst um die Hochachse, dann kippen
      // Die Kamera passt sich an: Das Gehirn liegt in Ruhe immer ganz im Feld.
      const randX = gross ? Math.min(60, b * .05) : 8, randO = gross ? 44 : 6, randU = gross ? 116 : 6;
      let [links, rechts, unten, oben] = [-.2, .2, -.2, .2];
      for (const r of G.huelle) {
        const w = Math.max(ABSTAND - (m[2] * r[0] + m[5] * r[1] + m[8] * r[2]), .5);
        const x = (m[0] * r[0] + m[3] * r[1] + m[6] * r[2]) / w, y = (m[1] * r[0] + m[4] * r[1] + m[7] * r[2]) / w;
        links = Math.min(links, x); rechts = Math.max(rechts, x); unten = Math.min(unten, y); oben = Math.max(oben, y);
      }
      let px = (b - 2 * randX) / (rechts - links), py = (h - randO - randU) / (oben - unten);
      const mehr = gross ? 1.04 : 1.25, dach = Math.max(b, h) * 2.4;
      px = Math.min(px, py * mehr, dach); py = Math.min(py, px * mehr, dach);
      const neu = [px, py, (links + rechts) / 2, (unten + oben) / 2], groesse = `${b}×${h}`, weich = Math.min(1, dt / 900);
      // Zu groß wird sofort kleiner, sonst geht alles weich: Dann pumpt beim Drehen nichts.
      passt = passtFuer !== groesse ? neu : passt.map((alt, i) => (i < 2 && neu[i] < alt ? neu[i] : alt + (neu[i] - alt) * (i < 2 ? weich : Math.min(1, dt / 250))));
      passtFuer = groesse;
      zoom *= naeher;
      const fx = passt[0] * zoom, fy = passt[1] * zoom, dick = Math.sqrt(fx * fy);
      sx -= passt[2] * fx * mittig; sy += passt[3] * fy * mittig;
      const wohin = r => {
        const [x, y, z] = [r[0] - ziel[0], r[1] - ziel[1], r[2] - ziel[2]], qw = Math.max(ABSTAND - (m[2] * x + m[5] * y + m[8] * z), .12);
        return [b / 2 + sx + (m[0] * x + m[3] * y + m[6] * z) * fx / qw, h / 2 + sy - (m[1] * x + m[4] * y + m[7] * z) * fy / qw, qw];
      };
      const pos = punkte.map((p, i) => { const [x, y, qw] = wohin(p.r); tiefe[i] = qw; return [x, y, dicke[i] * dick / qw, klemme((ABSTAND + .8 - qw) / 1.6, 0, 1)]; });
      pos.wohin = wohin;
      if (verloren) return pos;
      gl.viewport(0, 0, w, hh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      for (const P of [W, L, K]) {
        gl.useProgram(P.p);
        gl.uniformMatrix3fv(P.u('dreh'), false, m); gl.uniform3fv(P.u('ziel'), ziel);
        gl.uniform4f(P.u('sicht'), fx * 2 / b, fy * 2 / h, sx * 2 / b, -sy * 2 / h);
        let an;
        if (P === W) {
          gl.uniform1f(P.u('masz'), dick * (gross ? .0053 : .0075) * dpr); gl.uniform1f(P.u('zeit'), zeit / 900);
          an = [feld(P, 'r', puffer.wort, 3), feld(P, 'n', puffer.wnorm, 3), feld(P, 'f', puffer.wfarbe, 4)];
          gl.drawArrays(gl.POINTS, 0, Math.round(Math.min(G.anzahl, b * h / (gross ? 7 : 3))));
        } else if (P === L) {
          gl.uniform2f(P.u('bild'), b / 2, h / 2); gl.uniform1f(P.u('breite'), gross ? 1.2 : .8);
          an = [feld(P, 'a', puffer.a, 3), feld(P, 'b', puffer.b, 3), feld(P, 'e', puffer.ecke, 4)];
          gl.drawArrays(gl.TRIANGLES, 0, strecken.length * 6);
        } else {
          gl.uniform1f(P.u('masz'), dick * 6 * dpr);           // Hof ist dreimal so breit wie die Kugel
          an = [feld(P, 'r', puffer.ort, 3), feld(P, 'gross', puffer.gross, 1), feld(P, 'farbe', puffer.farbe, 4)];
          folge.sort((x, y) => tiefe[y] - tiefe[x]);                                     // hinten zuerst
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, puffer.folge); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, folge, gl.DYNAMIC_DRAW);
          gl.drawElements(gl.POINTS, n, gl.UNSIGNED_SHORT, 0);
        }
        an.forEach(o => gl.disableVertexAttribArray(o));
      }
      return pos;
    },
  };
}

/** „ferien-2026“ → „Ferien 2026“ */
const schoen = s => { s = s.replace(/[-_]+/g, ' ').trim(); s = s.charAt(0).toUpperCase() + s.slice(1); return s.length > 28 ? s.slice(0, 26) + '…' : s; };
/** Bogen von einer Notiz zur nächsten, leicht nach außen gewölbt */
const bogen = (a, b) => { const m = a.map((v, i) => (v + b[i]) / 2 * 1.18 + (i === 1 ? .1 : i === 2 ? .08 : 0)); return u => a.map((v, i) => (1 - u) ** 2 * v + 2 * u * (1 - u) * m[i] + u * u * b[i]); };

/** Alles, was über dem Gehirn liegt: Lichtspuren zwischen den aktuellen Notizen, Ringe und Namensschilder. */
function beschrifter(canvas, netz, aktuell, gross) {
  const c = canvas.getContext('2d'), { punkte, kanten } = netz, sicht = new Float32Array(punkte.length), seite = new Int8Array(punkte.length).fill(1), A = aktuell;
  const boegen = A.length > 1 ? A.map((i, k) => bogen(punkte[i].r, punkte[A[(k + 1) % A.length]].r)) : [], N = gross ? 40 : 26;
  const strich = (P, von, bis, hell, dick) => {   // zwischen von und bis immer heller
    for (let k = Math.max(0, Math.floor(von * N)); k < Math.min(N, Math.ceil(bis * N)); k++) {
      const a = Math.max(k / N, von), b = Math.min((k + 1) / N, bis), s = klemme(((a + b) / 2 - von) / (bis - von || 1), 0, 1), ort = u => { const x = u * N, q = Math.min(N - 1, Math.floor(x)), f = x - q; return [P[q][0] + (P[q + 1][0] - P[q][0]) * f, P[q][1] + (P[q + 1][1] - P[q][1]) * f]; };
      c.globalAlpha = hell * s ** 1.6; c.lineWidth = dick; c.beginPath(); c.moveTo(...ort(a)); c.lineTo(...ort(b)); c.stroke();
    }
  };
  return (pos, wahl, dt, tour, zoom) => {
    const b = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (!b || !h || !pos.length) return;
    if (canvas.width !== Math.round(b * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(b * dpr); canvas.height = Math.round(h * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, b, h);
    c.lineCap = 'round'; c.textAlign = 'left'; c.textBaseline = 'middle';
    const leise = wahl == null ? 1 : .25;
    boegen.forEach((f, k) => {
      if (A.length === 2 && k) return;
      const P = Array.from({ length: N + 1 }, (_, i) => pos.wohin(f(i / N)));
      c.strokeStyle = '#A9CBFF'; c.globalAlpha = .2 * leise; c.lineWidth = gross ? 1.4 : 1;
      c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke();
    });
    if (tour?.u > 0 && boegen[tour.k] && wahl == null) {   // Der Impuls: heller Kopf, der Schweif verglüht hinter ihm
      const P = Array.from({ length: N + 1 }, (_, i) => pos.wohin(boegen[tour.k](i / N))), u = Math.min(1, tour.u), rest = 1 - klemme((tour.u - 1) / .5, 0, 1);
      c.strokeStyle = '#7FB2FF'; strich(P, Math.max(0, u - .62), u, .4 * rest, gross ? 7 : 4);
      c.strokeStyle = '#EAF3FF'; strich(P, Math.max(0, u - .5), u, .95 * rest, gross ? 2.4 : 1.6);
      if (tour.u < 1) {
        const q = u * N, k = Math.min(N - 1, Math.floor(q)), [x, y] = [0, 1].map(m => P[k][m] + (P[k + 1][m] - P[k][m]) * (q - k)), R = gross ? 15 : 9, g = c.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(190,220,255,.75)'); g.addColorStop(1, 'rgba(90,150,255,0)');
        c.globalAlpha = 1; c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill();
      }
    }
    const nah = wahl == null ? null : new Set(kanten.filter(k => k.includes(wahl)).flat()), belegt = [];
    // Ringe um das, was zuletzt dran war; beim Ankommen des Impulses schlägt der Ring einmal aus
    A.forEach((i, k) => {
      const [x, y, r] = pos[i], hell = nah && i !== wahl ? .35 : 1, R = r + (gross ? 5.5 : 3.5), farbe = farbeAls(GLUT[k] ?? GLUT.at(-1));
      c.globalAlpha = hell; c.strokeStyle = '#fff'; c.lineWidth = gross ? 1.6 : 1.2; c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke();
      if (tour?.an === k && tour.puls < 1) { c.globalAlpha = (1 - tour.puls) * .9 * hell; c.strokeStyle = farbe; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, R + tour.puls * (gross ? 26 : 12), 0, 7); c.stroke(); }
      belegt.push([x - R, y - R, x + R, y + R, i]);
    });
    const an = tour ? A[tour.an] : -1, rang = i => (i === wahl ? 100 : 0) + (i === an ? 60 : 0) + (punkte[i].aktuell >= 0 ? 40 - punkte[i].aktuell : 0) + (nah?.has(i) ? 20 : 0) + pos[i][3] * 2 + (sicht[i] > .3 ? 1 : 0);
    // Immer mit Namen: aktuelle und gewählte Notizen. Der Rest erst, wenn man nah genug dran ist.
    const zeigen = i => (punkte[i].aktuell >= 0 ? gross || i === an : gross && (i === wahl || nah?.has(i) || (zoom > 2 && pos[i][3] > .5)));
    const liste = punkte.map((_, i) => i).filter(i => zeigen(i) || sicht[i] > .03).sort((x, y) => rang(y) - rang(x));
    for (const i of liste) {
      const p = punkte[i], [x, y, r] = pos[i], schild = p.aktuell >= 0 || i === wahl, px = gross ? (schild ? 14 : 12) : 11, t = schoen(p.name), hh = px + (gross ? 10 : 6), ab = r + (schild ? (gross ? 12 : 7) : 5);
      c.font = `${schild ? 600 : 500} ${px}px Inter, system-ui, sans-serif`;
      const w = c.measureText(t).width + (gross ? 16 : 10);
      let kasten = null;
      for (const [s, dy] of [[seite[i], 0], [-seite[i], 0], [seite[i], -hh], [seite[i], hh], [-seite[i], -hh], [-seite[i], hh]]) {
        const l = s > 0 ? x + ab : x - ab - w, k = [l, y + dy - hh / 2, l + w, y + dy + hh / 2];
        if (k[0] < 2 || k[2] > b - 2 || k[1] < 2 || k[3] > h - 2 || belegt.some(q => q[4] !== i && k[0] < q[2] && q[0] < k[2] && k[1] < q[3] && q[1] < k[3])) continue;
        kasten = k; seite[i] = s; break;
      }
      if (kasten && zeigen(i)) belegt.push([...kasten, i]);
      const soll = !kasten || !zeigen(i) ? 0 : nah && !nah.has(i) && i !== wahl ? .2 : 1;
      sicht[i] += (soll - sicht[i]) * Math.min(1, dt / 160);
      if (sicht[i] < .03 || !kasten) continue;
      c.globalAlpha = sicht[i];
      if (schild) { c.fillStyle = 'rgba(18,20,27,.86)'; c.beginPath(); c.roundRect(kasten[0], kasten[1], w, hh, hh * .32); c.fill(); c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 1; c.stroke(); }
      c.fillStyle = schild ? '#F5F5F7' : '#C9D3EA'; c.fillText(t, kasten[0] + (gross ? 8 : 5), (kasten[1] + kasten[3]) / 2 + .5);
    }
    c.globalAlpha = 1;
  };
}

/**
 * Netz mit Bedienung. gross = Vollbild mit Namen. tipp(i) bekommt den getroffenen Punkt oder -1.
 * aktuell = [{ pfad, zeit }]: die zuletzt bearbeiteten Notizen, neueste zuerst. ruht() = true hält an (z. B. solange das große Netz offen ist).
 */
export function netzAnsicht(netz, { gross = false, aktuell = [], tipp = () => {}, gezogen = () => {}, ruht = () => false } = {}) {
  const el = Object.assign(document.createElement('div'), { className: 'netzbild' });
  let c = document.createElement('canvas');
  setzeEin(netz, aktuell);
  const A = netz.punkte.map((p, i) => [p.aktuell, i]).filter(([a]) => a >= 0).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  let z = null;
  try { z = zeichner(c, netz); } catch (e) { console.warn(e); c = document.createElement('canvas'); }
  el.append(c);
  el.classList.toggle('raum', !!z);
  const namen = z ? document.createElement('canvas') : null;
  if (namen) { namen.className = 'namen'; el.append(namen); }
  const schreibe = namen ? beschrifter(namen, netz, A, gross) : null;
  const neigung = .1, s = { mittig: 1, gier: .25, nick: neigung, zoom: 1, naeher: 1, sx: 0, sy: 0, ziel: [0, 0, 0] }, flach = { z: 1, dx: 0, dy: 0 };
  const will = { ziel: [0, 0, 0], sx: 0, sy: 0 };
  let pos = [], wahl = null, schwung = [0, 0], pause = 0, letzte = 0, gleitet = false;
  const finger = new Map();
  let weg = 0;

  // ── Kamerafahrt: bei jeder aktuellen Notiz kurz bleiben, dann weiter zur nächsten ──
  const blick = i => { const r = netz.punkte[i].r, weitWeg = !gross || el.clientWidth < 600, nah = weitWeg ? .1 : .22; return { gier: klemme(-Math.atan2(r[0], r[2] + .5) * .75, -.8, .8), nick: klemme(neigung + r[1] * .45, -.25, .5), ziel: r.map((v, i) => v * nah * (i === 1 ? .4 : 1)), naeher: weitWeg ? 1.02 : 1.12 }; };
  const tour = { k: 0, an: 0, u: 0, puls: 1, von: null, nach: null, t: 0, fahrt: false };
  const fahrZu = (k, dauer) => {
    const nach = blick(A[k]), um = Math.PI * 2;
    s.gier -= Math.round((s.gier - nach.gier) / um) * um;                        // immer der kürzere Weg herum
    Object.assign(tour, { von: { gier: s.gier, nick: s.nick, ziel: [...s.ziel], naeher: s.naeher }, nach, t: 0, dauer, fahrt: true });
  };
  function fahre(dt) {
    if (!tour.nach) { tour.an = tour.k = 0; tour.u = 0; fahrZu(0, 2200); tour.anfang = true; }        // Start oder nach dem Loslassen: erst wieder hin
    tour.t += dt; tour.puls = Math.min(1, tour.puls + dt / 900);
    if (tour.fahrt) {
      const p = Math.min(1, tour.t / tour.dauer), e = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2, { von, nach } = tour, m = (a, b) => a + (b - a) * e;
      s.gier = m(von.gier, nach.gier); s.nick = m(von.nick, nach.nick); s.naeher = m(von.naeher, nach.naeher) - (tour.anfang ? 0 : Math.sin(Math.PI * e) * (gross ? .09 : .02)); s.ziel = nach.ziel.map((v, i) => m(von.ziel[i], v));
      if (!tour.anfang) { const vor = tour.u; tour.u = Math.min(1.5, p * 1.22 - .04); if (tour.u >= 1 && vor < 1) { tour.an = (tour.k + 1) % A.length; tour.puls = 0; } }
      if (p === 1) { if (!tour.anfang) tour.k = tour.an; tour.fahrt = tour.anfang = false; tour.t = 0; tour.u = 0; }
    } else {
      s.gier += Math.sin(tour.t / HALT * Math.PI * 2) * dt * .00001;
      if (tour.t > HALT && A.length > 1) fahrZu((tour.k + 1) % A.length, FAHRT);
    }
  }

  const bild = t => {
    if (!c.isConnected || ruht() || laeuft()) { letzte = 0; return; }
    const lage = c.getBoundingClientRect();
    if (lage.bottom < 0 || lage.top > innerHeight) { letzte = 0; return; }
    // In der Kachel reichen beim ruhigen Drehen 30 Bilder pro Sekunde, das schont den Akku.
    if (!gross && !finger.size && Math.hypot(...schwung) < .0004 && t - letzte < 30) return;
    const dt = letzte ? klemme(t - letzte, 1, 60) : 16;
    letzte = t;
    if (!z) { pos = male(c, netz, t, flach, { gross, wahl }); c.punkte = pos; return; }
    if (finger.size || wahl != null) tour.nach = null;
    if (!finger.size) {
      s.gier += schwung[0] * dt; s.nick = klemme(s.nick + schwung[1] * dt, -1.35, 1.35);
      const bremse = Math.exp(-dt / 320);
      schwung = schwung.map(v => v * bremse);
      if (t > pause && wahl == null && !ruhig.matches) {
        if (A.length) { if (!gleitet) fahre(dt); } else { s.gier += dt * .00012; if (!gross) s.nick += (neigung - s.nick) * dt / 2500; }
      }
    }
    if (gleitet) {
      const k = 1 - Math.exp(-dt / 170);
      s.ziel = s.ziel.map((v, i) => v + (will.ziel[i] - v) * k); s.sx += (will.sx - s.sx) * k; s.sy += (will.sy - s.sy) * k;
      if (Math.hypot(...s.ziel.map((v, i) => v - will.ziel[i]), (s.sx - will.sx) / 300, (s.sy - will.sy) / 300) < .001) gleitet = false;
    }
    s.mittig += ((wahl == null ? 1 : 0) - s.mittig) * (1 - Math.exp(-dt / 170));   // eine gewählte Notiz steht selbst in der Mitte
    if (wahl != null) s.naeher += (1.15 - s.naeher) * (1 - Math.exp(-dt / 300));
    pos = z.male(s, gross, dt, ruhig.matches ? 0 : t); c.punkte = pos;
    schreibe?.(pos, wahl, dt, A.length ? tour : null, s.zoom);
  };
  const stopp = schleife(bild, 0);

  const zoome = (f, x, y) => {
    const r = c.getBoundingClientRect(), mx = x - r.left - r.width / 2, my = y - r.top - r.height / 2;
    if (z) { const neu = klemme(s.zoom * f, .6, gross ? 7 : 3), k = neu / s.zoom; if (gross) { s.sx = mx - (mx - s.sx) * k; s.sy = my - (my - s.sy) * k; gleitet = false; } s.zoom = neu; return; }
    if (!gross) return;
    const neu = klemme(flach.z * f, .5, 6), k = neu / flach.z;
    flach.dx = mx - (mx - flach.dx) * k; flach.dy = my - (my - flach.dy) * k; flach.z = neu;
  };
  el.addEventListener('pointerdown', e => {
    if (e.button) return;
    if (!finger.size) weg = 0;
    finger.set(e.pointerId, [e.clientX, e.clientY, e.timeStamp]);
    schwung = [0, 0];
    try { el.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ }
  });
  el.addEventListener('pointermove', e => {
    const alt = finger.get(e.pointerId);
    if (!alt) return;
    const dx = e.clientX - alt[0], dy = e.clientY - alt[1], dt = Math.max(1, e.timeStamp - alt[2]);
    if (finger.size === 1) {
      weg += Math.hypot(dx, dy);
      if (z) {
        const f = 4.2 / Math.min(480, Math.max(170, c.clientHeight)) / Math.max(1, Math.sqrt(s.zoom));
        s.gier += dx * f; s.nick = klemme(s.nick + dy * f, -1.35, 1.35);
        schwung = [schwung[0] * .5 + dx * f / dt * .5, schwung[1] * .5 + dy * f / dt * .5];
      } else if (gross) { flach.dx += dx; flach.dy += dy; }
    } else {
      const [, zwei] = [...finger].find(([id]) => id !== e.pointerId), vor = Math.hypot(alt[0] - zwei[0], alt[1] - zwei[1]), nach = Math.hypot(e.clientX - zwei[0], e.clientY - zwei[1]);
      if (vor > 10) zoome(nach / vor, (e.clientX + zwei[0]) / 2, (e.clientY + zwei[1]) / 2);
      if (gross) { const o = z ? s : flach, [a, b] = z ? ['sx', 'sy'] : ['dx', 'dy']; o[a] += dx / 2; o[b] += dy / 2; }
      weg += 99;
    }
    finger.set(e.pointerId, [e.clientX, e.clientY, e.timeStamp]);
  });
  const los = e => {
    const alt = finger.get(e.pointerId);
    if (!finger.delete(e.pointerId)) return;
    if (weg > 10) gezogen();
    if (finger.size) return;
    pause = letzte + (gross ? 6000 : 2000);
    if (weg > 10 || e.type === 'pointercancel') { if (e.timeStamp - alt[2] > 90 || weg > 99) schwung = [0, 0]; return; }
    const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = -1, d0 = 26;
    // Der nächste Punkt gewinnt; bei fast gleichem Abstand der vordere.
    pos.forEach(([px, py, pr = 0, naehe = 0], i) => { const d = Math.hypot(px - x, py - y) - pr - naehe * 4 - (!z && netz.punkte[i].gross ? 8 : 0); if (d < d0) { d0 = d; best = i; } });
    tipp(best);
  };
  el.addEventListener('pointerup', los);
  el.addEventListener('pointercancel', los);
  if (gross) el.addEventListener('wheel', e => { e.preventDefault(); zoome(Math.exp(-e.deltaY / 400), e.clientX, e.clientY); }, { passive: false });

  return {
    el, art: z ? '3d' : '2d',
    /** Punkt hervorheben und in die Mitte holen; frei = Verschiebung, damit er neben der Notiz liegt. i = null hebt auf. */
    waehle(i, frei = [0, 0]) {
      wahl = i;
      z?.waehle(i);
      schwung = [0, 0];
      Object.assign(will, i == null ? { ziel: [0, 0, 0], sx: 0, sy: 0 } : { ziel: netz.punkte[i].r, sx: frei[0], sy: frei[1] });
      gleitet = true;
      pause = letzte + 1500;
    },
    weg() { stopp(); z?.weg(); el.remove(); },
  };
}
