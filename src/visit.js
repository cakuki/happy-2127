// He stays for five minutes in an hour. How long he has been looked at, and when he will be back, is kept in this
// browser only (localStorage), so closing the card does not start the five minutes again.
const MINUTE = 60_000, HOUR = 60 * MINUTE, KEY = 'happy-2127';
export const STAY = 5 * MINUTE;

/** a drawer in localStorage; where that is not allowed, it lasts as long as the page */
export function drawer(name, given) {
  let memory = null; const store = { getItem: (k) => (given ?? localStorage).getItem(k), setItem: (k, v) => (given ?? localStorage).setItem(k, v) }; // even naming it can throw
  return {
    get() { try { return JSON.parse(store.getItem(`${KEY}:${name}`)) ?? memory; } catch { return memory; } },
    set(v) { memory = v; try { store.setItem(`${KEY}:${name}`, JSON.stringify(v)); } catch { /* private window */ } },
  };
}

export class Visit {
  constructor(kept, clock = Date.now) { this.kept = kept; this.clock = clock; }

  /** { from: start of the hour, seen: milliseconds looked at, back: when he returns, or 0 } */
  get state() {
    const now = this.clock(), v = this.kept.get(), fresh = { from: now, seen: 0, back: 0 };
    if (!v || ![v.from, v.seen, v.back].every(Number.isFinite)) return fresh;
    if (v.back) return now < v.back && v.back - now <= HOUR ? v : fresh; // a clock that was changed must not lock him out
    return now >= v.from && now - v.from < HOUR ? v : fresh;
  }

  /** the card was on the screen for this long */
  look(ms) { const v = this.state; if (!v.back) this.kept.set({ ...v, seen: v.seen + ms }); }
  get over() { const v = this.state; return !v.back && v.seen >= STAY; }

  /** he goes, and is back on a full minute, so that the time on the note is exact */
  leave() { const v = this.state; if (!v.back) this.kept.set({ ...v, back: Math.ceil((this.clock() + HOUR - STAY) / MINUTE) * MINUTE }); return this.state.back; }
  get back() { return this.state.back; }
}

/** 16:41, or 4:41 where people count to twelve. He is back within the hour, so it needs no am or pm. */
export function oClock(ms, locale) {
  const d = new Date(ms), h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0');
  return new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hour12 ? `${h % 12 || 12}:${m}` : `${String(h).padStart(2, '0')}:${m}`;
}
