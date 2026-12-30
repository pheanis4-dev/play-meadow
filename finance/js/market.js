// Prices, company facts and headlines from Finnhub, kept under its free limit of 60 calls a minute.
import { db } from './store.js';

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
export async function tryKey(key) {
  const old = db.apiKey;
  db.apiKey = key;
  try { const q = await get('quote', { symbol: 'AAPL' }); if (!(q.c > 0)) throw new Error('key'); start.status?.(); return null; }
  catch (e) { db.apiKey = old; if (e.message === 'key') state.problem = null; return e.message; }
}

const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
export const topNews = () => cached('news', { category: 'general' }, 5);
export const companyNews = s => cached('company-news', { symbol: s, from: day(7), to: day(0) }, 15);
export const profile = s => cached('stock/profile2', { symbol: s }, 1440);
export const metrics = s => cached('stock/metric', { symbol: s, metric: 'all' }, 240);
export const search = q => cached('search', { q, exchange: 'US' }, 60).then(r => (r.result || []).filter(x => /^[A-Z][A-Z0-9.]*$/.test(x.symbol)).slice(0, 8));
