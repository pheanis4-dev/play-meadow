// Prices, company facts and headlines from Finnhub, kept under its free limit of 60 calls a minute.
import { db } from './store.js';
import { call } from './sync.js';

const LIMIT = 55, QK = 'tickerbook-quotes';
export const quotes = (() => { try { return JSON.parse(localStorage.getItem(QK)) || {}; } catch { return {}; } })();
export const state = { problem: null, open: null, session: null, holiday: null };
let calls = [], pausedUntil = 0, wanted = [], busy = 0, notify = () => {}, saveTimer;
const loading = new Set(), memo = new Map();

const room = () => { const t = Date.now(); calls = calls.filter(c => t - c < 60000); return t < pausedUntil ? 0 : LIMIT - calls.length; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
function problem(p) { if (state.problem !== p) { state.problem = p; notify(); } }

async function get(path, params = {}) {
  if (!db.apiKey) throw new Error('no key');
  while (room() < 1) await sleep(500);
  calls.push(Date.now());
  let r;
  try {
    r = await fetch(`https://finnhub.io/api/v1/${path}?${new URLSearchParams({ ...params, token: db.apiKey })}`, { signal: AbortSignal.timeout(15000), referrerPolicy: 'no-referrer' });
  } catch { problem('offline'); throw new Error('offline'); }
  if (r.status === 401) { problem('key'); throw new Error('key'); }
  if (r.status === 429) { pausedUntil = Date.now() + 20000; throw new Error('busy'); }
  if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
  const j = await r.json();
  problem(null);
  return j;
}

// Remembers an answer for `minutes`; on failure the next request tries again.
function cached(path, params, minutes) {
  const k = path + JSON.stringify(params), m = memo.get(k);
  if (m && Date.now() - m.t < minutes * 60000) return m.p;
  const p = get(path, params);
  memo.set(k, { t: Date.now(), p });
  p.catch(() => memo.delete(k));
  return p;
}

const maxAge = () => (state.open === false ? 15 * 60000 : 60000);
export const isStale = s => !quotes[s] || Date.now() - quotes[s].at > 30 * 60000;

function pump() {
  if (!db.apiKey || document.hidden || state.problem === 'key') return;
  while (busy < 5 && room() > 6) {
    const now = Date.now();
    const s = wanted.filter(w => !loading.has(w) && now - (quotes[w]?.at || 0) > maxAge())
      .sort((a, b) => (quotes[a]?.at || 0) - (quotes[b]?.at || 0))[0];
    if (!s) return;
    loading.add(s); busy++;
    get('quote', { symbol: s }).then(q => {
      // Unknown symbols come back as all zeros.
      quotes[s] = q?.c > 0 ? { c: q.c, d: q.d ?? 0, dp: q.dp ?? 0, h: q.h, l: q.l, o: q.o, pc: q.pc, t: q.t, at: Date.now() } : { c: 0, at: Date.now() };
      notify();
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => { try { localStorage.setItem(QK, JSON.stringify(quotes)); } catch { /* prices are only a cache */ } }, 1000);
    }).catch(e => {
      if (e.status === 403) quotes[s] = { c: 0, at: Date.now() };
      else if (e.message === 'offline') pausedUntil = Date.now() + 10000;
    }).finally(() => { loading.delete(s); busy--; });
  }
}

export function start(fn) {
  notify = fn;
  setInterval(pump, 1000);
  const st = () => { if (db.apiKey && !document.hidden) get('stock/market-status', { exchange: 'US' }).then(m => { state.open = !!m.isOpen; state.session = m.session; state.holiday = m.holiday; notify(); }).catch(() => {}); };
  st(); setInterval(st, 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { st(); pump(); } });
  start.status = st;
}
export function want(list) { wanted = [...new Set(list)]; pump(); }
// The Dow, S&P 500 and Nasdaq with today's chart, through the owner's server.
export const indexes = { list: null, bad: false };
export async function loadIndexes() {
  if (!db.server || document.hidden) return;
  try { const r = (await call('/indexes', {}, db.server, 16000)).indexes; if (!Object.keys(r).length) throw new Error('none'); indexes.list = r; indexes.bad = false; } catch { indexes.bad = true; }
  notify();
}
// Crypto the owner holds, priced through their server.
export async function coins(codes) {
  if (!db.server || !codes.length || document.hidden) return;
  try {
    const r = (await call('/coins', { codes: codes.slice(0, 20) }, db.server, 12000)).coins;
    for (const [c, q] of Object.entries(r)) if (q.price > 0) quotes['COIN:' + c] = { c: q.price, d: q.change || 0, dp: q.price - q.change > 0 ? q.change / (q.price - q.change) * 100 : 0, at: Date.now() };
    notify();
  } catch { /* the last value stays */ }
}
export async function tryKey(key) {
  const old = db.apiKey;
  db.apiKey = key;
  try { const q = await get('quote', { symbol: 'AAPL' }); if (!(q.c > 0)) throw new Error('key'); start.status?.(); return null; }
  catch (e) { db.apiKey = old; if (e.message === 'key') state.problem = null; return e.message; }
}

