// Zugriff auf die GitHub-API. Der Zugangsschlüssel liegt nur im Gerät (localStorage) und geht nur an api.github.com.
import { geraet } from './speicher.js';

const API = 'https://api.github.com';
export const schluessel = () => geraet.hole('token', '');
export const zentrale = () => geraet.hole('repo', '') || 'rubexskill/zentrale';
export const zweig = () => geraet.hole('zweig', '') || 'main';

export class GitHubFehler extends Error {
  constructor(status, text) { super(text); this.status = status; }
}

/** offen: Repo ist evtl. öffentlich und vom Schlüssel nicht erfasst → notfalls ohne Schlüssel fragen. */
export async function frage(pfad, { methode = 'GET', daten, offen = false, art = 'application/vnd.github+json', mit = schluessel() } = {}) {
  const rufe = t => fetch(API + pfad, {
    method: methode,
    cache: 'no-store',
    headers: {
      Accept: art,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(t && { Authorization: 'Bearer ' + t }),
      ...(daten && { 'Content-Type': 'application/json' }),
    },
    body: daten && JSON.stringify(daten),
  });
  let a = await rufe(mit);
  if (offen && mit && [401, 403, 404].includes(a.status)) a = await rufe('');
  if (!a.ok) throw new GitHubFehler(a.status, (await a.json().catch(() => ({}))).message ?? 'GitHub antwortet mit ' + a.status);
  return art.includes('raw') ? a.text() : a.json();
}

export function inBase64(text) {
  let s = '';
  for (const b of new TextEncoder().encode(text)) s += String.fromCharCode(b);
  return btoa(s);
}
