// Seals and opens what is written on the back of a card. Shared by the page and the command line tool.
//
// The key is in this public file on purpose: the page has to open a card without asking for a password.
// So nobody reads a note by looking at the link, and any change to the link is noticed. It does not keep a
// secret from anybody who has the link.

export const HOME = 'https://cakuki.github.io/happy-2127/';
export const MAX = { who: 40, msg: 700 };

const IV = 12;
const LABEL = new TextEncoder().encode('happy-2127/1');
let key;
const getKey = () => (key ??= crypto.subtle.digest('SHA-256', new TextEncoder().encode('real paper. please do not tell the department.'))
  .then((raw) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])));

const toText = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const toBytes = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
const length = (s) => [...s].length;

/** Trims a letter and checks that it fits on the card. */
export function tidy({ who = '', msg = '' } = {}) {
  const letter = { who: String(who).replace(/\s+/g, ' ').trim(), msg: String(msg).replace(/\r\n?/g, '\n').trim() };
  if (!letter.who && !letter.msg) throw new Error('A card needs a name, a note, or both.');
  for (const k of ['who', 'msg']) if (length(letter[k]) > MAX[k]) throw new Error(`"${k}" is ${length(letter[k])} characters long; ${MAX[k]} fit on the card.`);
  return letter;
}

/** { who, msg } -> text that is safe in a URL as it is */
export async function seal(letter) {
  const { who, msg } = tidy(letter);
  const iv = crypto.getRandomValues(new Uint8Array(IV));
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: LABEL }, await getKey(), new TextEncoder().encode(JSON.stringify([who, msg])));
  return toText(new Uint8Array([...iv, ...new Uint8Array(body)]));
}

/** the sealed text -> { who, msg }, or null when it is not one of ours or was changed on the way */
export async function open(sealed) {
  try {
    const bytes = toBytes(sealed);
    const body = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, IV), additionalData: LABEL }, await getKey(), bytes.slice(IV));
    const [who, msg] = JSON.parse(new TextDecoder().decode(body));
    return tidy({ who, msg });
  } catch { return null; }
}

export async function linkFor(letter, home = HOME) {
  const url = new URL(home);
  url.search = await seal(letter);
  return url.href;
}

/** Finds the letter in a link. Chat apps add their own parameters, or the full stop after the link, so every part is
 *  tried and only its beginning counts. { sealed: whether something was there that looks like a letter, letter } */
export async function letterIn(href) {
  const parts = new URL(href).search.slice(1).split('&').map((p) => p.match(/^[\w-]*/)[0]).filter((p) => p.length >= 24);
  for (const p of parts) { const letter = await open(p); if (letter) return { sealed: true, letter }; }
  return { sealed: parts.length > 0, letter: null };
}
