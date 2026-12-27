// Eine Feder ohne Überschwingen: läuft immer weich auf ihr Ziel zu, auch wenn es sich unterwegs ändert.
export const ruhig = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)') ?? { matches: false };

export class Feder {
  constructor(x, tempo = 14) { this.x = this.ziel = x; this.v = 0; this.tempo = tempo; }
  /** dt in Sekunden. Genaue Lösung, deshalb bei 120, 60 und 20 Bildern pro Sekunde derselbe Weg. */
  schritt(dt) {
    if (ruhig.matches) { this.x = this.ziel; this.v = 0; return; }
    const w = this.tempo, d = this.x - this.ziel, b = this.v + w * d, e = Math.exp(-w * dt);
    this.x = this.ziel + (d + b * dt) * e;
    this.v = (b - w * (d + b * dt)) * e;
    if (this.ruht) { this.x = this.ziel; this.v = 0; }
  }
  get ruht() { return Math.abs(this.x - this.ziel) < this.genau && Math.abs(this.v) < this.genau * 40; }
  genau = .4;
}

/** Alles, was sich bewegt, läuft in einer gemeinsamen Schleife: pro Bild einmal rechnen, einmal schreiben. f(dt) gibt true zurück, solange es weitergeht. */
const teile = new Set();
let bild = 0, zuletzt = 0;
export function bewege(f) { teile.add(f); if (!bild) { zuletzt = 0; bild = requestAnimationFrame(laufe); } }
function laufe(t) {
  // Nach einem Hänger geht es dort weiter, wo es war, statt vorzuspringen
  const dt = zuletzt ? Math.min((t - zuletzt) / 1000, .034) : 1 / 60;
  zuletzt = t;
  for (const f of [...teile]) if (!f(dt)) teile.delete(f);
  bild = teile.size ? requestAnimationFrame(laufe) : 0;
}
