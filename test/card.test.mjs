import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { LANGS } from '../src/letter.js';
import { texts } from '../src/lines.js';
const read = (f) => readFile(new URL(`../${f}`, import.meta.url), 'utf8');

test('every pose and face the code asks for has been drawn', async () => {
  const { frames, size } = JSON.parse(await read('art/card.json')), code = await read('src/main.js') + await read('src/scene.js');
  assert.deepEqual(size, [512, 768]);
  for (const name of new Set(code.match(/(?<=')(sip-\w+|str-\w+|snap-\w+|half|closed|talk|smirk)(?=')/g))) assert.ok(frames[name], name);
  for (const [name, [, , w, h, x, y]] of Object.entries(frames)) assert.ok(x >= 0 && y >= 0 && x + w <= 512 && y + h <= 768, name);
});
test('window lights are inside the window', async () => { const { lights, panes } = JSON.parse(await read('art/card.json')); assert.ok(lights.length > 10); for (const [x, y, w, h] of lights) assert.ok(x + w <= 125 && y + h <= 270, `${x},${y}`); assert.equal(panes.length, 4); });
test('the page loads nothing from anywhere else', async () => { const page = (await read('index.html')).replace(/<meta[^>]*>/g, ''); assert.doesNotMatch(page + await read('style.css'), /(src|href)="https?:|url\(["']?https?:/); });
test('every language says everything', () => {
  const shape = (o) => Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.length : typeof v === 'object' ? shape(v) : typeof v]);
  assert.deepEqual(Object.keys(texts), LANGS); for (const l of LANGS) assert.deepEqual(shape(texts[l]), shape(texts.en), l);
  assert.equal(texts.en.greeting('Ena'), 'Happy 2127, Ena!'); assert.equal(texts.tr.greeting('Ena'), 'Mutlu 2127, Ena!'); assert.equal(texts.tr.greeting(), 'Mutlu 2127!'); assert.ok(texts.en.smirks.length >= 22);
});
for (const l of LANGS) test(`no line is there twice, too long, or nearly the same as another: ${l}`, () => {
  const { smirks, taps, goodbyes, returns, onTheBack, smudged } = texts[l], all = [...smirks, ...taps, ...goodbyes, ...returns, onTheBack, smudged], words = (s) => new Set(s.toLocaleLowerCase(l).match(/[\p{L}’]{4,}/gu)); assert.equal(new Set(all).size, all.length);
  for (const s of all) { assert.ok(s.length <= 90, s); assert.equal(s, s.normalize('NFC')); assert.doesNotMatch(s, /'/); }
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => { const x = words(a), y = words(b), both = [...x].filter((w) => y.has(w)).length; assert.ok(both < 3, `${a} / ${b}`); }));
});
test('the time on the note has a drawing for every sign', async () => { const { ink, note, spark } = JSON.parse(await read('art/card.json')); for (const k of [...'0123456789:']) assert.ok(ink[k], k); for (const l of LANGS) assert.ok(note.paper[l], l); assert.ok(note.line && note.middle); assert.equal(spark.length, 4); });
