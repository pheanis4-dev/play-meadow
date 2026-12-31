import test from 'node:test';
import assert from 'node:assert/strict';
import { versus, insiders, range, avgVolume, intraday, back } from '../js/stats.js';
const bar = (k, c, v = 10) => ({ k, c, h: c + 1, l: c - 1, v });
test('dates step back to real days', () => {
  assert.equal(back('2026-03-31', { m: 1 }), '2026-02-28');
  assert.equal(back('2026-01-15', { m: 1 }), '2025-12-15');
  assert.equal(back('2024-02-29', { y: 1 }), '2023-02-28');
});
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
test('returns use the close before each period, beside the S&P 500 over the same dates', () => {
  const b = [bar('2023-12-29', 40), bar('2025-12-31', 50), bar('2026-11-29', 80), bar('2026-12-22', 90), bar('2026-12-23', 100), bar('2026-12-24', 90), bar('2026-12-28', 90), bar('2026-12-29', 90), bar('2026-12-30', 95)];
  const r = Object.fromEntries(versus(b, 120, b.map(x => ({ ...x, c: 100 })), 110).map(x => [x.name, x]));
  near(r['5 days'].pct, 20); near(r['1 month'].pct, 50); near(r['Year to date'].pct, 140); near(r['3 years'].pct, 200); near(r['3 years'].sp, 10);
  assert.equal(r['Year to date'].since, null); assert.equal(r['5 years'], undefined);
});
test('a new stock is measured from its first day, and the S&P 500 from the same day', () => {
  const sp = [bar('2025-12-31', 50), bar('2026-12-28', 100), bar('2026-12-30', 110)], r = versus([bar('2026-12-28', 50), bar('2026-12-30', 75)], null, sp);
  assert.deepEqual(r.map(x => x.name), ['5 days', '1 month', 'Year to date']); near(r[2].pct, 50); near(r[2].sp, 10); assert.equal(r[0].since, '2026-12-28');
  assert.equal(versus([bar('2026-12-28', 50), bar('2026-12-30', 75)], null, null)[0].sp, null);
});
test('insider trades: only open-market ones, joined by day, repeats dropped', () => {
  const t = (o) => ({ name: 'DOE JANE', transactionDate: '2026-12-01', transactionCode: 'S', change: -100, share: 900, transactionPrice: 10, ...o });
  const r = insiders([t(), t(), t({ change: -50, share: 850 }), t({ transactionCode: 'A', change: 500 }), t({ transactionDate: '2026-01-01' }), t({ name: 'ROE', transactionCode: 'P', change: 20, transactionDate: '2026-12-05', transactionPrice: 0 })], '2026-06-30');
  assert.deepEqual(r, [{ name: 'ROE', date: '2026-12-05', buy: true, shares: 20, value: null }, { name: 'DOE JANE', date: '2026-12-01', buy: false, shares: 150, value: 1500 }]);
  assert.deepEqual(insiders(undefined, ''), []);
});
test('ranges keep to their years', () => {
  const b = [bar('2015-01-02', 500), bar('2020-01-02', 5), bar('2026-02-02', 40), bar('2026-12-30', 30)];
  assert.deepEqual(range(b, 1), { hi: 41, hiDay: '2026-02-02', lo: 29, loDay: '2026-12-30' });
  assert.equal(range(b, 10).lo, 4); assert.equal(range(b, 10).hi, 41);
  assert.equal(avgVolume([bar('a', 1, 10), bar('b', 1, 30)], 10), 20);
});
test('extended hours are kept apart from the regular day', () => {
  const b = ['2026-12-29 15:55:00', '2026-12-30 08:00:00', '2026-12-30 09:30:00', '2026-12-30 15:55:00', '2026-12-30 16:00:00', '2026-12-30 17:00:00'].map((k, i) => ({ k, c: i, v: 1 }));
  const r = intraday(b);
  assert.equal(r.day.length, 2); assert.equal(r.week.length, 3); assert.deepEqual(r.ext, { price: 5, volume: 2 });
  assert.equal(intraday(b.slice(0, 4)).ext, null);
});
