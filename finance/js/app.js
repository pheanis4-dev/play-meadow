import { db, save, BROKERS, brokerName, backup, restore, wipe } from './store.js';
import { readHoldings, toNumber, toSymbol, merge } from './importer.js';
import { summarize } from './portfolio.js';
import * as mk from './market.js';
import * as sy from './sync.js';

// Another site could show this page inside its own and trick someone into tapping it. GitHub Pages cannot forbid that, so the page refuses.
if (window.top !== window.self) { document.documentElement.replaceChildren(); throw new Error('Tickerbook does not run inside another page.'); }
import { versus, insiders, range, avgVolume, intraday, back } from './stats.js';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const Q = mk.quotes;
// Levels that TradingView's free strip offers. It has no Nasdaq Composite, only the Nasdaq 100.
const TAPE = [['FOREXCOM:SPXUSD', 'S&P 500'], ['FOREXCOM:DJI', 'Dow'], ['FOREXCOM:NSXUSD', 'Nasdaq 100'], ['BITSTAMP:BTCUSD', 'Bitcoin'], ['OANDA:XAUUSD', 'Gold']];
const SECTORS = [['XLK', 'Technology'], ['XLF', 'Financials'], ['XLV', 'Health care'], ['XLY', 'Consumer goods'], ['XLP', 'Staples'], ['XLC', 'Communication'], ['XLE', 'Energy'], ['XLI', 'Industrials'], ['XLB', 'Materials'], ['XLU', 'Utilities'], ['XLRE', 'Real estate']];

