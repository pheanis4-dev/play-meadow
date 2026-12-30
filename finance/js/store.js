// Everything personal lives here, in this browser's localStorage. Nothing is sent to a server of ours.
export const BROKERS = [
  { id: 'm1', name: 'M1 Finance', how: 'On the M1 website, open your Invest account, go to Holdings and download your open tax lots as a CSV. Choose that file here. Rows for the same stock are added together.' },
  { id: 'robinhood', name: 'Robinhood', how: 'On the Robinhood website, open Account, then Reports and statements, and generate an account activity report. Start it on the day you opened the account: your shares are worked out from every buy and sell, so a shorter report gives wrong totals.' },
  { id: 'wealthfront', name: 'Wealthfront', how: 'Wealthfront may not offer a holdings file. Copy each holding from your account and paste it below, one per line. To track only the balance, leave this empty and enter the total as cash.' },
  { id: 'sofi', name: 'SoFi', how: 'SoFi may not offer a holdings file. Copy each holding from SoFi Invest and paste it below, one per line. If you do have a CSV with symbol and shares columns, it will work too.' },
];
export const brokerName = id => BROKERS.find(b => b.id === id)?.name || id;

const KEY = 'tickerbook-1';
const blank = () => ({ apiKey: '', histKey: '', accounts: Object.fromEntries(BROKERS.map(b => [b.id, { holdings: [], cash: 0, updated: null }])), watch: ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'META', 'TSLA', 'JPM'], history: {} });

const num = v => (typeof v === 'number' && isFinite(v) ? v : null);
const SYM = /^[A-Z][A-Z0-9.:]{0,19}$/;

// Used for saved data and for backup files, so a damaged file cannot break the app.
export function clean(raw) {
  const d = blank();
  if (!raw || typeof raw !== 'object') return d;
  if (typeof raw.apiKey === 'string') d.apiKey = raw.apiKey;
  if (typeof raw.histKey === 'string') d.histKey = raw.histKey;
  for (const b of BROKERS) {
    const a = raw.accounts?.[b.id];
    if (!a) continue;
    d.accounts[b.id] = {
      cash: num(a.cash) ?? 0,
      updated: num(a.updated),
      holdings: (Array.isArray(a.holdings) ? a.holdings : [])
        .filter(h => h && SYM.test(h.symbol) && num(h.shares) > 0)
        .map(h => ({ symbol: h.symbol, shares: h.shares, cost: num(h.cost), price: num(h.price) })),
    };
  }
  if (Array.isArray(raw.watch)) d.watch = [...new Set(raw.watch.filter(s => SYM.test(s)))];
  for (const [day, v] of Object.entries(raw.history || {})) {
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || !v) continue;
    d.history[day] = Object.fromEntries(BROKERS.map(b => [b.id, num(v[b.id]) ?? 0]));
  }
  return d;
}

function load() {
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return blank(); }
}
export const db = typeof localStorage === 'undefined' ? blank() : load();
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch { return false; }
}
export function restore(raw) {
  if (!raw?.accounts) throw new Error('That file is not a Tickerbook backup.');
  const { apiKey, histKey } = db;
  Object.assign(db, clean(raw));
  Object.assign(db, { apiKey, histKey });
  return save();
}
export const backup = () => JSON.stringify({ ...db, apiKey: undefined, histKey: undefined }, null, 1);
export function wipe() { Object.assign(db, blank()); localStorage.removeItem(KEY); localStorage.removeItem('tickerbook-quotes'); }
