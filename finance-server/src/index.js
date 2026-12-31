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

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin');
    if (url.pathname === '/done') return new Response(DONE, { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" } });
    const cors = { 'access-control-allow-origin': env.APP_ORIGIN, vary: 'Origin', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
    const reply = (body, status = 200) => Response.json(body, { status, headers: cors });
    if (origin !== env.APP_ORIGIN) return reply({ error: 'origin' }, 403);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '86400' } });
    if (req.method !== 'POST') return reply({ error: 'method' }, 405);
    if (!env.PASSCODE || !env.PLAID_CLIENT_ID || !env.PLAID_SECRET) return reply({ error: 'setup' }, 503);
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
  constructor(state, env) { this.db = state.storage; this.env = env; this.line = Promise.resolve(); }

  // Requests run one at a time.
  fetch(req) {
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

// Plaid's answer, reduced to what the app shows. Account names and numbers are dropped.
export function simplify(r) {
  const accounts = new Set(r.accounts.filter(a => a.type === 'investment').map(a => a.account_id)), sec = new Map(r.securities.map(s => [s.security_id, s]));
  const by = new Map();
  let cash = 0, other = 0, foreign = 0, asOf = null;
  for (const h of r.holdings) {
    if (!accounts.has(h.account_id)) continue;
    const s = sec.get(h.security_id) || {}, value = h.institution_value ?? (h.institution_price ?? 0) * h.quantity;
    if (h.iso_currency_code && h.iso_currency_code !== 'USD') { foreign++; continue; }
    if (h.institution_price_as_of && (!asOf || h.institution_price_as_of > asOf)) asOf = h.institution_price_as_of;
    if (s.type === 'cash' || (s.is_cash_equivalent && s.type !== 'etf' && s.type !== 'equity')) { cash += value; continue; } // money market funds count as cash, but short-term bond ETFs do not
    const symbol = (s.ticker_symbol || '').toUpperCase().trim().replace(/[-/ ]([A-Z])$/, '.$1');
    // Crypto, options and bonds can share a ticker with an unrelated stock, so they are only added up.
    if (['cryptocurrency', 'derivative', 'fixed income', 'loan'].includes(s.type) || !/^[A-Z][A-Z0-9.]{0,9}$/.test(symbol) || !(h.quantity > 0)) { other += value; continue; }
    const cost = h.cost_basis > 0 ? h.cost_basis : null, e = by.get(symbol);
    if (e) { e.shares += h.quantity; e.cost = e.cost === null || cost === null ? null : e.cost + cost; }
    else by.set(symbol, { symbol, shares: h.quantity, cost, price: h.institution_price ?? null });
  }
  const cents = n => Math.round(n * 100) / 100;
  return { holdings: [...by.values()], cash: cents(cash), other: cents(other), foreign, asOf };
}
