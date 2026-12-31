import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { Vault, simplify, visitor, tidyNews } from '../src/index.js';

const APP = 'https://app.test', PASS = 'correct horse battery';
function setup(plaid, extra = {}) {
  const m = new Map(), storage = { get: async k => structuredClone(m.get(k)), put: async (k, v) => void m.set(k, structuredClone(v)), delete: async k => void [k].flat().forEach(x => m.delete(x)) };
  const env = { APP_ORIGIN: APP, PLAID_ENV: 'production', PASSCODE: PASS, PLAID_CLIENT_ID: 'id', PLAID_SECRET: 'top-secret', ...extra }, vault = new Vault({ storage }, env), calls = [];
  env.VAULT = { idFromName: x => x, get: () => ({ fetch: (u, o) => vault.fetch(new Request(u, o)) }) };
  globalThis.fetch = async (u, o) => { const p = new URL(u).pathname, b = JSON.parse(o.body); calls.push([p, b]); const [s, j] = plaid(p, b); return Response.json(j, { status: s }); };
  const call = async (path, body = {}, { pass = PASS, origin = APP, method = 'POST', ip = '1' } = {}) => { const r = await worker.fetch(new Request('https://srv.test' + path, { method, body: method === 'POST' ? JSON.stringify(body) : undefined, headers: { 'Content-Length': String(JSON.stringify(body).length), Origin: origin, Authorization: 'Bearer ' + pass, 'CF-Connecting-IP': ip } }), env); return { status: r.status, body: r.status === 204 ? null : await r.json(), text: '' }; };
  return { call, calls, m };
}
const H = { accounts: [{ account_id: 'a', type: 'investment' }, { account_id: 'b', type: 'investment' }, { account_id: 'bank', type: 'depository' }],
  securities: [{ security_id: 'v', ticker_symbol: 'VTI', type: 'etf' }, { security_id: 'k', ticker_symbol: 'BRK B', type: 'equity' }, { security_id: 'c', ticker_symbol: 'CUR:USD', type: 'cash', is_cash_equivalent: true }, { security_id: 'x', ticker_symbol: 'BTC', type: 'cryptocurrency' }],
  holdings: [{ account_id: 'a', security_id: 'v', quantity: 2, cost_basis: 400, institution_price: 300, institution_value: 600, institution_price_as_of: '2026-12-29' }, { account_id: 'b', security_id: 'v', quantity: 1.5, cost_basis: 350, institution_price: 300, institution_value: 450 },
    { account_id: 'a', security_id: 'k', quantity: 1, cost_basis: null, institution_price: 500, institution_value: 500 }, { account_id: 'a', security_id: 'c', quantity: 25.5, institution_price: 1, institution_value: 25.5 }, { account_id: 'a', security_id: 'x', quantity: 0.1, institution_price: 50000, institution_value: 5000 }, { account_id: 'bank', security_id: 'c', quantity: 9, institution_value: 9 }] };

