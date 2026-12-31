// Talks to the private server that holds the Plaid connections. See finance-server/README.md.
import { db, save, clean, BROKERS } from './store.js';

export const WORDS = {
  offline: 'Could not reach your server. Check the address and your connection.', passcode: 'Your server did not accept that passcode.', locked: 'Too many wrong passcodes. Wait 15 minutes and try again.',
  'no-passcode': 'Your server has no passcode yet. In Cloudflare, add a Secret named PASSCODE under Variables and Secrets.',
  'no-plaid-id': 'The passcode is right. Your server still needs a Secret named PLAID_CLIENT_ID in Cloudflare.', 'no-plaid-secret': 'The passcode is right. Your server still needs a Secret named PLAID_SECRET in Cloudflare.',
 'short-passcode': 'The passcode on your server is too short. Set one with at least 16 characters.', origin: 'Your server is set up for a different website.',
  'plaid:ITEM_LOGIN_REQUIRED': 'This account stopped updating and needs a new sign-in.', 'plaid:PRODUCT_NOT_READY': 'Your holdings are still being prepared. They should appear in a few minutes.', 'plaid:NO_INVESTMENT_ACCOUNTS': 'No investment account was shared. Connect again and choose your investment account.',
  'plaid:INVALID_API_KEYS': 'Plaid did not accept the keys on your server. Check them in Cloudflare.', 'plaid-unreachable': 'Plaid could not be reached. Try again soon.',
  'plaid:TRIAL_CONNECTION_LIMIT': 'All 10 connections on the free Plaid plan are used.',
};
export const words = c => WORDS[c] || (c?.startsWith('plaid:') ? `Plaid could not do this right now (${c.slice(6)}).` : 'Something went wrong on your server. Try again soon.');

export async function call(path, body = {}, server = db.server, wait = 60000) {
  let r, j;
  try {
    r = await fetch(server.url + path, { method: 'POST', headers: { authorization: 'Bearer ' + server.pass, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(wait), referrerPolicy: 'no-referrer' });
    j = await r.json();
  } catch { throw new Error('offline'); }
  if (!r.ok) throw new Error(j.error || 'server');
  return j;
}

export function apply(brokers) {
  for (const { id } of BROKERS) {
    const a = db.accounts[id], n = brokers[id];
    if (!n) { a.auto = false; a.issue = null; continue; } // not connected: what was entered by hand stays
    a.auto = true;
    a.issue = n.error || null;
    if (n.error) continue; // keep the last good holdings
    const { holdings, cash, other, extras, cashItems, asOf } = clean({ accounts: { [id]: n } }).accounts[id]; // the same checks as a backup file
    Object.assign(a, { holdings, cash, other, extras, cashItems, asOf, updated: Date.now() });
  }
  return save();
}

export const state = { problem: null, at: 0, busy: null };
export function sync() {
  if (!db.server) return Promise.resolve(false);
  return state.busy ||= call('/sync').then(r => { state.problem = null; state.at = Date.now(); apply(r.brokers); return true; })
    .catch(e => { state.problem = e.message; return false; }).finally(() => { state.busy = null; });
}
