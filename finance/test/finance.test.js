import test from 'node:test';
import assert from 'node:assert/strict';
import { readHoldings, toNumber, toSymbol, parseCSV } from '../js/importer.js';
import { summarize } from '../js/portfolio.js';
import { clean } from '../js/store.js';

test('numbers and symbols in broker formats', () => {
  assert.equal(toNumber('($1,234.50)'), -1234.5);
  assert.equal(toNumber('-$12.00'), -12);
  assert.equal(toNumber('$-12.00'), -12);
  assert.equal(toNumber('--'), null);
  assert.equal(toNumber(''), null);
  assert.equal(toSymbol('BRK-B'), 'BRK.B');
  assert.equal(toSymbol('BRK/B'), 'BRK.B');
  assert.equal(toSymbol('Total'), null);
});
test('quoted cells keep commas, quotes and line breaks', () => {
  assert.deepEqual(parseCSV('a,"b, ""c""\nd",e\n'), [['a', 'b, "c"\nd', 'e']]);
});
test('tax lots for one stock are added together', () => {
  const r = readHoldings('Account: 123\nSymbol,Name,Quantity,Unit Cost,Cost Basis,Market Value\nVTI,"Vanguard, Total",1.5,200,"$300.00",$450.00\nVTI,x,2,250,$500.00,$600.00\nCash,,,,,$25.10\nTotal,,,,$800,$1075\n');
  assert.deepEqual(r.holdings, [{ symbol: 'VTI', shares: 3.5, cost: 800, price: 300 }]);
  assert.equal(r.cash, 25.1);
  assert.deepEqual(r.warnings, []);
});
test('average cost is used when there is no total', () => {
  assert.equal(readHoldings('Ticker\tShares\tAvg. Price\nSCHD\t10\t$27.50').holdings[0].cost, 275);
});
test('pasted lines', () => {
  const r = readHoldings('VTI 12.5 210.40\nVEA, 1,250.5, 48\nBND,10,72.5\nNVDA,100,900\ncash 500\nhello');
  assert.deepEqual(r.holdings.map(h => [h.symbol, h.shares, h.cost]), [['VTI', 12.5, 2630], ['VEA', 1250.5, 60024], ['BND', 10, 725], ['NVDA', 100, 90000]]);
  assert.equal(r.cash, 500);
  assert.match(r.warnings[0], /hello/);
});
const H = '"Activity Date","Process Date","Settle Date","Instrument","Description","Trans Code","Quantity","Price","Amount"\n';
test('Robinhood activity: buys, sells, splits, dividends, options', () => {
  const r = readHoldings(H + [
    '"3/1/2024","","","AAPL","Apple","Sell","5","$150.00","$750.00"',
    '"2/1/2024","","","AAPL","Split","SPL","10","",""',
    '"1/15/2024","","","AAPL","Div","CDIV","","","$2.00"',
    '"1/10/2024","","","TSLA","TSLA Call","BTO","1","$1.00","($100.04)"',
    '"1/2/2024","","","AAPL","Apple\nCUSIP: 1","Buy","10","$200.00","($2,000.00)"',
    '"","","","","","","","","","The data provided is for informational purposes"'].join('\n'));
  assert.deepEqual(r.holdings, [{ symbol: 'AAPL', shares: 15, cost: 1500, price: null }]);
  assert.match(r.warnings.join(), /1 options row was/);
});
test('Robinhood: same-day buy then sell, reverse split, and missing history', () => {
  const r = readHoldings(H + [
    '1/3/2024,,,MSFT,x,Sell,1,$10,$10', '1/2/2024,,,GE,x,SPR,2,,', '1/2/2024,,,GE,x,SPR,16S,,',
    '1/1/2024,,,GE,x,Buy,16,$10,($160)', '1/1/2024,,,F,x,Sell,3,$10,$30', '1/1/2024,,,F,x,Buy,3,$10,($30)'].join('\n'));
  assert.deepEqual(r.holdings, [{ symbol: 'GE', shares: 2, cost: 160, price: null }]);
  assert.match(r.warnings[0], /for MSFT\./);
});
test('unreadable files are refused', () => {
  assert.throws(() => readHoldings('foo,bar\n1,2'));
  assert.throws(() => readHoldings(' '));
});
test('totals across brokers', () => {
  const d = clean({ accounts: { m1: { cash: 100, holdings: [{ symbol: 'VTI', shares: 10, cost: 2000 }] }, sofi: { holdings: [{ symbol: 'VTI', shares: 5, cost: null }, { symbol: 'FUNDX', shares: 2, cost: 40, price: 25 }] } } });
  const s = summarize(d.accounts, { VTI: { c: 300, d: 3, dp: 1 } });
  assert.equal(s.value, 4650); assert.equal(s.day, 45); assert.equal(s.gain, 1010);
  assert.equal(s.unknownCost, 1); assert.equal(s.estimated, 1);
  assert.equal(s.rows[0].cost, null); assert.deepEqual(s.rows[0].brokers, ['m1', 'sofi']);
  assert.equal(summarize(d.accounts, {}, 'm1').value, 2100);
});
test('damaged saved data falls back safely', () => {
  assert.equal(clean(null).apiKey, '');
  assert.deepEqual(clean({ accounts: { m1: { holdings: [{ symbol: '<b>', shares: 1 }, null] } } }).accounts.m1.holdings, []);
});