const usd = (n, digits = 2) => (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const signed = n => (n > 0 ? '+' : '') + usd(n);
const pct = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(2) + '%';
const tone = n => (n > 0.00001 ? 'up' : n < -0.00001 ? 'down' : 'flat');
const arrow = n => (n > 0.00001 ? '▲ ' : n < -0.00001 ? '▼ ' : '');
const qty = n => n.toLocaleString('en-US', { maximumFractionDigits: 4 });
const link = s => `#/s/${encodeURIComponent(s)}`;
const web = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const ago = t => { const m = Math.max(0, Math.round((Date.now() / 1000 - t) / 60)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} hr ago` : new Date(t * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayName = k => new Date(k + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const allHoldings = () => BROKERS.flatMap(b => db.accounts[b.id].holdings);
const hasAny = () => BROKERS.some(b => db.accounts[b.id].holdings.length || db.accounts[b.id].cash || db.accounts[b.id].other);
let toastT;
const toast = m => { $('#toast').textContent = m; clearTimeout(toastT); toastT = setTimeout(() => { $('#toast').textContent = ''; }, 3000); };
const keep = m => toast(save() ? m : 'This browser would not save. Check that private browsing is off.');

let sort = 'value', newsTab = 'top', route = { page: '', arg: '' };
const live = {}; // parts of the page redrawn when prices arrive; frames and forms are left alone

// ---- pieces ----
const change = q => (q?.c > 0 ? `<span class="${tone(q.d)}">${arrow(q.d)}${pct(q.dp)}</span>` : '<span class="flat">–</span>');
const price = q => (q?.c > 0 ? usd(q.c) : '–');
const ICON = { edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19l1-4L16 5l3 3L9 18z"/></svg>', x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' };

// TradingView charts are loaded as frames, so their code cannot read this page.
const SANDBOX = 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms';
const embed = (kind, c) => `https://www.tradingview-widget.com/embed-widget/${kind}/?locale=en#${encodeURIComponent(JSON.stringify(c))}`;
function frame(kind, config, height, title, more) {
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  const c = { colorTheme: dark ? 'dark' : 'light', theme: dark ? 'dark' : 'light', isTransparent: false, locale: 'en', width: '100%', height: '100%', ...config };
  return `<div class="card"><iframe class="frame" style="height:${height}px" title="${esc(title)}" loading="lazy" allow="fullscreen" sandbox="${SANDBOX}" src="${embed(kind, c)}"></iframe>
  <a class="link small" style="display:block;padding:10px 16px" target="_blank" rel="noopener" href="${esc(more)}">Open on TradingView</a></div>`;
}
function stories(list, lead) {
  if (!list.length) return '<p class="empty">No headlines right now.</p>';
  const pic = n => web(n.image).replace(/^http:/, 'https:'), uses = {};
  for (const n of list) uses[pic(n)] = (uses[pic(n)] || 0) + 1;
  return list.map((n, i) => {
    // A picture shared by several stories is the publisher's stock logo, not a picture of the story.
    const u = web(n.url), big = uses[pic(n)] < 3 ? pic(n) : '', img = lead && !i ? big : big && (web(n.thumb) || big);
    if (!u) return '';
    return `<a class="story ${lead && !i && img ? 'lead' : ''}" href="${esc(u)}" target="_blank" rel="noopener noreferrer"><div><h3>${esc(n.headline)}</h3><small>${n.tags ? `<b class="tag">${esc(n.tags.slice(0, 4).join(', '))}</b> ` : ''}${esc(n.source)}, ${ago(n.datetime)}</small>${lead && !i && n.summary ? `<p class="small dim" style="margin-top:8px">${esc(n.summary.length > 220 ? n.summary.slice(0, 220).replace(/\s+\S*$/, '') + '…' : n.summary)}</p>` : ''}</div><span class="pic" aria-hidden="true"><i>${esc(n.source)}</i>${img ? `<img src="${esc(img)}" ${img === big && web(n.thumb) ? `data-small="${esc(web(n.thumb))}"` : ''} alt="" loading="lazy">` : ''}</span></a>`;
  }).join('');
}
const newest = list => { const seen = new Set(); return [...list].sort((a, b) => b.datetime - a.datetime).filter(n => web(n.url) && !seen.has(n.headline) && seen.add(n.headline)); };
// Today's stories first. Early in the day, or on a weekend, earlier ones follow under their own label.
function headlines(list) {
  const all = newest(list), isToday = n => new Date(n.datetime * 1000).toDateString() === new Date().toDateString();
  const now = all.filter(isToday).slice(0, 14), old = all.filter(n => !isToday(n)).slice(0, Math.max(0, 8 - now.length));
  return (now.length ? stories(now, true) : '') + (old.length ? `<p class="earlier">Earlier</p>${stories(old, !now.length)}` : '') || stories([]);
}
function about(s, list) {
  const all = newest(list);
  if (!all.length) return `<p class="empty">No stories about ${esc(s)} in the last week.</p>`;
  return stories(all.slice(0, 6), true) + (all.length > 6 ? `<details><summary>More about ${esc(s)}</summary>${stories(all.slice(6, 26))}</details>` : '');
}
async function fill(sel, job, draw) {
  const el = $(sel);
  if (!el) return;
  try { const v = await job(); if (el.isConnected) el.innerHTML = draw(v); }
  catch (e) { if (el.isConnected) el.innerHTML = `<p class="empty">${e.message === 'offline' ? 'Could not load this. Check your connection.' : e.message === 'key' ? 'Your price key was not accepted. Check it in Settings.' : 'This is not available right now.'}</p>`; }
}
const keyCard = () => `<section class="card pad"><h2>Turn on live prices</h2><p class="dim" style="margin-top:6px">Prices and news come from Finnhub. Its free plan is enough for personal use.</p>
 <ol class="steps"><li>Make a free account at <a href="https://finnhub.io/register" target="_blank" rel="noopener">finnhub.io</a>.</li><li>Copy the API key on your dashboard.</li><li>Paste it in Settings.</li></ol><a class="btn" href="#/settings">Add my key</a></section>`;
const quoteTable = list => `<table><thead><tr><th>Stock</th><th>Price</th><th>Today</th></tr></thead><tbody>${list.map(s => `<tr data-go="${esc(link(s))}"><td><a href="${esc(link(s))}">${esc(s)}</a></td><td>${price(Q[s])}</td><td>${change(Q[s])}</td></tr>`).join('')}</tbody></table>`;

// ---- live parts ----
live.notice = () => ({
  key: '<p class="note">Finnhub did not accept your price key. <a href="#/settings">Check it in Settings</a>.</p>',
  offline: '<p class="note">Prices are not updating. You are seeing the last ones received.</p>',
}[mk.state.problem] || '');
live.session = () => {
  const s = mk.state;
  if (s.open === null) return '';
  return s.open ? 'US stocks are open' : s.session === 'pre-market' ? 'Before the open' : s.session === 'post-market' ? 'After hours' : s.holiday ? `Closed today: ${esc(s.holiday)}` : 'US stocks are closed';
};
live.sectors = () => {
  const rows = SECTORS.map(([s, n]) => ({ s, n, v: Q[s]?.c > 0 ? Q[s].dp : null })).sort((a, b) => (b.v ?? -1e9) - (a.v ?? -1e9));
  const max = Math.max(1, ...rows.map(r => Math.abs(r.v ?? 0)));
  return rows.map(r => `<a class="sec" href="${link(r.s)}"><span>${esc(r.n)}</span><span class="track">${r.v ? `<i class="${r.v > 0 ? 'p' : 'n'}" style="width:${Math.abs(r.v) / max * 48}%"></i>` : ''}</span><b class="num ${tone(r.v ?? 0)}">${r.v === null ? '–' : pct(r.v)}</b></a>`).join('');
};
live.movers = () => {
  const list = [...new Set([...allHoldings().map(h => h.symbol), ...db.watch])].filter(s => Q[s]?.c > 0).sort((a, b) => Math.abs(Q[b].dp) - Math.abs(Q[a].dp)).slice(0, 6);
  return list.length ? quoteTable(list) : '<p class="empty">Prices will appear here in a moment.</p>';
};
live.watch = () => {
  if (!db.watch.length) return '<p class="empty">Search for a stock above, open it, and choose Watch.</p>';
  return `<table><thead><tr><th>Stock</th><th>Price</th><th>Today</th><th class="wide">Day range</th><th></th></tr></thead><tbody>${db.watch.map(s => { const q = Q[s]; return `<tr data-go="${esc(link(s))}"><td><a href="${esc(link(s))}">${esc(s)}</a></td><td>${price(q)}</td><td>${change(q)}</td><td class="wide">${q?.h ? `${usd(q.l)} to ${usd(q.h)}` : '–'}</td><td style="width:52px;padding:0 4px"><button class="icon" data-act="unwatch" data-s="${esc(s)}" aria-label="Remove ${esc(s)}">${ICON.x}</button></td></tr>`; }).join('')}</tbody></table>`;
};
// On an account's page everything is limited to that broker.
const only = () => (route.page === 'account' ? route.arg : null);
const sum = () => summarize(db.accounts, Q, only());
live.issue = () => { const a = db.accounts[route.arg]; return a?.issue ? `<p class="note">${esc(sy.words(a.issue))}${a.issue === 'plaid:ITEM_LOGIN_REQUIRED' ? ` <button class="link" style="color:inherit;text-decoration:underline;padding:4px" data-act="broker" data-b="${route.arg}">Sign in again</button>` : ''}</p>` : a?.auto && a.asOf ? `<p class="small dim">Shares and cash as of ${dayName(a.asOf)}, from ${brokerName(route.arg)}.</p>` : ''; };
live.syncing = () => (db.server && sy.state.problem ? `<p class="note">Your accounts are not updating. ${esc(sy.words(sy.state.problem))}</p>` : '');
live.total = () => {
  const s = sum();
  return `<p class="dim">${only() ? 'Market value' : 'All accounts'}</p><p class="hero">${usd(s.value)}</p><div class="facts"><div><span>Today</span><b class="${tone(s.day)}">${arrow(s.day)}${signed(s.day)} (${pct(s.dayPct)})</b></div>
  ${s.gainPct === null ? '' : `<div><span>Total gain</span><b class="${tone(s.gain)}">${arrow(s.gain)}${signed(s.gain)} (${pct(s.gainPct)})</b></div>`}${s.cash ? `<div><span>Cash</span><b>${usd(s.cash)}</b></div>` : ''}${s.crypto ? `<div><span>Crypto</span><b>${usd(s.crypto)}</b></div>` : ''}${Math.abs(s.other - s.crypto) >= 0.01 ? `<div><span>Bonds, options and other</span><b>${usd(s.other - s.crypto)}</b></div>` : ''}</div>
  ${s.estimated || s.unknownCost ? `<p class="small dim" style="margin-top:10px">${s.estimated ? `No live price for ${s.notLive.length > 3 ? `${s.notLive.length} holdings` : esc(s.notLive.join(', '))}, so the last known price or your cost is used. ` : ''}${s.unknownCost ? `Total gain leaves out ${s.unknownCost} ${s.unknownCost === 1 ? 'holding' : 'holdings'} with no known cost.` : ''}</p>` : ''}`;
};
live.brokers = () => {
  const s = summarize(db.accounts, Q), on = BROKERS.filter(b => s.byBroker[b.id] > 0);
  return `${on.length ? `<div class="pad" style="padding-bottom:8px"><div class="seg" role="img" aria-label="${on.map(b => `${b.name} ${(s.byBroker[b.id] / s.value * 100).toFixed(0)}%`).join(', ')}">${on.map(b => `<i data-tip="${esc(usd(s.byBroker[b.id]))}|${b.name}" style="flex:${s.byBroker[b.id] / s.value} 0 0;background:var(--${b.id})"></i>`).join('')}</div></div>` : ''}
  ${BROKERS.map(b => { const a = db.accounts[b.id], v = s.byBroker[b.id]; return `<div class="brow" data-go="#/a/${b.id}"><i class="dot" style="background:var(--${b.id})"></i><div><a href="#/a/${b.id}">${b.name} <span aria-hidden="true">›</span></a><small>${a.issue ? esc(sy.words(a.issue)) : a.updated ? `${a.auto ? 'Automatic, updated' : 'Updated'} ${new Date(a.updated).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : 'Not added yet'}</small></div><div class="r num"><b>${a.updated ? usd(v) : ''}</b>${a.updated && s.value ? `<small>${(v / s.value * 100).toFixed(1)}%</small>` : ''}</div>${a.updated ? `<button class="icon" data-act="broker" data-b="${b.id}" aria-label="Update ${b.name}">${ICON.edit}</button>` : `<button class="link" data-act="broker" data-b="${b.id}" aria-label="Add ${b.name}">Add</button>`}</div>`; }).join('')}`;
};
live.holdings = () => {
  const s = sum();
  if (!s.rows.length && !(only() && (s.cash || s.other))) return `<p class="empty">No holdings here yet. </p>`;
  const by = { value: r => r.value, day: r => r.dp ?? -1e9, gain: r => r.gain ?? -1e12 }[sort];
  s.rows.sort((a, b) => by(b) - by(a));
  const th = (k, t) => `<th aria-sort="${sort === k ? 'descending' : 'none'}"><button data-act="sort" data-k="${k}">${t}${sort === k ? ' ↓' : ''}</button></th>`;
  if (only()) {
    const extra = [...s.extras.map(e => [e.name, e.value, e.amount, e]), ['Cash', s.cash, 0, {}]].filter(x => Math.abs(x[1]) >= 0.005).map(([n, v, q, e]) => `<tr><td colspan="2"><b style="overflow-wrap:anywhere">${esc(n)}</b>${q ? `<small>${q.toLocaleString('en-US', { maximumFractionDigits: 8 })}${e.price ? ` at ${usd(e.price, e.price < 1 ? 4 : 2)}` : ''}</small>` : ''}</td><td class="wide">${e.price ? usd(e.price, e.price < 1 ? 4 : 2) : ''}</td><td class="wide ${tone(e.day ?? 0)}">${e.price ? pct(e.dp) : ''}</td><td></td><td>${usd(v)}</td></tr>`).join('');
    return `<table><thead><tr><th>Ticker</th><th>Shares</th><th class="wide">Price</th><th class="wide">Today</th>${th('gain', 'Gain')}${th('value', 'Market value')}</tr></thead><tbody>${s.rows.map(r => `<tr data-go="${esc(link(r.symbol))}"><td><a href="${esc(link(r.symbol))}">${esc(r.symbol)}</a></td><td>${qty(r.shares)}</td><td class="wide">${usd(r.price)}${r.live ? '' : '<small>not live</small>'}</td><td class="wide ${tone(r.day)}">${r.live ? pct(r.dp) : '–'}</td><td class="${tone(r.gain ?? 0)}">${r.gainPct === null ? '–' : pct(r.gainPct)}<small class="${tone(r.gain ?? 0)}">${r.gain === null ? '' : signed(r.gain)}</small></td><td>${usd(r.value)}</td></tr>`).join('')}${extra}</tbody></table>`;
  }
  return `<table><thead><tr><th>Holding</th><th class="wide">Price</th>${th('day', 'Today')}${th('gain', 'Gain')}${th('value', 'Value')}</tr></thead><tbody>${s.rows.map(r => `<tr data-go="${esc(link(r.symbol))}"><td><a href="${esc(link(r.symbol))}">${esc(r.symbol)}</a><small><span class="dots">${r.brokers.map(b => `<i class="dot" style="background:var(--${b})" role="img" aria-label="${brokerName(b)}" title="${brokerName(b)}"></i>`).join('')}</span>${qty(r.shares)} sh</small></td><td class="wide">${usd(r.price)}${r.live ? '' : '<small>not live</small>'}</td>
  <td class="${tone(r.day)}">${r.live ? pct(r.dp) : '–'}<small class="${tone(r.day)}">${r.live ? signed(r.day) : ''}</small></td><td class="${tone(r.gain ?? 0)}">${r.gainPct === null ? '–' : pct(r.gainPct)}<small class="${tone(r.gain ?? 0)}">${r.gain === null ? '' : signed(r.gain)}</small></td><td>${usd(r.value)}<small>${r.weight.toFixed(1)}%</small></td></tr>`).join('')}</tbody></table>`;
};
let plot = null;
// pts: {v, lab, t?, note?}. Days are spaced by date when t is given, otherwise evenly so nights leave no gap.
function lineChart(where, pts, H, name) {
  const W = Math.max(280, $(`[data-live=${where}]`)?.clientWidth || 360), R = 16, T = 16, B = 28;
  let lo = Math.min(...pts.map(p => p.v)), hi = Math.max(...pts.map(p => p.v));
  const span = hi - lo || Math.abs(hi) * 0.02 || 1, raw = span / 3, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].find(m => m * mag >= raw * 0.999) * mag;
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; if (hi === lo) hi += step;
  const lab = v => (hi < 10000 ? usd(v, step < 1 ? 2 : 0) : '$' + (v / 1000).toLocaleString('en-US', { maximumFractionDigits: step < 1000 ? 1 : 0 }) + 'K');
  const L = 16 + 7.2 * Math.max(lab(hi).length, lab(lo).length), n = pts.length - 1;
  const x = (p, i) => L + (p.t ? (p.t - pts[0].t) / (pts[n].t - pts[0].t) : i / n) * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const ticks = []; for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);
  plot = pts.map((p, i) => ({ ...p, x: x(p, i), y: y(p.v) }));
  const line = plot.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(''), end = plot[n];
  return `<svg class="plot" viewBox="0 0 ${W} ${H}" height="${H}" data-b="${H - B}" tabindex="0" role="img" aria-label="${esc(name)}. Use the arrow keys to read each point.">
  ${ticks.map(v => `<path d="M${L} ${y(v)}H${W - R}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${lab(v)}</text>`).join('')}
  <path d="${line}L${end.x} ${H - B}L${plot[0].x} ${H - B}Z" fill="var(--act)" opacity=".1"/><path d="${line}" fill="none" stroke="var(--act)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
  <text x="${L}" y="${H - 8}">${esc(pts[0].lab)}</text><text x="${W - R}" y="${H - 8}" text-anchor="end">${esc(end.lab)}</text><path id="cross" d="" stroke="var(--base)"/><circle id="spot" cx="${end.x}" cy="${end.y}" r="4.5" fill="var(--act)" stroke="var(--card)" stroke-width="2"/></svg>`;
}
live.indexes = () => {
  if (!db.server) return db.apiKey ? '<div class="card pad"><p><b>Connect your server to see index charts</b></p><p class="small dim" style="margin-top:4px">It also brings article photos and automatic account updates. Enter its address and passcode in Settings on this device.</p><a class="btn" style="margin-top:12px" href="#/settings/server">Open Settings</a></div>' : '';
  const { list, bad } = mk.indexes;
  if (!list && bad) return '<p class="dim small">Index charts are not available right now. They will be tried again in a minute.</p>';
  const n2 = v => Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tile = ([k, name]) => {
    const x = list?.[k];
    if (!x) return `<div class="idx flat"><div><b>${name}</b><span>–</span><svg viewBox="0 0 100 44"></svg></div><p>–</p></div>`;
    const d = x.price - x.before, t = tone(d), all = [...x.points.map(p => p[1]), x.before], hi = Math.max(...all), lo = Math.min(...all), t0 = x.points[0][0];
    const X = s => ((s - t0) / (x.end - t0 || 1) * 100).toFixed(1), Y = v => (3 + (hi - v) / (hi - lo || 1) * 38).toFixed(1), line = x.points.map(([s, v], i) => `${i ? 'L' : 'M'}${X(s)} ${Y(v)}`).join('');
    return `<div class="idx ${t}"><div><b>${name}</b><span>${n2(x.price)}</span><svg viewBox="0 0 100 44" preserveAspectRatio="none" role="img" aria-label="${name} through the day, from ${n2(x.points[0][1])} to ${n2(x.price)}. The dashed line is the previous close, ${n2(x.before)}."><path d="M0 ${Y(x.before)}H100" stroke="var(--base)" stroke-dasharray="3 3"/><path class="l" d="${line}"/></svg></div><p><i>${arrow(d)}</i><span>${d > 0 ? '+' : d < 0 ? '−' : ''}${n2(d)}<br>${pct(d / x.before * 100)}</span></p></div>`;
  };
  const at = list && Math.max(...Object.values(list).map(x => x.time)), when = at && new Date(at * 1000), done = list && Object.values(list).every(x => Date.now() / 1000 >= x.end);
  return `<div class="idxs num">${[['DJI', 'Dow'], ['GSPC', 'S&amp;P 500'], ['IXIC', 'Nasdaq']].map(tile).join('')}</div><p class="small dim" style="margin-top:8px">${when ? `${done ? 'At the close' : `As of ${when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`}, ${when.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}. ` : ''}Dashed line: previous close.</p>`;
};
live.history = () => {
  const pts = Object.entries(db.history).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => ({ k, t: Date.parse(k + 'T12:00'), v: only() ? v[only()] : BROKERS.reduce((s, b) => s + v[b.id], 0) }));
  if (pts.length < 2) { plot = null; return '<p class="empty">Your value is saved each day you open the app. The chart starts on the second day.</p>'; }
  return `${lineChart('history', pts.map(p => ({ v: p.v, t: p.t, lab: dayName(p.k) })), 210, `Portfolio value from ${dayName(pts[0].k)} to ${dayName(pts.at(-1).k)}`)}
  <details><summary>Show as a table</summary><div class="scroll"><table><thead><tr><th>Day</th><th>Value</th></tr></thead><tbody>${[...pts].reverse().map(p => `<tr><td>${dayName(p.k)}</td><td>${usd(p.v)}</td></tr>`).join('')}</tbody></table></div></details>`;
};
live.stock = () => {
  const s = route.arg, q = Q[s];
  if (!q) return `<p class="hero">–</p>`;
  if (!(q.c > 0)) return '<p class="dim">No price was found for this symbol on the free plan.</p>';
  const ext = !mk.state.open && (D.trade || (D.ext && D.ext.price)), d = ext ? ext - q.c : 0;
  const main = `<p class="hero">${usd(q.c)}</p><p style="font-size:18px;font-weight:650" class="${tone(q.d)}">${arrow(q.d)}${signed(q.d)} (${pct(q.dp)}) today</p>`;
  return ext ? `<div class="ext"><p class="tag">${mk.state.session === 'pre-market' ? 'Before the open' : 'After hours'}</p><p class="hero">${usd(ext)}</p><p class="${tone(d)}" style="font-weight:650">${arrow(d)}${signed(d)} (${pct(d / q.c * 100)})</p></div><p class="tag">${mk.state.session === 'pre-market' ? 'Last close' : 'At the close'}</p>${main}` : main;
};
// Facts for the open stock. Each part fills in as its source answers.
let D = {}, span = '1D';
const RANGES = ['1D', '5D', '1M', '6M', '1Y', '5Y', 'All'];
const big = (v, cur = 'USD') => { const a = Math.abs(v), [n, u] = a >= 1e12 ? [1e12, 'T'] : a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : [1, '']; return (v < 0 ? '−' : '') + (cur === 'USD' ? '$' : cur ? cur + ' ' : '') + (u ? (a / n).toFixed(2) + u : Math.round(a).toLocaleString('en-US')); };
const val = (v, f) => (typeof v === 'number' && isFinite(v) ? f(v) : '–');
const list = rows => `<div class="card list num">${rows.map(([n, v]) => `<div><span>${n}</span><b>${esc(v)}</b></div>`).join('')}</div>`;
const day = k => dayName(k.slice(0, 10));
const needHistory = what => `<div class="card pad"><p>${what} need a second free key, from Twelve Data.</p><a class="btn alt" style="margin-top:12px" href="#/settings">Add the history key</a></div>`;
const failed = { key: 'Twelve Data did not accept your history key. Check it in Settings.', busy: 'The free limit of 8 history requests a minute was reached. Open this page again in a minute.', offline: 'Could not load the history. Check your connection.', none: 'There is no price history for this symbol on the free plan.' };
live.chart = () => {
  plot = null;
  const intra = span === '1D' || span === '5D', src = intra ? D.intra : D.bars, bad = intra ? D.intraBad : D.barsBad;
  const tabs = `<div class="tabs" role="group" aria-label="Period">${RANGES.map(r => `<button data-act="span" data-k="${r}" aria-pressed="${span === r}">${r}</button>`).join('')}</div>`;
  let b = !src ? null : intra ? (span === '1D' ? src.day : src.week) : src;
  if (!b) return `${tabs}<p class="empty" style="min-height:260px">${bad ? failed[bad] : 'Loading the chart'}</p>`;
  if (!intra && span !== 'All') { const from = back(b.at(-1).k, { '1M': { m: 1 }, '6M': { m: 6 }, '1Y': { y: 1 }, '5Y': { y: 5 } }[span]); b = b.filter(x => x.k >= from); }
  if (b.length < 2) return `${tabs}<p class="empty">Not enough prices for this period yet.</p>`;
  const every = Math.ceil(b.length / 400), move = (b.at(-1).c / b[0].c - 1) * 100, clock = k => new Date(k.replace(' ', 'T')).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const pts = b.filter((_, i) => i % every === 0 || i === b.length - 1).map(x => ({ v: x.c, lab: span === '1D' ? clock(x.k) : day(x.k) + (intra ? ', ' + clock(x.k) : ''), t: intra ? 0 : Date.parse(x.k), note: `, volume ${x.v.toLocaleString('en-US')}` }));
  const ends = pts.map((p, i) => (span === '5D' && (!i || i === pts.length - 1) ? { ...p, lab: day(b[i ? b.length - 1 : 0].k) } : p));
  return `${tabs}<p class="small" style="padding:4px 16px 8px"><b class="${tone(move)}">${arrow(move)}${pct(move)}</b> <span class="dim">over this chart</span></p>${lineChart('chart', ends, 260, `${route.arg} price, ${span}`)}`;
};
live.stats = () => {
  const q = Q[route.arg]?.c > 0 ? Q[route.arg] : {}, m = D.m || {}, p = D.p || {}, b = D.bars, whole = v => Math.round(v).toLocaleString('en-US');
  const rows = [['Volume', val(b?.at(-1).v, whole)], ['Open', val(q.o, usd2)], ['Previous close', val(q.pc, usd2)], ['Day high', val(q.h, usd2)], ['Day low', val(q.l, usd2)],
    ['10-day average volume', b ? big(avgVolume(b, 10), '') : val(m['10DayAverageTradingVolume'], v => big(v * 1e6, ''))], ['Market cap', val(p.marketCapitalization ?? m.marketCapitalization, v => big(v * 1e6, p.currency))], ['Shares outstanding', val(p.shareOutstanding, v => big(v * 1e6, ''))], ['Dividend per share, yearly', val(m.dividendPerShareTTM ?? m.dividendPerShareAnnual ?? (m.epsTTM !== undefined ? 0 : null), usd2)]];
  const paid = m.dividendPerShareTTM ?? m.dividendPerShareAnnual, yes = typeof paid === 'number' && q.c > 0 ? paid / q.c * 100 : m.currentDividendYieldTTM ?? m.dividendYieldIndicatedAnnual;
  if (typeof yes === 'number') rows.push(['Dividend yield', yes.toFixed(2) + '%']);
  if (typeof m.beta === 'number') rows.push(['Beta<small>1 moves with the market, higher swings more</small>', m.beta.toFixed(2).replace('-', '−')]);
  if (!mk.state.open && D.ext?.volume) rows.unshift(['Extended hours volume', whole(D.ext.volume)]);
  return `<h2 style="margin-bottom:10px">Key stats</h2>${list(rows)}${db.histKey ? '' : '<p class="small dim" style="margin-top:8px">Volume needs the free <a href="#/settings">history key</a>.</p>'}`;
};
live.next = () => {
  const e = D.next;
  if (!e) return '';
  const when = { bmo: 'before the market opens', amc: 'after the market closes', dmh: 'during market hours' }[e.hour], want = [typeof e.epsEstimate === 'number' ? `${usd(e.epsEstimate)} a share` : '', e.revenueEstimate > 0 ? `${big(e.revenueEstimate)} in revenue` : ''].filter(Boolean);
  return `<div class="card pad"><p class="tag">Next earnings</p><p style="font-size:18px;font-weight:650">${day(e.date)}${when ? `, ${when}` : ''}</p>${want.length ? `<p class="small dim">Analysts expect ${want.join(' and ')}.</p>` : ''}<p class="small dim">The date can still change.</p></div>`;
};
live.ratings = () => {
  const r = D.rate, n = k => r?.[k] || 0, parts = [['Buy', n('strongBuy') + n('buy'), 'upbar'], ['Hold', n('hold'), 'base'], ['Sell', n('sell') + n('strongSell'), 'downbar']], all = parts.reduce((t, p) => t + p[1], 0);
  if (!all) return '';
  return `<h2 style="margin-bottom:10px">Analyst ratings</h2><div class="card pad"><p style="margin-bottom:12px"><b>${parts[0][1]} of ${all}</b> analyst${all > 1 ? 's' : ''} rate${all > 1 ? '' : 's'} it a buy.</p><div class="seg" aria-hidden="true">${parts.filter(p => p[1]).map(p => `<i style="flex:${p[1]};background:var(--${p[2]})"></i>`).join('')}</div><div class="rates num">${parts.map(p => `<span><i style="background:var(--${p[2]})"></i>${p[0]} <b>${p[1]}</b></span>`).join('')}</div><p class="small dim" style="margin-top:8px">As of ${day(r.period)}.</p></div>`;
};
live.insiders = () => {
  if (!D.inside?.length) return '';
  const name = n => n.toLowerCase().replace(/(^|[\s'.-])\p{L}/gu, c => c.toUpperCase());
  const rows = l => l.map(t => `<tr><td><b style="overflow-wrap:anywhere">${esc(name(t.name))}</b><small>${day(t.date)}</small></td><td><b class="${t.buy ? 'up' : 'down'}">${t.buy ? 'Bought' : 'Sold'}</b><small>${qty(t.shares)} sh</small></td><td>${t.value ? big(t.value) : '–'}</td></tr>`).join('');
  return `<h2 style="margin-bottom:10px">Insider buying and selling</h2><div class="card"><table><thead><tr><th>Insider</th><th>Trade</th><th>Value</th></tr></thead><tbody>${rows(D.inside.slice(0, 5))}</tbody></table>${D.inside.length > 5 ? `<details><summary>Show ${Math.min(D.inside.length, 25) - 5} more</summary><table><tbody>${rows(D.inside.slice(5, 25))}</tbody></table></details>` : ''}</div><p class="small dim" style="margin-top:8px">Trades by executives, directors and large owners in the last 6 months. Many sales are scheduled in advance.</p>`;
};
live.ratios = () => {
  const m = D.m, p = D.p || {}, n = (p.shareOutstanding || NaN) * 1e6, c = Q[route.arg]?.c, share = v => pct(v).replace('+', ''), debt = m?.['totalDebt/totalEquityQuarterly'] ?? m?.['totalDebt/totalEquityAnnual'];
  if (!m || !['epsTTM', 'revenuePerShareTTM', 'netProfitMarginTTM'].some(k => typeof m[k] === 'number')) return '';
  return `<h2 style="margin-bottom:10px">Ratios and profit</h2>${list([['Earnings per share', val(m.epsTTM, usd2)], ['Price to earnings', val(m.peTTM ?? (m.epsTTM && c ? c / m.epsTTM : null), v => v.toFixed(2).replace('-', '−'))], ['EBITDA', val(m.ebitdPerShareTTM * n, v => big(v, p.currency))], ['Revenue', val(m.revenuePerShareTTM * n, v => big(v, p.currency))], ['Gross profit margin', val(m.grossMarginTTM, share)], ['Net profit margin', val(m.netProfitMarginTTM, share)], ...(typeof m.revenueGrowthTTMYoy === 'number' ? [['Sales growth over a year', pct(m.revenueGrowthTTMYoy)]] : []), ...(typeof debt === 'number' ? [['Debt for each $1 of equity', usd(debt)]] : [])])}<p class="small dim" style="margin-top:8px">All for the last 12 months, except debt, which is the latest reported. EBITDA and revenue are worked out from per-share figures.</p>`;
};
live.returns = () => {
  const m = D.m || {}, c = Q[route.arg]?.c || D.bars?.at(-1).c, own = route.arg === 'SPY';
  const rows = D.bars ? versus(D.bars, c, own ? null : D.sp, Q.SPY?.c) : [['5 days', m['5DayPriceReturnDaily']], ['Year to date', m.yearToDatePriceReturnDaily], ['1 year', m['52WeekPriceReturnDaily']]].filter(x => typeof x[1] === 'number').map(([name, v]) => ({ name, pct: v, sp: null }));
  const both = rows.some(x => x.sp !== null), cell = v => `<td class="${tone(v ?? 0)}">${val(v, pct)}</td>`;
  const table = rows.length ? `<div class="card"><table><thead><tr><th>Period</th><th>${esc(route.arg)}</th>${both ? '<th>S&amp;P 500</th>' : ''}</tr></thead><tbody>${rows.map(x => `<tr><td>${x.name}${x.since ? `<small>since its first close, ${day(x.since)}</small>` : ''}</td>${cell(x.pct).replace('>', '><b>').replace('</td>', '</b></td>')}${both ? cell(x.sp) : ''}</tr>`).join('')}</tbody></table></div><p class="small dim" style="margin-top:8px">Total price change, without dividends.${both ? ' The S&amp;P 500 is measured by the SPY fund.' : ''}</p>` : '';
  const old = typeof m['52WeekHigh'] === 'number' && typeof m['52WeekLow'] === 'number' ? { hi: m['52WeekHigh'], lo: m['52WeekLow'], hiDay: m['52WeekHighDate'], loDay: m['52WeekLowDate'] } : null;
  const bar = (n, x) => (x ? `<div class="span num"><b>${n} range</b><div class="bar2"><i style="left:${Math.max(0, Math.min(100, (c - x.lo) / (x.hi - x.lo || 1) * 100))}%"></i></div><div class="ends"><div>${usd(x.lo)}<small>Low${x.loDay ? ', ' + day(x.loDay) : ''}</small></div><div>${usd(x.hi)}<small>High${x.hiDay ? ', ' + day(x.hiDay) : ''}</small></div></div></div>` : '');
  const y = n => (D.bars ? range(D.bars, n) : null), spans = bar('52-week', y(1) || old) + bar('5-year', y(5)) + bar('10-year', y(10));
  return `<h2 style="margin-bottom:10px">Returns</h2>${table}${spans ? `<div class="card" style="margin-top:12px">${spans}</div>` : ''}${D.barsBad ? `<p class="small dim" style="margin-top:8px">${failed[D.barsBad]}</p>` : ''}${db.histKey ? '' : `<div style="margin-top:12px">${needHistory('Longer returns, the S&P 500 comparison and long ranges')}</div>`}`;
};
live.earnings = () => {
  const e = D.earn;
  if (!e?.length) return '';
  const W = 360, T = 30, P = 150, all = e.flatMap(x => [x.actual, x.estimate ?? x.actual]), hi = Math.max(0, ...all), lo = Math.min(0, ...all), y = v => T + (hi - v) / (hi - lo || 1) * P, w = W / e.length;
  const money = v => (typeof v === 'number' ? usd(v) : '–'), name = x => `Q${x.quarter} ${x.year}`;
  return `<h2 style="margin-bottom:10px">Earnings per share</h2><div class="card"><div class="key"><span><i></i>Reported</span><span><i class="o"></i>Expected</span></div>
  <svg viewBox="0 0 ${W} ${T + P + 56}" style="display:block;width:100%;max-width:460px;margin:auto" role="img" aria-label="Earnings per share for the last ${e.length} quarters. The table below has the numbers.">${e.map((x, i) => { const cx = w * (i + .5), a = y(0), b = y(x.actual), h = Math.max(1.5, Math.abs(b - a)), up = x.actual >= 0, k = Math.min(4, h), low = Math.max(b, a, y(x.estimate ?? x.actual));
    return `<g data-tip="${esc(money(x.actual))}|${esc(name(x))}, expected ${esc(money(x.estimate))}"><rect x="${cx - w / 2}" y="0" width="${w}" height="${T + P + 30}" fill="transparent"/><path d="${up ? `M${cx - 12} ${a}V${a - h + k}q0 ${-k} ${k} ${-k}h${24 - 2 * k}q${k} 0 ${k} ${k}V${a}Z` : `M${cx - 12} ${a}V${a + h - k}q0 ${k} ${k} ${k}h${24 - 2 * k}q${k} 0 ${k} ${-k}V${a}Z`}" fill="var(--act)"/>${typeof x.estimate === 'number' ? `<circle cx="${cx}" cy="${y(x.estimate)}" r="5" fill="var(--card)" stroke="var(--ink)" stroke-width="2"/>` : ''}<text x="${cx}" y="${up ? Math.min(b, y(x.estimate ?? x.actual)) - 10 : low + 20}" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="650">${money(x.actual)}</text><text x="${cx}" y="${T + P + 46}" text-anchor="middle" fill="var(--dim)" font-size="12.5">${esc(name(x))}</text></g>`; }).join('')}<path d="M0 ${y(0)}H${W}" stroke="var(--base)"/></svg>
  <details><summary>Show as a table</summary><table><thead><tr><th>Quarter</th><th>Reported</th><th>Expected</th></tr></thead><tbody>${e.map(x => `<tr><td>${esc(name(x))}</td><td>${money(x.actual)}</td><td>${money(x.estimate)}</td></tr>`).join('')}</tbody></table></details></div>`;
};
live.peers = () => {
  if (!D.peers?.length) return '';
  return `<h2 style="margin-bottom:10px">Similar companies</h2><div class="card"><table><tbody>${D.peers.map(s => `<tr data-go="${link(s)}"><td><a href="${link(s)}">${esc(s)}</a><small>${esc(D.names?.[s] || '')}</small></td><td>${price(Q[s])}<small>${change(Q[s])}</small></td><td style="width:118px"><button class="watchbtn" data-act="watch" data-s="${esc(s)}" aria-label="${db.watch.includes(s) ? 'Stop watching' : 'Watch'} ${esc(s)}">${db.watch.includes(s) ? 'Watching' : '+ Watchlist'}</button></td></tr>`).join('')}</tbody></table></div>`;
};
function loadStock(s) {
  const d = D = { s }, put = k => v => { if (D === d) { d[k] = v; redraw(); } }, none = () => {};
  mk.metrics(s).then(r => put('m')(r.metric || {})).catch(none);
  mk.profile(s).then(put('p')).catch(none);
  mk.earnings(s).then(put('earn')).catch(none);
  mk.peers(s).then(list => {
    if (D !== d) return;
    put('peers')(list);
    mk.want([s, ...(db.histKey ? ['SPY'] : []), ...list]);
    for (const x of list) mk.profile(x).then(p => { d.names = { ...d.names, [x]: p.name }; put('peers')(list); }).catch(none);
  }).catch(none);
  mk.nextEarnings(s, today()).then(put('next')).catch(none);
  mk.ratings(s).then(put('rate')).catch(none);
  mk.insiderTrades(s).then(l => put('inside')(insiders(l, back(today(), { m: 6 })))).catch(none);
  if (!db.histKey) return;
  if (s !== 'SPY') mk.market().then(put('sp')).catch(none);
  mk.daily(s).then(put('bars')).catch(e => put('barsBad')(e.message));
  mk.fiveMin(s).then(b => { const i = intraday(b); d.ext = i.ext; put('intra')(i); }).catch(e => put('intraBad')(e.message));
}
let streaming = '';
// Outside regular hours, follow trades for the open stock.
function follow() {
  const on = route.page === 'stock' && ['pre-market', 'post-market'].includes(mk.state.session) ? route.arg : '';
  if (on === streaming) return;
  streaming = on;
  mk.stream(on, p => { if (D.s === on) { D.trade = p; refresh(); } });
}
live.position = () => {
  const s = route.arg, r = summarize(db.accounts, Q).rows.find(x => x.symbol === s);
  const add = `<button class="link" data-act="edit" data-s="${esc(s)}">Add shares</button>`;
  if (!r) return `<div class="head"><h2>Your shares</h2>${add}</div><p class="dim">You have not added any ${esc(s)}.</p>`;
  return `<div class="head"><h2>Your shares</h2>${add}</div><div class="card"><table><thead><tr><th>Account</th><th>Avg. cost</th><th>Value</th><th></th></tr></thead><tbody>${r.brokers.map(b => { const h = db.accounts[b].holdings.find(x => x.symbol === s); return `<tr><td><i class="dot" style="background:var(--${b})"></i> ${brokerName(b)}<small>${qty(h.shares)} sh</small></td><td>${h.cost === null ? '–' : usd(h.cost / h.shares)}</td><td>${usd(h.shares * (Q[s]?.c || h.price || (h.cost ?? 0) / h.shares))}</td><td style="width:48px;padding:0 4px">${db.accounts[b].auto ? '' : `<button class="icon" data-act="edit" data-s="${esc(s)}" data-b="${b}" aria-label="Edit ${brokerName(b)} shares">${ICON.edit}</button>`}</td></tr>`; }).join('')}</tbody></table></div>
  ${r.gain === null ? '' : `<p style="margin-top:10px">Total gain <b class="${tone(r.gain)}">${arrow(r.gain)}${signed(r.gain)}${r.gainPct === null ? '' : ` (${pct(r.gainPct)})`}</b></p>`}`;
};

const drawn = new WeakMap();
function redraw() {
  for (const el of document.querySelectorAll('[data-live]')) {
    const h = live[el.dataset.live]();
    if (drawn.get(el) === h) continue;
    // Keep an open table open, and the keyboard position, across a price update.
    const open = !!el.querySelector('details[open]'), a = el.contains(document.activeElement) ? [...el.querySelectorAll('a,button,svg[tabindex]')].indexOf(document.activeElement) : -1;
    el.innerHTML = h; drawn.set(el, h);
    if (open) el.querySelector('details')?.setAttribute('open', '');
    if (a >= 0) el.querySelectorAll('a,button,svg[tabindex]')[a]?.focus({ preventScroll: true });
  }
}
let queued = false;
function refresh() { snapshot(); follow(); if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; redraw(); }); } }

// One value per day, saved only once every holding has a recent price, so the chart has no false dips.
function snapshot() {
  if (!hasAny()) { delete db.history[today()]; return; }
  if (allHoldings().some(h => mk.isStale(h.symbol))) return;
  const v = summarize(db.accounts, Q).byBroker, old = db.history[today()];
  if (old && BROKERS.every(b => old[b.id] === v[b.id])) return;
  db.history[today()] = v; save();
}

// ---- pages ----
const part = (n, cls = '') => `<div data-live="${n}" class="${cls}"></div>`;
const chips = () => `<nav class="chips" aria-label="Accounts"><a href="#/portfolio" ${only() ? '' : 'aria-current="page"'}>All</a>${BROKERS.map(b => `<a href="#/a/${b.id}" ${only() === b.id ? 'aria-current="page"' : ''}>${b.name}</a>`).join('')}</nav>`;
const pages = {
  markets() {
    if (!db.apiKey) return `${part('indexes')}<h1>Markets</h1><div class="cols"><div><section><h2 style="margin-bottom:10px">Today’s headlines</h2>${frame('timeline', { feedMode: 'market', market: 'stock', displayMode: 'regular' }, 620, 'Today’s headlines', 'https://www.tradingview.com/news/')}</section></div><div>${keyCard()}</div></div>`;
    return `${part('indexes')}<div class="head" style="margin:0"><h1>Markets</h1>${part('session', 'dim small')}</div>${part('notice')}<div class="cols"><div>
     <section><div class="head"><h2>Today’s headlines</h2><a class="link" href="#/news">All news</a></div><div class="card" id="news"><p class="empty">Loading headlines</p></div></section>
     <section><h2 style="margin-bottom:10px">S&amp;P 500 map</h2>${frame('stock-heatmap', { dataSource: 'SPX500', grouping: 'sector', blockSize: 'market_cap_basic', blockColor: 'change', hasTopBar: false, isZoomEnabled: true, hasSymbolTooltip: true }, 420, 'S&P 500 heat map', 'https://www.tradingview.com/heatmap/stock/')}</section></div><div>
     <section><h2 style="margin-bottom:10px">Sectors today</h2>${part('sectors', 'card')}</section>
     <section><h2 style="margin-bottom:10px">Biggest moves on your lists</h2>${part('movers', 'card')}</section></div></div>`;
  },
  portfolio() {
    if (!hasAny()) return `<h1>Portfolio</h1><p class="dim" style="max-width:62ch">Add your holdings from each account to see them as one portfolio. ${db.server ? 'Choose Add, then connect the account.' : 'You can bring them in by file or paste, or <a href="#/settings">set up automatic updates</a>.'}</p>${part('syncing')}${part('brokers', 'card')}${db.apiKey ? '' : keyCard()}`;
    return `<h1 hidden>Portfolio</h1>${part('notice')}${part('syncing')}${chips()}
     <div class="cols"><div>${part('total')}<section><div class="head"><h2>Holdings</h2><button class="link" data-act="edit">Add one</button></div>${part('holdings', 'card')}</section></div>
     <div>${db.apiKey ? '' : keyCard()}<section><h2 style="margin-bottom:10px">Accounts</h2>${part('brokers', 'card')}</section><section><h2 style="margin-bottom:10px">Value over time</h2>${part('history', 'card')}</section></div></div>`;
  },
  account(id) {
    const b = BROKERS.find(x => x.id === id), a = db.accounts[id];
    if (!a.holdings.length && !a.cash && !a.other) return `${chips()}<h1>${b.name}</h1><p class="dim" style="max-width:62ch">Nothing is added for ${b.name} yet. Add your holdings to see each ticker, your shares and what they are worth.</p><div><button class="btn" data-act="broker" data-b="${id}">Add holdings</button></div>`;
    return `${part('notice')}${chips()}<div class="head" style="margin:0"><h1>${b.name}</h1><button class="btn alt" data-act="broker" data-b="${id}">${a.auto ? 'Connection' : 'Update'}</button></div>${part('issue')}${db.apiKey ? '' : keyCard()}
     <div class="cols"><div>${part('total')}<section><div class="head"><h2>Holdings</h2>${a.auto ? '' : '<button class="link" data-act="edit">Add one</button>'}</div>${part('holdings', 'card')}</section></div>
     <div><section><h2 style="margin-bottom:10px">Value over time</h2>${part('history', 'card')}</section></div></div>`;
  },
  watchlist: () => `<h1>Watchlist</h1>${part('notice')}${db.apiKey ? '' : keyCard()}${part('watch', 'card')}${db.apiKey ? '<section><h2 style="margin-bottom:10px">Latest on your watchlist</h2><div class="card" id="news"><p class="empty">Loading stories</p></div></section>' : ''}`,
  news() {
    if (!db.apiKey) return `<h1>News</h1>${frame('timeline', { feedMode: 'market', market: 'stock', displayMode: 'regular' }, 620, 'Top stories', 'https://www.tradingview.com/news/')}${keyCard()}`;
    return `<h1>News</h1><div class="chips" role="group" aria-label="News"><button data-act="newstab" data-k="top" aria-pressed="${newsTab === 'top'}">Top stories</button><button data-act="newstab" data-k="mine" aria-pressed="${newsTab === 'mine'}">My holdings</button></div><div class="card" id="news" style="max-width:760px"><p class="empty">Loading headlines</p></div>`;
  },
  stock(s) {
    return `<div><div class="head" style="align-items:start"><div><h1>${esc(s)}</h1><p class="dim" id="co"></p></div><button class="btn alt" data-act="watch" data-s="${esc(s)}">${db.watch.includes(s) ? 'Watching' : 'Watch'}</button></div>${part('stock')}</div>${part('notice')}${part('next')}
     <div class="cols mix"><div><section style="--o:1">${db.histKey && db.apiKey ? part('chart', 'card') : frame('advanced-chart', { symbol: s, interval: 'D', range: '12M', style: '3', timezone: 'America/New_York', hide_side_toolbar: true, allow_symbol_change: false, withdateranges: true, save_image: false }, 440, `${s} price chart`, `https://www.tradingview.com/symbols/${encodeURIComponent(s)}/`)}</section>
     <section style="--o:2">${part('position')}</section>${db.apiKey ? `<section style="--o:3"><h2 style="margin-bottom:10px">Latest on ${esc(s)}</h2><div class="card" id="news"><p class="empty">Loading stories</p></div></section><section style="--o:7">${part('returns')}</section>${part('earnings', 'o8')}${part('insiders', 'o8')}` : ''}</div>
     <div>${db.apiKey ? `<section style="--o:4">${part('stats')}</section>${part('ratings', 'o5')}${part('ratios', 'o5')}${part('peers', 'o6')}` : `<section style="--o:3">${keyCard()}</section>`}</div></div>`;
  },
  settings: () => `<h1>Settings</h1><div class="cols"><div><section class="card pad"><h2>Price key</h2><p class="dim" style="margin-top:6px">Make a free account at <a href="https://finnhub.io/register" target="_blank" rel="noopener">finnhub.io</a> and paste the API key from your dashboard. It is saved only in this browser.</p>
    <form id="keyform"><label class="field"><span>Finnhub API key</span><input name="key" type="password" autocomplete="off" spellcheck="false" value="${esc(db.apiKey)}"></label><p class="err" id="keyerr" role="alert"></p><div class="btns"><button class="btn">Check and save</button>${db.apiKey ? '<button type="button" class="btn bad" data-act="dropkey">Remove key</button>' : ''}</div></form></section>
    <section class="card pad"><h2>History key</h2><p class="dim" style="margin-top:6px">This adds volume, the price chart, returns and the 5 and 10-year ranges to each stock. Make a free account at <a href="https://twelvedata.com/register" target="_blank" rel="noopener">twelvedata.com</a> and paste the API key here. The free plan covers about 4 stocks a minute.</p>
    <form id="histform"><label class="field"><span>Twelve Data API key</span><input name="key" type="password" autocomplete="off" spellcheck="false" value="${esc(db.histKey)}"></label><p class="err" role="alert"></p><div class="btns"><button class="btn">Check and save</button>${db.histKey ? '<button type="button" class="btn bad" data-act="drophist">Remove key</button>' : ''}</div></form></section>
    <section class="card pad" id="server"><h2>Automatic account updates</h2><p class="dim" style="margin-top:6px">Connect your brokers through your own private server, so holdings update by themselves. <a href="https://github.com/pheanis4-dev/play-meadow/blob/main/finance-server/README.md" target="_blank" rel="noopener">Set up the server</a> first, then enter its address and the passcode you made.</p>
    <form id="serverform"><label class="field"><span>Server address</span><input name="url" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://tickerbook-server.example.workers.dev" value="${esc(db.server?.url || '')}"></label><label class="field"><span>Passcode</span><input name="pass" type="password" autocomplete="off" value="${esc(db.server?.pass || '')}"></label><p class="err" role="alert"></p><div class="btns"><button class="btn">Check and save</button>${db.server ? '<button type="button" class="btn bad" data-act="dropserver">Turn off</button>' : ''}</div></form></section>
    <section class="card pad"><h2>Backup</h2><p class="dim" style="margin:6px 0 14px">Your holdings are stored only on this device. Save a backup to move them to another device, or in case the browser clears its data. The backup leaves out your keys and passcode.</p><div class="btns"><button class="btn alt" data-act="backup">Save a backup</button><label class="btn alt">Restore a backup<input type="file" id="restore" accept=".json,application/json" hidden></label><button class="btn bad" data-act="wipe">Erase everything</button></div></section></div>
    <footer>Prices can be delayed or wrong. Check your broker before you trade. The strip at the top comes from TradingView and can differ a little from the official index levels. It shows the Nasdaq 100, because the Nasdaq Composite is not offered free. Sector figures are the prices of the Select Sector funds. Tickerbook is not connected to or endorsed by any broker.</footer></div>`,
};
const NAV = [['', 'Markets', '<path d="M4 17l5-6 4 3 7-9M15 5h5v5"/>'], ['portfolio', 'Portfolio', '<path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16"/>'], ['watchlist', 'Watchlist', '<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8L7 19l1.1-5.5L4 9.7l5.6-.7z"/>']];

function show(top = true) {
  const [a = '', b = ''] = location.hash.replace(/^#\/?/, '').split('/');
  let arg = ''; try { arg = toSymbol(decodeURIComponent(b)) || ''; } catch { /* a malformed link opens Markets */ }
  const broker = a === 'a' && BROKERS.some(x => x.id === b);
  if (broker) arg = b;
  const page = broker ? 'account' : a === 's' && arg ? 'stock' : ['portfolio', 'watchlist', 'news', 'settings'].includes(a) ? a : 'markets';
  route = { page, arg };
  document.title = (page === 'markets' ? '' : (page === 'stock' ? arg : page === 'account' ? brokerName(arg) : page[0].toUpperCase() + page.slice(1)) + ' · ') + 'Tickerbook';
  $('#nav').innerHTML = NAV.map(([h, n, p]) => `<a href="#/${h}" ${(h || 'markets') === ({ account: 'portfolio', news: 'markets' }[page] || page) ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>${n}</a>`).join('');
  $('#main').innerHTML = pages[page](arg);
  if (page === 'stock' && D.s !== arg) { D = {}; span = '1D'; }
  if (top) scrollTo(0, 0);
  if (top && page === 'settings' && b === 'server') $('#server').scrollIntoView();
  const chip = $('.chips [aria-current]'); if (chip) chip.parentElement.scrollLeft = chip.offsetLeft - 80; // on a phone the chosen account can start off screen
  const held = [...new Set(allHoldings().map(h => h.symbol))];
  mk.want({ markets: [...SECTORS.map(s => s[0]), ...held, ...db.watch], portfolio: held, account: [...new Set([...(db.accounts[arg]?.holdings || []).map(h => h.symbol), ...held])], watchlist: db.watch, stock: [arg, ...(db.histKey ? ['SPY'] : [])] }[page] || []);
  redraw();
  follow();
  if (!db.apiKey) return;
  if (page === 'markets') fill('#news', mk.topNews, headlines);
  if (page === 'news') fill('#news', newsTab === 'top' ? mk.topNews : mine, n => stories(n.slice(0, 40), newsTab === 'top'));
  if (page === 'watchlist') watchNews();
  if (page === 'stock') {
    loadStock(arg);
    fill('#news', () => mk.companyNews(arg), n => about(arg, n));
    mk.profile(arg).then(p => { if (route.arg === arg && p.name && $('#co')) $('#co').textContent = [p.name, p.finnhubIndustry].filter(Boolean).join(', '); }).catch(() => {});
  }
}
const usd2 = v => usd(v);
function watchNews() {
  fill('#news', () => gather(db.watch.slice(0, 15), 3), n => (!db.watch.length ? '<p class="empty">Stories appear here once you are watching a stock.</p>' : n.length ? stories(n.slice(0, 24)) : '<p class="empty">No stories about these stocks in the last week.</p>'));
}
const mine = () => gather(summarize(db.accounts, Q).rows.slice(0, 8).map(r => r.symbol), 8);
// A few of the newest stories for each stock, newest first. A story about several of them is listed once, with all their tickers.
async function gather(top, each) {
  if (!top.length) return [];
  const got = await Promise.allSettled(top.map(mk.companyNews));
  if (got.every(g => g.status === 'rejected')) throw got[0].reason;
  const by = new Map();
  got.forEach((g, i) => newest(g.value || []).slice(0, each).forEach(n => { const o = by.get(n.headline); if (o) o.tags.push(top[i]); else by.set(n.headline, { ...n, tags: [top[i]] }); }));
  return [...by.values()].sort((a, b) => b.datetime - a.datetime);
}

// ---- sheets ----
const sheet = $('#sheet');
const head = t => `<div class="head"><h2>${esc(t)}</h2><button type="button" class="icon" data-act="close" aria-label="Close">${ICON.x}</button></div>`;
let draft = null;
function openSheet(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }

function brokerSheet(id) {
  const b = BROKERS.find(x => x.id === id), a = db.accounts[id];
  draft = null;
  if (a.auto) {
    openSheet(`<form>${head(b.name)}<p class="dim">${b.name} is connected. Its holdings update when you open Tickerbook.</p>${a.issue ? `<p class="note" style="margin-top:12px">${esc(sy.words(a.issue))}</p>` : ''}
     <div id="joinbox" data-b="${id}"></div><div class="btns"><button type="button" class="btn ${a.issue === 'plaid:ITEM_LOGIN_REQUIRED' ? 'alt' : ''}" data-act="syncnow">Update now</button><button type="button" class="btn ${a.issue === 'plaid:ITEM_LOGIN_REQUIRED' ? '' : 'alt'}" data-act="join" data-b="${id}">Sign in again</button><button type="button" class="btn bad" data-act="unjoin" data-b="${id}">Disconnect</button></div></form>`);
    return;
  }
  openSheet(`<form id="bform" data-b="${id}">${head(b.name)}${db.server ? `<div id="joinbox" data-b="${id}"><p class="small dim">Sign in with ${b.name} on Plaid’s secure page. Tickerbook never sees your password and cannot trade.</p><div class="btns" style="margin:12px 0 22px"><button type="button" class="btn" data-act="join" data-b="${id}">Connect ${b.name}</button></div></div><p class="lab">Or add it by hand</p>` : ''}<p class="small dim">${esc(b.how)}</p>
   <label class="field"><span>Holdings file (CSV)</span><input type="file" name="file" accept=".csv,.tsv,.txt,text/csv,text/plain"></label>
   <label class="field"><span>Or paste holdings</span><textarea name="paste" placeholder="VTI 12.5 210.40&#10;SCHD 40 27.15" spellcheck="false" autocapitalize="characters"></textarea><small class="dim">Symbol, shares, and the average cost of one share if you know it.</small></label>
   <div id="preview" aria-live="polite"></div>
   ${a.holdings.length ? `<fieldset id="mode" style="border:0;padding:0;margin:8px 0" hidden><legend class="lab">You already have ${a.holdings.length} ${a.holdings.length === 1 ? 'holding' : 'holdings'} here</legend><label class="radio"><input type="radio" name="mode" value="replace" checked> Replace them</label><label class="radio"><input type="radio" name="mode" value="add"> Add to them (a second account at ${b.name})</label></fieldset>` : ''}
   <label class="field"><span>Cash (USD)</span><input name="cash" inputmode="decimal" value="${a.cash || ''}" placeholder="0.00"></label>
   <p class="err" role="alert"></p><div class="btns"><button class="btn">Save</button>${a.updated ? `<button type="button" class="btn bad" data-act="clear" data-b="${id}">Clear this account</button>` : ''}</div></form>`);
}
// Plaid's page opens from a link the person taps, because phones block pages that open by themselves.
async function join(id) {
  const box = $('#joinbox'), b = brokerName(id);
  box.innerHTML = '<p class="dim">Preparing the secure sign-in page</p>';
  try {
    const { url } = await sy.call('/connect', { broker: id });
    if (!/^https:\/\/[a-z0-9.-]+\.plaid\.com\//.test(url)) throw new Error('server');
    if (!box.isConnected) return;
    box.innerHTML = `<p>Sign in to ${b}, choose your investment account, then come back here.</p><div class="btns" style="margin:12px 0 20px"><a class="btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open ${b} sign-in</a></div><p class="small dim" style="margin-bottom:22px" id="joinwait" role="status">Waiting for you to finish</p>`;
    watchJoin(id, box);
  } catch (e) { if (box.isConnected) box.innerHTML = `<p class="err" role="alert">${esc(sy.words(e.message))}</p>`; }
}
async function watchJoin(id, box) {
  for (let i = 0; i < 300 && box.isConnected && sheet.open; i++) {
    await new Promise(r => setTimeout(r, 3000));
    if (document.hidden || !box.isConnected) continue;
    let s; try { s = (await sy.call('/finish', { broker: id })).state; } catch { continue; }
    if (s === 'stopped' && $('#joinwait')) $('#joinwait').textContent = 'The sign-in was not finished. You can open it again above.';
    if (s !== 'done') continue;
    if ($('#joinwait')) $('#joinwait').textContent = 'Connected. Getting your holdings';
    await syncNow(); if (box.isConnected) sheet.close();
    toast(db.accounts[id].issue ? sy.words(db.accounts[id].issue) : `${brokerName(id)} connected`); location.hash = `#/a/${id}`;
    return;
  }
}
async function syncNow() {
  const ok = await sy.sync();
  priceCoins();
  if (route.page === 'portfolio' || route.page === 'account') show(false); else redraw();
  snapshot();
  return ok;
}
function preview(text) {
  const f = $('#bform'), err = f.querySelector('.err'), box = $('#preview');
  draft = null; err.textContent = ''; box.innerHTML = '';
  if ($('#mode')) $('#mode').hidden = true;
  if (!text.trim()) return;
  try { draft = readHoldings(text); } catch (e) { err.textContent = e.message; f.dataset.bad = 1; return; }
  delete f.dataset.bad;
  if (draft.cash !== null) f.cash.value = draft.cash.toFixed(2);
  if ($('#mode')) $('#mode').hidden = !draft.holdings.length;
  box.innerHTML = `${draft.warnings.map(w => `<p class="note">${esc(w)}</p>`).join('')}${draft.holdings.length ? `<p class="lab" style="margin-top:12px">Found ${draft.holdings.length} ${draft.holdings.length === 1 ? 'holding' : 'holdings'}</p><div class="card scroll" style="margin-top:8px"><table><thead><tr><th>Stock</th><th>Shares</th><th>Total cost</th></tr></thead><tbody>${draft.holdings.map(h => `<tr><td>${esc(h.symbol)}</td><td>${qty(h.shares)}</td><td>${h.cost === null ? 'Unknown' : usd(h.cost)}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
}
function saveBroker(f) {
  const a = db.accounts[f.dataset.b], err = f.querySelector('.err');
  if (f.dataset.bad) return; // the reason is already on screen
  const cash = f.cash.value.trim() ? toNumber(f.cash.value) : 0;
  if (cash === null) { err.textContent = 'Enter cash as a number, such as 1250.00.'; return; }
  if (draft?.holdings.length) a.holdings = f.mode?.value === 'add' ? merge([...a.holdings, ...draft.holdings]) : draft.holdings;
  a.cash = cash; a.other = 0; a.extras = []; a.updated = Date.now();
  navigator.storage?.persist?.().catch(() => {});
  sheet.close(); keep(`${brokerName(f.dataset.b)} saved`); show(false); snapshot();
}
function editSheet(s = '', b = '') {
  const h = b && db.accounts[b].holdings.find(x => x.symbol === s);
  if (BROKERS.every(x => db.accounts[x.id].auto)) { toast('All your accounts update automatically.'); return; }
  openSheet(`<form id="hform" data-old="${b || ''}">${head(h ? `Edit ${s}` : 'Add shares')}
   <label class="field"><span>Account</span><select name="broker" ${h ? 'disabled' : ''}>${BROKERS.filter(x => !db.accounts[x.id].auto).map(x => `<option value="${x.id}" ${(b || only()) === x.id ? 'selected' : ''}>${x.name}</option>`).join('')}</select></label>
   <label class="field"><span>Symbol</span><input name="symbol" value="${esc(s)}" ${s ? 'readonly' : ''} required autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="VTI"></label>
   <div class="pair"><label class="field"><span>Shares</span><input name="shares" inputmode="decimal" value="${h ? h.shares : ''}" required></label><label class="field"><span>Average cost</span><input name="avg" inputmode="decimal" value="${h && h.cost !== null ? +(h.cost / h.shares).toFixed(4) : ''}" placeholder="Optional"></label></div>
   <p class="err" role="alert"></p><div class="btns"><button class="btn">Save</button>${h ? `<button type="button" class="btn bad" data-act="remove" data-s="${esc(s)}" data-b="${b}">Remove</button>` : ''}</div></form>`);
}
function saveHolding(f) {
  const err = f.querySelector('.err'), symbol = toSymbol(f.symbol.value), shares = toNumber(f.shares.value), avg = f.avg.value.trim() ? toNumber(f.avg.value) : null;
  if (!symbol) { err.textContent = 'Enter a stock symbol, such as VTI.'; return; }
  if (!(shares > 0)) { err.textContent = 'Enter how many shares you have.'; return; }
  if (f.avg.value.trim() && !(avg >= 0)) { err.textContent = 'Enter the average cost as a number, or leave it empty.'; return; }
  const id = f.broker.value, a = db.accounts[id], h = { symbol, shares, cost: avg === null ? null : avg * shares, price: null }, i = a.holdings.findIndex(x => x.symbol === symbol);
  if (f.dataset.old && i >= 0) a.holdings[i] = { ...h, price: a.holdings[i].price };
  else a.holdings = merge([...a.holdings, h]);
  a.updated = Date.now(); sheet.close(); keep(`${symbol} saved`); show(false); snapshot();
}

// ---- events ----
const acts = {
  close: () => sheet.close(),
  broker: d => brokerSheet(d.b),
  join: d => join(d.b),
  syncnow: async () => { sheet.close(); toast('Updating your accounts'); toast(await syncNow() ? 'Accounts updated' : sy.words(sy.state.problem)); },
  unjoin: async d => {
    if (!confirm(`Disconnect ${brokerName(d.b)}? Its holdings stay here but stop updating. On the free Plaid plan, connecting again uses another of your 10 connections.`)) return;
    try { await sy.call('/disconnect', { broker: d.b }); db.accounts[d.b].auto = false; db.accounts[d.b].issue = null; sheet.close(); keep(`${brokerName(d.b)} disconnected`); show(false); } catch (e) { toast(sy.words(e.message)); }
  },
  dropserver: () => { if (!confirm('Stop automatic updates on this device? Your server keeps its connections until you disconnect each account.')) return; db.server = null; sy.state.problem = null; for (const b of BROKERS) { db.accounts[b.id].auto = false; db.accounts[b.id].issue = null; } keep('Automatic updates are off'); show(false); },
  edit: d => editSheet(d.s, d.b),
  sort: d => { sort = d.k; redraw(); },
  span: d => { span = d.k; redraw(); },
  drophist: () => { db.histKey = ''; keep('History key removed'); show(false); },
  newstab: d => { newsTab = d.k; show(false); },
  watch: (d, el) => { const on = db.watch.includes(d.s); db.watch = on ? db.watch.filter(s => s !== d.s) : [...db.watch, d.s]; if (!el.closest('[data-live]')) el.textContent = on ? 'Watch' : 'Watching'; redraw(); keep(on ? `${d.s} removed from your watchlist` : `${d.s} added to your watchlist`); },
  unwatch: d => { db.watch = db.watch.filter(s => s !== d.s); keep(`${d.s} removed`); redraw(); if (route.page === 'watchlist' && db.apiKey) watchNews(); },
  remove: d => { const a = db.accounts[d.b]; a.holdings = a.holdings.filter(h => h.symbol !== d.s); a.updated = Date.now(); sheet.close(); keep(`${d.s} removed`); show(false); snapshot(); },
  clear: d => { if (!confirm(`Clear all ${brokerName(d.b)} holdings and cash from this app?`)) return; db.accounts[d.b] = { holdings: [], cash: 0, other: 0, extras: [], updated: null, auto: false, asOf: null, issue: null }; sheet.close(); keep(`${brokerName(d.b)} cleared`); show(false); snapshot(); },
  dropkey: () => { db.apiKey = ''; mk.state.problem = null; mk.state.open = null; keep('Price key removed'); show(false); },
  wipe: () => { if (confirm('Erase your holdings, history, watchlist and price key from this device? This cannot be undone.')) { wipe(); location.hash = '#/'; location.reload(); } },
  backup: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([backup()], { type: 'application/json' })); a.download = `tickerbook-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) { acts[b.dataset.act](b.dataset, b); return; }
  if (e.target === sheet) sheet.close();
  if (!e.target.closest('#find')) $('#hits').hidden = true;
  const r = e.target.closest('[data-go]');
  if (r && !e.target.closest('a')) location.hash = r.dataset.go;
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'bform') saveBroker(f);
  if (f.id === 'hform') saveHolding(f);
  if (f.id === 'find') { const h = $('#hits a')?.getAttribute('href'), s = toSymbol($('#q').value); if (h || s) go(h || link(s)); }
  if (f.id === 'serverform') {
    const b = f.querySelector('.btn'), err = f.querySelector('.err'), pass = f.pass.value.trim();
    let url = ''; try { const u = new URL(/^https?:/.test(f.url.value.trim()) ? f.url.value.trim() : 'https://' + f.url.value.trim()); if (u.protocol === 'https:' && u.hostname.endsWith('.workers.dev')) url = u.origin; } catch { /* reported below */ }
    if (!url) { err.textContent = 'Enter the address Cloudflare gave you. It ends in .workers.dev.'; return; }
    if (!pass) { err.textContent = 'Enter the passcode you made.'; return; }
    b.disabled = true; err.textContent = '';
    try { const r = await sy.call('/sync', {}, { url, pass }); db.server = { url, pass }; sy.state.problem = null; sy.state.at = Date.now(); sy.apply(r.brokers); keep('Automatic updates are on'); location.hash = '#/portfolio'; }
    catch (x) {
      // The passcode was accepted, so headlines already work. Only the brokers wait for the Plaid keys.
      if (x.message.startsWith('no-plaid')) { db.server = { url, pass }; keep('Server saved'); }
      err.textContent = sy.words(x.message); b.disabled = false;
    }
    return;
  }
  if (f.id === 'histform') {
    const b = f.querySelector('.btn'), k = f.key.value.trim(), err = f.querySelector('.err');
    if (!k) { err.textContent = 'Paste your key first.'; return; }
    b.disabled = true; err.textContent = '';
    const bad = await mk.tryHistoryKey(k);
    b.disabled = false;
    if (bad) { err.textContent = { offline: 'Could not reach Twelve Data. Check your connection and try again.', key: 'Twelve Data did not accept that key. Copy it again from your dashboard.' }[bad] || 'Twelve Data is busy. Try again in a minute.'; return; }
    keep('Price history is on'); show(false);
  }
  if (f.id === 'keyform') {
    const b = f.querySelector('.btn'), k = f.key.value.trim(), err = $('#keyerr');
    if (!k) { err.textContent = 'Paste your key first.'; return; }
    b.disabled = true; b.textContent = 'Checking'; err.textContent = '';
    const bad = await mk.tryKey(k);
    if (bad) { b.disabled = false; b.textContent = 'Check and save'; err.textContent = bad === 'offline' ? 'Could not reach Finnhub. Check your connection and try again.' : bad === 'key' ? 'Finnhub did not accept that key. Copy it again from your dashboard.' : 'Finnhub is busy. Try again in a minute.'; return; }
    keep('Live prices are on'); location.hash = hasAny() ? '#/portfolio' : '#/';
  }
});
document.addEventListener('change', async e => {
  const f = e.target.files?.[0];
  if (!f) return;
  if (e.target.name === 'file') { const t = await f.text(); $('#bform').paste.value = ''; preview(t); }
  if (e.target.id === 'restore') {
    try { const d = JSON.parse(await f.text()); if (hasAny() && !confirm('Replace what is on this device with the backup?')) return; toast(restore(d) ? 'Backup restored' : 'This browser would not save.'); show(); }
    catch { toast('That file is not a Tickerbook backup.'); }
    e.target.value = '';
  }
});
let typing;
document.addEventListener('input', e => {
  if (e.target.name === 'paste') { clearTimeout(typing); const f = $('#bform'); f.file.value = ''; preview(e.target.value); }
  if (e.target.id === 'q') {
    clearTimeout(typing);
    const q = e.target.value.trim(), box = $('#hits');
    if (!q) { box.hidden = true; box.innerHTML = ''; return; }
    const s = toSymbol(q), direct = s ? `<a href="${link(s)}"><b>${esc(s)}</b><span>Open this symbol</span></a>` : '';
    box.innerHTML = direct; box.hidden = !direct;
    typing = setTimeout(async () => {
      try { const r = await mk.search(q); if ($('#q').value.trim() !== q) return; box.innerHTML = r.map(x => `<a href="${link(x.symbol)}"><b>${esc(x.symbol)}</b><span>${esc(x.name)}</span><em>${esc(x.kind)}</em></a>`).join('') || direct || '<p>No matches</p>'; box.hidden = false; } catch { /* the typed symbol still works */ }
    }, 350);
  }
});
function go(h) { location.hash = h; }
addEventListener('hashchange', () => { $('#hits').hidden = true; $('#q').value = ''; if (sheet.open) sheet.close(); show(); });
addEventListener('keydown', e => { if (e.key === 'Escape') $('#hits').hidden = true; });

