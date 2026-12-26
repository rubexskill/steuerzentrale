// Das Netz im Raum: leuchtende Kugeln und Linien mit WebGL, ohne fremde Bibliothek.
// Drehen mit einem Finger, zoomen mit zweien, dreht sich in Ruhe langsam selbst. Ohne WebGL zeichnet netz.js flach.
import { laeuft } from './geste.js';
import { klemme } from './hilfe.js';
import { male, raum, schleife } from './netz.js';

const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const ABSTAND = 3.1;                       // Kamera bis Mitte; das Netz hat etwa Radius 1
const LILA = [.66, .545, .98], KLEIN = [.74, .72, .88], WEISS = [1, 1, 1];

// Gemeinsam: Punkt im Raum → Bild. sicht = (Brennweite x, y, Verschiebung x, y)
const LAGE = `
uniform mat3 dreh; uniform vec4 sicht; uniform vec3 ziel;
vec4 lage(vec3 r) { r = dreh * (r - ziel); float w = max(${ABSTAND.toFixed(1)} - r.z, .12); return vec4(r.xy * sicht.xy + sicht.zw * w, 0., w); }
float naehe(float w) { return clamp((${(ABSTAND + 1.1).toFixed(1)} - w) / 2.2, 0., 1.); }`;
const LINIE_V = `precision highp float; attribute vec3 a, b; attribute vec3 e; uniform vec2 bild; uniform float breite; varying float hell, seite;${LAGE}
void main() { vec4 p = lage(a), q = lage(b), m = e.x < .5 ? p : q; vec2 d = (q.xy / q.w - p.xy / p.w) * bild; d = length(d) > .001 ? normalize(d) : vec2(1., 0.);
  seite = e.y; hell = e.z * mix(.16, .75, naehe(m.w)); m.xy += vec2(-d.y, d.x) * e.y * breite / bild * m.w; gl_Position = m; }`;
