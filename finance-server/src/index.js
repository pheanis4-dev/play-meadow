// Tickerbook's private server. It keeps the Plaid keys and connections, and hands the app holdings only.
// It asks Plaid for investments and nothing else, so it cannot trade, move money or see account numbers.
const BROKERS = { m1: 'M1 Finance', robinhood: 'Robinhood', wealthfront: 'Wealthfront', sofi: 'SoFi' };
const MIN_PASSCODE = 16, TRIES = 10, WINDOW = 15 * 60e3;

class Problem extends Error { constructor(code, status = 400) { super(code); this.code = code; this.status = status; } }

async function same(a, b) {
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

const DONE = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tickerbook</title><style>body{font:18px/1.5 system-ui,sans-serif;margin:18vh auto;max-width:22em;padding:0 20px;color:#14201d}</style><h1>All done here</h1><p>Close this page and go back to Tickerbook. Your holdings will appear there.</p></html>`;

// Phones capitalize names and pasted keys carry stray spaces, so `Passcode` counts as PASSCODE and values are trimmed.
function tidy(env) {
  const out = { ...env };
  for (const want of ['PASSCODE', 'PLAID_CLIENT_ID', 'PLAID_SECRET']) {
    const like = Object.keys(env).filter(k => k.trim().toUpperCase().replace(/[\s-]+/g, '_') === want).sort((a, b) => (b === want) - (a === want));
    out[want] = like.map(k => (typeof env[k] === 'string' ? env[k].trim() : '')).find(Boolean) || '';
  }
  return out;
}

export default {
  async fetch(req, raw) {
    const env = tidy(raw), url = new URL(req.url), origin = req.headers.get('Origin');
    if (url.pathname === '/done') return new Response(DONE, { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" } });
    const cors = { 'access-control-allow-origin': env.APP_ORIGIN, vary: 'Origin', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
    const reply = (body, status = 200) => Response.json(body, { status, headers: cors });
    if (origin !== env.APP_ORIGIN) return reply({ error: 'origin' }, 403);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '86400' } });
    if (req.method !== 'POST') return reply({ error: 'method' }, 405);
    if (!env.PASSCODE) return reply({ error: 'no-passcode' }, 503);
    if (env.PASSCODE.length < MIN_PASSCODE) return reply({ error: 'short-passcode' }, 503);
    // One object holds everything, so two requests can never create two connections at once.
    const vault = env.VAULT.get(env.VAULT.idFromName('owner'));
    if (!(Number(req.headers.get('Content-Length')) <= 2000)) return reply({ error: 'bad-request' }, 413);
    const body = (await req.text()).slice(0, 2000);
    const r = await vault.fetch('https://vault' + url.pathname, { method: 'POST', body, headers: { authorization: req.headers.get('Authorization') || '', 'x-ip': req.headers.get('CF-Connecting-IP') || 'unknown', 'x-done': url.origin + '/done' } });
    return reply(await r.json(), r.status);
  },
};

// One home or phone line owns a whole block of IPv6 addresses, so the block counts as one visitor.
export function visitor(ip) {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [a, b] = ip.toLowerCase().split('::'), head = a ? a.split(':') : [], tail = b ? b.split(':') : [];
  const all = b === undefined ? head : [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail];
  return all.slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

export class Vault {
  constructor(state, env) { this.db = state.storage; this.env = tidy(env); this.news = new Map(); this.line = Promise.resolve(); }

  // Requests run one at a time, except headlines, which should not wait for a broker.
  fetch(req) {
    if (new URL(req.url).pathname === '/news') return this.handle(req);
    const run = this.line.then(() => this.handle(req));
    this.line = run.catch(() => {});
    return run;
  }

  async handle(req) {
    try {
      await this.admit(req);
      let b = {};
      try { b = JSON.parse(await req.text() || '{}'); } catch { throw new Problem('bad-request'); }
      const path = new URL(req.url).pathname, id = b.broker;
      if (path === '/news') return Response.json({ news: await this.headlines(b.symbol) });
      if (!this.env.PLAID_CLIENT_ID) throw new Problem('no-plaid-id', 503);
      if (!this.env.PLAID_SECRET) throw new Problem('no-plaid-secret', 503);
      if (path === '/sync') return Response.json(await this.sync());
      if (!Object.hasOwn(BROKERS, id ?? '')) throw new Problem('bad-request');
      if (path === '/connect') return Response.json(await this.connect(id, req.headers.get('x-done')));
      if (path === '/finish') return Response.json({ state: await this.finish(id) });
      if (path === '/disconnect') return Response.json(await this.disconnect(id));
      throw new Problem('not-found', 404);
    } catch (e) {
      if (!(e instanceof Problem)) console.error('unexpected', e?.message);
      return Response.json({ error: e.code || 'server' }, { status: e.status || 500 });
    }
  }

  async admit(req) {
    const key = 'fail:' + visitor(req.headers.get('x-ip')), now = Date.now();
    let f = await this.db.get(key);
    if (f && now - f.t > WINDOW) f = null;
    if (f?.n >= TRIES) throw new Problem('locked', 429);
    if (await same(req.headers.get('authorization'), 'Bearer ' + this.env.PASSCODE)) { if (f) await this.db.delete(key); return; }
    await this.db.put(key, { n: (f?.n || 0) + 1, t: f?.t || now });
    throw new Problem('passcode', 401);
  }

  async plaid(path, body) {
    const base = this.env.PLAID_URL || `https://${this.env.PLAID_ENV}.plaid.com`;
    let r, j;
    try {
      r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ client_id: this.env.PLAID_CLIENT_ID, secret: this.env.PLAID_SECRET, ...body }) });
      j = await r.json();
    } catch { throw new Problem('plaid-unreachable', 502); }
    if (r.ok) return j;
    console.error('plaid', path, j.error_type, j.error_code, j.request_id);
    throw new Problem('plaid:' + (j.error_code || 'UNKNOWN'), 502);
  }

  // Yahoo Finance's feed carries a picture with most stories. It is not an official service, so the app falls back to Finnhub without it.
  async headlines(symbol) {
    if (symbol !== undefined && !/^[A-Z][A-Z0-9.]{0,9}$/.test(symbol)) throw new Problem('bad-request');
    const key = symbol || '', hit = this.news.get(key);
    if (hit && Date.now() - hit.at < 5 * 60e3) return hit.list;
    const got = await Promise.allSettled((symbol ? [symbol.replace('.', '-')] : ['^GSPC', '^DJI', '^IXIC']).map(async q => {
      const r = await fetch('https://query1.finance.yahoo.com/v1/finance/search?' + new URLSearchParams({ q, newsCount: 20, quotesCount: 0 }), { headers: { 'user-agent': 'Tickerbook' }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return (await r.json()).news || [];
    }));
    if (got.every(g => g.status === 'rejected')) { console.error('news', got[0].reason?.message); throw new Problem('news', 502); }
    const all = got.flatMap(g => g.value || []), id = symbol?.replace('.', '-');
    // Yahoo pads a stock's stories with others. Prefer those that name it among the first three tickers, then any that name it.
    const named = max => all.filter(n => { const i = n.relatedTickers?.indexOf(id) ?? -1; return i >= 0 && i < max; });
    const near = id ? named(3) : [], own = near.length >= 3 || !id ? near : named(Infinity);
    const list = tidyNews(own.length ? own : all.filter(n => !id || !n.relatedTickers));
    if (this.news.size > 100) this.news.clear();
    this.news.set(key, { at: Date.now(), list });
    return list;
  }

  async connect(id, done) {
    const item = await this.db.get('item:' + id);
    const base = { client_name: 'Tickerbook', language: 'en', country_codes: ['US'], user: { client_user_id: 'owner' } };
    // A broker that is already connected is repaired in place: a new connection would use up one of the ten on the free plan.
    const ask = item ? { ...base, access_token: item.token } : { ...base, products: ['investments'], account_filters: { investment: { account_subtypes: ['all'] } } };
    let r;
    try { r = await this.plaid('/link/token/create', { ...ask, hosted_link: { completion_redirect_uri: done } }); }
    catch (e) { if (e.code !== 'plaid:INVALID_FIELD') throw e; r = await this.plaid('/link/token/create', { ...ask, hosted_link: {} }); }
    if (!r.hosted_link_url) throw new Problem('plaid:NO_HOSTED_LINK', 502);
    await this.db.put('pending:' + id, { link: r.link_token, at: Date.now() });
    return { url: r.hosted_link_url };
  }

  async finish(id) {
    const p = await this.db.get('pending:' + id);
    if (!p) return (await this.db.get('item:' + id)) ? 'done' : 'none';
    let r;
    try { r = await this.plaid('/link/token/get', { link_token: p.link }); }
    catch (e) { if (Date.now() - p.at > 6 * 3600e3) await this.db.delete('pending:' + id); throw e; }
    const ended = (r.link_sessions || []).filter(s => s.finished_at), old = await this.db.get('item:' + id);
    const added = ended.flatMap(s => s.results?.item_add_results || []).find(x => x.public_token);
    if (added && !old) {
      const x = await this.plaid('/item/public_token/exchange', { public_token: added.public_token });
      await this.db.put('item:' + id, { token: x.access_token, at: Date.now(), institution: added.institution?.name || BROKERS[id] });
      await this.db.delete('pending:' + id);
      return 'done';
    }
    if (ended.length && old) { await this.db.delete('pending:' + id); return 'done'; }
    if (ended.length) return 'stopped'; // the page was closed early; the same link can be opened again
    if (Date.now() - p.at > 6 * 3600e3) { await this.db.delete('pending:' + id); return 'none'; }
    return 'waiting';
  }

  async disconnect(id) {
    const item = await this.db.get('item:' + id);
    if (item) {
      // Already gone at Plaid is fine. Any other failure keeps the record, so the access is never forgotten while still open.
      try { await this.plaid('/item/remove', { access_token: item.token }); }
      catch (e) { if (!['plaid:ITEM_NOT_FOUND', 'plaid:INVALID_ACCESS_TOKEN'].includes(e.code)) throw e; }
    }
    await this.db.delete(['item:' + id, 'pending:' + id]);
    return { ok: true };
  }

  async sync() {
    const out = {};
    await Promise.all(Object.keys(BROKERS).map(async id => {
      if (await this.db.get('pending:' + id)) await this.finish(id).catch(() => {});
      const item = await this.db.get('item:' + id);
      if (!item) return;
      try { out[id] = { institution: item.institution, ...simplify(await this.plaid('/investments/holdings/get', { access_token: item.token })) }; }
      catch (e) { out[id] = { institution: item.institution, error: e.code || 'server' }; }
    }));
    return { brokers: out };
  }
}

export function tidyNews(raw) {
  const seen = new Set(), text = v => (typeof v === 'string' ? v : '');
  return raw.filter(n => text(n.title) && text(n.link) && n.providerPublishTime > 0 && !seen.has(n.title) && seen.add(n.title)).map(n => {
    const pics = (n.thumbnail?.resolutions || []).filter(p => text(p.url)).sort((a, b) => b.width - a.width);
    return { headline: n.title, source: text(n.publisher), url: n.link, datetime: n.providerPublishTime, image: pics[0]?.url || '', thumb: pics.at(-1)?.url || '' };
  }).sort((a, b) => b.datetime - a.datetime);
}

// Plaid's answer, reduced to what the app shows. Account numbers are dropped. Account names go along only with cash, so the owner can tell what it is.
// Some brokers file crypto as cash. A dollar is worth a dollar and is called one, so anything else is not cash.
const COIN = /\b(bitcoin|btc|ethereum|ether|eth|dogecoin|doge|solana|sol|litecoin|ltc|cardano|ada|xrp|shiba inu|avalanche|chainlink|stellar|polkadot|uniswap|usdc|usd coin|tether|crypto\w*)\b/i;
// One dollar of cash is one unit worth 1. A few hundredths of a unit worth thousands is a coin, whatever it is called.
function notDollars(h) {
  const each = h.institution_price > 0 ? h.institution_price : h.quantity > 0 && h.institution_value > 0 ? h.institution_value / h.quantity : 1;
  const real = h.quantity > 0 && h.institution_value >= 1 ? h.institution_value / h.quantity : each;
  return Math.abs(each - 1) > 0.02 || Math.abs(real - 1) > 0.02;
}
function isCrypto(h, s, a) {
  if (s.type === 'cryptocurrency' || s.subtype === 'cryptocurrency') return true;
  if (s.type && !['cash', 'other'].includes(s.type)) return false; // a bitcoin fund is still a fund
  const code = /^CUR:(\w+)$/i.exec(s.ticker_symbol || '')?.[1];
  return Boolean(h.unofficial_currency_code || s.unofficial_currency_code || (code && code.toUpperCase() !== 'USD') || COIN.test(`${s.name || ''} ${s.ticker_symbol || ''}`) || ((s.type === 'cash' || s.is_cash_equivalent) && notDollars(h))
    || a.subtype === 'crypto exchange' || /crypto/i.test(`${a.name || ''} ${a.official_name || ''}`));
}
const NAMES = { BTC: 'Bitcoin', ETH: 'Ethereum', DOGE: 'Dogecoin', SOL: 'Solana', LTC: 'Litecoin' };
function label(h, s, coin) {
  if (!coin) return s.name || s.ticker_symbol || 'Other';
  const code = (/^CUR:(\w+)$/i.exec(s.ticker_symbol || '')?.[1] || h.unofficial_currency_code || s.unofficial_currency_code || s.ticker_symbol || '').toUpperCase();
  return NAMES[code] || (s.name && !/dollar/i.test(s.name) ? s.name : /^USD$|^$/.test(code) ? 'Crypto' : code);
}

// Two amounts can carry the same labels. The larger keeps the plain key, so a correction stays with it.
function tell(list) {
  const seen = {};
  return [...list].sort((a, b) => b.value - a.value).map(c => { const n = seen[c.key] = (seen[c.key] || 0) + 1; return n > 1 ? { ...c, key: `${c.key}#${n}` } : c; });
}

export function simplify(r) {
  const accounts = new Map(r.accounts.filter(a => a.type === 'investment').map(a => [a.account_id, a])), sec = new Map(r.securities.map(s => [s.security_id, s]));
  const by = new Map(), extras = new Map(), money = [];
  const extra = (kind, name, h, value) => { const k = kind + name, e = extras.get(k); if (e) { e.amount += h.quantity || 0; e.value += value; } else extras.set(k, { kind, name: name.slice(0, 80), amount: h.quantity || 0, value }); };
  let cash = 0, other = 0, foreign = 0, asOf = null;
  for (const h of r.holdings) {
    if (!accounts.has(h.account_id)) continue;
    const s = sec.get(h.security_id) || {}, value = h.institution_value ?? (h.institution_price ?? 0) * h.quantity;
    if (h.iso_currency_code && h.iso_currency_code !== 'USD') { foreign++; continue; }
    if (h.institution_price_as_of && (!asOf || h.institution_price_as_of > asOf)) asOf = h.institution_price_as_of;
    if (isCrypto(h, s, accounts.get(h.account_id))) { other += value; extra('crypto', label(h, s, true), h, value); continue; }
    if (s.type === 'cash' || (s.is_cash_equivalent && s.type !== 'etf' && s.type !== 'equity')) {
      cash += value;
      const text = v => String(v || '').slice(0, 80), a = accounts.get(h.account_id), i = { name: text(s.name), ticker: text(s.ticker_symbol), type: text(s.type), account: text(a.name), accountType: text(a.subtype), price: h.institution_price ?? null, amount: h.quantity ?? null, available: a.balances?.available ?? null };
      const key = [i.account, i.accountType, i.ticker || i.name].join('|');
      money.push({ key, ...i, value });
      continue;
    } // money market funds count as cash, but short-term bond ETFs do not
    const symbol = (s.ticker_symbol || '').toUpperCase().trim().replace(/[-/ ]([A-Z])$/, '.$1');
    // Crypto, options and bonds can share a ticker with an unrelated stock, so they are listed by name and never priced as one.
    if (['derivative', 'fixed income', 'loan'].includes(s.type) || !/^[A-Z][A-Z0-9.]{0,9}$/.test(symbol) || !(h.quantity > 0)) { other += value; extra('other', label(h, s), h, value); continue; }
    const cost = h.cost_basis > 0 ? h.cost_basis : null, e = by.get(symbol);
    if (e) { e.shares += h.quantity; e.cost = e.cost === null || cost === null ? null : e.cost + cost; }
    else by.set(symbol, { symbol, shares: h.quantity, cost, price: h.institution_price ?? null });
  }
  const cents = n => Math.round(n * 100) / 100;
  return { holdings: [...by.values()], cash: cents(cash), other: cents(other), extras: [...extras.values()].map(e => ({ ...e, amount: Math.abs(e.amount - e.value) < 0.01 ? 0 : e.amount, value: cents(e.value) })), cashItems: tell(money).map(e => ({ ...e, value: cents(e.value) })), foreign, asOf };
}
