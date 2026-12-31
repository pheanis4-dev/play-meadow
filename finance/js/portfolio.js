// Portfolio arithmetic. `quotes` maps a symbol to {c: price, d: change today}.
import { BROKERS } from './store.js';

export function summarize(accounts, quotes, only = null) {
  const ids = BROKERS.map(b => b.id).filter(id => !only || id === only);
  const rows = new Map(), byBroker = {};
  const extras = [];
  let value = 0, cash = 0, other = 0, day = 0, cost = 0, gain = 0, unknownCost = 0, estimated = 0;
  for (const id of ids) {
    const a = accounts[id];
    byBroker[id] = a.cash + (a.other || 0);
    // What the owner says is crypto, though the broker calls it cash.
    const moved = (a.cashItems || []).filter(c => a.relabel?.[c.key]), sum = moved.reduce((t, c) => t + c.value, 0);
    extras.push(...moved.map(c => ({ kind: 'crypto', name: a.relabel[c.key], amount: 0, value: c.value })));
    extras.push(...(a.extras?.length ? a.extras : a.other ? [{ kind: 'other', name: 'Other', amount: 0, value: a.other }] : []));
    cash += Math.round((a.cash - sum) * 100) / 100; other += (a.other || 0) + sum; value += byBroker[id];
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
      if (!live) estimated++;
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
  return { value, cash, other, extras, crypto: extras.reduce((t, e) => t + (e.kind === 'crypto' ? e.value : 0), 0), day, dayPct: before > 0 ? day / before * 100 : 0, cost, gain, gainPct: cost > 0 ? gain / cost * 100 : null, unknownCost, estimated, byBroker, rows: list };
}
