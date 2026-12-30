// Turns a broker's CSV, or pasted lines, into holdings: {symbol, shares, cost (total or null), price (or null)}.
export function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/).find(l => l.trim()) || '';
  const sep = first.includes('\t') ? '\t' : !first.includes(',') && first.includes(';') ? ';' : ',';
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
    } else if (c === '"' && !cell.trim()) { q = true; cell = ''; }
    else if (c === sep) { row.push(cell.trim()); cell = ''; }
    else if (c === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell.trim()); rows.push(row); }
  return rows.filter(r => r.some(Boolean));
}

export function toNumber(v) {
  const s = String(v ?? '').trim();
  const neg = /^\(.*\)$/.test(s) || /^[$\s]*[-−]/.test(s);
  const t = s.replace(/[$,\s()+−-]/g, '').replace(/(shares?|sh)$/i, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  return neg ? -Number(t) : Number(t);
}

export function toSymbol(v) {
  const s = String(v ?? '').trim().toUpperCase().replace(/^\$/, '').replace(/[-/ ]([A-Z])$/, '.$1');
  return /^[A-Z][A-Z0-9.]{0,9}$/.test(s) && !/^(TOTALS?|SYMBOL|TICKER)$/.test(s) ? s : null;
}

const norm = h => h.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z]+/g, ' ').trim();
const COLS = {
  symbol: ['symbol', 'ticker', 'ticker symbol', 'instrument', 'symbol cusip', 'security symbol'],
  shares: ['quantity', 'shares', 'qty', 'units', 'share quantity', 'number of shares', 'total shares', 'remaining quantity', 'open quantity'],
  avg: ['avg price', 'average price', 'avg cost', 'average cost', 'average cost basis', 'avg cost basis', 'cost share', 'cost per share', 'unit cost', 'price paid', 'purchase price', 'cost basis per share', 'average cost per share', 'avg cost per share', 'cost basis share'],
  cost: ['cost basis', 'total cost', 'total cost basis', 'cost basis total', 'cost', 'lot basis', 'adjusted cost basis', 'amount invested'],
  value: ['value', 'market value', 'current value', 'total value', 'equity'],
  price: ['price', 'last price', 'current price', 'market price', 'share price', 'closing price'],
};
const columns = row => {
  const names = row.map(norm), out = {};
  for (const [k, list] of Object.entries(COLS)) {
    for (const n of list) { const i = names.indexOf(n); if (i >= 0) { out[k] = i; break; } }
  }
  return out;
};

export function merge(list) {
  const by = new Map();
  for (const h of list) {
    const e = by.get(h.symbol);
    if (!e) { by.set(h.symbol, { ...h }); continue; }
    e.shares += h.shares;
    e.cost = e.cost === null || h.cost === null ? null : e.cost + h.cost;
    e.price = e.price ?? h.price;
  }
  return [...by.values()];
}

function fromActivity(rows, head) {
  const names = head.map(norm), at = n => names.indexOf(n);
  const c = { date: at('activity date'), sym: at('instrument'), code: at('trans code'), qty: at('quantity'), amt: at('amount') };
  const warnings = [], pos = new Map(), short = new Set(), noCost = new Set();
  let options = 0, trades = 0, first = null;
  const list = rows
    .map((r, i) => ({ i, t: Date.parse(r[c.date]), sym: toSymbol(r[c.sym]), code: (r[c.code] || '').toUpperCase(), raw: r[c.qty] || '', amt: toNumber(r[c.amt]) }))
    .filter(r => !isNaN(r.t))
    .sort((a, b) => a.t - b.t || b.i - a.i); // the report lists newest first
  for (const r of list) {
    first ??= r.t;
    if (/^(BTO|STO|BTC|STC|OEXP|OASGN|OEXCS|OCA|OCC)$/.test(r.code)) { options++; continue; }
    if (!r.sym || !r.raw) continue;
    const out = /S$/i.test(r.raw), n = toNumber(r.raw.replace(/S$/i, '')); // a trailing S marks shares leaving
    if (!n) continue;
    const p = pos.get(r.sym) || { shares: 0, cost: 0 };
    pos.set(r.sym, p);
    trades++;
    if (r.code === 'SELL' || out || n < 0) {
      const q = Math.abs(n);
      if (q > p.shares + 1e-4) short.add(r.sym);
      // A reverse split removes shares but not what was paid for them; a sale removes both.
      if (r.code === 'SELL' || !/^SP/.test(r.code)) p.cost -= p.shares > 0 ? p.cost * Math.min(1, q / p.shares) : 0;
      p.shares -= q;
    } else {
      p.shares += n;
      if (r.code === 'BUY') p.cost += Math.abs(r.amt ?? 0);
      else if (!/^SP/.test(r.code)) noCost.add(r.sym); // transfers and gifts carry no price
    }
  }
  const holdings = [];
  for (const [symbol, p] of pos) if (p.shares > 1e-5) holdings.push({ symbol, shares: +p.shares.toFixed(6), cost: noCost.has(symbol) ? null : +p.cost.toFixed(2), price: null });
  if (short.size) warnings.push(`More shares were sold than bought for ${[...short].join(', ')}. The report probably starts after you opened the account, so these totals are not reliable.`);
  if (noCost.size) warnings.push(`${[...noCost].join(', ')} includes shares that were transferred or given, so the cost is unknown.`);
  if (options) warnings.push(`${options} options ${options === 1 ? 'row was' : 'rows were'} skipped. Only shares are tracked.`);
  if (!trades) throw new Error('No buys or sells were found in that report.');
  warnings.push(`Worked out from activity since ${new Date(first).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}. Check the share counts against Robinhood before you save.`);
  return { holdings, cash: null, warnings };
}

