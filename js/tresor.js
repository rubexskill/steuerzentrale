// Verschlüsselung für Gesundheitswerte (AES-256-GCM). Das Passwort verlässt das Gerät nie.
import { geraet } from './speicher.js';
import { zentrale } from './github.js';

const b = s => new TextEncoder().encode(s);
const zu64 = x => { let s = ''; for (const n of new Uint8Array(x)) s += String.fromCharCode(n); return btoa(s); };
const von64 = s => Uint8Array.from(atob(s), z => z.charCodeAt(0));
export const NAMEN = ['gym', 'gesundheit'];

/** Aus dem Passwort wird je Datei ein eigener Schlüssel. So kennt der Kurzbefehl nur den für die Gesundheitswerte. */
export async function leiteAb(passwort, repo = zentrale()) {
  const roh = await crypto.subtle.importKey('raw', b(passwort.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const haupt = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600_000, salt: b('steuerzentrale-gesundheit:' + repo.toLowerCase()) }, roh, 256);
  const h = await crypto.subtle.importKey('raw', haupt, 'HKDF', false, ['deriveBits']);
  return Object.fromEntries(await Promise.all(NAMEN.map(async n => [n, zu64(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: b(n) }, h, 256))])));
}
export const tresor = () => geraet.hole('tresor');
export const istHuelle = x => !!x && typeof x.daten === 'string' && typeof x.iv === 'string';

const schluessel = (s, wozu) => crypto.subtle.importKey('raw', von64(s), 'AES-GCM', false, [wozu]);
export async function verschluessle(name, objekt, t = tresor()) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const daten = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: b(name) }, await schluessel(t[name], 'encrypt'), b(JSON.stringify(objekt)));
  return { hinweis: 'Verschlüsselt. Nur das Dashboard kann das lesen.', verschluesselt: 1, iv: zu64(iv), daten: zu64(daten) };
}
export async function entschluessle(name, huelle, t = tresor()) {
  let klar;
  try { klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: von64(huelle.iv), additionalData: b(name) }, await schluessel(t[name], 'decrypt'), von64(huelle.daten)); }
  catch { throw new Error('Das Gesundheits-Passwort passt nicht'); }
  return JSON.parse(new TextDecoder().decode(klar));
}
