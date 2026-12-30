// Returns, ranges and volume worked out from daily bars: {k: 'YYYY-MM-DD', c, h, l, v}, oldest first.
const back = (k, { y = 0, m = 0 }) => {
  const [Y, M, D] = k.split('-').map(Number), last = new Date(Date.UTC(Y - y, M - m, 0)).getUTCDate();
  return new Date(Date.UTC(Y - y, M - 1 - m, Math.min(D, last))).toISOString().slice(0, 10);
};
export { back };

export function returns(bars, now) {
  if (bars.length < 2) return null;
  const end = bars.at(-1), price = now || end.c, before = d => bars.findLast(b => b.k <= d);
  const row = b => ({ pct: (price / (b || bars[0]).c - 1) * 100, since: b ? null : bars[0].k }); // since: the stock is newer than the period
  // Five days means the last five sessions with today included, as CNBC and the 5D chart count them.
  return { d5: row(bars.at(-5)), m1: row(before(back(end.k, { m: 1 }))), ytd: row(before(`${end.k.slice(0, 4) - 1}-12-31`)) };
}

export function range(bars, years) {
  if (!bars.length) return null;
  const from = back(bars.at(-1).k, { y: years }), w = bars.filter(b => b.k > from);
  const hi = w.reduce((a, b) => (b.h > a.h ? b : a)), lo = w.reduce((a, b) => (b.l < a.l ? b : a));
  return { hi: hi.h, hiDay: hi.k, lo: lo.l, loDay: lo.k };
}

export const avgVolume = (bars, n) => { const w = bars.slice(-n); return w.length ? w.reduce((s, b) => s + b.v, 0) / w.length : null; };

// Five-minute bars {k: 'YYYY-MM-DD HH:MM:SS', c, v} in New York time, split into regular and extended hours.
const regular = b => { const t = b.k.slice(11, 16); return t >= '09:30' && t < '16:00'; };
export function intraday(bars) {
  const reg = bars.filter(regular), days = [...new Set(reg.map(b => b.k.slice(0, 10)))].slice(-5), end = bars.at(-1);
  let ext = null;
  if (end && !regular(end)) {
    const day = end.k.slice(0, 10), after = end.k.slice(11, 16) >= '16:00';
    const run = bars.filter(b => b.k.startsWith(day) && !regular(b) && (b.k.slice(11, 16) >= '16:00') === after);
    ext = { price: end.c, volume: run.reduce((s, b) => s + b.v, 0) };
  }
  return { day: reg.filter(b => b.k.startsWith(days.at(-1))), week: reg.filter(b => days.includes(b.k.slice(0, 10))), ext };
}
