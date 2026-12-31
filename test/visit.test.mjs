import assert from 'node:assert/strict';
import test from 'node:test';
import { STAY, Visit, drawer, oClock } from '../src/visit.js';
const M = 60_000, shelf = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const at = (time = 1_000_000 * M + 12_345) => { const c = { now: time }, store = shelf(); return { c, store, open: () => new Visit(drawer('visit', store), () => c.now) }; };

test('five minutes on the screen, also over several openings', () => {
  const { c, open } = at(); let v = open();
  for (let i = 0; i < 299; i++) { c.now += 1000; v.look(1000); if (i % 50 === 0) { c.now += M; v = open(); } }
  assert.equal(v.over, false); v.look(1000); assert.equal(v.over, true); assert.equal(open().over, true);
});
test('time while nobody looks does not count, and a new hour starts from zero', () => {
  const { c, open } = at(), v = open(); v.look(4 * M); c.now += 30 * M; assert.equal(v.over, false); assert.equal(v.state.seen, 4 * M);
  c.now += 31 * M; assert.equal(v.state.seen, 0);
});
test('he is away for 55 minutes, back on a full minute, and stays for five again', () => {
  const { c, open } = at(), v = open(); v.look(STAY); const back = v.leave();
  assert.equal(back % M, 0); assert.ok(back - c.now >= 55 * M && back - c.now < 56 * M); assert.equal(v.leave(), back); assert.equal(v.over, false);
  v.look(STAY); c.now = back - 1; assert.equal(open().back, back); c.now = back; assert.equal(open().back, 0); assert.equal(open().over, false); open().look(STAY); assert.equal(open().over, true);
});
test('a clock set back, or rubbish in the store, does not lock him out', () => {
  const { c, store, open } = at(); open().look(STAY); open().leave(); c.now -= 300 * M; assert.equal(open().back, 0);
  for (const bad of ['', 'x', 'null', '[]', '{"back":"soon"}', '{"from":null,"seen":1,"back":0}']) { store.setItem('happy-2127:visit', bad); assert.equal(open().back, 0, bad); assert.equal(open().over, false, bad); }
});
test('without localStorage it still works while the page is open', () => {
  const no = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } }, v = new Visit(drawer('visit', no), () => 5 * M);
  v.look(STAY); assert.equal(v.over, true); assert.ok(v.leave()); assert.ok(v.back);
});
test('the time on the note', () => { const d = new Date(2126, 11, 31, 16, 41).getTime(); assert.equal(oClock(d, 'de-DE'), '16:41'); assert.equal(oClock(d, 'en-US'), '4:41'); assert.equal(oClock(new Date(2126, 11, 31, 0, 5).getTime(), 'en-US'), '12:05'); assert.match(oClock(d, 'ar-EG'), /^4:41$/); });
test('storage that may not even be named', () => { Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } }); const d = drawer('x'); assert.equal(d.get(), null); d.set(5); assert.equal(d.get(), 5); });
