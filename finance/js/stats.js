// Returns, ranges and volume worked out from daily bars: {k: 'YYYY-MM-DD', c, h, l, v}, oldest first.
const back = (k, { y = 0, m = 0 }) => {
  const [Y, M, D] = k.split('-').map(Number), last = new Date(Date.UTC(Y - y, M - m, 0)).getUTCDate();
  return new Date(Date.UTC(Y - y, M - 1 - m, Math.min(D, last))).toISOString().slice(0, 10);
};
export { back };

// Each period's price change beside the S&P 500 fund's over the same dates. A period longer than a year needs a price from that far back.
export function versus(bars, now, sp, spNow) {
  if (!bars || bars.length < 2) return [];
  const end = bars.at(-1), price = now || end.c, first = bars[0], before = (b, d) => b.findLast(x => x.k <= d), out = [];
  const add = (name, base, whole) => {
    if (!base && whole) return;
    const b = base || first, s = sp?.length ? before(sp, b.k) : null;
    out.push({ name, pct: (price / b.c - 1) * 100, sp: s ? ((spNow || sp.at(-1).c) / s.c - 1) * 100 : null, since: base ? null : first.k });
  };
  // Five days means the last five sessions with today included, as CNBC and the 5D chart count them.
  add('5 days', bars.at(-5)); add('1 month', before(bars, back(end.k, { m: 1 }))); add('Year to date', before(bars, `${end.k.slice(0, 4) - 1}-12-31`));
  for (const n of [1, 3, 5, 10]) add(`${n} year${n > 1 ? 's' : ''}`, before(bars, back(end.k, { y: n })), true);
  return out;
}

// Insiders' own trades in the open market. Grants, gifts and shares withheld for tax say little, so they are left out.
export function insiders(list, from) {
  const seen = new Set(), days = new Map();
  for (const t of Array.isArray(list) ? list : []) {
    if (!['P', 'S'].includes(t.transactionCode) || t.isDerivative || !t.change || !t.name || !(t.transactionDate >= from)) continue;
    const id = [t.name, t.transactionDate, t.transactionCode, t.change, t.transactionPrice, t.share].join('|');
    if (seen.has(id)) continue; // an amended filing repeats the trade
    seen.add(id);
    const k = [t.name, t.transactionDate, t.transactionCode].join('|'), n = Math.abs(t.change), d = days.get(k) || { name: t.name, date: t.transactionDate, buy: t.transactionCode === 'P', shares: 0, value: 0 };
    d.shares += n; d.value = d.value === null || !(t.transactionPrice > 0) ? null : d.value + n * t.transactionPrice;
    days.set(k, d);
  }
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date) || b.shares - a.shares);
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
