import { letterIn } from './letter.js?v=4';
import { texts } from './lines.js?v=4';
import { Scene } from './scene.js?v=4';
import { Visit, drawer, oClock } from './visit.js?v=4';

const el = (id) => document.getElementById(id), rand = (a, b) => a + Math.random() * (b - a);
const { sealed, letter } = await letterIn(location.href);
const lang = letter?.lang ?? (/^tr\b/i.test(navigator.language) ? 'tr' : 'en'); // a card without a letter goes by the browser
const { greeting, onTheBack, smudged, smirks, taps, goodbyes, returns, page } = texts[lang], clock = (ms) => oClock(ms, lang === 'en' ? undefined : lang);
document.documentElement.lang = lang; document.title = page.title; el('scene').setAttribute('aria-label', page.here); el('front').setAttribute('aria-label', page.frontLabel); el('back').setAttribute('aria-label', page.backLabel);
for (const [id, text] of [['line-turn', page.offer], ['turn', page.turn], ['card-word', page.card], ['to-word', page.to], ['small', page.small]]) el(id).textContent = text;

// ---- one clock for everything: it stands still while the page is in the background
let now = 0; const waiting = new Set();
const wait = (s) => new Promise((done) => waiting.add({ at: now + s, done }));
const pass = (dt) => { now += dt; for (const w of waiting) if (w.at <= now) { waiting.delete(w); w.done(); } };

// without the pictures the words still arrive
const blank = { room: null, step() {}, draw() {}, fit() {}, snap() {} };
const [scene] = await Promise.all([Scene.load(el('scene')).catch((e) => { console.error(e); return blank; }), document.fonts.load('20px VT323').catch(() => {})]);
Object.assign(scene, { pose: 'rest', eyes: '', mouth: '', face: '', gone: 0, lang });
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
  async smirk() { scene.face = 'smirk'; await wait(.35); await say(fresh('said', smirks), 3.2); scene.face = ''; },
  async tap() { await blink(); scene.face = 'smirk'; await wait(.12); await say(fresh('taps', taps), 2.6); scene.face = ''; },
};
const any = (list) => list[Math.floor(Math.random() * list.length)];
/** a random line of a list, and none again before all of them have been said; remembered between visits */
function fresh(name, list) {
  const said = drawer(lang === 'en' ? name : `${name}-${lang}`); let old = said.get(); if (!Array.isArray(old)) old = [];
  let left = list.filter((s) => !old.includes(s));
  if (!left.length) { old = old.slice(-1); left = list.filter((s) => !old.includes(s)); }
  const line = any(left); said.set([...old, line]); return line;
}

const asked = new URLSearchParams(location.hash.slice(1)).get('show'); // #show=stretch plays one movement again and again
// ---- five minutes in an hour: he snaps his fingers and is gone, and there is a note on the chair
const visit = new Visit(drawer('visit'));
function empty(back) {
  scene.gone = 1; scene.time = clock(back);
  el('scene').setAttribute('aria-label', page.gone(clock(back)));
}
async function fade(to, s) { if (!still.matches) for (const from = scene.gone, t0 = now; now < t0 + s;) { scene.gone = from + (to - from) * (now - t0) / s; await wait(.01); } scene.gone = to; }
async function leave(goes = () => visit.leave()) {
  scene.face = 'smirk'; await wait(.35); do { while (turned()) await wait(.2); await say(any(goodbyes), 1.6); } while (turned()); scene.face = ''; // nobody should miss it behind the card
  const back = goes(); scene.time = clock(back);
  if (!still.matches) {
    await eyes(['half', .1]);
    for (const [pose, s] of [['str-0', .17], ['str-1', .17], ['snap-0', .75], ['snap-1', .3]]) { scene.pose = pose; if (pose === 'snap-1') scene.snap(); await wait(s); }
    await fade(1, .85);
  }
  scene.pose = 'rest'; empty(back);
}
let greeted = !!asked; // if he was out when the card was opened, the greeting is still to come
async function comeBack() { await fade(0, .7); el('scene').setAttribute('aria-label', page.here); await wait(.6); await blink(); if (greeted) await say(any(returns), 3); else await welcome(); }

