// Läuft im Ton-Faden des Browsers: gibt den Ton in Paketen von rund 0,1 s weiter
registerProcessor('mitschnitt', class extends AudioWorkletProcessor {
  constructor() { super(); this.p = new Float32Array(4096); this.n = 0; }
  process([e]) {
    const k = e[0];
    if (k) for (let i = 0; i < k.length; i++) { this.p[this.n++] = k[i]; if (this.n === this.p.length) { this.port.postMessage(this.p, [this.p.buffer]); this.p = new Float32Array(4096); this.n = 0; } }
    return true;
  }
});
