import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { goodbyes, greeting, onTheBack, returns, smirks, smudged, taps } from '../src/lines.js';
const read = (f) => readFile(new URL(`../${f}`, import.meta.url), 'utf8');

test('every pose and face the code asks for has been drawn', async () => {
  const { frames, size } = JSON.parse(await read('art/card.json')), code = await read('src/main.js') + await read('src/scene.js');
  assert.deepEqual(size, [512, 768]);
  for (const name of new Set(code.match(/(?<=')(sip-\w+|str-\w+|snap-\w+|half|closed|talk|smirk)(?=')/g))) assert.ok(frames[name], name);
  for (const [name, [, , w, h, x, y]] of Object.entries(frames)) assert.ok(x >= 0 && y >= 0 && x + w <= 512 && y + h <= 768, name);
});
test('window lights are inside the window', async () => { const { lights, panes } = JSON.parse(await read('art/card.json')); assert.ok(lights.length > 10); for (const [x, y, w, h] of lights) assert.ok(x + w <= 125 && y + h <= 270, `${x},${y}`); assert.equal(panes.length, 4); });
test('the page loads nothing from anywhere else', async () => { const page = (await read('index.html')).replace(/<meta[^>]*>/g, ''); assert.doesNotMatch(page + await read('style.css'), /(src|href)="https?:|url\(["']?https?:/); });
test('words', () => { assert.equal(greeting('Ena'), 'Happy 2127, Ena!'); assert.equal(greeting(), 'Happy 2127!'); assert.equal(new Set(smirks).size, smirks.length); assert.ok(smirks.length >= 22); for (const s of [...smirks, ...taps, ...goodbyes, ...returns]) assert.ok(s.length <= 90, s); });
test('no line is in two lists, and no two are nearly the same', () => {
  const all = [...smirks, ...taps, ...goodbyes, ...returns, onTheBack, smudged], words = (s) => new Set(s.toLowerCase().match(/[a-z’]{4,}/g)); assert.equal(new Set(all).size, all.length); assert.ok(taps.length >= 12);
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => { const x = words(a), y = words(b), both = [...x].filter((w) => y.has(w)).length; assert.ok(both < 3, `${a} / ${b}`); }));
});
test('the time on the note has a drawing for every sign', async () => { const { ink, note, spark } = JSON.parse(await read('art/card.json')); for (const k of [...'0123456789:']) assert.ok(ink[k], k); assert.ok(note.paper && note.line && note.middle); assert.equal(spark.length, 4); });
