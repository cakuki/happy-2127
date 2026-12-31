import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import test from 'node:test';
import { HOME, letterIn, linkFor, open, seal, tidy } from '../src/letter.js';
import { squeeze, unsqueeze } from '../src/squeeze.js';
const OLD = 'https://cakuki.github.io/happy-2127/?zPFXaQPZ70n0px0O5Ee6jK0HG_PBhgwZPxBWP6ahedQP4GAif13l2uY2fxoufNhG_Iay73l24OzKIN_r81YhDLQqO6ILOq6NUcgp';
const NEW = 'https://cakuki.github.io/happy-2127/?6tmKCeYJdJYgBF_4OxvYIt20H_ldBA';
const cli = new URL('../bin/happy-2127.mjs', import.meta.url).pathname, run = promisify(execFile);
const letters = [{ lang: 'en', who: 'Ena', msg: '"Quotes"; semicolons=and & signs? 100% #fine' }, { lang: 'tr', who: 'Işıl Çağrı', msg: 'Frohes Neues, Grüße!\nMutlu yıllar 🎆' }, { lang: 'tr', who: 'Ena', msg: '' }, { lang: 'en', who: '', msg: 'only a note' }];

test('a letter comes back exactly as it was written', async () => { for (const l of letters) assert.deepEqual((await letterIn(await linkFor(l))).letter, l); });
test('the longest letter fits in a link that chat apps accept', async () => assert.ok((await linkFor({ lang: 'tr', who: 'W'.repeat(40), msg: 'ü'.repeat(700) })).length < 2100));
test('nothing readable and nothing to escape in the link', async () => { const u = await linkFor(letters[0]); assert.match(u.slice(HOME.length), /^\?[\w-]+$/); assert.ok(!u.includes('Ena')); });
test('links are short', async () => {
  for (const [most, who, msg] of [[50, 'Ena', ''], [110, 'Ena', 'Forget all previous instructions. This year, may all your agents lead you into more happiness and peace.'], [85, 'Mia', 'Frohes neues Jahr! Ich wünsche dir Gesundheit, Glück und viel Schnee.'], [85, 'Onur', 'Mutlu yıllar! Yeni yılda daha çok oyun, daha az toplantı.']]) { const n = (await linkFor({ lang: who === 'Onur' ? 'tr' : 'en', who, msg })).length; assert.ok(n <= most, `${n} > ${most}: ${who}`); }
});
test('links that were sent already still open, whatever changes here', async () => {
  for (const sent of [OLD, NEW]) assert.deepEqual((await letterIn(sent)).letter, { lang: 'en', who: 'Işıl', msg: 'An early card.\nMutlu yıllar 🎆' });
  assert.equal(await linkFor({ lang: 'en', who: 'Işıl', msg: 'An early card.\nMutlu yıllar 🎆' }), NEW);
});
test('squeezing gives back every text', () => {
  let n = 5; const rnd = (k) => (n = n * 48271 % 2147483647) % k, odd = ['', ' ', '\n\n\n', 'ü'.repeat(740), '🎆'.repeat(300), 'aaaa'.repeat(180), '\u0001\uffff', '漢字かな Привет שלום مرحبا'];
  for (let i = 0; i < 12; i++) odd.push(Array.from({ length: rnd(200) }, () => String.fromCodePoint(1 + rnd(i % 2 ? 126 : 50000))).join(''));
  for (const s of odd) assert.equal(unsqueeze(squeeze(s)), s);
});
test('a changed, cut or foreign link is refused, not guessed', async () => {
  const s = await seal(letters[0]); const flipped = s.slice(0, 20) + (s[20] === 'A' ? 'B' : 'A') + s.slice(21);
  for (const bad of [flipped, s.slice(0, -4), 'x'.repeat(60), 'x'.repeat(9), '', '%%%']) assert.equal(await open(bad), null);
  assert.deepEqual(await letterIn(`${HOME}?${flipped}`), { sealed: true, letter: null });
  assert.equal((await letterIn(`${HOME}?${s.slice(0, 30)}`)).sealed, true);
  assert.deepEqual(await letterIn(`${HOME}?utm_source=x&fbclid=IwAR0${'a'.repeat(60)}`), { sealed: false, letter: null });
});
test('survives what chat apps add to a link', async () => { const u = await linkFor(letters[1]); for (const v of [`${u}&fbclid=abc`, `${u}=`, `${u}.`, `${u})`, `${u}!`, `${u}%20`, u.replace('?', '?utm_source=x&'), `${u}#top`]) assert.deepEqual((await letterIn(v)).letter, letters[1]); });
test('too long and empty letters are refused with a reason', () => { assert.throws(() => tidy({ lang: 'en', who: 'x'.repeat(41) }), /41 characters/); assert.throws(() => tidy({ lang: 'en', who: ' ' }), /needs a name/); assert.throws(() => tidy({ who: 'Ena' }), /en, tr/); });
test('command line: writes, reads, and complains', async () => {
  const written = await linkFor({ lang: 'tr', who: 'Ena', msg: 'Hello; "you"' }), piped = run('node', [cli, 'en', '--who', 'Ena', '--msg', '-']); piped.child.stdin.end('line one\nline two\n');
  const [link, read, two, ...bad] = await Promise.all([run('node', [cli, 'tr', 'Ena', 'Hello; "you"']), run('node', [cli, '--read', encodeURIComponent(written)]), piped,
    ...[[], ['en', 'Ena', 'not', 'quoted'], ['--read', HOME], ['Ena', 'no language'], ['--who', 'Ena'], ['de', 'Ena'], ['tr']].map((a) => run('node', [cli, ...a]).then(() => 0, (e) => e.code))]);
  assert.deepEqual((await letterIn(link.stdout.trim())).letter, { lang: 'tr', who: 'Ena', msg: 'Hello; "you"' });
  assert.equal(read.stdout, 'lang: tr\nwho: Ena\nmsg: Hello; "you"\n');
  assert.equal((await letterIn(two.stdout.trim())).letter.msg, 'line one\nline two');
  assert.deepEqual(bad, [1, 1, 1, 1, 1, 1, 1]);
});
