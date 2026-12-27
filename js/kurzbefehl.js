// Nimmt die Werte vom iPhone-Kurzbefehl an, verschlüsselt sie auf dem iPhone und legt sie in die Zentrale.
// Kein Modul und alles ohne Warten (synchron): Die Aktion in Kurzbefehle liest die Seite, sobald sie geladen ist.
// Schlüssel und Werte stehen hinter dem # der Adresse. Diesen Teil schickt kein Browser an den Server.
(() => {
  'use strict';
  const TAGE_BEHALTEN = 60, DATEI = 'gesundheit';

  // ── AES-256-GCM, dasselbe Format wie Web Crypto (js/tresor.js) ──
  const S = new Uint8Array(256);
  for (let p = 1, q = 1, i = 0; i < 255; i++) {
    p = (p ^ (p << 1) ^ (p & 128 ? 0x11B : 0)) & 255;
    q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9;
    const r = n => ((q << n) | (q >> (8 - n))) & 255;
    S[p] = q ^ r(1) ^ r(2) ^ r(3) ^ r(4) ^ 0x63;
  }
  S[0] = 0x63;
  const mal2 = b => ((b << 1) ^ (b & 128 ? 0x1B : 0)) & 255;

  function rundenschluessel(k) {
    const w = new Uint8Array(240); w.set(k);
    for (let i = 32, rc = 1; i < 240; i += 4) {
      let t = [w[i - 4], w[i - 3], w[i - 2], w[i - 1]];
      if (i % 32 === 0) { t = [S[t[1]] ^ rc, S[t[2]], S[t[3]], S[t[0]]]; rc = mal2(rc); }
      else if (i % 32 === 16) t = t.map(x => S[x]);
      for (let j = 0; j < 4; j++) w[i + j] = w[i - 32 + j] ^ t[j];
    }
    return w;
  }
  function block(w, ein) {
    let s = ein.map((b, i) => b ^ w[i]);
    for (let r = 1; r <= 14; r++) {
      const n = new Uint8Array(16);
      for (let i = 0; i < 16; i++) n[i] = S[s[(i + 4 * (i % 4)) % 16]];
      if (r < 14) for (let c = 0; c < 16; c += 4) {
        const [a, b, d, e] = [n[c], n[c + 1], n[c + 2], n[c + 3]], x = a ^ b ^ d ^ e;
        n[c] = a ^ x ^ mal2(a ^ b); n[c + 1] = b ^ x ^ mal2(b ^ d); n[c + 2] = d ^ x ^ mal2(d ^ e); n[c + 3] = e ^ x ^ mal2(e ^ a);
      }
      for (let i = 0; i < 16; i++) n[i] ^= w[16 * r + i];
      s = n;
    }
    return s;
  }
  function ghash(h, teile) {
    const H = new DataView(h.buffer, h.byteOffset, 16), h4 = [0, 4, 8, 12].map(i => H.getUint32(i));
    let y = [0, 0, 0, 0];
    for (const t of teile) for (let i = 0; i < t.length; i += 16) {
      for (let j = 0; j < 16 && i + j < t.length; j++) y[j >> 2] ^= t[i + j] << (24 - 8 * (j % 4));
      const z = [0, 0, 0, 0], v = [...h4];
      for (let b = 0; b < 128; b++) {
        if ((y[b >> 5] >>> (31 - (b & 31))) & 1) for (let j = 0; j < 4; j++) z[j] ^= v[j];
        const letztes = v[3] & 1;
        for (let j = 3; j > 0; j--) v[j] = (v[j] >>> 1) | (v[j - 1] << 31);
        v[0] = (v[0] >>> 1) ^ (letztes ? 0xE1000000 : 0);
      }
      y = z;
    }
    const aus = new Uint8Array(16), d = new DataView(aus.buffer);
    y.forEach((x, i) => d.setUint32(4 * i, x >>> 0));
    return aus;
  }
  function gcm(schluessel, iv, daten, zusatz, richtung) {
    const w = rundenschluessel(schluessel), h = block(w, new Uint8Array(16)), z = new Uint8Array(16), zd = new DataView(z.buffer);
    z.set(iv); zd.setUint32(12, 1);
    const anfang = block(w, z), aus = new Uint8Array(daten.length);
    for (let i = 0; i < daten.length; i += 16) {
      zd.setUint32(12, 2 + i / 16);
      const k = block(w, z);
      for (let j = 0; j < 16 && i + j < daten.length; j++) aus[i + j] = daten[i + j] ^ k[j];
    }
    const laenge = new Uint8Array(16), l = new DataView(laenge.buffer);
    l.setUint32(4, zusatz.length * 8); l.setUint32(12, daten.length * 8);
    const siegel = ghash(h, [zusatz, richtung === 'zu' ? aus : daten, laenge]).map((b, i) => b ^ anfang[i]);
    return { aus, siegel };
  }

  const bytes = s => new TextEncoder().encode(s), text = b => new TextDecoder().decode(b);
  const zu64 = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
  const von64 = s => Uint8Array.from(atob(s.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/')), z => z.charCodeAt(0));

  function verschluessle(name, schluessel, objekt) {
    const iv = crypto.getRandomValues(new Uint8Array(12)), { aus, siegel } = gcm(von64(schluessel), iv, bytes(JSON.stringify(objekt)), bytes(name), 'zu');
    const alles = new Uint8Array(aus.length + 16); alles.set(aus); alles.set(siegel, aus.length);
    return { hinweis: 'Verschlüsselt. Nur das Dashboard kann das lesen.', verschluesselt: 1, iv: zu64(iv), daten: zu64(alles) };
  }
  function entschluessle(name, schluessel, huelle) {
    const alles = von64(huelle.daten), daten = alles.slice(0, -16), { aus, siegel } = gcm(von64(schluessel), von64(huelle.iv), daten, bytes(name), 'auf');
    let falsch = 0;
    for (let i = 0; i < 16; i++) falsch |= siegel[i] ^ alles[alles.length - 16 + i];
    if (falsch) throw new Error('passwort');
    return JSON.parse(text(aus));
  }

  // ── Zahlen, Zeiten, Daten so lesen, wie iOS sie schreibt ──
  /** „8.432“, „1.012,5 kcal“, „512.34“ → Zahl */
  function zahl(s) {
    if (typeof s === 'number') return Number.isFinite(s) ? s : null;
    let t = /-?\d[\d.,'’\u00a0\u202f ]*/.exec(String(s ?? ''))?.[0].replace(/['’\u00a0\u202f ]/g, '').replace(/[.,]+$/, '');
    if (!t) return null;
    if (t.includes(',') && t.includes('.')) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    else t = t.replace(',', '.');
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }
  const zeilen = s => String(s ?? '').split(/\r?\n/).map(z => z.trim()).filter(Boolean);
  const summe = s => { const l = zeilen(s).map(zahl).filter(n => n != null); return l.length ? l.reduce((a, b) => a + b) : null; };
  const mittel = s => { const l = zeilen(s).map(zahl).filter(n => n != null); return l.length ? l.reduce((a, b) => a + b) / l.length : null; };
  const zz = n => String(n).padStart(2, '0');
  const tag = d => `${d.getFullYear()}-${zz(d.getMonth() + 1)}-${zz(d.getDate())}`;
  const MONATE = ['jan', 'feb', 'mär|mar|mrz', 'apr', 'mai|may', 'jun', 'jul', 'aug', 'sep', 'okt|oct', 'nov', 'dez|dec'];

  /** „26. Dez. 2026 um 23:14“, „26.12.26, 23:14“, „2026-12-26T23:14:00+01:00“ → Date */
  function zeitpunkt(s) {
    const t = String(s).trim();
    if (/^\d{4}-\d\d-\d\dT/.test(t)) { const d = new Date(t.replace(/([+-]\d\d)(\d\d)$/, '$1:$2')); return Number.isNaN(+d) ? null : d; }
    const u = /(\d{1,2}):(\d\d)(?::\d\d)?\s*([ap]m)?/i.exec(t);
    if (!u) return null;
    let h = +u[1]; if (u[3]) h = h % 12 + (/p/i.test(u[3]) ? 12 : 0);
    const rest = t.replace(u[0], ' ');
    let m = /(\d{4})-(\d\d)-(\d\d)/.exec(rest), j, mo, d;
    if (m) [j, mo, d] = [+m[1], +m[2], +m[3]];
    else if ((m = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{2,4})/.exec(rest))) [d, mo, j] = [+m[1], +m[2], +m[3]];
    else if ((m = /(\d{1,2})\.?\s+([a-zäöü]{3,})\.?,?\s+(\d{4})/i.exec(rest))) [d, mo, j] = [+m[1], monat(m[2]), +m[3]];
    else if ((m = /([a-zäöü]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/i.exec(rest))) [d, mo, j] = [+m[2], monat(m[1]), +m[3]];
    if (!mo) return null;
    return new Date(j < 100 ? 2000 + j : j, mo - 1, d, h, +u[2]);
  }
  const monat = s => MONATE.findIndex(m => new RegExp('^(' + m + ')', 'i').test(s)) + 1;

  /** Schlaf aus einzelnen Abschnitten. Doppelte (Uhr und iPhone) zählen nur einmal. */
  function schlafAus(werte, von, bis, jetzt) {
    const w = zeilen(werte), a = zeilen(von).map(zeitpunkt), b = zeilen(bis).map(zeitpunkt), abends = new Date(jetzt);
    abends.setDate(abends.getDate() - 1); abends.setHours(18, 0, 0, 0);
    const alle = a.map((x, i) => ({ a: x, b: b[i], w: w[i] ?? '' })).filter(x => x.a && x.b && x.b > x.a && x.a >= abends && x.b <= jetzt);
    const dauer = l => {
      let min = 0, ende = 0;
      for (const x of [...l].sort((p, q) => p.a - q.a)) { const s = Math.max(+x.a, ende); if (+x.b > s) { min += (+x.b - s) / 6e4; ende = +x.b; } }
      return Math.round(min);
    };
    const bett = /bett|bed/i, wach = /wach|awake/i, schlaf = alle.filter(x => !bett.test(x.w) && !wach.test(x.w));
    const teil = re => dauer(alle.filter(x => re.test(x.w))) || null;
    return dauer(schlaf.length ? schlaf : alle.filter(x => bett.test(x.w))) ? { schlafMin: dauer(schlaf.length ? schlaf : alle.filter(x => bett.test(x.w))), tief: teil(/tief|deep/i), rem: teil(/rem/i) } : {};
  }

  // ── Athlytic-Export: Aufbau ist nicht dokumentiert, deshalb nach Feldnamen suchen ──
  const alsMinuten = (n, pfad) => /sec/.test(pfad) || n > 1440 ? n / 60 : /hour|hrs?\b|stund/.test(pfad) || n <= 24 ? n * 60 : n;
  function dauerWert(v, pfad) {
    const m = typeof v === 'string' && (/(\d+)\s*(?:h|std)\w*\.?\s*(?:(\d+)\s*m)?/i.exec(v) ?? /^(\d{1,2}):(\d\d)(?::\d\d)?$/.exec(v.trim()));
    if (m) return +m[1] * 60 + (+m[2] || 0);
    const n = zahl(v);
    return n == null ? null : alsMinuten(n, pfad);
  }
  const DATUM = /^\d{4}-\d\d-\d\d/;
  /** Tag eines Objekts. Steht der Tag schon fest, zählt nur ein eigenes „date“, nicht Beginn oder Ende (Schlaf beginnt am Abend davor). */
  const datumIn = (o, fest) => {
    const da = Object.entries(o).filter(([k, v]) => /date|day|datum|tag$/i.test(k) && !/export|generat|creat|updat|modif|sync/i.test(k.replace(/date$/i, '')) && typeof v === 'string' && DATUM.test(v));
    const v = (da.find(([k]) => /^(calendar|local)?_?(date|day|datum|tag)$/i.test(k)) ?? (fest ? null : da.find(([k]) => /end/i.test(k)) ?? da[0]))?.[1];
    return !v ? null : /T.*(Z|[+-]\d\d:?\d\d)$/.test(v) ? tag(new Date(v)) : v.slice(0, 10);
  };
  /** Feldname ohne Datum, Nummern und Kennungen. So steht nie ein Wert im Namen. */
  const sauber = pfad => pfad.split('.').filter(s => s && !DATUM.test(s) && !/^[\d\s%.,:/-]+$/.test(s) && !/^[0-9a-f]{8}-[0-9a-f-]{20,}$/i.test(s)).join('.');
  function athlytic(roh, heute) {
    const tage = {}, pfade = new Set(), T = d => tage[d] ??= {}, funde = {};
    /** Merkt einen Fund. Je kleiner der Rang, desto besser passt das Feld. wert null = Feld da, aber noch nichts berechnet. */
    const fund = (was, wo, rang, wert) => { (funde[was] ??= []).push({ ...wo, rang, wert }); };
    const merke = pfad => { const s = sauber(pfad); if (s) pfade.add(s); };
    const prozent = n => (n == null || n < 0 || n > 100 ? null : Math.round(n > 0 && n < 1 ? n * 100 : n));
    const training = (o, d, pfad) => {
      for (const k of Object.keys(o)) merke(pfad + '.' + k);
      const flach = Object.entries(o), nimm = re => flach.find(([k, v]) => re.test(k) && (typeof v === 'string' || typeof v === 'number'))?.[1];
      const start = nimm(/start|begin|date|time/i), art = nimm(/type|name|activity|sport|art/i), min = flach.map(([k, v]) => /duration|dauer|minutes/i.test(k) && dauerWert(v && typeof v === 'object' ? v.value : v, k.toLowerCase())).find(Boolean);
      const wann = typeof start === 'string' && DATUM.test(start) ? new Date(start) : null, t = wann ? (start.length > 10 ? tag(wann) : start.slice(0, 10)) : d;
      if (!art) return;
      const l = T(t).trainings ??= [], x = { art: String(art), min: min ? Math.round(min) : null, start: wann && start.length > 10 ? `${zz(wann.getHours())}:${zz(wann.getMinutes())}` : null, last: zahl(nimm(/effort|exertion|anstreng/i)) };
      if (!l.some(y => y.art === x.art && y.start === x.start && y.min === x.min)) l.push(x);
    };
    const NAME = { belastung: /exertion|belastung|anstrengung/, erholung: /recovery|erholung/, schlaf: /sleep|schlaf/ };
    const KRAM = /count|anzahl|minute|hour|second|duration|dauer|time|zeit|kcal|calor|energy|step|max|peak|highest|lowest|best|week|month|status|label|unit|text|note|descr|version|colou?r|^(min|low|lower|high|upper)$/;
    const blatt = (roh, v, d, fest, einheit = '') => {
      merke(roh);
      const pfad = sauber(roh), p = pfad.toLowerCase(), teile = p.split('.'), k = teile.at(-1), leer = v == null || v === '' || (typeof v === 'string' && !/\d/.test(v));
      if (!p || typeof v === 'boolean') return;
      const n = zahl(v), wo = { d, fest, pfad }, ziel = /target|range|goal|optimal|ziel|need|recommend/.test(p);
      const rechnung = /baseline|average|avg|mean|trend|previous|yesterday|delta|change|zone|acute|chronic|rolling|typical|weekly|monthly/.test(p);
      // Energie vom ganzen Tag. Gegessenes, Grundumsatz allein, einzelne Trainings und Stundenwerte zählen nicht.
      if (/energ|calor|kalor|kcal|kilojoule|kj([^a-z]|$)/.test(p)) {
        if (ziel || rechnung || /consum|intake|diet|eaten|food|nutri|meal|macro|protein|carb|fat|net|balance|deficit|surplus|resting|basal|bmr|ruhe|grundumsatz|workout|training|activities|sport|hourly|per_?hour|sample|interval|score|level|percent|status|battery|index|sleep|schlaf|load|heart|zone/.test(p) || /unit|einheit|date|count|time|label|text/.test(k) || leer) return;
        const t = typeof v === 'string' && /^\D*\d{1,3}(,\d{3})+(?!\d)/.test(v) ? zahl(v.replace(/,/g, '')) : n;      // „2,345 kcal“ ist englisch
        const kcal = t / (/kilojoule|kj([^a-z]|$)/.test(p) || /^kj|kilojoule/i.test(einheit) || (typeof v === 'string' && /kj/i.test(v)) ? 4.184 : 1);
        if (kcal > 0 && kcal < 15000) fund(/active|aktiv(?!it)|move/.test(p) ? 'energieAktiv' : 'energieGesamt', wo, /total|gesamt|tdee/.test(p) ? 0 : 1, Math.round(kcal));
        return;
      }
      if (/hrv|variab/.test(p)) { if (!rechnung && n != null && !/score|percent/.test(k)) fund('hrv', wo, 0, Math.round(n)); return; }
      if (/rhr|resting|ruhepuls/.test(p)) { if (!rechnung && n != null && !/score|percent/.test(k)) fund('ruhepuls', wo, 0, Math.round(n)); return; }
      if (/load|heart|zone|debt/.test(p)) return;
      // Der hinterste Name entscheidet: „recovery.sleepScore“ ist Schlaf, zählt aber weniger als „sleep.score“
      let i = teile.length - 1, was;
      while (i >= 0 && !(was = Object.keys(NAME).find(w => NAME[w].test(teile[i])))) i--;
      if (!was) return;
      const fremd = teile.slice(0, i).some(s => Object.keys(NAME).some(w => w !== was && NAME[w].test(s))) ? 5 : 0, ab = teile.slice(i).join('.');
      if (was === 'belastung') {
        if (ziel) {
          if (n == null) return;
          const z = T(d).ziel ??= [null, null];
          if (/min|low|from|start|unter/.test(k)) z[0] ??= n; else if (/max|high|upper|to$|end|ober/.test(k)) z[1] ??= n;
          else if (typeof v === 'string') { const m = /(\d+(?:[.,]\d+)?)\s*(?:-|–|bis|to)\s*(\d+(?:[.,]\d+)?)/.exec(v); if (m) T(d).ziel = [zahl(m[1]), zahl(m[2])]; }
        } else if (!rechnung && !KRAM.test(k) && (leer || (n >= 0 && n <= 10))) fund('belastung', wo, fremd + (/^(exertion|belastung|anstrengung)?[ _]*(score|value|wert|level)?$/.test(k) ? 0 : /total|day|daily|overall|current/.test(k) ? 1 : 2), leer ? null : n);
        return;
      }
      if (was === 'erholung') {
        if (ziel || rechnung || KRAM.test(k) || !/recovery|score|value|percent|prozent|erholung|wert|rating/.test(k)) return;
        const w = prozent(n);
        if (leer || w != null) fund('erholung', wo, fremd + (/^(recovery|erholung)?[ _]*(score|value|wert|percent(age)?|prozent|rating)?$/.test(k) ? 0 : 1), leer ? null : w);
        return;
      }
      // Schlaf: zuerst Athlytics eigener Wert, die Dauer steht extra
      const mitProzent = typeof v === 'string' && /(\d+(?:[.,]\d+)?)\s*%/.exec(v), alsProzent = mitProzent || /%|percent|prozent/i.test(einheit), rem = /(^|[^a-z])rem([^a-z]|$)|rem(sleep|min|sec|dur|hour|score|perc|stage|schlaf)|sleeprem/.test(ab);
      const phase = rem || /deep|tief|(^|[^s])core|light|kern|leicht|awake|wach|bed|bett|latency|effic|consist|regular|start|end|wake|onset|restor/.test(ab), dauer = /duration|dauer|hour|stund|minute|second|asleep/.test(ab);
      if (rechnung) return;
      const w = prozent(mitProzent ? zahl(mitProzent[1]) : n);
      if (ziel) { if (w != null && !phase && /percent.*of|achiev|fulfil|reached|progress/.test(ab)) fund('schlaf', wo, fremd + 4, w); return; }
      if (!phase && !dauer) {
        const rang = /score|punkt|rating|index|schlafwert/.test(ab) ? (/quality|qualit/.test(ab) ? .2 : /performance|leistung/.test(ab) ? .1 : 0) : /performance|leistung/.test(ab) ? 1 : alsProzent || /percent|prozent/.test(ab) ? 2 : /quality|qualit/.test(ab) ? 3
          : /^(sleep|schlaf|value|wert)$/.test(k) && typeof v === 'number' && !einheit && n > 24 && n <= 100 ? 3.5 : null;
        if (rang != null) { if (leer || w != null) fund('schlaf', wo, fremd + rang, leer ? null : w); if (!mitProzent) return; }
      }
      if (leer) return;
      const min = dauerWert(typeof v === 'number' && einheit ? `${v}` : v, p + ' ' + einheit.toLowerCase());
      if (!phase) { if ((dauer || /total|time|value|sleep|schlaf/.test(k)) && min >= 60 && min <= 1000 && (!mitProzent || /\d\s*(h|std)/i.test(v))) fund('schlafMin', wo, fremd + (dauer ? 0 : 1), Math.round(min)); return; }
      if (/score|percent|prozent/.test(ab) || alsProzent) return;
      if (/deep|tief/.test(ab)) fund('tief', wo, fremd, Math.round(min) || null); else if (rem) fund('rem', wo, fremd, Math.round(min) || null);
    };
    const geh = (o, pfad, d, fest) => {
      if (Array.isArray(o)) {
        if (/workout|activities|training(s|sessions)?$/i.test(pfad)) return o.forEach(x => x && typeof x === 'object' && training(x, d, pfad));
        if (/(target|range)/i.test(pfad) && /exertion/i.test(pfad) && o.length === 2 && o.every(x => typeof x === 'number')) { merke(pfad); T(d).ziel = o; return; }
        return o.forEach(x => geh(x, pfad, d, fest));
      }
      if (!o || typeof o !== 'object') return;
      const eigen = datumIn(o, fest), einheit = Object.entries(o).find(([k, v]) => /^(unit|einheit)/i.test(k) && typeof v === 'string')?.[1];
      if (eigen) { d = eigen; fest = true; }
      for (const [k, v] of Object.entries(o)) {
        const p = pfad ? pfad + '.' + k : k, t = DATUM.test(k);
        if (v && typeof v === 'object') geh(v, p, t ? k.slice(0, 10) : d, fest || t);
        else if (DATUM.test(String(v))) merke(p); else blatt(p, v, t ? k.slice(0, 10) : d, fest || t, /^(value|wert|amount|quantity)$/i.test(k) ? einheit : '');
      }
    };
    const s = String(roh).trim(), a = s.search(/[[{]/);
    let j = null;
    if (a >= 0) try { j = JSON.parse(s.slice(a, Math.max(s.lastIndexOf('}'), s.lastIndexOf(']')) + 1)); } catch { /* kein JSON */ }
    if (j) geh(j, '', heute, false);
    else {                                        // Textfassung: Zeilen „Recovery: 72 %“ unter einem Datum
      let d = heute, fest = false, bereich = '';
      for (const z of s.split(/\r?\n/)) {
        const dt = /\d{4}-\d\d-\d\d/.exec(z), m = /^[\s\-*•#|]*([^:=|]{2,40}?)\s*[:=|]\s*(.+)$/.exec(z);
        if (dt && !/export/i.test(z)) { d = dt[0]; fest = true; }
        if (m) blatt((/recovery|exertion|sleep|erholung|belastung|schlaf|hrv|rhr/i.test(m[1]) ? '' : bereich + '.') + m[1].replace(/\./g, ' '), m[2].trim(), d, fest); else if (z.trim() && !/\d/.test(z)) bereich = z.trim().replace(/\./g, ' ').slice(0, 40);
      }
    }
    // Je Wert und Tag das beste Feld. Felder ohne Datum können von gestern sein: Sie zählen nur, wenn es keine mit Datum gibt.
    const genutzt = {};
    for (const [was, alle] of Object.entries(funde)) {
      const l = alle.some(x => x.fest) ? alle.filter(x => x.fest) : alle, mit = l.filter(x => x.wert != null), beste = {};
      for (const x of mit) if (!beste[x.d] || x.rang < beste[x.d].rang) beste[x.d] = x;
      for (const x of Object.values(beste)) T(x.d)[was] = x.wert;
      genutzt[was] = (beste[heute] ?? beste[Object.keys(beste).sort().at(-1)] ?? [...l].sort((x, y) => x.rang - y.rang)[0])?.pfad;
    }
    for (const [d, x] of Object.entries(tage)) { if (x.ziel && x.ziel.some(n => n == null)) delete x.ziel; if (!Object.keys(x).length || !DATUM.test(d)) delete tage[d]; }
    return { tage, felder: [...pfade], genutzt, json: !!j };
  }

  /** Text aus dem Kurzbefehl → Werte je Tag */
  function lies(t, jetzt = new Date()) {
    const teile = {}, heute = tag(jetzt), re = /^[ \t]*(Athlytic|Schritte|Energie|Schlaf|Von|Bis|Trainingsminuten|HRV|Ruhepuls)[ \t]*:/gim;
    let m, davor = null;
    while ((m = re.exec(t))) {
      if (davor) teile[davor.n] = t.slice(davor.i, m.index);
      davor = { n: m[1].toLowerCase(), i: re.lastIndex };
      if (davor.n === 'athlytic') break;            // alles dahinter gehört zum Export
    }
    if (davor) teile[davor.n] = t.slice(davor.i);
    const x = teile.athlytic?.trim() ? athlytic(teile.athlytic, heute) : { tage: {}, felder: [] }, h = {}, rund = n => (n == null ? null : Math.round(n));
    h.schritte = rund(summe(teile.schritte));
    let kcal = summe(teile.energie);
    if (kcal != null && /kJ/.test(teile.energie)) kcal /= 4.184;
    if (kcal > 1e4) kcal /= 1000;                   // „512.345“ war dann ein Punkt als Komma
    h.energie = rund(kcal);
    h.trainingsMin = rund(summe(teile.trainingsminuten));
    h.hrv = rund(mittel(teile.hrv)); h.ruhepuls = rund(mittel(teile.ruhepuls));
    Object.assign(h, schlafAus(teile.schlaf, teile.von, teile.bis, jetzt));
    const da = Object.fromEntries(Object.entries(h).filter(([, v]) => v != null));
    const tage = { ...x.tage };
    if (Object.keys(da).length) tage[heute] = { ...da, ...tage[heute] };
    return { tage, heute, athlytic: teile.athlytic?.trim() ? { json: x.json, erkannt: Object.keys(x.tage).length, felder: x.felder, genutzt: x.genutzt } : null };
  }

  /** Neue Werte einsortieren. Was diesmal fehlt, bleibt stehen. Vom Export kommen nur Feldnamen dazu, für die Ansicht „Erkannte Felder“. */
  function fuege(alt, neu, jetzt = new Date(), a = null) {
    const tage = { ...(alt?.tage ?? {}) };
    // Neuer Wert aus Apple Health, aber keiner aus Athlytic: Der von vorhin aus Athlytic ist dann veraltet
    const ohneAlte = (alt, x) => { if (!alt || x.energie == null || x.energieGesamt != null || x.energieAktiv != null) return alt; const { energieGesamt, energieAktiv, ...rest } = alt; return rest; };
    for (const [d, x] of Object.entries(neu)) tage[d] = { ...ohneAlte(tage[d], x), ...x, stand: jetzt.toISOString() };
    const felder = a?.felder?.length ? { stand: jetzt.toISOString(), namen: a.felder.slice(0, 300), genutzt: a.genutzt } : alt?.felder;
    return { tage: Object.fromEntries(Object.entries(tage).sort(([a], [b]) => a.localeCompare(b)).slice(-TAGE_BEHALTEN)), ...(felder && { felder }) };
  }

  function bericht({ tage, heute, athlytic: a }) {
    const x = tage[heute] ?? {}, l = [];
    const schlaf = [x.schlaf != null && `${x.schlaf} %`, x.schlafMin && `${Math.floor(x.schlafMin / 60)} h ${x.schlafMin % 60} min`].filter(Boolean);
    if (schlaf.length) l.push(`Schlaf: ${schlaf.join(', ')}`);
    if (x.erholung != null || a?.genutzt?.erholung) l.push(`Erholung: ${x.erholung ? x.erholung + ' %' : 'noch nicht berechnet'}`);
    if (x.belastung != null) l.push(`Belastung: ${String(x.belastung).replace('.', ',')}`);
    if (x.schritte != null) l.push(`Schritte: ${x.schritte}`);
    const kcal = [x.energieGesamt != null && `${x.energieGesamt} kcal${x.energieAktiv != null ? ' gesamt' : ''}`, x.energieAktiv != null && `${x.energieAktiv} kcal aktiv`].filter(Boolean);
    if (kcal.length) l.push(`Energie (Athlytic): ${kcal.join(', ')}`); else if (x.energie != null) l.push(`Aktive Energie (Apple Health): ${x.energie} kcal`);
    if (x.trainingsMin != null) l.push(`Trainingsminuten: ${x.trainingsMin}`);
    if (a && !a.erkannt && !a.felder.length) l.push('Athlytic: kein Text angekommen. Füg nach der Athlytic-Aktion die Aktion „Text aus Eingabe abrufen“ ein.');
    else if (a) l.push(a.erkannt ? `Athlytic: ${a.erkannt} ${a.erkannt === 1 ? 'Tag' : 'Tage'} erkannt` : `Athlytic: nichts erkannt. Felder: ${a.felder.slice(0, 40).join(', ')}`);
    return l.join('\n');
  }

  // ── In die Zentrale legen ──
  function frage(methode, pfad, token, daten) {
    const r = new XMLHttpRequest();
    r.open(methode, 'https://api.github.com' + pfad, false);
    r.setRequestHeader('Accept', 'application/vnd.github+json');
    r.setRequestHeader('Authorization', 'Bearer ' + token);
    if (daten) r.setRequestHeader('Content-Type', 'application/json');
    r.send(daten ? JSON.stringify(daten) : null);
    let j = null; try { j = JSON.parse(r.responseText); } catch { /* leer */ }
    return { status: r.status, j };
  }
  function lege(z, neu, a) {
    const pfad = `/repos/${z.r}/contents/dashboard-daten/${DATEI}.json`;
    for (let i = 0; i < 4; i++) {
      const a = frage('GET', `${pfad}?ref=${encodeURIComponent(z.z)}&t=${Date.now()}`, z.t);
      if (a.status !== 200 && a.status !== 404) throw new Error('github' + a.status);
      const alt = a.status === 200 ? entschluessle(DATEI, z.s, JSON.parse(text(von64(a.j.content)))) : null;
      const inhalt = JSON.stringify(verschluessle(DATEI, z.s, fuege(alt, neu, new Date(), a)), null, 2) + '\n';
      const p = frage('PUT', pfad, z.t, { message: 'Gesundheit (verschlüsselt)', content: zu64(bytes(inhalt)), branch: z.z, ...(a.status === 200 && { sha: a.j.sha }) });
      if (p.status === 200 || p.status === 201) return;
      if (p.status !== 409 && p.status !== 422) throw new Error('github' + p.status);
    }
    throw new Error('github409');
  }
  const FEHLER = {
    passwort: 'Das Gesundheits-Passwort passt nicht. Kopiere im Dashboard die Adresse neu und setz sie im Kurzbefehl ein.',
    adresse: 'Die Adresse ist nicht vollständig. Kopiere sie im Dashboard neu und setz sie im Kurzbefehl ein.',
    leer: 'Keine Werte bekommen. War das iPhone gesperrt? Sonst prüfe, ob Kurzbefehle Health lesen darf.',
    github401: 'Der GitHub-Schlüssel ist abgelaufen. Trag im Dashboard einen neuen ein und kopiere die Adresse neu.',
    github403: 'Der GitHub-Schlüssel darf hier nicht schreiben.',
    github404: 'Die Zentrale ist mit diesem Schlüssel nicht erreichbar.',
    github409: 'Gerade schreibt ein anderes Gerät. Versuch es gleich noch einmal.',
  };
  function los(hash, jetzt = new Date()) {
    try {
      const i = hash.indexOf('~'), code = hash.slice(1, i < 0 ? undefined : i);
      let z;
      try { z = JSON.parse(text(von64(code))); } catch { throw new Error('adresse'); }
      if (!z?.t || !z.s || !/^[\w.-]+\/[\w.-]+$/.test(z.r ?? '') || !z.z) throw new Error('adresse');
      let t = i < 0 ? '' : hash.slice(i + 1);
      try { t = decodeURIComponent(t); } catch { /* war nicht codiert */ }
      const neu = lies(t, jetzt);
      if (!Object.keys(neu.tage).length) { const b = bericht(neu); return `✗ ${FEHLER.leer}${b ? '\n' + b : ''}`; }
      lege(z, neu.tage, neu.athlytic);
      return `✓ Verschlüsselt angekommen\n${bericht(neu)}`;
    } catch (e) { return '✗ ' + (FEHLER[e.message] ?? 'Keine Verbindung zu GitHub. Beim nächsten Mal klappt es wieder.'); }
  }

  globalThis.Kurzbefehl = { verschluessle, entschluessle, lies, fuege, zahl, zeitpunkt, bericht, zu64, bytes };
  const aus = globalThis.document?.getElementById('aus');
  if (aus) {
    const h = location.hash;
    history.replaceState(null, '', location.pathname);   // Schlüssel nicht im Verlauf stehen lassen
    aus.textContent = los(h);
  }
})();
