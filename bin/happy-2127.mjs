#!/usr/bin/env node
// Writes the link for one person's card.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { HOME, MAX, letterIn, linkFor, tidy } from '../src/letter.js';

const help = `Usage
  happy-2127 <name> [note]              prints the link to that person's card
  happy-2127 --who <name> --msg <note>  the same, spelled out
  happy-2127 --read <link>              shows what is written in a link

Options
  -w, --who <name>   up to ${MAX.who} characters
  -m, --msg <note>   up to ${MAX.msg} characters, line breaks allowed; "-" reads it from stdin
  -c, --copy         also copies the link (macOS)
  -o, --open         also opens the card in the browser (macOS)
      --home <url>   another address of the page, e.g. http://localhost:2127/
  -r, --read <link>
  -h, --help

Example
  happy-2127 Ena "May all your agents lead you into more happiness and peace."
`;

try {
  const { values: v, positionals: p } = parseArgs({ allowPositionals: true, options: {
    who: { type: 'string', short: 'w' }, msg: { type: 'string', short: 'm' }, copy: { type: 'boolean', short: 'c' }, open: { type: 'boolean', short: 'o' },
    home: { type: 'string', default: HOME }, read: { type: 'string', short: 'r' }, help: { type: 'boolean', short: 'h' } } });
  const who = v.who ?? p.shift(), note = v.msg ?? p.shift();
  if (v.help || (!v.read && !who && !note)) { console.log(help); process.exit(v.help ? 0 : 1); }
  if (p.length) throw new Error(`Too many words: "${p.join(' ')}". Put the note in quotes.`);
  if (v.read) {
    const { letter } = await letterIn(/^https?%3A/i.test(v.read) ? decodeURIComponent(v.read) : v.read);
    if (!letter) throw new Error('No readable letter in that link.');
    const plain = (s) => s.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, '\uFFFD'); // a letter must not steer the terminal
    console.log(`who: ${plain(letter.who)}\nmsg: ${plain(letter.msg)}`);
  } else {
    const letter = tidy({ who, msg: note === '-' ? readFileSync(0, 'utf8') : note }), link = await linkFor(letter, v.home);
    console.error(`To:   ${letter.who || '(nobody in particular)'}\nNote: ${letter.msg || '(none)'}\n`);
    console.log(link);
    const also = (what, ...how) => { const r = spawnSync(...how); if (r.error || r.status) throw new Error(`The link is fine, but it could not be ${what}.`); };
    if (v.copy) also('copied', 'pbcopy', { input: link });
    if (v.open) also('opened', 'open', [link]);
  }
} catch (e) { console.error(`happy-2127: ${e.message}`); process.exit(1); }