export function readHoldings(text) {
  if (!text.trim()) throw new Error('There is nothing to read yet.');
  const rows = parseCSV(text);
  const act = rows.findIndex(r => { const n = r.map(norm); return n.includes('trans code') && n.includes('instrument'); });
  if (act >= 0) return fromActivity(rows.slice(act + 1), rows[act]);

  const at = rows.findIndex(r => { const c = columns(r); return c.symbol !== undefined && c.shares !== undefined; });
  const found = [], skipped = [];
  let cash = null;
  if (at >= 0) {
    const c = columns(rows[at]);
    for (const r of rows.slice(at + 1)) {
      const value = c.value === undefined ? null : toNumber(r[c.value]);
      if (/^(cash|usd|cash balance)$/i.test(r[c.symbol])) { cash = (cash ?? 0) + (value ?? toNumber(r[c.shares]) ?? 0); continue; }
      const symbol = toSymbol(r[c.symbol]), shares = toNumber(r[c.shares]);
      if (!symbol || !(shares > 0)) { if (r[c.symbol] && !/^totals?$/i.test(r[c.symbol])) skipped.push(r[c.symbol]); continue; }
      const total = c.cost === undefined ? null : toNumber(r[c.cost]), avg = c.avg === undefined ? null : toNumber(r[c.avg]);
      const price = c.price === undefined ? null : toNumber(r[c.price]);
      found.push({ symbol, shares, cost: total ?? (avg === null ? null : avg * shares), price: price ?? (value === null ? null : value / shares) });
    }
  } else {
    // Pasted lines: symbol, shares, and optionally the average cost of one share.
    for (const line of text.split(/\r?\n/).filter(l => l.trim())) {
      // In a line with spaces, commas inside a number (1,250.5) are kept. Without spaces, every comma separates.
      const l = line.trim();
      const p = (/\s/.test(l) ? l.split(/\s*[\t;]\s*|,\s+|,(?!\d{3}(?:\D|$))|\s+/) : l.split(/[,;]/)).filter(Boolean);
      const symbol = toSymbol(p[0]), shares = toNumber(p[1]), avg = toNumber(p[2]);
      if (/^cash$/i.test(p[0]) && shares !== null) { cash = (cash ?? 0) + shares; continue; }
      if (!symbol || !(shares > 0)) { skipped.push(line.trim().slice(0, 40)); continue; }
      found.push({ symbol, shares, cost: avg === null ? null : avg * shares, price: null });
    }
  }
  if (!found.length && cash === null) throw new Error('No holdings were found. The file needs a symbol column and a shares or quantity column, or lines such as "VTI 12.5 210.40".');
  const warnings = [];
  if (skipped.length) warnings.push(`Skipped ${skipped.length} ${skipped.length === 1 ? 'row' : 'rows'} that could not be read: ${skipped.slice(0, 4).join('; ')}${skipped.length > 4 ? '…' : ''}`);
  return { holdings: merge(found), cash, warnings };
}