// Chart readout, by pointer or arrow keys.
const tip = $('#tip');
function tell(val, lab, x, y) { tip.innerHTML = ''; const b = document.createElement('b'); b.textContent = val; tip.append(b, lab); tip.hidden = false; tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, Math.max(8, x - tip.offsetWidth / 2)) + 'px'; tip.style.top = Math.max(8, y - tip.offsetHeight - 14) + 'px'; }
let at = null;
function read(svg, i) { at = i; const p = plot[i], r = svg.getBoundingClientRect(), k = r.width / svg.viewBox.baseVal.width; svg.querySelector('#cross').setAttribute('d', `M${p.x} 10V${svg.dataset.b}`); const c = svg.querySelector('#spot'); c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); tell(usd(p.v), p.lab + (p.note || ''), r.left + p.x * k, r.top + p.y * k); }
document.addEventListener('pointermove', e => {
  const svg = e.target.closest?.('svg.plot'), t = e.target.closest?.('[data-tip]');
  if (svg && plot) { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) * svg.viewBox.baseVal.width / r.width; read(svg, plot.reduce((b, p, i) => (Math.abs(p.x - x) < Math.abs(plot[b].x - x) ? i : b), 0)); }
  else if (t) { const [v, l] = t.dataset.tip.split('|'); tell(v, l, e.clientX, e.clientY); }
  else tip.hidden = true;
});
document.addEventListener('keydown', e => { const s = document.activeElement; if (!plot || !s?.matches?.('svg.plot') || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); read(s, Math.max(0, Math.min(plot.length - 1, (at ?? plot.length) + (e.key === 'ArrowLeft' ? -1 : 1)))); });
document.addEventListener('focusout', () => { tip.hidden = true; });
// Frames cannot follow the theme by themselves, and the chart is drawn to the width it has.
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!sheet.open && route.page !== 'settings') show(false); });
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(redraw, 150); });
// The publisher's name sits behind each picture and shows whenever the picture is missing, slow, refused or a tracking dot.
function noPicture(img) { const s = img.dataset.small; img.closest('.story').classList.remove('lead'); if (s && s !== img.src) { delete img.dataset.small; img.src = s; } else img.remove(); }
document.addEventListener('error', e => { if (e.target.matches?.('.story img')) noPicture(e.target); }, true);
document.addEventListener('load', e => { const i = e.target; if (i.matches?.('.story img')) { if (i.naturalWidth < 60 || i.naturalHeight < 40) noPicture(i); else i.classList.add('ok'); } }, true);