const LINIE_F = `precision mediump float; varying float hell, seite; void main() { float s = hell * (1. - abs(seite)); gl_FragColor = vec4(vec3(.66, .545, .98) * s, s * .35); }`;
const KUGEL_V = `precision highp float; attribute vec3 r; attribute float gross; attribute vec4 farbe; uniform float masz; varying vec4 f; varying float nah;${LAGE}
void main() { gl_Position = lage(r); nah = naehe(gl_Position.w); f = farbe; gl_PointSize = clamp(gross * masz / gl_Position.w, 5., 420.); }`;
const KUGEL_F = `precision mediump float; varying vec4 f; varying float nah;
void main() { vec2 p = (gl_PointCoord * 2. - 1.) * 3.; float d = length(p), l = mix(.5, 1., nah);
  float hof = exp(-d * 1.15) * .85 * (1. - smoothstep(2.2, 3., d));
  vec3 n = vec3(p.x, -p.y, sqrt(max(0., 1. - d * d))); float licht = max(0., dot(n, vec3(-.41, .58, .7)));
  vec3 kugel = f.rgb * (.42 + .72 * licht) + pow(licht, 14.) * .4; float rand = 1. - smoothstep(.86, 1.04, d);
  gl_FragColor = (vec4(f.rgb * hof * l, 0.) * (1. - rand) + vec4(kugel * l, 1.) * rand) * f.a; }`;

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
  const { punkte, kanten } = netz, n = punkte.length;
  const dicke = punkte.map(p => (p.gross ? .062 + Math.min(p.grad, 24) * .0011 : .021 + Math.min(p.grad, 6) * .0018));
  const folge = new Uint16Array(n), tiefe = new Float32Array(n);
  for (let i = 0; i < n; i++) folge[i] = i;
  let L, K, puffer, verloren = false, passt = [0, 0, 0, 0], passtFuer = '';

  function farben(wahl) {
    const nah = wahl == null ? null : new Set(kanten.filter(k => k.includes(wahl)).flat());
    const f = new Float32Array(n * 4), e = new Float32Array(kanten.length * 18);
    punkte.forEach((p, i) => f.set([...(i === wahl ? WEISS : p.gross ? LILA : KLEIN), nah && !nah.has(i) && i !== wahl ? .22 : 1], i * 4));
    kanten.forEach((k, i) => { const h = !nah ? 1 : k.includes(wahl) ? 1.7 : .2; [[0, -1], [0, 1], [1, -1], [1, -1], [0, 1], [1, 1]].forEach(([x, y], j) => e.set([x, y, h], i * 18 + j * 3)); });
    gl.bindBuffer(gl.ARRAY_BUFFER, puffer.farbe); gl.bufferData(gl.ARRAY_BUFFER, f, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, puffer.ecke); gl.bufferData(gl.ARRAY_BUFFER, e, gl.DYNAMIC_DRAW);
  }
  let gewaehlt = null;
  function baue() {
    L = programm(gl, LINIE_V, LINIE_F); K = programm(gl, KUGEL_V, KUGEL_F);
    puffer = Object.fromEntries(['a', 'b', 'ecke', 'ort', 'gross', 'farbe', 'folge'].map(k => [k, gl.createBuffer()]));
    const fest = (b, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); };
    fest(puffer.a, kanten.flatMap(([i]) => Array(6).fill(punkte[i].r).flat())); fest(puffer.b, kanten.flatMap(([, j]) => Array(6).fill(punkte[j].r).flat()));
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
    /** Rückgabe: [x, y, Radius, Nähe 0–1] je Punkt, in CSS-Pixeln */
    male({ gier, nick, zoom, sx, sy, ziel, mittig = 1 }, gross, dt = 16) {
      const b = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
      if (!b || !h) return [];
      const [w, hh] = [Math.round(b * dpr), Math.round(h * dpr)];
      if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; }
      // In breiten Feldern wird die Kugel zur Linse, in hohen zum Ei. Beim Drehen um die Hochachse bleibt der Umriss gleich.
      const form = b > h ? 1 / (gross ? klemme(b / h * .92, 1, 1.5) : klemme(b / h * .6, 1, 1.8)) : klemme(h / b, 1, 1.4), [cg, sg, cn, sn] = [Math.cos(gier), Math.sin(gier), Math.cos(nick), Math.sin(nick)];
      const m = [cg, sn * sg, -cn * sg, 0, cn * form, sn * form, sg, -sn * cg, cn * cg];          // spaltenweise: erst um die Hochachse, dann kippen
      // Die Kamera passt sich an: Alle Punkte liegen immer ganz im Feld, mit Platz für Leuchten und (groß) Namen.
      const randX = gross ? Math.min(90, b * .12) : 10, randO = gross ? 72 : 10, randU = gross ? 64 : 10;
      let [links, rechts, unten, oben] = [-.2, .2, -.2, .2];
      for (const { r } of punkte) {
        const w = Math.max(ABSTAND - (m[2] * r[0] + m[5] * r[1] + m[8] * r[2]), .5);
        const x = (m[0] * r[0] + m[3] * r[1] + m[6] * r[2]) / w, y = (m[1] * r[0] + m[4] * r[1] + m[7] * r[2]) / w;
        links = Math.min(links, x); rechts = Math.max(rechts, x); unten = Math.min(unten, y); oben = Math.max(oben, y);
      }
      // Mitte des Umrisses, und in Breite und Höhe so groß wie möglich (höchstens leicht verschieden, die Kugeln bleiben rund)
      let px = (b - 2 * randX) / (rechts - links), py = (h - randO - randU) / (oben - unten);
      const mehr = gross ? 1.3 : 2.2, dach = Math.max(b, h) * 2.4;
      px = Math.min(px, py * mehr, dach); py = Math.min(py, px * mehr, dach);
      const neu = [px, py, (links + rechts) / 2, (unten + oben) / 2], groesse = `${b}×${h}`, weich = Math.min(1, dt / 900);
      // Zu groß wird sofort kleiner, sonst geht alles weich: Dann pumpt beim Drehen nichts.
      passt = passtFuer !== groesse ? neu : passt.map((alt, i) => (i < 2 && neu[i] < alt ? neu[i] : alt + (neu[i] - alt) * (i < 2 ? weich : Math.min(1, dt / 250))));
      passtFuer = groesse;
      const fx = passt[0] * zoom, fy = passt[1] * zoom, dick = Math.min(b, h) * (gross ? 1.08 : 1.7) * zoom;
      sx -= passt[2] * fx * mittig; sy += passt[3] * fy * mittig;
      const pos = punkte.map((p, i) => {
        const [x, y, z] = [p.r[0] - ziel[0], p.r[1] - ziel[1], p.r[2] - ziel[2]];
        const qw = Math.max(ABSTAND - (m[2] * x + m[5] * y + m[8] * z), .12);
        tiefe[i] = qw;
        return [b / 2 + sx + (m[0] * x + m[3] * y + m[6] * z) * fx / qw, h / 2 + sy - (m[1] * x + m[4] * y + m[7] * z) * fy / qw, dicke[i] * dick / qw, klemme((ABSTAND + 1.1 - qw) / 2.2, 0, 1)];
      });
      if (verloren) return pos;
      gl.viewport(0, 0, w, hh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      for (const P of [L, K]) {
        gl.useProgram(P.p);
        gl.uniformMatrix3fv(P.u('dreh'), false, m); gl.uniform3fv(P.u('ziel'), ziel);
        gl.uniform4f(P.u('sicht'), fx * 2 / b, fy * 2 / h, sx * 2 / b, -sy * 2 / h);
        let an;
        if (P === L) {
          gl.uniform2f(P.u('bild'), b / 2, h / 2); gl.uniform1f(P.u('breite'), gross ? 1.5 : 1.1);
          an = [feld(P, 'a', puffer.a, 3), feld(P, 'b', puffer.b, 3), feld(P, 'e', puffer.ecke, 3)];
          gl.drawArrays(gl.TRIANGLES, 0, kanten.length * 6);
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

/** Namen an die Punkte schreiben. Was sich überdecken würde, blendet aus; wichtige und nahe Punkte haben Vorrang. */
function beschrifter(canvas, netz) {
  const c = canvas.getContext('2d'), { punkte, kanten } = netz, sicht = new Float32Array(punkte.length), breiten = new Map();
  const name = p => (p.name.length > 30 ? p.name.slice(0, 28) + '…' : p.name);
  return (pos, wahl, dt) => {
    const b = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (!b || !h || !pos.length) return;
    if (canvas.width !== Math.round(b * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(b * dpr); canvas.height = Math.round(h * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, b, h);
    c.textAlign = 'center'; c.textBaseline = 'top'; c.lineJoin = 'round';
    const nah = wahl == null ? null : new Set(kanten.filter(k => k.includes(wahl)).flat());
    const rang = i => (i === wahl ? 100 : 0) + (nah?.has(i) ? 20 : 0) + (punkte[i].gross ? 10 : 0) + pos[i][3] * 2 + (sicht[i] > .3 ? .6 : 0);
    const belegt = pos.map(([x, y, r], i) => [x - r, y - r, x + r, y + r, i]).filter(q => q[2] - q[0] > 14);   // auch dicke Kugeln: kein Name liegt darauf
    for (const i of punkte.map((_, i) => i).sort((x, y) => rang(y) - rang(x))) {
      const p = punkte[i], [x, y, r, naehe] = pos[i], g = p.gross || i === wahl;
      c.font = `${g ? 600 : 500} ${g ? 14 : 12}px Inter, system-ui, sans-serif`;
      const t = name(p), k = t + g;
      if (!breiten.has(k)) breiten.set(k, c.measureText(t).width);
      const w = breiten.get(k), kasten = [x - w / 2 - 4, y + r + 3, x + w / 2 + 4, y + r + (g ? 21 : 18)];
      const frei = !belegt.some(q => q[4] !== i && kasten[0] < q[2] && q[0] < kasten[2] && kasten[1] < q[3] && q[1] < kasten[3]);
      if (frei) belegt.push(kasten);
      const soll = !frei ? 0 : nah && !nah.has(i) && i !== wahl ? .12 : g ? 1 : .35 + naehe * .6;
      sicht[i] += (soll - sicht[i]) * Math.min(1, dt / 140);
      if (sicht[i] < .03) continue;
      c.globalAlpha = sicht[i];
      c.strokeStyle = 'rgba(14,14,17,.85)'; c.lineWidth = 3.5; c.strokeText(t, x, kasten[1] + 2);
      c.fillStyle = g ? '#F5F5F7' : '#C9C7D6'; c.fillText(t, x, kasten[1] + 2);
    }
    c.globalAlpha = 1;
  };
}

/**
 * Netz mit Bedienung. gross = Vollbild mit Namen. tipp(i) bekommt den getroffenen Punkt oder -1.
 * ruht() = true hält an (z. B. solange das große Netz offen ist).
 */
export function netzAnsicht(netz, { gross = false, tipp = () => {}, gezogen = () => {}, ruht = () => false } = {}) {
  const el = Object.assign(document.createElement('div'), { className: 'netzbild' });
  let c = document.createElement('canvas');
  raum(netz);
  let z = null;
  try { z = zeichner(c, netz); } catch (e) { console.warn(e); c = document.createElement('canvas'); }
  el.append(c);
  el.classList.toggle('raum', !!z);
  const namen = z && gross ? document.createElement('canvas') : null;
  if (namen) { namen.className = 'namen'; el.append(namen); }
  const schreibe = namen ? beschrifter(namen, netz) : null;
  const neigung = gross ? .28 : .15, s = { mittig: 1, gier: .5, nick: neigung, zoom: 1, sx: 0, sy: 0, ziel: [0, 0, 0] }, flach = { z: 1, dx: 0, dy: 0 };
  const will = { ziel: [0, 0, 0], sx: 0, sy: 0 };
  let pos = [], wahl = null, schwung = [0, 0], pause = 0, letzte = 0, gleitet = false;
  const finger = new Map();
  let weg = 0;

  const bild = t => {
    if (!c.isConnected || ruht() || laeuft()) { letzte = 0; return; }
    const lage = c.getBoundingClientRect();
    if (lage.bottom < 0 || lage.top > innerHeight) { letzte = 0; return; }
    // In der Kachel reichen beim ruhigen Drehen 30 Bilder pro Sekunde, das schont den Akku.
    if (!gross && !finger.size && Math.hypot(...schwung) < .0004 && t - letzte < 30) return;
    const dt = letzte ? klemme(t - letzte, 1, 60) : 16;
    letzte = t;
    if (!z) { pos = male(c, netz, t, flach, { gross, wahl }); c.punkte = pos; return; }
    if (!finger.size) {
      s.gier += schwung[0] * dt; s.nick = klemme(s.nick + schwung[1] * dt, -1.35, 1.35);
      const bremse = Math.exp(-dt / 320);
      schwung = schwung.map(v => v * bremse);
      if (t > pause && wahl == null && !ruhig.matches) { s.gier += dt * (gross ? .00007 : .00016); if (!gross) s.nick += (neigung - s.nick) * dt / 2500; }
    }
    if (gleitet) {
      const k = 1 - Math.exp(-dt / 170);
      s.ziel = s.ziel.map((v, i) => v + (will.ziel[i] - v) * k); s.sx += (will.sx - s.sx) * k; s.sy += (will.sy - s.sy) * k;
      if (Math.hypot(...s.ziel.map((v, i) => v - will.ziel[i]), (s.sx - will.sx) / 300, (s.sy - will.sy) / 300) < .001) gleitet = false;
    }
    s.mittig += ((wahl == null ? 1 : 0) - s.mittig) * (1 - Math.exp(-dt / 170));   // eine gewählte Notiz steht selbst in der Mitte
    pos = z.male(s, gross, dt); c.punkte = pos;
    schreibe?.(pos, wahl, dt);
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
