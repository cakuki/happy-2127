// Seals and opens what is written on the back of a card. Shared by the page and the command line tool.
//
// The key is in this public file on purpose: the page has to open a card without asking for a password.
// So nobody reads a note by looking at the link, and any change to the link is noticed. It does not keep a
// secret from anybody who has the link.

import { squeeze, unsqueeze } from './squeeze.js';

export const HOME = 'https://cakuki.github.io/happy-2127/';
export const MAX = { who: 40, msg: 700 };
export const LANGS = ['en', 'tr']; // the language of what the card says by itself; the note is in any language

const utf8 = (s) => new TextEncoder().encode(s), sha = async (...parts) => new Uint8Array(await crypto.subtle.digest('SHA-256', Uint8Array.from(parts.flatMap((p) => [...p]))));
const keys = {}; // one for each way of sealing
const getKey = (name) => (keys[name] ??= sha(utf8('real paper. please do not tell the department.')).then((raw) => crypto.subtle.importKey('raw', raw, name, false, ['encrypt', 'decrypt'])));

const toText = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const toBytes = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
const length = (s) => [...s].length;

/** Trims a letter and checks that it fits on the card. */
export function tidy({ lang, who = '', msg = '' } = {}) {
  if (!LANGS.includes(lang)) throw new Error(`The language of the card is one of: ${LANGS.join(', ')}.`);
  const letter = { lang, who: String(who).replace(/[\s\0]+/g, ' ').trim(), msg: String(msg).replace(/\0/g, '').replace(/\r\n?/g, '\n').trim() };
  if (!letter.who && !letter.msg) throw new Error('A card needs a name, a note, or both.');
  for (const k of ['who', 'msg']) if (length(letter[k]) > MAX[k]) throw new Error(`"${k}" is ${length(letter[k])} characters long; ${MAX[k]} fit on the card.`);
  return letter;
}

// A link should be short, so: squeezed text, and only 4 bytes of checksum in front. The checksum also starts the
// cipher, so the same letter always gives the same link. With a key that everybody can read, more would protect nothing.
const CHECK = 4;
// The language costs nothing: it is part of what the checksum is made of, and only the right one fits.
const checksum = async (lang, body) => (await sha(utf8(lang === 'en' ? 'happy-2127/2' : `happy-2127/2/${lang}`), body)).slice(0, CHECK);
const cipher = async (way, check, body) => { const counter = new Uint8Array(16); counter.set(check); return new Uint8Array(await crypto.subtle[way]({ name: 'AES-CTR', counter, length: 64 }, await getKey('AES-CTR'), body)); };

/** { lang, who, msg } -> text that is safe in a URL as it is */
export async function seal(letter) {
  const { lang, who, msg } = tidy(letter), body = squeeze(`${who}\n${msg}`), check = await checksum(lang, body);
  return toText([...check, ...await cipher('encrypt', check, body)]);
}

/** the sealed text -> { lang, who, msg }, or null when it is not one of ours or was changed on the way */
export async function open(sealed) {
  try {
    const bytes = toBytes(sealed), check = bytes.slice(0, CHECK), body = await cipher('decrypt', check, bytes.slice(CHECK));
    let lang; for (const l of LANGS) if (String(await checksum(l, body)) === String(check)) lang = l;
    if (!lang) return await openFirst(bytes);
    const [who, ...msg] = unsqueeze(body).split('\n');
    return tidy({ lang, who, msg: msg.join('\n') });
  } catch { return null; }
}

/** the links of the first day were longer; they still open */
async function openFirst(bytes) {
  const body = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: utf8('happy-2127/1') }, await getKey('AES-GCM'), bytes.slice(12));
  const [who, msg] = JSON.parse(new TextDecoder().decode(body));
  return tidy({ lang: 'en', who, msg });
}

export async function linkFor(letter, home = HOME) {
  const url = new URL(home);
  url.search = await seal(letter);
  return url.href;
}

/** Finds the letter in a link. Chat apps add their own parameters, or the full stop after the link, so every part is
 *  tried and only its beginning counts. { sealed: whether something was there that looks like a letter, letter } */
export async function letterIn(href) {
  const parts = new URL(href).search.slice(1).split('&').filter((p) => !/^[\w-]*=./.test(p)).map((p) => p.match(/^[\w-]*/)[0]).filter((p) => p.length >= 8);
  for (const p of parts) { const letter = await open(p); if (letter) return { sealed: true, letter }; }
  return { sealed: parts.length > 0, letter: null };
}
