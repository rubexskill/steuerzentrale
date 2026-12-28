// Projekte: Name antippen öffnet die App (ohne App den Auftrag), „…“ oder Halten den Rest, "zuletzt" kommt bei verknüpften Repos von GitHub
import { html, zeige, $, PFEIL, ICON, sichererLink } from '../hilfe.js';
import { hole, speichere, geraet } from '../speicher.js';
import { wannWar } from '../zeit.js';
import { punkt } from '../farben.js';
import { aktionen } from '../akt.js';
import { blatt, formular } from '../blatt.js';
import { arten, loesche, zeile, eintragMenue } from '../eintraege.js';
import { frage } from '../github.js';
import { sitzungen } from './kopf.js';

export const dateien = ['projekte', 'status'];
const REPO = /^[\w.-]+\/[\w.-]+$/;
const aktive = () => hole('projekte').projekte.filter(p => p.aktiv !== false);
const zuletzt = p => {
  const zeiten = [p.zuletzt, p.repo && geraet.hole('repos', {})[p.repo]?.zeit].map(z => Date.parse(z)).filter(Number.isFinite);
  return zeiten.length ? new Date(Math.max(...zeiten)) : null;
};
const repoLink = p => (REPO.test(p.repo ?? '') ? `https://github.com/${p.repo}` : '');
const ziel = p => sichererLink(p.app) || sichererLink(p.link) || repoLink(p);
const oeffne = l => open(l, '_blank', 'noopener');
/** Was außer dem Antippen noch geht: [{ text, tu }] */
const wege = p => [['App öffnen', sichererLink(p.app)], ['Auftrag öffnen', sichererLink(p.link)], ['Repo öffnen', repoLink(p)]].filter(([, l]) => l).map(([text, l]) => ({ text, tu: () => oeffne(l) }));

export function zeichne() {
  const laufend = sitzungen(hole('status'), hole('projekte').projekte).map(s => s.name), jetzt = p => laufend.includes(p.name);
  const liste = aktive().sort((a, b) => jetzt(b) - jetzt(a));
  zeige($('#projekte'), html`<div class="kopfzeile"><button class="titel gross" data-akt="projektListe">Projekte</button><button class="neben gross" data-akt="projektListe" style="font-size:var(--t13)">${liste.length ? `${liste.length} aktiv` : ''}</button></div>
    ${liste.length ? html`<div class="liste" data-passend>${liste.map(p => {
      const l = ziel(p), name = html`<span class="eine">${p.name}</span>${l ? PFEIL : ''}`;
      return html`<div class="projekt" data-sonst="projekt" ${zeile('projekt', p.id)}><i style="background:${punkt(p.farbe)}"></i>
        ${l ? html`<a class="name" href="${l}" target="_blank" rel="noopener">${name}</a>` : html`<button class="name" data-akt="projekt" data-id="${p.id}">${name}</button>`}
        <button class="was eine" data-akt="projekt" data-id="${p.id}">${p.naechster || 'Nächster Schritt fehlt'}</button>
        <span class="wann">${jetzt(p) ? 'jetzt' : wannWar(zuletzt(p))}</span>
        <button class="mehr" data-akt="projektMehr" data-id="${p.id}" aria-label="Mehr zu ${p.name}">${ICON.mehr}</button></div>`;
    })}</div>` : html`<button class="leer" data-akt="projektNeu" style="text-align:left"><b>Noch keine Projekte</b>Antippen, um das erste anzulegen.</button>`}`);
}

/** Letzten Push der verknüpften Repos holen (höchstens alle 5 Minuten pro Repo). */
export async function lade(erzwingen) {
  const repos = [...new Set(aktive().map(p => p.repo).filter(r => REPO.test(r ?? '')))], merk = { ...geraet.hole('repos', {}) };
  let neu = false;
  await Promise.all(repos.map(async r => {
    if (!erzwingen && Date.now() - (merk[r]?.geholt ?? 0) < 29e4) return;
    try {
      const d = await frage(`/repos/${r}`, { offen: true });
      merk[r] = { zeit: d.pushed_at, geholt: Date.now() };
      neu = true;
    } catch { merk[r] = { ...merk[r], geholt: Date.now() }; }
  }));
  geraet.setze('repos', merk);
  if (neu) zeichne();
}

function form(p = {}) {
  const neu = !p.id;
  formular({
    titel: neu ? 'Neues Projekt' : 'Projekt', entwurf: ['projekt', p],
    felder: [
      { name: 'name', text: 'Name' }, { name: 'naechster', text: 'Nächster Schritt' },
      { name: 'farbe', text: 'Farbe', art: 'farbe' },
      { name: 'app', text: 'Link zur App (öffnet sich beim Antippen)', platz: 'https://…' },
      { name: 'link', text: 'Link zum Auftrag oder Chat', platz: 'https://…' },
      { name: 'repo', text: 'GitHub-Repo (für „zuletzt bearbeitet“)', platz: 'name/repo' },
      { name: 'aktiv', text: 'Status', art: 'wahl', optionen: [['ja', 'Aktiv'], ['nein', 'Pausiert']] },
    ],
    werte: { farbe: 'blau', ...p, aktiv: p.aktiv === false ? 'nein' : 'ja' },
    speichern(w) {
      if (!w.name) return 'Wie heißt das Projekt?';
      if ([w.app, w.link].some(l => l && !sichererLink(l))) return 'Links müssen mit https:// anfangen.';
      if (w.repo && !REPO.test(w.repo)) return 'Repo bitte als name/repo.';
      speichere('projekte', 'projekte', { ...p, ...w, aktiv: w.aktiv !== 'nein', zuletzt: w.naechster !== p.naechster ? new Date().toISOString() : p.zuletzt });
      lade();
    },
    loeschen: neu ? null : () => loesche([['projekt', p.id]]),
  });
}
const finde = id => hole('projekte').projekte.find(p => p.id === id);
aktionen.projekt = el => form(finde(el.dataset.id));
arten.projekt = { datei: 'projekte', feld: 'projekte', name: 'Projekt', titel: p => p.name, bearbeite: form, mehr: wege };
aktionen.projektMehr = el => { const r = el.getBoundingClientRect(); eintragMenue('projekt', el.dataset.id, r.right - 200, r.bottom); };
aktionen.projektNeu = () => form();
aktionen.projektListe = () => {
  const b = blatt({
    titel: 'Projekte', art: 'gross', dateien: ['projekte'],
    kopf: html`<button data-neu aria-label="Neues Projekt">${ICON.plus}</button>`,
    inhalt: () => { const l = hole('projekte').projekte; return l.length ? html`<div class="gruppe">${l.map(p => html`<button class="gzl" data-p="${p.id}" ${zeile('projekt', p.id)} style="${p.aktiv === false ? 'opacity:.5' : ''}"><i class="punkt" style="background:${punkt(p.farbe)}"></i><span class="links">${p.name}<small>${p.naechster}</small></span><small>${p.aktiv === false ? 'pausiert' : wannWar(zuletzt(p))}</small></button>`)}</div>` : html`<p class="hinweis">Noch keine Projekte.</p>`; },
  });
  b.el.addEventListener('click', e => {
    const k = e.target.closest('[data-p],[data-neu]');
    if (k) form(k.dataset.p ? finde(k.dataset.p) : undefined);
  });
};
