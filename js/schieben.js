// „Verschlafen“ und „Rest schieben“: eine senkrechte Leiste vom Rest des Tages. Die Linie nach unten ziehen, alles rutscht mit.
// Was nicht mehr passt, steht ausgegraut rechts mit „→ morgen“. Antippen holt es zurück. Gerechnet wird in planer.js (schiebePlan).
import { html, $, klemme, vibriere } from './hilfe.js';
import { hole } from './speicher.js';
import { tag, plusTage, alsZeit, kurzZeit, TAGE_LANG, datumVon } from './zeit.js';
import { punkt } from './farben.js';
import { aktionen, schluckeKlick } from './akt.js';
import { blatt } from './blatt.js';
import { plane, kontext, eintraegeAm } from './planer.js';
import { jetztStand } from './verteilen.js';
import { uebernimm } from './planwunsch.js';
import { proBild } from './geste.js';

const zeit = m => kurzZeit(alsZeit(m % 1440)), wielang = m => (m < 60 ? `${m} Min` : `${Math.floor(m / 60)} Std${m % 60 ? ` ${m % 60} Min` : ''}`);
const tagKurz = t => (t === plusTage(tag(), 1) ? 'morgen' : TAGE_LANG[datumVon(t).getDay()].slice(0, 2));

/** Morgens, solange noch nichts geschafft ist: Dann geht es um den ganzen Tag ab Aufstehen. */
function verschlafen(s) {
  const E = eintraegeAm(s.heute, s), auf = kontext(s).aufstehen(s.heute), d = s.jetzt - auf;
  return d >= 10 && d <= 360 && s.jetzt < 14 * 60 && !E.some(x => x.b?.erledigt || (/\bschul/i.test(x.titel) && x.a <= s.jetzt && x.e > s.jetzt)) && !s.tage.some(x => x.id === s.heute && x.schub);
}
/** Knopf für den Tagesplan, solange heute noch etwas kommt */
export function schiebKnopf() {
  const s = jetztStand(hole);
  if (!eintraegeAm(s.heute, s).some(x => x.e > s.jetzt && !x.b?.erledigt && !/schlaf|abendroutine/i.test(x.titel))) return '';
  return html`<button class="tschiebe" data-akt="tagSchieben"><i aria-hidden="true"></i>${verschlafen(s) ? 'Verschlafen' : 'Rest schieben'}</button>`;
}

