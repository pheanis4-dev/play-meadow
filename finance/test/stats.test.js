import test from 'node:test';
import assert from 'node:assert/strict';
import { returns, range, avgVolume, intraday, back } from '../js/stats.js';
const bar = (k, c, v = 10) => ({ k, c, h: c + 1, l: c - 1, v });
test('dates step back to real days', () => {
  assert.equal(back('2026-03-31', { m: 1 }), '2026-02-28');
  assert.equal(back('2026-01-15', { m: 1 }), '2025-12-15');
  assert.equal(back('2024-02-29', { y: 1 }), '2023-02-28');
});
test('returns use the close before each period, and the current price', () => {
  const b = [bar('2025-12-31', 50), bar('2026-11-29', 80), bar('2026-12-22', 90), bar('2026-12-23', 100), bar('2026-12-24', 90), bar('2026-12-28', 90), bar('2026-12-29', 90), bar('2026-12-30', 95)];
  const r = returns(b, 120);
  assert.ok(Math.abs(r.d5.pct - 20) < 1e-9 && Math.abs(r.m1.pct - 50) < 1e-9 && Math.abs(r.ytd.pct - 140) < 1e-9);
  assert.equal(r.ytd.since, null);
});
test('a new stock is measured from its first day and says so', () => {
  const r = returns([bar('2026-12-28', 50), bar('2026-12-30', 75)]);
  assert.equal(r.ytd.pct, 50); assert.equal(r.d5.since, '2026-12-28');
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
