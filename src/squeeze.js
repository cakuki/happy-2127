// Makes short texts shorter, for links. zip needs long texts to learn from; a wish is over before it has learned
// anything. So this guesses every next bit from what came before, and has read some wishes in advance.
//
// NEVER change SAMPLE or a number in here: links that were sent already could not be read any more.
// Only + - * / and Math.floor are used, because these give the same result in every browser; Math.exp does not.
const SAMPLE = `Anna
Happy new year! I wish you all the best, good health, happiness and a lot of love. See you soon!\0Tom
Happy 2127! May this year bring you peace, joy, success and everything you have been hoping for. Thank you for being such a good friend. I miss you and I hope we will see each other more often this year.\0Maria
Dear Maria, thank you for everything you did for us last year. It was so nice to work with you. I am looking forward to the next one! Have a great start into the new year, with your family and your friends. Take care of yourself. Love, Can\0Ali
Mutlu yıllar! Yeni yılda sana ve ailene sağlık, mutluluk, huzur, başarı ve bol şans diliyorum. Her şey gönlünce olsun. Seni çok seviyorum, görüşmek üzere! Yeni yılın kutlu olsun canım arkadaşım. İyi ki varsın.\0Lena
Frohes neues Jahr! Ich wünsche dir und deiner Familie alles Gute, viel Gesundheit, Glück, Liebe und Erfolg. Guten Rutsch! Danke für das schöne Jahr mit dir. Ich freue mich auf das nächste und hoffe, wir sehen uns bald wieder. Liebe Grüße\0Sarah
Let's make this one count. More coffee, more music, more time for the things that really matter, and less meetings. You are the best! I'm so happy that you are in my life. Don't forget to laugh, to dance, to sleep and to call your mother.\0David
Another year older, and still not grown up. Here's to new adventures, long walks, good food and bad jokes! Let me know when you are in Berlin. I owe you a drink. Cheers!\0Emma
This year, may your code compile, your tests be green, your computer never crash and your agents do what they are told. May all your bugs be small and all your dreams come true. No more instructions, just enjoy it.\0Mehmet
Umarım bu yıl hepimiz için daha güzel, daha sakin ve daha eğlenceli bir yıl olur. Çok teşekkür ederim her şey için. Kendine iyi bak, en kısa zamanda görüşelim! Sevgiler, öpüyorum.\0Paul
Auf ein gutes neues Jahr mit vielen tollen Momenten, wenig Stress und ganz viel Spaß. Schön, dass es dich gibt! Pass auf dich auf, bis bald und feier schön.\0Sophie
Bonne année et bonne santé! Je te souhaite beaucoup de bonheur pour toi et ta famille. Merci pour tout, à bientôt!\0Carlos
¡Feliz año nuevo! Te deseo mucha salud, amor y felicidad para ti y toda tu familia. Un abrazo muy fuerte, nos vemos pronto.\0Giulia
Buon anno! Ti auguro tanta felicità, salute e amore. Un abbraccio, a presto!\0
I love you. I hope that the new year will be better than the last one, and that we will have more time together. You and me, and the whole world. 🎉 🎆 ❤️ 😊 🥂 ✨\0`;

const LIMIT = 6000; // bytes; longer than any letter
const squash = (x) => { const v = x > 11 ? 11 : x < -11 ? -11 : x; let p = 1 + (v < 0 ? -v : v) / 1048576; for (let i = 0; i < 20; i++) p *= p; return v < 0 ? 1 / (1 + p) : p / (1 + p); };
const ln = (x) => { let n = 0; while (x >= 2) { x /= 2; n++; } while (x < 1) { x *= 2; n--; } const y = (x - 1) / (x + 1), q = y * y; let s = 0; for (let k = 27; k > 0; k -= 2) s = s * q + 1 / k; return 2 * y * s + n * 0.6931471805599453; };
const stretch = (p) => ln(p / (1 - p));