// ---- talking: the game's dialogue box, letter by letter
let hurry = false, hush = 0, quiet = 0, tapped = -9; // quiet: when he last stopped talking; tapped: when somebody last tapped him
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
  for (const end = now + stay; now < end && !hurry && mine === hush;) await wait(.1);
  if (mine === hush) el('line').hidden = true;
  quiet = now;
}
el('front').addEventListener('click', (e) => { // while he talks, a tap finishes the line; else he answers it
  if (e.target.closest('button')) return;
  if (el('line').hidden || !el('line-turn').hidden) tapped = now;
  hurry = true;
});

// ---- the back
function turn(over = !el('leaf').classList.contains('turned')) {
  el('leaf').classList.toggle('turned', over); el('front').inert = over; el('back').inert = !over; el('turn').textContent = over ? page.front : page.turn;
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
let before, looked = 0;
requestAnimationFrame(function tick(ms) {
  requestAnimationFrame(tick);
  if (before === undefined) before = ms;
  const dt = (ms - before) / 1000; if (dt < 1 / 31) return;
  before = ms; const s = Math.min(dt, .1); pass(s);
  if (!asked && (looked += Math.min(dt, 1) * 1000) >= 1000) { visit.look(looked); looked = 0; } if (!turned()) { if (!still.matches) scene.step(s); scene.draw(); }
});
if (!asked && scene.room && visit.back) empty(visit.back);
let busy = scene.gone > 0; // a movement has the eyes to itself
(async () => { for (;;) { await wait(rand(2.4, 6.5)); for (let n = Math.random() < .18 ? 2 : 1; n && !busy && !still.matches; n--) { await blink(); await wait(.12); } } })();

for (let i = 0; i < 60; i++) scene.step(1 / 15); // steam and snow are already there when the card arrives
scene.draw(); el('front').classList.add('ready');

acts.leave = async () => { await leave(() => Date.now() + 55 * 60_000); await wait(3); await comeBack(); };
if (Object.hasOwn(acts, asked ?? '')) for (busy = true;;) { await wait(1.2); await acts[asked](); }

async function welcome() {
  greeted = true; await say(greeting(letter?.who), 4, { big: true }); await wait(.7);
  if (letter?.msg) { if (!turned()) await say(onTheBack, 25, { offer: true }); el('turn').hidden = false; } else if (sealed && !letter) await say(smudged, 8);
}
if (scene.gone) el('turn').hidden = false; // nobody is there to offer it
else { await wait(1.4); await welcome(); }

const again = { sip: [16, 32], smirk: [50, 95], stretch: [75, 140] }, plan = () => ({ sip: now + 5, smirk: now + 21, stretch: now + 36 });
for (let due = plan();;) { // one thing at a time: whatever he does here, he finishes before the next begins
  await wait(.1);
  if (turned()) { tapped = -9; continue; }
  if (scene.gone) { tapped = -9; if (!visit.back) { await comeBack(); busy = false; due = plan(); } continue; }
  if (scene.eyes || now < quiet + .8) continue;
  if (scene.room && visit.back) { busy = true; empty(visit.back); continue; } // he left in another tab
  const over = scene.room && visit.over, poked = !over && now - tapped < 7, ready = now > quiet + 3; // a tap in the middle of a sip is answered after it
  if (!poked && !ready) continue;
  if (over) { busy = true; await leave(); continue; }
  const name = poked ? 'tap' : Object.keys(due).filter((k) => due[k] <= now).sort((a, b) => due[a] - due[b])[0];
  if (!name || (still.matches && !['smirk', 'tap'].includes(name))) continue;
  tapped = -9; busy = true; await acts[name](); busy = false;
  if (due[name]) due[name] = now + rand(...again[name]);
  for (const k in due) due[k] = Math.max(due[k], now + 4);
  if (name === 'tap') due.smirk = Math.max(due.smirk, now + 25); // he has just said something
}