const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
// The owner's server has a feed with more pictures. Finnhub fills in when it is missing, short or not set up.
const pictured = new Map();
async function news(symbol, finnhub) {
  let list = [];
  if (db.server) {
    const k = symbol || '', m = pictured.get(k);
    if (m && Date.now() - m.t < 5 * 60000) list = m.list;
    else try { list = (await call('/news', symbol ? { symbol } : {}, db.server, 12000)).news.filter(n => !symbol || Date.now() / 1000 - n.datetime < 7 * 86400); pictured.set(k, { t: Date.now(), list }); } catch { /* Finnhub below */ }
  }
  if (list.length >= 6) return list;
  try { return [...list, ...await finnhub()]; } catch (e) { if (list.length) return list; throw e; }
}
export const topNews = () => news('', () => cached('news', { category: 'general' }, 5));
export const companyNews = s => news(s, () => cached('company-news', { symbol: s, from: day(7), to: day(0) }, 15));
export const profile = s => cached('stock/profile2', { symbol: s }, 1440);
export const metrics = s => cached('stock/metric', { symbol: s, metric: 'all' }, 240);
// Twelve Data's symbol search needs no key and covers stocks, ETFs and mutual funds.
export const search = q => hold('q' + q.toLowerCase(), 60, async () => {
  const r = await fetch(`https://api.twelvedata.com/symbol_search?${new URLSearchParams({ symbol: q, outputsize: 60 })}`, { signal: AbortSignal.timeout(10000), referrerPolicy: 'no-referrer' }).then(x => x.json());
  const seen = new Set(), kind = { 'Common Stock': 'Stock', 'Depositary Receipt': 'Stock', ETF: 'ETF', 'Mutual Fund': 'Mutual fund' };
  return (r.data || []).filter(x => x.country === 'United States' && x.exchange !== 'OTC' && /^[A-Z][A-Z0-9.]*$/.test(x.symbol) && !seen.has(x.symbol) && seen.add(x.symbol))
    .sort((a, b) => (b.symbol === q.toUpperCase()) - (a.symbol === q.toUpperCase())).slice(0, 10).map(x => ({ symbol: x.symbol, name: x.instrument_name, kind: kind[x.instrument_type] || x.instrument_type }));
});
export const peers = s => cached('stock/peers', { symbol: s }, 1440).then(r => (Array.isArray(r) ? r : []).filter(x => x !== s && /^[A-Z]{1,5}$/.test(x)).slice(0, 5));
export const earnings = s => cached('stock/earnings', { symbol: s }, 720).then(r => (Array.isArray(r) ? r : []).filter(e => typeof e.actual === 'number').slice(0, 4).reverse());

export const nextEarnings = (s, from) => cached('calendar/earnings', { symbol: s, from, to: day(-120) }, 360).then(r => (r.earningsCalendar || []).filter(e => e.symbol === s && e.date >= from && typeof e.epsActual !== 'number').sort((a, b) => a.date.localeCompare(b.date))[0] || null);
export const ratings = s => cached('stock/recommendation', { symbol: s }, 720).then(r => (Array.isArray(r) ? r : []).sort((a, b) => b.period.localeCompare(a.period))[0] || null);
export const insiderTrades = s => cached('stock/insider-transactions', { symbol: s, from: day(182), to: day(0) }, 360).then(r => r.data || []);

// Price history and volume from Twelve Data, whose free plan allows 8 requests a minute and 800 a day.
async function series(params, key = db.histKey) {
  let r;
  try { r = await fetch(`https://api.twelvedata.com/time_series?${new URLSearchParams({ ...params, apikey: key })}`, { signal: AbortSignal.timeout(20000), referrerPolicy: 'no-referrer' }).then(x => x.json()); }
  catch { throw new Error('offline'); }
  if (r.status !== 'ok') throw new Error({ 401: 'key', 429: 'busy' }[r.code] || 'none');
  return r.values.map(b => ({ k: b.datetime, c: +b.close, h: +b.high, l: +b.low, v: +b.volume || 0 })).reverse();
}
const kept = new Map();
function hold(k, minutes, job) {
  const m = kept.get(k);
  if (m && Date.now() - m.t < minutes * 60000) return m.p;
  const p = job(); kept.set(k, { t: Date.now(), p }); p.catch(() => kept.delete(k));
  return p;
}
export const daily = s => hold('d' + s, 30, () => series({ symbol: s, interval: '1day', outputsize: 5000 }));
// The S&P 500 fund's history is shared by every stock page, so it is asked for once in four hours.
export const market = () => hold('dSPY', 240, () => series({ symbol: 'SPY', interval: '1day', outputsize: 5000 }));
let noExtended = false; // some plans refuse bars from before and after regular hours
export const fiveMin = s => hold('m' + s, 5, async () => {
  const q = { symbol: s, interval: '5min', outputsize: 900 };
  if (!noExtended) try { return await series({ ...q, prepost: 'true' }); } catch (e) { if (e.message !== 'none') throw e; noExtended = true; }
  return series({ ...q, outputsize: 400 });
});
export async function tryHistoryKey(key) {
  try { await series({ symbol: 'AAPL', interval: '1day', outputsize: 1 }, key); kept.clear(); db.histKey = key; return null; } catch (e) { return e.message; }
}

// Trades as they happen, used for the price outside regular hours.
let sock = null;
export function stream(symbol, fn) {
  sock?.close(); sock = null;
  if (!symbol || !db.apiKey) return;
  const w = sock = new WebSocket(`wss://ws.finnhub.io?token=${encodeURIComponent(db.apiKey)}`);
  w.onopen = () => (w === sock ? w.send(JSON.stringify({ type: 'subscribe', symbol })) : w.close());
  w.onmessage = e => { if (w !== sock) return; try { const m = JSON.parse(e.data), t = m.type === 'trade' && m.data?.filter(x => x.s === symbol).at(-1); if (t?.p > 0) fn(t.p); } catch { /* skip an unreadable message */ } };
}
