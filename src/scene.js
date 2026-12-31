// Draws the picture: 512 x 768 true pixels, scaled up in whole steps so that every pixel stays square.
const W = 512, H = 768;
const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
// onload, not decode(): that one can wait for ever in a tab that is not in front
const picture = (src) => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => fail(new Error(`No picture: ${src}`)); i.src = src; });

// the middle of the mug's rim in every pose, and how much steam gets away there
const RIM = { rest: [237, 493, 1], 'sip-0': [256, 459, .9], 'sip-1': [252, 433, .7], 'sip-key': [243, 396, .4] };
// where the fingers snap; from there he comes apart in blocks of 4 x 4 pixels
const SNAP = [423, 411], BLOCK = 4, STAGES = 26;
// breathing lifts everything above the belt; the give is spread over these rows
const GIVE = [578, 594, 610, 626];

// ?v: raised whenever pictures and code change together, so that a browser never mixes an old and a new one
export class Scene {
  pose = 'rest'; eyes = ''; mouth = ''; face = ''; lift = 0; // lift: extra pixels upwards, for a stretch
  gone = 0; time = ''; lang = 'en'; // gone: 0 he is there, 1 he is not; time: what the note on the chair says
  t = 0; steam = []; owed = 0; spark = 9;

  static async load(canvas) {
    const base = new URL('../art/', import.meta.url), fresh = (n) => new URL(`${n}?v=4`, base), get = (n) => picture(fresh(n).href);
    const [card, room, dark, can, extra] = await Promise.all([fetch(fresh('card.json')).then((r) => r.json()), get('room.webp'), get('dark.webp'), get('can.webp'), get('extra.webp')]);
    return new Scene(canvas, card, room, dark, can, extra);
  }

  constructor(canvas, card, room, dark, can, extra) {
    Object.assign(this, { canvas, card, room, dark, can, extra });
    this.out = canvas.getContext('2d', { alpha: false });
    this.buf = sheet(W, H); this.g = this.buf.getContext('2d', { alpha: false });
    this.body = sheet(W, H); this.b = this.body.getContext('2d');
    this.lights = card.lights.map((box) => ({ box, on: Math.random() < .72, next: rand(3, 45) }));
    this.glass = this.glassMask(card.panes);
    this.flakes = Array.from({ length: 230 }, (_, i) => { const near = i % 7 === 0 ? 2 : i % 2 === 0 ? 1 : 0; return { x: rand(-10, 135), y: rand(15, 385), near, v: [13, 21, 34][near] * rand(.8, 1.2), sway: rand(0, 7) }; });
    this.stages = this.fallApart();
    this.fit(); addEventListener('resize', () => this.fit());
  }

  glassMask(panes) {
    const m = new Uint8Array(W * H);
    const inside = (p, x, y) => p.reduce((c, [x1, y1], i) => { const [x2, y2] = p[(i + 1) % p.length]; return (y1 > y) !== (y2 > y) && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1 ? !c : c; }, false);
    for (const p of panes) for (let y = 0; y < 390; y++) for (let x = 0; x < 130; x++) if (inside(p, x + .5, y + .5)) m[y * W + x] = 1;
    return m;
  }

  /** for every stage: the blocks that are gone, and the ones that light up because they are next */
  fallApart() {
    const w = W / BLOCK, h = H / BLOCK, when = Float32Array.from({ length: w * h }, (_, i) => .1 + .62 * Math.hypot((i % w) * BLOCK - SNAP[0], Math.floor(i / w) * BLOCK - SNAP[1]) / 600 + .22 * Math.random());
    return Array.from({ length: STAGES + 1 }, (_, n) => {
      const holes = sheet(w, h), edge = sheet(w, h), a = holes.getContext('2d'), e = edge.getContext('2d'), p = n / STAGES; e.fillStyle = '#ffe2a0';
      when.forEach((v, i) => { if (v < p) a.fillRect(i % w, Math.floor(i / w), 1, 1); else if (v < p + .05 && p) e.fillRect(i % w, Math.floor(i / w), 1, 1); });
      return { holes, edge };
    });
  }

  snap() { this.spark = 0; }

  fit() {
    const k = clamp(Math.ceil((this.canvas.clientWidth * devicePixelRatio) / W), 1, 4);
    if (this.canvas.width !== W * k) { this.canvas.width = W * k; this.canvas.height = H * k; }
    this.out.imageSmoothingEnabled = false; this.draw();
  }

  /** how far the chest is up, 0 to 3 pixels: in, a short hold, slowly out, a rest */
  get breath() {
    const p = (this.t % 5.6) / 5.6, ease = (x) => (1 - Math.cos(Math.PI * clamp(x))) / 2;
    return Math.round(3 * (p < .36 ? ease(p / .36) : p < .44 ? 1 : 1 - ease((p - .44) / .44)));
  }