aktionen.tagSchieben = () => {
  const s0 = jetztStand(hole), morgens = verschlafen(s0);
  let ganz = morgens, um = null, behalte = [], fort = [], zeiten = {}, r, P;
  const rechne = () => { r = plane(jetztStand(hole), [{ art: 'schieb', tag: tag(), ...(ganz && { verschlafen: true }), ...(um != null && { um }), behalte, morgen: fort, zeiten }]); P = r.schub; };
  rechne();
  const b = blatt({
    titel: morgens ? 'Verschlafen' : 'Rest schieben', art: 'gross', abbruch: true,
    inhalt: html`${morgens ? html`<div class="tsart" role="group"><button type="button" data-ganz="1" aria-pressed="true">Ganzer Tag ab jetzt</button><button type="button" data-ganz="" aria-pressed="false">Nur was noch kommt</button></div>` : ''}
      <p class="tstand" aria-live="polite"></p><div class="tschub"><div class="tsfeld"></div></div>
      <div class="knoepfe klebt"><button type="button" class="knopf blau" data-ja>Übernehmen</button><button type="button" class="knopf zweit" data-neu>Zurücksetzen</button></div>`,
  });
  const el = b.el, feld = $('.tsfeld', el), flaeche = b.flaeche, stuecke = new Map();
  const von = Math.floor(P.frueheste / 60) * 60, bis = Math.min(1440, Math.ceil(Math.max(P.schluss + 30, ...P.E.map(x => x.e)) / 60) * 60);
  // So groß, dass der Rest des Tages möglichst ganz zu sehen ist
  const platz = flaeche.clientHeight - feld.getBoundingClientRect().top + flaeche.getBoundingClientRect().top - $('.knoepfe', el).offsetHeight - 16, ppm = klemme(platz / (bis - von), .72, 1.9), y = m => (m - von) * ppm;
  feld.style.height = y(bis) + 'px';
  feld.innerHTML = String(html`${Array.from({ length: (bis - von) / 60 + 1 }, (_, i) => html`<i class="tsstd" style="top:${y(von + i * 60)}px"><span>${(von / 60 + i) % 24}:00</span></i>`)}
    <div class="tsgriff" role="slider" tabindex="0" aria-label="Wann es weitergeht" aria-valuemin="${P.frueheste}" aria-valuemax="${P.schluss}"><b><svg viewBox="0 0 12 18" aria-hidden="true"><path d="M6 1v16M2 5l4-4 4 4M2 13l4 4 4-4"/></svg><span></span></b></div>`);
  const griff = $('.tsgriff', feld);

  function zeichne() {
    const raus = P.weg.filter(x => x.e > von || P.beweglich.has(x.name) || ganz), rausNamen = new Set(raus.map(x => x.name)), H = 46, da = new Set();
    feld.classList.toggle('mitraus', raus.length > 0);
    const setze = (x, oben, hoch, klasse, text) => {
      da.add(x.name);
      let e = stuecke.get(x.name);
      if (!e) { e = Object.assign(document.createElement('button'), { type: 'button' }); e.dataset.name = x.name; e.innerHTML = String(html`<b>${x.titel}</b><small></small>`); e.style.setProperty('--f', punkt(x.b?.farbe || x.t?.farbe || (x.b?.art === 'lernen' ? 'tuerkis' : 'grau'))); stuecke.set(x.name, e); feld.append(e); }
      if (e !== hand?.el) e.style.transform = `translate3d(0,${Math.round(oben)}px,0)`;
      e.style.height = Math.max(11, Math.round(hoch) - 2) + 'px';
      e.className = `tstueck ${klasse} ${hoch < 20 ? 'winzig' : hoch < 40 ? 'flach' : hoch > 62 ? 'hoch2' : ''} ${e === hand?.el ? 'zieht' : ''}`;
      const t = $('small', e); if (t.textContent !== text) t.textContent = text;
      e.setAttribute('aria-label', `${x.titel}, ${text}`);
    };
    for (const x of P.liegt) if (x.e > P.frueheste && !rausNamen.has(x.name)) setze(x, y(Math.max(x.a, von)), y(x.e) - y(Math.max(x.a, von)), `${P.beweglich.has(x.name) ? 'geht' : 'fest'} ${x.name === P.erster?.name ? 'erster' : ''}`, raus.length && (x.e - x.a) * ppm < 40 ? zeit(x.a) : `${zeit(x.a)}–${zeit(x.e)}`);
    // Rechte Spalte: ungefähr da, wo der Block hingerutscht wäre, ohne Überlappen und ganz im Bild
    raus.sort((p, q) => p.a - q.a);
    let oben = 0;
    raus.forEach((x, i) => {
      const o = Math.max(oben, Math.min(y(Math.max(von, x.a + Math.max(0, P.schub))), y(bis) - H * (raus.length - i)));
      setze(x, o, H, P.beweglich.has(x.name) ? 'raus' : 'raus ohne', x.schon ? `${tagKurz(x.ziel)} sowieso` : x.ziel ? `→ ${tagKurz(x.ziel)} ${x.um ? kurzZeit(x.um) : ''}` : 'fällt aus');
      oben = o + H;
    });
    for (const [n, e] of stuecke) if (!da.has(n)) { e.remove(); stuecke.delete(n); }
    griff.style.transform = `translate3d(0,${Math.round(y(P.start))}px,0)`; $('b span', griff).textContent = zeit(P.start);
    griff.setAttribute('aria-valuenow', P.start); griff.setAttribute('aria-valuetext', zeit(P.start));
    const voll = behalte.some(k => rausNamen.has(k)), gruppe = f => raus.filter(f).map(x => x.titel).join(', '), auf = gruppe(x => x.ziel && !x.schon), schon = gruppe(x => x.schon), aus = gruppe(x => !x.ziel);
    $('.tstand', el).innerHTML = String(html`<b>Weiter ab ${zeit(P.start)}</b>${P.schub > 0 ? ` · ${wielang(P.schub)} später` : ''}<span class="eine">${voll ? 'Alles zusammen passt heute nicht mehr.' : auf ? html`Verschoben: <em>${auf}</em>` : schon ? html`Morgen sowieso: <em>${schon}</em>` : aus ? `Fällt aus: ${aus}` : 'Alles passt noch in den Tag.'}</span>${P.beweglich.size ? html`<span class="eine">Linie ziehen · Block antippen: heute oder morgen</span>` : ''}`);
    $('[data-ja]', el).disabled = r.leer;
  }

  // ── Ziehen: die Linie, der erste Block oder ein ausgegrauter Block ──
  let hand = null;
  const neu = () => { feld.classList.add('bereit'); rechne(); zeichne(); };
  const bild = proBild(() => {
    const h = hand;
    if (!h?.an) return;
    const dy = h.y - h.y0 + flaeche.scrollTop - h.roll;
    if (h.el) { h.oben = klemme(h.o0 + dy, 0, y(bis) - h.el.offsetHeight); h.el.style.transform = `translate3d(0,${h.oben}px,0)`; return; }
    const m = klemme(Math.round((h.m0 + dy / ppm) / 5) * 5, P.frueheste, Math.max(P.frueheste, P.schluss));
    if (m === um) return;
    um = m; vibriere(4); neu();
  });
  feld.addEventListener('pointerdown', e => {
    if (hand || !e.isPrimary || e.button) return;
    const g = e.target.closest('.tsgriff,.tstueck.erster:not(.raus)'), a = e.target.closest('.tstueck.raus:not(.ohne)');
    if (!g && !a) return;
    e.stopPropagation();                       // sonst zieht der Finger das ganze Fenster
    hand = { pid: e.pointerId, y0: e.clientY, y: e.clientY, roll: flaeche.scrollTop, m0: P.start, ...(a && !g && { zieh: a }) };
    if (g?.matches('.tsgriff')) { hand.an = true; griff.classList.add('zieht'); }
    try { feld.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ }
  });
  feld.addEventListener('pointermove', e => {
    if (!hand || e.pointerId !== hand.pid) return;
    hand.y = e.clientY;
    if (!hand.an && Math.abs(hand.y - hand.y0) > 7) {
      hand.an = true;
      if (hand.zieh) { hand.el = hand.zieh; hand.o0 = new DOMMatrix(getComputedStyle(hand.el).transform).m42; hand.el.classList.add('zieht'); } else griff.classList.add('zieht');
    }
    if (hand.an) bild.soll();
  });
  const los = (e, abbruch) => {
    if (!hand || e.pointerId !== hand.pid) return;
    const h = hand;
    hand = null; bild.aus(); griff.classList.remove('zieht');
    if (!h.an) { if (!abbruch) tippe(document.elementFromPoint(e.clientX, e.clientY)?.closest('.tstueck')); schluckeKlick(); return; }
    schluckeKlick();
    if (h.el) {
      const n = h.el.dataset.name;
      if (!abbruch && h.oben != null) { zeiten = { ...zeiten, [n]: Math.round((von + h.oben / ppm) / 5) * 5 }; fort = fort.filter(x => x !== n); behalte = [...behalte.filter(x => x !== n), n]; }
    } else if (!abbruch) { const m = klemme(Math.round((h.m0 + (e.clientY - h.y0 + flaeche.scrollTop - h.roll) / ppm) / 5) * 5, P.frueheste, Math.max(P.frueheste, P.schluss)); um = m; }
    neu();
  };
  feld.addEventListener('pointerup', e => los(e, false));
  feld.addEventListener('pointercancel', e => los(e, true));
  griff.addEventListener('keydown', e => {
    const d = { ArrowDown: 15, ArrowUp: -15 }[e.key];
    if (d) { e.preventDefault(); um = klemme(P.start + d, P.frueheste, Math.max(P.frueheste, P.schluss)); neu(); }
  });
  /** Ausgegraut → doch heute. Beweglich → lieber morgen. */
  function tippe(k) {
    const n = k?.dataset.name;
    if (!n || !P.beweglich.has(n)) return;
    const raus = k.classList.contains('raus');
    vibriere(8);
    behalte = behalte.filter(x => x !== n); fort = fort.filter(x => x !== n);
    const { [n]: _, ...rest } = zeiten; zeiten = rest;
    if (raus) behalte.push(n); else fort.push(n);
    neu();
  }
  el.addEventListener('click', e => {
    const k = e.target.closest('button');
    if (!k) return;
    if (k.matches('.tstueck')) tippe(k);
    else if ('ja' in k.dataset) { rechne(); const fertig = r; b.zu(); if (!fertig.leer) uebernimm(fertig); }
    else if ('neu' in k.dataset || 'ganz' in k.dataset) {
      if ('ganz' in k.dataset) { ganz = !!k.dataset.ganz; for (const x of el.querySelectorAll('[data-ganz]')) x.setAttribute('aria-pressed', String(!!x.dataset.ganz === ganz)); }
      um = null; behalte = []; fort = []; zeiten = {}; neu();
    }
  });
  zeichne();
};
