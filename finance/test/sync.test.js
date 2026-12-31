import test from 'node:test';
import assert from 'node:assert/strict';
import { db, clean, backup } from '../js/store.js';
import { apply, words } from '../js/sync.js';
import { summarize } from '../js/portfolio.js';
test('a sync replaces connected accounts, keeps the rest, and survives errors', () => {
  db.accounts.sofi.holdings = [{ symbol: 'T', shares: 1, cost: null, price: 20 }];
  apply({ m1: { holdings: [{ symbol: 'VTI', shares: 2, cost: 400, price: 300 }], cash: 10, other: 5, asOf: '2026-12-30' } });
  assert.equal(db.accounts.m1.auto, true); assert.equal(db.accounts.sofi.auto, false); assert.equal(db.accounts.sofi.holdings.length, 1);
  assert.equal(summarize(db.accounts, {}).value, 635);
  apply({ m1: { error: 'plaid:ITEM_LOGIN_REQUIRED' } });
  assert.equal(db.accounts.m1.holdings.length, 1); assert.match(words(db.accounts.m1.issue), /new sign-in/);
});
test('the passcode never goes into a backup, and only https servers are kept', () => {
  db.server = { url: 'https://a.b.workers.dev', pass: 'hidden-pass' };
  assert.ok(!backup().includes('hidden-pass'));
  assert.equal(clean({ server: { url: 'http://x.test', pass: 'a' } }).server, null);
});
test('bad data from a server is dropped, not shown', () => {
  apply({ m1: { holdings: [{ symbol: '<img src=x>', shares: 1 }, { symbol: 'VTI', shares: '9' }, { symbol: 'VOO', shares: 1, cost: null, price: 5 }], cash: '<b>', other: null, asOf: '<i>' } });
  const a = db.accounts.m1; assert.deepEqual(a.holdings.map(h => h.symbol), ['VOO']); assert.equal(a.cash, 0); assert.equal(a.asOf, null);
});
test('bitcoin follows its live price, unless that price makes no sense', () => {
  apply({ m1: { holdings: [], cash: 2.58, other: 2677.74, extras: [{ kind: 'crypto', name: 'Bitcoin', code: 'BTC', amount: 0.05253601, value: 2677.74 }], asOf: '2026-12-30' } });
  const at = q => summarize(db.accounts, q, 'm1');
  const s = at({ 'COIN:BTC': { c: 52000, d: 1000, dp: 1.96 } });
  assert.ok(Math.abs(s.crypto - 2731.87) < 0.01); assert.ok(Math.abs(s.value - 2734.45) < 0.01); assert.ok(Math.abs(s.day - 52.54) < 0.01); assert.equal(s.cash, 2.58);
  assert.equal(at({}).crypto, 2677.74); assert.equal(at({ 'COIN:BTC': { c: 3, d: 0 } }).crypto, 2677.74);
});
