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
test('cash the owner says is bitcoin stays bitcoin after the next sync', () => {
  const m1 = v => ({ m1: { holdings: [], cash: v + 50, other: 0, extras: [], cashItems: [{ key: 'k', name: 'U S Dollar', value: v }, { key: 'j', value: 50 }], asOf: '2026-12-30' } });
  apply(m1(2600)); db.accounts.m1.relabel = { k: 'Bitcoin' }; apply(m1(2700));
  const s = summarize(clean(JSON.parse(backup())).accounts, {}, 'm1');
  assert.equal(s.cash, 50); assert.equal(s.crypto, 2700); assert.equal(s.value, 2750); assert.deepEqual(s.extras.map(e => [e.name, e.value]), [['Bitcoin', 2700]]);
});