test('holdings are merged, and cash and crypto kept apart', () => {
  assert.deepEqual(simplify(H), { holdings: [{ symbol: 'VTI', shares: 3.5, cost: 750, price: 300 }, { symbol: 'BRK.B', shares: 1, cost: null, price: 500 }], cash: 25.5, other: 5000, extras: [{ kind: 'crypto', name: 'Bitcoin', amount: 0.1, value: 5000 }], cashItems: [{ key: '||CUR:USD', name: '', ticker: 'CUR:USD', type: 'cash', account: '', accountType: '', price: 1, amount: 25.5, available: null, value: 25.5 }], foreign: 0, asOf: '2026-12-29' });
});
test('nothing answers without the passcode, and guessing is locked out per address', async () => {
  const { call, calls } = setup(() => [200, {}]);
  for (let i = 0; i < 10; i++) assert.equal((await call('/sync', {}, { pass: 'wrong' })).status, 401);
  assert.equal((await call('/sync')).body.error, 'locked');
  assert.equal((await call('/sync', {}, { ip: '2' })).status, 200);
  assert.equal(calls.length, 0);
});
test('switching IPv6 addresses does not avoid the lockout', async () => {
  assert.equal(visitor('2001:db8:0:7::1'), visitor('2001:0db8:0000:0007:aaaa:bbbb:cccc:dddd'));
  assert.notEqual(visitor('2001:db8:0:7::1'), visitor('2001:db8:0:8::1')); assert.equal(visitor('203.0.113.9'), '203.0.113.9');
  const { call } = setup(() => [200, {}]);
  for (let i = 0; i < 10; i++) await call('/sync', {}, { pass: 'wrong', ip: '2001:db8:0:7::' + i });
  assert.equal((await call('/sync', {}, { ip: '2001:db8:0:7::ff' })).status, 429);
});
test('oversized requests are refused', async () => { assert.equal((await setup(() => []).call('/connect', { broker: 'x'.repeat(3000) })).status, 413); });
test('other websites, missing keys and short passcodes are refused', async () => {
  assert.equal((await setup(() => []).call('/sync', {}, { origin: 'https://evil.test' })).status, 403);
  assert.equal((await setup(() => [], { PLAID_SECRET: '' }).call('/sync')).body.error, 'no-plaid-secret');
  assert.equal((await setup(() => [], { PLAID_CLIENT_ID: ' ' }).call('/sync')).body.error, 'no-plaid-id');
  assert.equal((await setup(() => [], { PASSCODE: '' }).call('/sync')).body.error, 'no-passcode');
  assert.equal((await setup(() => [], { PLAID_SECRET: '' }).call('/sync', {}, { pass: 'wrong' })).body.error, 'passcode');
  assert.equal((await setup(() => [], { PASSCODE: PASS + '\n' }).call('/sync')).status, 200);
  assert.equal((await setup(() => [], { PASSCODE: 'short' }).call('/sync', {}, { pass: 'short' })).body.error, 'short-passcode');
  assert.equal((await setup(() => []).call('/sync', {}, { method: 'OPTIONS' })).status, 204);
  assert.equal((await setup(() => []).call('/connect', { broker: '__proto__' })).status, 400);
});
test('connect, sign in, sync, repair and disconnect', async () => {
  let sessions = [], login = false;
  const { call, calls, m } = setup((p, b) => ({
    '/link/token/create': [200, { link_token: 'link-1', hosted_link_url: 'https://secure.plaid.com/hl/1' }],
    '/link/token/get': [200, { link_sessions: sessions }],
    '/item/public_token/exchange': [200, { access_token: 'access-SECRET' }],
    '/investments/holdings/get': login ? [400, { error_code: 'ITEM_LOGIN_REQUIRED' }] : [200, H],
    '/item/remove': [200, {}],
  }[p]));
  assert.equal((await call('/connect', { broker: 'robinhood' })).body.url, 'https://secure.plaid.com/hl/1');
  assert.deepEqual(calls[0][1].products, ['investments']);
  assert.equal((await call('/finish', { broker: 'robinhood' })).body.state, 'waiting');
  sessions = [{ finished_at: 'x', results: null }];
  assert.equal((await call('/finish', { broker: 'robinhood' })).body.state, 'stopped');
  sessions.push({ finished_at: 'y', results: { item_add_results: [{ public_token: 'pub', institution: { name: 'Robinhood' } }] } });
  const s = await call('/sync');
  assert.equal(s.body.brokers.robinhood.holdings.length, 2);
  assert.ok(!/SECRET|top-secret|access|account_id/.test(JSON.stringify(s.body)));
  assert.equal((await call('/finish', { broker: 'robinhood' })).body.state, 'done');
  login = true;
  assert.equal((await call('/sync')).body.brokers.robinhood.error, 'plaid:ITEM_LOGIN_REQUIRED');
  await call('/connect', { broker: 'robinhood' });
  const again = calls.findLast(c => c[0] === '/link/token/create')[1];
  assert.equal(again.access_token, 'access-SECRET'); assert.equal(again.products, undefined);
  sessions = [{ finished_at: 'z', results: { item_add_results: [] } }]; login = false;
  assert.equal((await call('/finish', { broker: 'robinhood' })).body.state, 'done');
  assert.equal(calls.filter(c => c[0] === '/item/public_token/exchange').length, 1);
  await call('/disconnect', { broker: 'robinhood' });
  assert.equal(calls.at(-1)[0], '/item/remove'); assert.equal(m.size, 0);
});
test('a failed removal keeps the connection on record', async () => {
  const { call, m } = setup(() => [500, { error_code: 'INTERNAL_SERVER_ERROR' }]);
  m.set('item:m1', { token: 't' });
  assert.equal((await call('/disconnect', { broker: 'm1' })).status, 502); assert.ok(m.has('item:m1'));
});
test('headlines carry pictures, are remembered, and need the passcode', async () => {
  const { call } = setup(() => []); let n = 0;
  globalThis.fetch = async () => { n++; return Response.json({ news: [{ title: 'A', link: 'https://x.test/a', publisher: 'P', providerPublishTime: 5, thumbnail: { resolutions: [{ url: 'https://i.test/s', width: 140 }, { url: 'https://i.test/b', width: 1400 }] } }, { title: 'B', link: 'https://x.test/b', providerPublishTime: 9 }] }); };
  const r = await call('/news'); assert.deepEqual(r.body.news.map(x => [x.headline, x.image, x.thumb]), [['B', '', ''], ['A', 'https://i.test/b', 'https://i.test/s']]);
  await call('/news'); assert.equal(n, 3);
  assert.equal((await call('/news', { symbol: 'x&y' })).status, 400);
  assert.equal((await call('/news', {}, { pass: 'wrong' })).status, 401);
  globalThis.fetch = async () => new Response('no', { status: 429 });
  assert.equal((await call('/news', { symbol: 'NVDA' })).body.error, 'news');
  assert.deepEqual(tidyNews([{ title: 5 }, {}]), []);
});
test("a stock's page gets stories about that stock", async () => {
  const { call } = setup(() => []), n = (title, relatedTickers) => ({ title, link: 'https://x.test/' + title, providerPublishTime: 5, relatedTickers });
  globalThis.fetch = async () => Response.json({ news: [n('own', ['BRK-B', 'AAPL']), n('other', ['AKAM']), n('none')] });
  assert.deepEqual((await call('/news', { symbol: 'BRK.B' })).body.news.map(x => x.headline), ['own']);
  assert.equal((await call('/news')).body.news.length, 3);
  globalThis.fetch = async () => Response.json({ news: [n('1', ['T']), n('2', ['A', 'T']), n('3', ['A', 'B', 'T']), n('far', ['A', 'B', 'C', 'T'])] });
  assert.deepEqual((await call('/news', { symbol: 'T' })).body.news.map(x => x.headline), ['1', '2', '3']);
});
test('key names work however a phone capitalizes them, and the exact name wins', async () => {
  const none = { PASSCODE: undefined, PLAID_CLIENT_ID: undefined, PLAID_SECRET: undefined };
  assert.equal((await setup(() => [], { ...none, Passcode: PASS + ' ', Plaid_client_id: 'a', 'Plaid secret': 'b' }).call('/sync')).status, 200);
  assert.equal((await setup(() => [], { Passcode: 'another long passcode' }).call('/sync', {}, { pass: 'another long passcode' })).status, 401);
  assert.equal((await setup(() => [], { ...none, Pass: PASS }).call('/sync')).body.error, 'no-passcode');
});
test('crypto that a broker files as cash is not cash', () => {
  const run = (h, s, a = {}) => simplify({ accounts: [{ account_id: 'a', type: 'investment', name: 'Individual', ...a }], securities: [{ security_id: 's', type: 'cash', is_cash_equivalent: true, ...s }], holdings: [{ account_id: 'a', security_id: 's', quantity: 0.026, institution_price: null, institution_value: 2600, ...h }] });
  for (const [h, s, a, name] of [
    [{}, { ticker_symbol: 'CUR:BTC', name: 'Bitcoin' }, {}, 'Bitcoin'], [{ unofficial_currency_code: 'BTC' }, {}, {}, 'Bitcoin'], [{}, { ticker_symbol: 'BTC' }, {}, 'Bitcoin'],
    [{ institution_price: 100000 }, { name: 'Bitcoin' }, {}, 'Bitcoin'], [{ institution_price: 1, quantity: 2600 }, { ticker_symbol: 'CUR:USD', name: 'U S Dollar' }, { name: 'Robinhood Crypto' }, 'Crypto'], [{}, { type: null, name: 'Bitcoin' }, {}, 'Bitcoin'],
    [{}, { type: 'other', ticker_symbol: 'BTC' }, {}, 'Bitcoin'], [{ quantity: 0.05253601, institution_price: 1 }, { ticker_symbol: 'CUR:USD', name: 'US Dollar' }, {}, 'Crypto'], [{ quantity: 0.05253601 }, { name: '' }, {}, 'Crypto'],
  ]) { const r = run(h, s, a); assert.equal(r.cash, 0, JSON.stringify([h, s, a])); assert.equal(r.other, 2600); assert.deepEqual([r.extras[0].kind, r.extras[0].name], ['crypto', name]); }
  assert.equal(run({ institution_price: 1, quantity: 2600 }, { ticker_symbol: 'CUR:USD', name: 'U S Dollar' }).cash, 2600);
  assert.equal(run({ institution_price: 1, quantity: 2600 }, { type: 'mutual fund', ticker_symbol: 'SPAXX', name: 'Government Money Market' }).cash, 2600);
  assert.equal(run({ institution_price: 60 }, { type: 'etf', is_cash_equivalent: false, ticker_symbol: 'IBIT', name: 'iShares Bitcoin Trust' }).holdings[0].symbol, 'IBIT');
});
test("a little cash beside bitcoin, as on the owner's account", () => {
  const h = (security_id, quantity, institution_value) => ({ account_id: 'a', security_id, quantity, institution_price: institution_value / quantity, institution_value });
  const r = simplify({ accounts: [{ account_id: 'a', type: 'investment' }], securities: [{ security_id: 'u', type: 'cash', ticker_symbol: 'CUR:USD' }, { security_id: 'b', type: 'cash', ticker_symbol: 'CUR:BTC' }, { security_id: 'x', type: 'cash', ticker_symbol: 'CUR:XRP' }], holdings: [h('u', 2.58, 2.58), h('b', 0.05253601, 2681.15), h('x', 0.000514, 0.0011)] });
  assert.equal(r.cash, 2.58); assert.deepEqual(r.extras[0], { kind: 'crypto', name: 'Bitcoin', amount: 0.05253601, value: 2681.15 });
  const same = simplify({ accounts: [{ account_id: 'a', type: 'investment' }], securities: [{ security_id: 'u', type: 'cash' }], holdings: [h('u', 2.58, 2.58), h('u', 2681.15, 2681.15)] });
  assert.deepEqual(same.cashItems.map(c => [c.key, c.value]), [['||', 2681.15], ['||#2', 2.58]]);
});
