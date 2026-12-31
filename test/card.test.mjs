import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { greeting, smirks } from '../src/lines.js';
const read = (f) => readFile(new URL(`../${f}`, import.meta.url), 'utf8');

test('every pose and face the code asks for has been drawn', async () => {
  const { frames, size } = JSON.parse(await read('art/card.json')), code = await read('src/main.js') + await read('src/scene.js');
  assert.deepEqual(size, [512, 768]);
  for (const name of new Set(code.match(/(?<=')(sip-\w+|str-\w+|half|closed|talk|smirk)(?=')/g))) assert.ok(frames[name], name);
  for (const [name, [, , w, h, x, y]] of Object.entries(frames)) assert.ok(x >= 0 && y >= 0 && x + w <= 512 && y + h <= 768, name);
});
test('window lights are inside the window', async () => { const { lights, panes } = JSON.parse(await read('art/card.json')); assert.ok(lights.length > 10); for (const [x, y, w, h] of lights) assert.ok(x + w <= 125 && y + h <= 270, `${x},${y}`); assert.equal(panes.length, 4); });
test('the page loads nothing from anywhere else', async () => { const page = (await read('index.html')).replace(/<meta[^>]*>/g, ''); assert.doesNotMatch(page + await read('style.css'), /(src|href)="https?:|url\(["']?https?:/); });
test('words', () => { assert.equal(greeting('Ena'), 'Happy 2127, Ena!'); assert.equal(greeting(), 'Happy 2127!'); assert.equal(new Set(smirks).size, smirks.length); for (const s of smirks) assert.ok(s.length <= 90, s); });
