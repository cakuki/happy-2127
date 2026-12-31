import { letterIn } from './letter.js';
import { greeting, onTheBack, smirks, smudged } from './lines.js';
import { Scene } from './scene.js';

const el = (id) => document.getElementById(id), rand = (a, b) => a + Math.random() * (b - a);
const { sealed, letter } = await letterIn(location.href);

// ---- one clock for everything: it stands still while the page is in the background
let now = 0; const waiting = new Set();
const wait = (s) => new Promise((done) => waiting.add({ at: now + s, done }));
const pass = (dt) => { now += dt; for (const w of waiting) if (w.at <= now) { waiting.delete(w); w.done(); } };

// without the pictures the words still arrive
const blank = { room: null, step() {}, draw() {}, fit() {} };
const [scene] = await Promise.all([Scene.load(el('scene')).catch((e) => { console.error(e); return blank; }), document.fonts.load('20px VT323').catch(() => {})]);
Object.assign(scene, { pose: 'rest', eyes: '', mouth: '', face: '' });
const still = matchMedia('(prefers-reduced-motion: reduce)');

// ---- movements
async function poses(...steps) { for (const [pose, s] of steps) { scene.pose = pose; await wait(s); } scene.pose = 'rest'; }
async function eyes(...steps) { for (const [e, s] of steps) { scene.eyes = e; await wait(s); } scene.eyes = ''; }
const blink = () => eyes(['half', .05], ['closed', .1], ['half', .06]);
const acts = {
  async sip() {
    await eyes(['half', .12]);
    await poses(['sip-0', .15], ['sip-1', .17], ['sip-key', rand(1.5, 2.2)], ['sip-1', .19], ['sip-0', .17]);
    await eyes(['half', .1], ['closed', .75], ['half', .12]);
  },
  async stretch() {
    await eyes(['half', .3]);
    await poses(['str-0', .19], ['str-1', .19], ['str-2', .17], ['str-3', .15], ['str-key', 2], ['str-3', .17], ['str-2', .19], ['str-1', .2], ['str-0', .2]);
    await eyes(['closed', .35], ['half', .12]);
  },
  async smirk() { scene.face = 'smirk'; await wait(.35); await say(nextSmirk(), 3.2); scene.face = ''; },
};
const pool = []; let last;
function nextSmirk() {
  if (!pool.length) { pool.push(...smirks.map((s) => [Math.random(), s]).sort((a, b) => a[0] - b[0]).map(([, s]) => s)); if (pool.at(-1) === last) pool.reverse(); }
  return (last = pool.pop());
}

// ---- talking: the game's dialogue box, letter by letter
let hurry = false, hush = 0;
async function say(text, stay, { offer = false, big = false } = {}) {
  const mine = ++hush; hurry = false;
  el('spoken').textContent = `Can: ${text}`; el('typed').textContent = ''; el('untyped').textContent = text; el('line-turn').hidden = true; el('line').classList.toggle('big', big); el('line').hidden = false;
  await wait(.3);
  for (let i = 1; i <= text.length && !hurry && mine === hush; i++) {
    el('typed').textContent = text.slice(0, i); el('untyped').textContent = text.slice(i);
    if (i % 3 === 0 && !still.matches) scene.mouth = scene.mouth || /[\s.,!?]/.test(text[i - 1]) ? '' : 'talk';
    await wait(/[.,!?]/.test(text[i - 1]) ? .22 : .042);
  }
  scene.mouth = ''; if (mine !== hush) return; // the card was turned
  el('typed').textContent = text; el('untyped').textContent = ''; hurry = false;
  if (offer) el('line-turn').hidden = false;
  for (const end = now + stay; now < end && !(hurry && !offer) && mine === hush;) await wait(.1);
  if (mine === hush) el('line').hidden = true;
}
el('front').addEventListener('click', () => { hurry = true; });

// ---- the back
function turn(over = !el('leaf').classList.contains('turned')) {
  el('leaf').classList.toggle('turned', over); el('front').inert = over; el('back').inert = !over; el('turn').textContent = over ? 'Back to the front' : 'Turn over';
  el('turn').hidden = false;
  if (over) { hush++; el('line').hidden = true; fitNote(); el('turn').focus({ preventScroll: true }); }
}
function fitNote() { // as large as it fits; a very long note may scroll
  const n = el('note'), base = parseFloat(getComputedStyle(el('back')).fontSize);
  for (let k = 1.42; k >= .9; k -= .04) { n.style.fontSize = `${Math.max(14, base * k)}px`; if (n.scrollHeight <= n.clientHeight) break; }
  more();
}
const more = () => { const n = el('note'); n.classList.toggle('more', n.scrollHeight - n.clientHeight - n.scrollTop > 4); }; // a fade says that the note goes on
if (letter?.msg) {
  document.querySelector('main').classList.add('letter'); scene.fit();
  el('note').textContent = letter.msg; if (letter.who) { el('who').textContent = letter.who; el('to').hidden = false; el('to').classList.toggle('long', letter.who.length > 14); }
  if (scene.room) el('stamp-art').getContext('2d').drawImage(scene.room, 420, 206, 80, 96, 0, 0, 80, 96);
  el('turn').addEventListener('click', () => turn()); el('line-turn').addEventListener('click', () => { turn(true); });
  addEventListener('resize', fitNote); el('note').addEventListener('scroll', more);
}
const turned = () => el('leaf').classList.contains('turned');

// ---- the evening
let before;
requestAnimationFrame(function tick(ms) {
  requestAnimationFrame(tick);
  if (before === undefined) before = ms;
  const dt = (ms - before) / 1000; if (dt < 1 / 31) return;
  before = ms; const s = Math.min(dt, .1); pass(s); if (!turned()) { if (!still.matches) scene.step(s); scene.draw(); }
});
let busy = false; // a movement has the eyes to itself
(async () => { for (;;) { await wait(rand(2.4, 6.5)); for (let n = Math.random() < .18 ? 2 : 1; n && !busy && !still.matches; n--) { await blink(); await wait(.12); } } })();

for (let i = 0; i < 60; i++) scene.step(1 / 15); // steam and snow are already there when the card arrives
scene.draw(); el('front').classList.add('ready');

const asked = new URLSearchParams(location.hash.slice(1)).get('show'); // #show=stretch plays one movement again and again
if (acts[asked]) for (busy = true;;) { await wait(1.2); await acts[asked](); }

await wait(1.4);
await say(greeting(letter?.who), 4, { big: true });
if (letter?.msg) { await wait(.7); if (!turned()) await say(onTheBack, 25, { offer: true }); el('turn').hidden = false; } else if (sealed && !letter) { await wait(.7); await say(smudged, 8); }

const due = { sip: now + 5, smirk: now + 21, stretch: now + 36 }, again = { sip: [16, 32], smirk: [50, 95], stretch: [75, 140] };
for (;;) {
  await wait(.5);
  const name = Object.keys(due).filter((k) => due[k] <= now).sort((a, b) => due[a] - due[b])[0];
  if (!name || turned() || scene.eyes || (still.matches && name !== 'smirk')) continue;
  busy = true; await acts[name](); busy = false; due[name] = now + rand(...again[name]);
  for (const k in due) due[k] = Math.max(due[k], now + 4); // one thing at a time
}