  step(dt) {
    this.t += dt; this.spark += dt;
    const wind = Math.sin(this.t * .21) * 5 + Math.sin(this.t * .07) * 4;
    for (const f of this.flakes) {
      f.y += f.v * dt; f.x += (wind * (.5 + f.near * .5) + Math.sin(this.t * 1.3 + f.sway) * 4) * dt;
      if (f.y > 388) { f.y = 14; f.x = rand(-10, 135); }
      if (f.x < -12) f.x += 148; else if (f.x > 136) f.x -= 148;
    }
    for (const l of this.lights) if ((l.next -= dt) < 0) { l.on = !l.on; l.next = l.on ? rand(15, 70) : rand(8, 40); }
    // steam: two ribbons of puffs from the rim. Each puff keeps the moment it was born, so the ribbon waves as it climbs
    const [x, y, much] = RIM[this.pose] ?? RIM.rest, [fx, fy] = this.rim ?? [x, y];
    if (fx !== x || fy !== y) for (const p of this.steam) { p.x += x - fx; p.y += y - fy; } // it goes where the mug goes
    this.rim = [x, y];
    this.owed += this.gone ? 0 : dt * 34 * much;
    while (this.owed > 1) { this.owed--; const s = Math.random() < .6 ? 0 : 1; this.steam.push({ x: x + (s ? 9 : -4) + rand(-1.5, 1.5), y: y - this.breath - rand(0, 2), age: 0, s, born: this.t }); }
    for (const p of this.steam) { p.age += this.gone ? dt * 2.8 : this.pose.startsWith('sip') ? dt * 2.2 : dt; p.y -= (30 - p.age * 4) * dt; p.x += (Math.sin(p.born * 1.5 + p.s * 1.3 - p.age * 2.1) * (4 + p.age * 5) - (this.pose.startsWith('sip') ? 14 : 2.5)) * dt; } // away from the face while he drinks
    this.steam = this.steam.filter((p) => p.age < 4.4);
  }

  frame(name, wipe) {
    const f = this.card.frames[name]; if (!f) return; const [sx, sy, w, h, x, y] = f;
    if (wipe) this.b.clearRect(x, y, w, h);
    this.b.drawImage(this.can, sx, sy, w, h, x, y, w, h);
  }

  draw() {
    const { g, b } = this; g.drawImage(this.room, 0, 0);
    for (const { on, box: [x, y, w, h] } of this.lights) if (!on) g.drawImage(this.dark, x, y, w, h, x, y, w, h);
    for (const f of this.flakes) {
      g.fillStyle = ['#8ea6cf', '#c9d8ee', '#f4f8ff'][f.near]; const n = f.near === 2 ? 2 : 1, x0 = Math.round(f.x), y0 = Math.round(f.y);
      for (let y = y0; y < y0 + n; y++) for (let x = x0; x < x0 + n; x++) if (x >= 0 && this.glass[y * W + x]) g.fillRect(x, y, 1, 1);
    }
    if (this.gone) this.drawNote();
    if (this.gone < 1) this.drawBody();
    this.drawSteam(); this.drawSpark();
    this.out.drawImage(this.buf, 0, 0, this.canvas.width, this.canvas.height);
  }

  drawBody() {
    const { g, b } = this; b.clearRect(0, 0, W, H); this.frame('rest');
    if (this.pose !== 'rest') this.frame(this.pose, true);
    else { this.frame(this.face); this.frame(this.mouth); this.frame(this.eyes); }
    if (this.gone) {
      const { holes, edge } = this.stages[Math.round(this.gone * STAGES)]; b.imageSmoothingEnabled = false;
      for (const [how, what] of [['source-atop', edge], ['destination-out', holes]]) { b.globalCompositeOperation = how; b.drawImage(what, 0, 0, W, H); }
      b.globalCompositeOperation = 'source-over';
    }
    const up = this.breath, cuts = [0, ...GIVE.slice(0, up), H];
    for (let i = 0; i <= up; i++) { const y = cuts[i], h = Math.min(cuts[i + 1] - y + 1, H - y); g.drawImage(this.body, 0, y, W, h, 0, y - (up - i), W, h); }
  }

  /** the note and the figures of the time are drawings; here they are only put in their places */
  drawNote() {
    const { note, ink } = this.card, [sx, sy, w, h, x, y] = note.paper[this.lang]; this.g.drawImage(this.extra, sx, sy, w, h, x, y, w, h);
    // there are two drawings of every figure, so that 04:44 is not one 4 three times; and nobody writes along a ruler
    const signs = [...this.time].map((k, i) => ink[i % 2 ? `${k}b` : k] ?? ink[k]), gap = 3, width = signs.reduce((n, [, , w]) => n + w + gap, -gap);
    let at = Math.round(note.middle - width / 2);
    signs.forEach(([sx, sy, w, h, up], i) => { this.g.drawImage(this.extra, sx, sy, w, h, at, note.line - up - [0, 2, 1, 3, 1][i], w, h); at += w + gap; });
  }

  drawSpark() {
    const f = this.card.spark[Math.floor(this.spark / .1)]; if (!f) return; const [sx, sy, w, h, x, y] = f;
    this.g.drawImage(this.extra, sx, sy, w, h, SNAP[0] + x, SNAP[1] + y - this.breath, w, h);
  }

  drawSteam() {
    const C = 2, X = 180, Y = 320, w = 72, h = 92, d = new Float32Array(w * h);
    for (const p of this.steam) {
      const r = 1.2 + p.age * 1.15, a = Math.min(1, p.age * 3) * (1 - p.age / 4.4) * 1.55 / r, cx = (p.x - X) / C, cy = (p.y - Y) / C;
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const q = 1 - Math.hypot(x + .5 - cx, y + .5 - cy) / r; if (q > 0) d[y * w + x] += q * a;
      }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = d[y * w + x] + ((x + y) % 2 ? .05 : -.05), n = v > 1 ? 3 : v > .55 ? 2 : v > .24 ? 1 : 0;
      if (n) { this.g.fillStyle = ['', '#cfd8dc2e', '#d8dfe055', '#e6e8e080'][n]; this.g.fillRect(X + x * C, Y + y * C, C, C); }
    }
  }
}
