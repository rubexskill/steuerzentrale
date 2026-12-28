// Das Netz im Raum als Gehirn: feine leuchtende Hülle, Notizen und ihre Links mit WebGL, ohne fremde Bibliothek.
// Die Kamera gleitet von einer zuletzt bearbeiteten Notiz zur nächsten, ein Lichtimpuls läuft voraus.
// Drehen mit einem Finger, zoomen mit zweien. Ohne WebGL zeichnet netz.js flach.
import { laeuft } from './geste.js';
import { klemme } from './hilfe.js';
import { male, schleife } from './netz.js';
import { gehirn, setzeEin, farbeAls, ECKEN } from './gehirn.js';

const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const ABSTAND = 3.4;                       // Kamera bis Mitte; das Gehirn hat etwa Radius 1
const HALT = 2600, FAHRT = 3800;   // so lange bleibt die Kamera stehen bzw. gleitet sie weiter

// Gemeinsam: Punkt im Raum → Bild. sicht = (Brennweite x, y, Verschiebung x, y)
const LAGE = `
uniform mat3 dreh; uniform vec4 sicht; uniform vec3 ziel;
vec4 lage(vec3 r) { r = dreh * (r - ziel); float w = max(${ABSTAND.toFixed(1)} - r.z, .12); return vec4(r.xy * sicht.xy + sicht.zw * w, 0., w); }
float naehe(float w) { return clamp((${(ABSTAND + .8).toFixed(1)} - w) / 1.6, 0., 1.); }`;
// Hülle: ein Hauch Blau, am Umriss ein heller Saum. Hinten schwächer, so bleibt sie durchsichtig.
const HAUT_V = `precision highp float; attribute vec3 r, n; attribute float s; varying vec3 vn, vr; varying float da;${LAGE}
void main() { gl_Position = lage(r); vr = dreh * (r - ziel); vn = dreh * n; da = s; }`;
const HAUT_F = `precision highp float; varying vec3 vn, vr; varying float da;
void main() { float z = dot(normalize(vn), normalize(vec3(0., 0., ${ABSTAND.toFixed(1)}) - vr)), rand = 1. - abs(z), vorn = z > 0. ? 1. : .45;
  float saum = rand * rand * rand, tief = mix(.3, 1., clamp(vr.z * .7 + .6, 0., 1.));
  gl_FragColor = vec4((vec3(.1, .26, .62) * (.04 + .2 * saum) + vec3(.42, .68, 1.) * .5 * saum * saum * saum) * vorn * tief * da, 0.); }`;
// Windungen: feine Striche auf der Hülle
const FALTE_V = `precision highp float; attribute vec3 a, b, n; attribute vec3 e; uniform vec2 bild; uniform float breite, zeit; varying float hell, seite;${LAGE}
void main() { vec4 p = lage(a), q = lage(b), m = e.x < .5 ? p : q; vec2 d = (q.xy / q.w - p.xy / p.w) * bild; d = length(d) > .001 ? normalize(d) : vec2(1., 0.);
  vec3 o = dreh * ((e.x < .5 ? a : b) - ziel); float z = dot(dreh * n, normalize(vec3(0., 0., ${ABSTAND.toFixed(1)}) - o));
  seite = e.y; hell = e.z * mix(.1, 1., smoothstep(-.12, .3, z)) * (.9 + .1 * sin(zeit + a.x * 5. + a.y * 3.)); m.xy += vec2(-d.y, d.x) * e.y * breite / bild * m.w; gl_Position = m; }`;
const FALTE_F = `precision mediump float; varying float hell, seite; void main() { gl_FragColor = vec4(vec3(.36, .62, 1.) * hell * (1. - abs(seite)), 0.); }`;
const LINIE_V = `precision highp float; attribute vec3 a, b, f; attribute vec3 e; uniform vec2 bild; uniform float breite; varying float hell, seite; varying vec3 farbe;${LAGE}
void main() { vec4 p = lage(a), q = lage(b), m = e.x < .5 ? p : q; vec2 d = (q.xy / q.w - p.xy / p.w) * bild; d = length(d) > .001 ? normalize(d) : vec2(1., 0.);
  seite = e.y; farbe = f; hell = e.z * mix(.35, 1., naehe(m.w)); m.xy += vec2(-d.y, d.x) * e.y * breite / bild * m.w; gl_Position = m; }`;