$('#tape').innerHTML = `<iframe title="S&amp;P 500, Dow, Nasdaq 100, bitcoin and gold" sandbox="${SANDBOX}" src="${embed('ticker-tape', { symbols: TAPE.map(([proName, title]) => ({ proName, title })), colorTheme: 'dark', isTransparent: true, showSymbolLogo: false, displayMode: 'regular', width: '100%', height: 46 })}"></iframe>`;
mk.start(refresh);
show();
// Brokers' figures change about once a day, so every half hour is plenty.
const priceCoins = () => mk.coins([...new Set(BROKERS.flatMap(b => (db.accounts[b.id].extras || []).filter(e => e.kind === 'crypto' && e.code && e.amount > 0).map(e => e.code)))]);
priceCoins(); setInterval(priceCoins, 60000); document.addEventListener('visibilitychange', priceCoins);
const marketsOpen = () => { if (route.page === 'markets') mk.loadIndexes(); };
setInterval(marketsOpen, 60000); addEventListener('hashchange', marketsOpen); document.addEventListener('visibilitychange', marketsOpen); marketsOpen();
const autoSync = () => { if (db.server && !document.hidden && !sheet.open && Date.now() - sy.state.at > 30 * 60000) syncNow(); };
autoSync(); setInterval(autoSync, 60000); document.addEventListener('visibilitychange', autoSync);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
