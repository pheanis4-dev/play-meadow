// Portfolio arithmetic. `quotes` maps a symbol to {c: price, d: change today}.
import { BROKERS } from './store.js';

// A coin's live price is used only when it is near the broker's own, in case two coins share a code.
function priced(e, quotes) {
  const q = e.kind === 'crypto' && e.code && e.amount > 0 ? quotes['COIN:' + e.code] : null, last = e.value / e.amount;
  if (!q || !(q.c > 0) || (e.value >= 1 && (q.c > last * 2 || q.c < last / 2))) return e;
  return { ...e, value: q.c * e.amount, day: (q.d || 0) * e.amount, price: q.c, dp: q.dp };
}

export function summarize(accounts, quotes, only = null) {
  const ids = BROKERS.map(b => b.id).filter(id => !only || id === only);
  const rows = new Map(), byBroker = {};
  const extras = [];
  let value = 0, cash = 0, other = 0, day = 0, cost = 0, gain = 0, unknownCost = 0, estimated = 0;
  const notLive = new Set();
  for (const id of ids) {
    const a = accounts[id];
    const list = (a.extras?.length ? a.extras : a.other ? [{ kind: 'other', name: 'Other', amount: 0, value: a.other }] : []).map(e => priced(e, quotes));
    const rest = list.reduce((t, e) => t + e.value, 0);
    byBroker[id] = a.cash + rest;
    extras.push(...list);
    day += list.reduce((t, e) => t + (e.day || 0), 0);
    cash += a.cash; other += rest; value += byBroker[id];
    for (const h of a.holdings) {
      const q = quotes[h.symbol], live = q?.c > 0;
      const price = live ? q.c : h.price ?? (h.cost !== null ? h.cost / h.shares : 0);
      const v = price * h.shares, d = live ? (q.d || 0) * h.shares : 0;
      const e = rows.get(h.symbol) || { symbol: h.symbol, shares: 0, value: 0, day: 0, cost: 0, price, live, dp: live ? q.dp : null, brokers: [] };
      rows.set(h.symbol, e);
      e.shares += h.shares; e.value += v; e.day += d; e.brokers.push(id);
      e.cost = e.cost === null || h.cost === null ? null : e.cost + h.cost;
      byBroker[id] += v; value += v; day += d;
      if (h.cost !== null) { cost += h.cost; gain += v - h.cost; } else unknownCost++;
      if (!live) { estimated++; notLive.add(h.symbol); }
    }
  }
  const list = [...rows.values()];
  for (const r of list) {
    r.price = r.shares ? r.value / r.shares : r.price;
    r.gain = r.cost === null ? null : r.value - r.cost;
    r.gainPct = r.cost > 0 ? r.gain / r.cost * 100 : null;
    r.weight = value ? r.value / value * 100 : 0;
  }
  list.sort((a, b) => b.value - a.value);
  const before = value - day;
  return { value, cash, other, extras, crypto: extras.reduce((t, e) => t + (e.kind === 'crypto' ? e.value : 0), 0), day, dayPct: before > 0 ? day / before * 100 : 0, cost, gain, gainPct: cost > 0 ? gain / cost * 100 : null, unknownCost, estimated, notLive: [...notLive], byBroker, rows: list };
}