const LINIE_F = `precision mediump float; varying float hell, seite; varying vec3 farbe; void main() { gl_FragColor = vec4(farbe * hell * (1. - abs(seite)), 0.); }`;
const KUGEL_V = `precision highp float; attribute vec3 r; attribute float gross; attribute vec4 farbe; uniform float masz; varying vec4 f; varying float nah;${LAGE}
void main() { gl_Position = lage(r); nah = naehe(gl_Position.w); f = farbe; gl_PointSize = clamp(gross * masz / gl_Position.w, 5., 420.); }`;
const KUGEL_F = `precision mediump float; varying vec4 f; varying float nah;
void main() { vec2 p = (gl_PointCoord * 2. - 1.) * 3.; float d = length(p), l = f.a > .99 ? 1. : mix(.55, 1., nah);
  float hof = exp(-d * 1.2) * .85 * (1. - smoothstep(2.2, 3., d)), rand = 1. - smoothstep(.8, 1.05, d);
  gl_FragColor = (vec4(f.rgb * hof * l, 0.) * (1. - rand) + vec4(mix(f.rgb, vec3(1.), .1 + .5 * (1. - smoothstep(0., .8, d))) * l, 1.) * rand) * f.a; }`;

function programm(gl, v, f) {
  const p = gl.createProgram();
  for (const [art, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(art); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('WebGL: ' + gl.getProgramInfoLog(p));
  // Nachfragen bei der Grafik kostet in Safari jedes Mal Wartezeit: einmal reicht
  const U = {}, A = {};
  return { p, u: n => (n in U ? U[n] : (U[n] = gl.getUniformLocation(p, n))), a: n => (n in A ? A[n] : (A[n] = gl.getAttribLocation(p, n))) };
}

/** Zeichner für ein Netz auf einem Canvas, oder null ohne WebGL. */
function zeichner(canvas, netz, fein) {
  let gl;
  try { gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' }); } catch { /* gibt es nicht */ }
  if (!gl) return null;
  const { punkte, kanten } = netz, n = punkte.length, G = gehirn(), haut = fein ? G.ecken : G.grob;
  // Wenige Notizen: große Punkte. Viele: kleinere, damit sie sich nicht verdecken.
  const mass = klemme(1.25 - n / 400, .62, 1.2), dicke = punkte.map(p => ((p.aktuell >= 0 ? .023 : .0165) + Math.min(p.grad, 12) * .0006) * mass), gross = new Float32Array(dicke);
  const folge = new Uint16Array(n), tiefe = new Float32Array(n);
  for (let i = 0; i < n; i++) folge[i] = i;
  let H, F, L, K, puffer, verloren = false, passt = [0, 0, 0, 0], passtFuer = '';

  function farben(wahl) {
    const nah = wahl == null ? null : new Set(kanten.filter(k => k.includes(wahl)).flat());
    const f = new Float32Array(n * 4), e = new Float32Array(kanten.length * 18);
    punkte.forEach((p, i) => f.set([...p.farbe, nah && !nah.has(i) && i !== wahl ? .25 : p.aktuell >= 0 || i === wahl ? 1 : .95], i * 4));
    kanten.forEach(([a, b], i) => { const h = !nah ? .42 : a === wahl || b === wahl ? 1.3 : .08; ECKEN.forEach(([x, y], j) => e.set([x, y, h], i * 18 + j * 3)); });
    gl.bindBuffer(gl.ARRAY_BUFFER, puffer.farbe); gl.bufferData(gl.ARRAY_BUFFER, f, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, puffer.ecke); gl.bufferData(gl.ARRAY_BUFFER, e, gl.DYNAMIC_DRAW);
  }
  let gewaehlt = null;
  function baue() {
    H = programm(gl, HAUT_V, HAUT_F); F = programm(gl, FALTE_V, FALTE_F); L = programm(gl, LINIE_V, LINIE_F); K = programm(gl, KUGEL_V, KUGEL_F);
    puffer = Object.fromEntries(['hort', 'hnorm', 'hda', 'hecken', 'fa', 'fb', 'fn', 'fe', 'a', 'b', 'lf', 'ecke', 'ort', 'gross', 'farbe', 'folge'].map(k => [k, gl.createBuffer()]));
    const fest = (b, d, art = gl.ARRAY_BUFFER) => { gl.bindBuffer(art, b); gl.bufferData(art, d.BYTES_PER_ELEMENT ? d : new Float32Array(d), gl.STATIC_DRAW); };
    const sechs = v => [...v, ...v, ...v, ...v, ...v, ...v];
    fest(puffer.hort, G.ort); fest(puffer.hnorm, G.normale); fest(puffer.hda, G.sicht); fest(puffer.hecken, haut, gl.ELEMENT_ARRAY_BUFFER);
    fest(puffer.fa, G.falten.a); fest(puffer.fb, G.falten.b); fest(puffer.fn, G.falten.n); fest(puffer.fe, G.falten.e);
    for (const [k, m] of [['a', 0], ['b', 1]]) fest(puffer[k], kanten.flatMap(l => sechs(punkte[l[m]].r)));
    fest(puffer.lf, kanten.flatMap(l => ECKEN.flatMap(([x]) => punkte[l[x]].farbe)));            // Ein Link geht von der einen Bereichsfarbe in die andere über
    fest(puffer.ort, punkte.flatMap(p => p.r)); fest(puffer.gross, gross);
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
    male({ gier, nick, zoom, naeher = 1, sx, sy, ziel, mittig = 1 }, voll, dt = 16, zeit = 0, wuchs = null) {
      const b = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
      if (!b || !h) return [];
      const [w, hh] = [Math.round(b * dpr), Math.round(h * dpr)];
      if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; }
      const [cg, sg, cn, sn] = [Math.cos(gier), Math.sin(gier), Math.cos(nick), Math.sin(nick)];
      const m = [cg, sn * sg, -cn * sg, 0, cn, sn, sg, -sn * cg, cn * cg];          // spaltenweise: erst um die Hochachse, dann kippen
      // Die Kamera passt sich an: Das Gehirn liegt in Ruhe immer ganz im Feld.
      const [randX, randO, randU] = voll ? voll.map(v => v) : [8, 6, 6];
      let [links, rechts, unten, oben] = [-.2, .2, -.2, .2];
      const zm = ziel.map(v => v * mittig);                 // die Kamera ist ein Stück mitgegangen: Das Gehirn bleibt trotzdem in der Mitte
      for (const q of G.huelle) {
        const r = [q[0] - zm[0], q[1] - zm[1], q[2] - zm[2]];
        const w = Math.max(ABSTAND - (m[2] * r[0] + m[5] * r[1] + m[8] * r[2]), .5);
        const x = (m[0] * r[0] + m[3] * r[1] + m[6] * r[2]) / w, y = (m[1] * r[0] + m[4] * r[1] + m[7] * r[2]) / w;
        links = Math.min(links, x); rechts = Math.max(rechts, x); unten = Math.min(unten, y); oben = Math.max(oben, y);
      }
      let px = (b - 2 * randX) / (rechts - links), py = (h - randO - randU) / (oben - unten);
      const mehr = voll ? (h > b ? 1.16 : 1.06) : 1.25, dach = Math.max(b, h) * 2.4;
      px = Math.min(px, py * mehr, dach); py = Math.min(py, px * mehr, dach);
      const neu = [px, py, (links + rechts) / 2, (unten + oben) / 2], groesse = `${b}×${h}`, weich = Math.min(1, dt / 900);
      // Zu groß wird sofort kleiner, sonst geht alles weich: Dann pumpt beim Drehen nichts.
      passt = passtFuer !== groesse ? neu : passt.map((alt, i) => (i < 2 && neu[i] < alt ? neu[i] : alt + (neu[i] - alt) * (i < 2 ? weich : Math.min(1, dt / 250))));
      passtFuer = groesse;
      zoom *= naeher;
      const fx = passt[0] * zoom, fy = passt[1] * zoom, dick = Math.sqrt(fx * fy);
      sx -= passt[2] * fx * mittig; sy += (passt[3] * fy + (randO - randU) / 2) * mittig;
      const wohin = r => {
        const [x, y, z] = [r[0] - ziel[0], r[1] - ziel[1], r[2] - ziel[2]], qw = Math.max(ABSTAND - (m[2] * x + m[5] * y + m[8] * z), .12);
        return [b / 2 + sx + (m[0] * x + m[3] * y + m[6] * z) * fx / qw, h / 2 + sy - (m[1] * x + m[4] * y + m[7] * z) * fy / qw, qw];
      };
      const pos = punkte.map((p, i) => { const [x, y, qw] = wohin(p.r); tiefe[i] = qw; gross[i] = dicke[i] * (wuchs?.[i] ?? 1); return [x, y, gross[i] * dick / qw, klemme((ABSTAND + .8 - qw) / 1.6, 0, 1)]; });
      pos.wohin = wohin;
      if (verloren) return pos;
      gl.viewport(0, 0, w, hh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (wuchs) { gl.bindBuffer(gl.ARRAY_BUFFER, puffer.gross); gl.bufferData(gl.ARRAY_BUFFER, gross, gl.DYNAMIC_DRAW); }
      for (const P of [H, F, L, K]) {
        gl.useProgram(P.p);
        gl.uniformMatrix3fv(P.u('dreh'), false, m); gl.uniform3fv(P.u('ziel'), ziel);
        gl.uniform4f(P.u('sicht'), fx * 2 / b, fy * 2 / h, sx * 2 / b, -sy * 2 / h);
        let an;
        if (P === H) {
          an = [feld(P, 'r', puffer.hort, 3), feld(P, 'n', puffer.hnorm, 3), feld(P, 's', puffer.hda, 1)];
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, puffer.hecken); gl.drawElements(gl.TRIANGLES, haut.length, gl.UNSIGNED_SHORT, 0);
        } else if (P === F || P === L) {
          gl.uniform2f(P.u('bild'), b / 2, h / 2); gl.uniform1f(P.u('breite'), P === F ? (voll ? 1.05 : .7) : voll ? 1.3 : .8);
          if (P === F) gl.uniform1f(P.u('zeit'), zeit / 1400);
          an = P === F ? [feld(P, 'a', puffer.fa, 3), feld(P, 'b', puffer.fb, 3), feld(P, 'n', puffer.fn, 3), feld(P, 'e', puffer.fe, 3)] : [feld(P, 'a', puffer.a, 3), feld(P, 'b', puffer.b, 3), feld(P, 'f', puffer.lf, 3), feld(P, 'e', puffer.ecke, 3)];
          gl.drawArrays(gl.TRIANGLES, 0, P === F ? G.falten.anzahl : kanten.length * 6);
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
  return (pos, wahl, dt, tour, zoom, wuchs, frei) => {
    const b = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (!b || !h || !pos.length) return;
    if (canvas.width !== Math.round(b * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(b * dpr); canvas.height = Math.round(h * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, b, h);
    c.lineCap = 'round'; c.textAlign = 'left'; c.textBaseline = 'middle';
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
      const [x, y, r] = pos[i], hell = nah && i !== wahl ? .35 : 1, R = r + (gross ? 5.5 : 3.5), farbe = farbeAls(punkte[i].farbe);
      if (wuchs && wuchs[i] < .5) return;
      c.globalAlpha = hell; c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = gross ? 1.6 : 1.2; c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke();
      if (tour?.an === k && tour.puls < 1) { c.globalAlpha = (1 - tour.puls) * .9 * hell; c.strokeStyle = farbe; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, R + tour.puls * (gross ? 26 : 12), 0, 7); c.stroke(); }
      belegt.push([x - R, y - R, x + R, y + R, i]);
    });
    // Neu dazugekommen: ein Ring läuft nach außen, während der Punkt wächst
    if (wuchs) wuchs.forEach((_, i) => { const f = wuchs.welle(i); if (f <= 0 || f >= 1) return; const [x, y, r] = pos[i]; c.globalAlpha = (1 - f) * .9; c.strokeStyle = farbeAls(punkte[i].farbe); c.lineWidth = gross ? 2 : 1.4; c.beginPath(); c.arc(x, y, r + 3 + f * (gross ? 34 : 14), 0, 7); c.stroke(); });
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
        if (k[0] < 6 || k[2] > b - 6 || k[1] < 2 + frei[0] || k[3] > h - 2 - frei[1] || belegt.some(q => q[4] !== i && k[0] < q[2] && q[0] < k[2] && k[1] < q[3] && q[1] < k[3])) continue;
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
 * platz = feste Plätze der Notizen, neu = Pfade, die mit einer kleinen Animation erscheinen. raender() = [oben, unten], was dort bedeckt ist.
 */
export function netzAnsicht(netz, { gross = false, aktuell = [], platz, neu = [], raender = () => [0, 0], tipp = () => {}, gezogen = () => {}, ruht = () => false } = {}) {
  const el = Object.assign(document.createElement('div'), { className: 'netzbild' });
  let c = document.createElement('canvas');
  setzeEin(netz, aktuell, platz);
  const A = netz.punkte.map((p, i) => [p.aktuell, i]).filter(([a]) => a >= 0).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  let z = null;
  try { z = zeichner(c, netz, gross); } catch (e) { console.warn(e); c = document.createElement('canvas'); }
  el.append(c);
  el.classList.toggle('raum', !!z);
  const namen = z ? document.createElement('canvas') : null;
  if (namen) { namen.className = 'namen'; el.append(namen); }
  const schreibe = namen ? beschrifter(namen, netz, A, gross) : null;
  // Hochkant schaut man von oben auf beide Hälften, die Stirn zeigt nach oben. So füllt das Gehirn auch ein hohes Bild.
  const hochkant = () => gross && el.clientHeight > el.clientWidth * 1.05;
  const grund = () => (hochkant() ? { gier: -Math.PI / 2, nick: 1.12 } : { gier: .25, nick: .1 });
  const s = { mittig: 1, gier: .25, nick: .1, zoom: 1, naeher: 1, sx: 0, sy: 0, ziel: [0, 0, 0] }, flach = { z: 1, dx: 0, dy: 0 };
  const will = { ziel: [0, 0, 0], sx: 0, sy: 0 };
  let pos = [], wahl = null, schwung = [0, 0], pause = 0, letzte = 0, gleitet = false;
  const finger = new Map();
  let weg = 0;

  // ── Kamerafahrt: bei jeder aktuellen Notiz kurz bleiben, dann weiter zur nächsten ──
  const blick = i => {
    const r = netz.punkte[i].r, g = grund(), nah = .1;
    const dreh = hochkant() ? { gier: g.gier + klemme(r[2] * .5, -.16, .16), nick: klemme(g.nick - r[0] * .25, .85, 1.3) } : { gier: klemme(-Math.atan2(r[0], r[2] + .5) * .75, -.75, .75), nick: klemme(g.nick + r[1] * .4, -.2, .42) };
    return { ...dreh, ziel: r.map((v, i) => v * nah * (i === 1 ? .4 : 1)), naeher: 1 };
  };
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
      s.gier = m(von.gier, nach.gier); s.nick = m(von.nick, nach.nick); s.naeher = m(von.naeher, nach.naeher) - (tour.anfang ? 0 : Math.sin(Math.PI * e) * (gross ? .07 : .02)); s.ziel = nach.ziel.map((v, i) => m(von.ziel[i], v));
      if (!tour.anfang) { const vor = tour.u; tour.u = Math.min(1.5, p * 1.22 - .04); if (tour.u >= 1 && vor < 1) { tour.an = (tour.k + 1) % A.length; tour.puls = 0; } }
      if (p === 1) { if (!tour.anfang) tour.k = tour.an; tour.fahrt = tour.anfang = false; tour.t = 0; tour.u = 0; }
    } else {
      s.gier += Math.sin(tour.t / HALT * Math.PI * 2) * dt * .00001;
      if (tour.t > HALT && A.length > 1) fahrZu((tour.k + 1) % A.length, FAHRT);
    }
  }

  // ── Neue Notizen wachsen nacheinander aus dem Nichts ──
  const neue = new Set(neu), dran = netz.punkte.map((p, i) => i).filter(i => neue.has(netz.punkte[i].pfad)), takt = Math.min(260, 1800 / (dran.length || 1)), DAUER = 900;
  let wuchs = null, seit = 0;
  if (dran.length && z && !ruhig.matches) {
    const start = new Map(dran.map((i, k) => [i, 350 + k * takt]));
    wuchs = new Float32Array(netz.punkte.length).fill(1);
    wuchs.welle = i => (start.has(i) && dran.length < 13 ? (seit - start.get(i)) / 1300 : 1);
    wuchs.weiter = dt => {
      seit += dt;
      for (const [i, von] of start) { const p = klemme((seit - von) / DAUER, 0, 1) - 1; wuchs[i] = seit < von ? 0 : 1 + 2.7 * p ** 3 + 1.7 * p ** 2; }     // schießt kurz über und setzt sich
      return seit < 350 + dran.length * takt + 1400;
    };
  }

  let ausgerichtet = '', warm = false;
  const bild = t => {
    if (!c.isConnected || ruht() || laeuft()) { letzte = 0; return; }
    const lage = c.getBoundingClientRect();
    // Das erste Bild kostet am meisten: gleich nach dem Laden zeichnen, nicht erst beim Hinrollen. Danach ruht das Netz, solange es niemand sieht.
    if (warm && (lage.bottom < 0 || lage.top > innerHeight)) { letzte = 0; return; }
    warm ||= el.clientWidth > 0;
    // In der Kachel reichen beim ruhigen Drehen 30 Bilder pro Sekunde, das schont den Akku.
    if (!gross && !finger.size && Math.hypot(...schwung) < .0004 && t - letzte < 30) return;
    const dt = letzte ? klemme(t - letzte, 1, 60) : 16;
    letzte = t;
    // Beim Öffnen und nach dem Drehen des Geräts gleich richtig herum
    if (z && ausgerichtet !== String(hochkant()) && el.clientWidth) { ausgerichtet = String(hochkant()); Object.assign(s, grund(), { sx: 0, sy: 0 }); tour.nach = null; }
    if (!z) { pos = male(c, netz, t, flach, { gross, wahl }); c.punkte = pos; return; }
    if (finger.size || wahl != null) tour.nach = null;
    if (!finger.size) {
      s.gier += schwung[0] * dt; s.nick = klemme(s.nick + schwung[1] * dt, -1.35, 1.35);
      const bremse = Math.exp(-dt / 320);
      schwung = schwung.map(v => v * bremse);
      if (t > pause && wahl == null && !ruhig.matches) {
        if (A.length) { if (!gleitet) fahre(dt); } else { s.gier += dt * .00012; s.nick += (grund().nick - s.nick) * Math.min(1, dt / 2500); }
      }
    }
    if (gleitet) {
      const k = 1 - Math.exp(-dt / 170);
      s.ziel = s.ziel.map((v, i) => v + (will.ziel[i] - v) * k); s.sx += (will.sx - s.sx) * k; s.sy += (will.sy - s.sy) * k;
      if (Math.hypot(...s.ziel.map((v, i) => v - will.ziel[i]), (s.sx - will.sx) / 300, (s.sy - will.sy) / 300) < .001) gleitet = false;
    }
    s.mittig += ((wahl == null ? 1 : 0) - s.mittig) * (1 - Math.exp(-dt / 170));   // eine gewählte Notiz steht selbst in der Mitte
    if (wahl != null) s.naeher += ((el.clientWidth < 600 ? .8 : 1.15) - s.naeher) * (1 - Math.exp(-dt / 300));
    const frei = raender(), breit = el.clientWidth, waechst = wuchs;
    if (wuchs && !wuchs.weiter(dt)) { wuchs.fill(1); wuchs = null; }
    pos = z.male(s, gross && [Math.min(28, breit * .03), frei[0] + 6, frei[1] + 8], dt, ruhig.matches ? 0 : t, waechst); c.punkte = pos;
    schreibe?.(pos, wahl, dt, A.length ? tour : null, s.zoom, wuchs, frei);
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