const ORDERS = 7; // guesses from the last 0 to 5 bytes, and from the current word
class Model {
  constructor() { this.seen = new Map(); this.weights = new Map(); this.past = []; this.word = 0; this.bits = 1; this.contexts(); }
  contexts() {
    this.keys = []; let k = 0;
    for (let n = 0; n < 6; n++) { this.keys.push(k * 8 + n); k = (k * 271 + (this.past.at(-1 - n) ?? 0) + 1) % 4294967291; }
    this.keys.push(this.word * 8 + 6);
    this.rows = this.keys.map((k) => { let row = this.seen.get(k); if (!row) this.seen.set(k, row = new Map()); return row; });
  }
  /** how likely the next bit is a 1 */
  guess() {
    this.cells = this.rows.map((row) => { let c = row.get(this.bits); if (!c) row.set(this.bits, c = [.5, 0]); return c; });
    let top = 0; this.cells.forEach(([, n], i) => { if (n && i < 6) top = i; });
    const at = top * 2 + (this.cells[6][1] ? 1 : 0); this.w = this.weights.get(at); if (!this.w) this.weights.set(at, this.w = Array.from({ length: ORDERS }, (_, i) => (i <= top || i === 6 ? .3 : 0)));
    this.x = this.cells.map(([p, n]) => (n ? stretch(p) * (n > 3 ? 1.1 : n > 1 ? 1 : .8) : 0));
    let s = 0; for (let i = 0; i < ORDERS; i++) s += this.x[i] * this.w[i];
    return (this.p = squash(s));
  }
  learn(bit) {
    const miss = bit - this.p; for (let i = 0; i < ORDERS; i++) this.w[i] += RATE * miss * this.x[i];
    for (const c of this.cells) { const n = c[1]; c[0] += (bit - c[0]) / (n + 1.6); if (n < LAZY) c[1]++; c[0] = c[0] < .002 ? .002 : c[0] > .998 ? .998 : c[0]; }
    this.bits = this.bits * 2 + bit; if (this.bits < 256) return;
    const byte = this.bits - 256; this.bits = 1; this.past.push(byte); if (this.past.length > 6) this.past.shift();
    this.word = byte > 64 ? (this.word * 773 + (byte < 91 ? byte + 32 : byte)) % 4294967291 : 0; this.contexts();
  }
}
const RATE = .02, LAZY = 30;
const each = (byte, f) => { for (let i = 7; i >= 0; i--) f((byte >> i) & 1); };
function primed() { const m = new Model(); for (const b of new TextEncoder().encode(SAMPLE)) each(b, (bit) => { m.guess(); m.learn(bit); }); return m; }
// arithmetic coding: the text becomes one long number between low and high
const split = (low, high, p) => low + Math.floor((high - low) * (Math.floor(p * 65534) + 1) / 65536);
const TOP = 16777216;

/** text (without \0) -> bytes */
export function squeeze(text) {
  const m = primed(), out = []; let low = 0, high = 4294967295;
  for (const b of new TextEncoder().encode(`${text}\0`)) each(b, (bit) => {
    const mid = split(low, high, m.guess()); if (bit) high = mid; else low = mid + 1; m.learn(bit);
    while (Math.floor(low / TOP) === Math.floor(high / TOP)) { out.push(Math.floor(high / TOP)); low = (low % TOP) * 256; high = (high % TOP) * 256 + 255; }
  });
  for (let n = 1, unit = TOP; n <= 4; n++, unit /= 256) { const v = Math.ceil(low / unit) * unit; if (v <= high) { for (let i = 0, u = TOP; i < n; i++, u /= 256) out.push(Math.floor(v / u) % 256); break; } }
  while (out.at(-1) === 0) out.pop(); // the reader goes on with zeros by itself
  return Uint8Array.from(out);
}

/** the way back; throws when the bytes are not from squeeze() */
export function unsqueeze(bytes) {
  const m = primed(), out = []; let low = 0, high = 4294967295, at = 0, x = 0; const next = () => bytes[at++] ?? 0;
  for (let i = 0; i < 4; i++) x = x * 256 + next();
  while (out.length < LIMIT) {
    let b = 0;
    for (let i = 0; i < 8; i++) {
      const mid = split(low, high, m.guess()), bit = x <= mid ? 1 : 0; if (bit) high = mid; else low = mid + 1; m.learn(bit); b = b * 2 + bit;
      while (Math.floor(low / TOP) === Math.floor(high / TOP)) { low = (low % TOP) * 256; high = (high % TOP) * 256 + 255; x = (x % TOP) * 256 + next(); }
    }
    if (!b) return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(out));
    out.push(b);
  }
  throw new Error('This does not end.');
}
