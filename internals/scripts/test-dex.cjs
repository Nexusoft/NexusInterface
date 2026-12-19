const assert = require('node:assert/strict');
const fs = require('node:fs');
const babel = require('@babel/core');
const Module = require('node:module');
const filename = require('node:path').resolve('src/App/Dex/model.js');
const compiled = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
  configFile: false, babelrc: false,
  presets: [['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }]],
}).code;
const loaded = new Module(filename);
loaded._compile(compiled, filename);
const { units, validateOrder, readOrders, matchesPair } = loaded.exports;
const nxs = { address: 'nxs-account', token: '0', balance: '10', decimals: 6 };
const token = { address: 'token-account', token: 'token-id', balance: '25', decimals: 2 };
const sell = { amount: '20.00', price: '2.00', from: token, to: nxs, quote: 'token-id', side: 'sell' };
assert.deepEqual(validateOrder(sell), { market: '0/token-id', amount: '20.00', price: '2.00', from: 'token-account', to: 'nxs-account' });
assert.equal(validateOrder({ ...sell, side: 'buy', amount: '3.000001', from: nxs, to: token }).amount, '3.000001');
assert.equal(units('9007199254740993.01', 2), 900719925474099301n);
for (const amount of ['0', '-1', '1e3', 'NaN', '26', '0.001']) {
  assert.throws(() => validateOrder({ ...sell, amount }));
}
assert.throws(() => validateOrder({ ...sell, price: '0' }));
assert.throws(() => validateOrder({ ...sell, to: token }));
assert.throws(() => validateOrder({ ...sell, from: { ...token, decimals: undefined } }));
assert.throws(() => validateOrder({ ...sell, amount: '0.01', price: '100000.00' }));
const order = { txid: 'order', contract: { token: '0', amount: 10 }, order: { token: 'token-id', amount: 20 } };
assert.equal(matchesPair(order, 'token-id'), true);
assert.equal(matchesPair(order, 'different-token'), false);
assert.deepEqual(readOrders({ bids: [], asks: [order] }), [order]);
assert.deepEqual(readOrders({ orders: [order] }), [order]);
assert.throws(() => readOrders(undefined));
console.log('DEX checks passed: decimal precision, debit amounts, balances, pair validation, and core response formats.');
const chartFilename = require('node:path').resolve('src/App/Dex/marketData.js');
const chartModule = new Module(chartFilename);
chartModule._compile(babel.transformSync(fs.readFileSync(chartFilename, 'utf8'), {
  configFile: false, babelrc: false,
  presets: [['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }]],
}).code, chartFilename);
const { marketBook, depthPoints } = chartModule.exports;
const bid = { contract: { token: 'token-id', amount: 18 }, order: { token: '0', amount: 10 } };
const book = marketBook([order, bid, { contract: { amount: 0 }, order: { amount: 0 } }]);
assert.equal(book.bid, 1.8);
assert.equal(book.ask, 2);
assert.equal(book.midpoint, 1.9);
assert.ok(Math.abs(book.spread - 0.2) < 1e-12);
assert.equal(marketBook([bid]).midpoint, null);
assert.equal(marketBook([]).spread, null);
assert.deepEqual(depthPoints([{ price: 2, size: 10 }, { price: 3, size: 5 }]), [{ x: 2, y: 10 }, { x: 3, y: 15 }]);
console.log('Chart checks passed: bid/ask orientation, midpoint, spread, empty books, and cumulative depth.');

const { estimateReceive } = loaded.exports;
assert.equal(estimateReceive('10.00', '3.00', 2, 'sell'), '3.333333');
assert.equal(estimateReceive('0.123456', '2.00', 2, 'buy'), '0.24');
assert.equal(estimateReceive('3', '2', 0, 'buy'), '6');
assert.throws(() => estimateReceive('1', '0', 2, 'sell'));
assert.throws(() => estimateReceive('1', '2', undefined, 'buy'));
console.log('Receive estimate checks passed: exact decimal arithmetic and rounding.');

const { candlePoints } = chartModule.exports;
assert.deepEqual(candlePoints([{x: 1000, y: 2, volume: 3}, {x: 2000, y: 4, volume: 5}, {x: 3000, y: 1}, {x: 4000, y: 3}, {x: 120000, y: 6}], 1), [
  {x: 0, open: 2, high: 4, low: 1, close: 3, y: 3, volume: 8},
  {x: 120000, open: 6, high: 6, low: 6, close: 6, y: 6},
]);
assert.deepEqual(candlePoints([], 15), []);
assert.deepEqual(candlePoints([{x: 0, y: NaN}], 15), []);
assert.deepEqual(candlePoints([{x: 0, y: 1}], 0), []);
console.log('Candle checks passed: OHLC aggregation, volume, gaps and empty inputs.');

const monthSamples = [
  { x: Date.UTC(2024, 1, 1), y: 2 },
  { x: Date.UTC(2024, 1, 29, 23), y: 4 },
  { x: Date.UTC(2024, 2, 1), y: 3 },
];
const monthly = candlePoints(monthSamples, 'month');
assert.equal(monthly.length, 2);
assert.equal(monthly[0].x, Date.UTC(2024, 1, 1));
assert.equal(monthly[0].close, 4);
assert.equal(monthly[1].x, Date.UTC(2024, 2, 1));
assert.equal(candlePoints([{x: 0, y: 1}, {x: 86399999, y: 2}, {x: 86400000, y: 3}], 1440).length, 2);
console.log('Daily and calendar-month candle boundary checks passed.');
const marketsFilename = require('node:path').resolve('src/App/Dex/markets.js');
const marketsModule = new Module(marketsFilename);
marketsModule.require = (name) => name === './model' ? loaded.exports : name === './marketData' ? chartModule.exports : require(name);
marketsModule._compile(babel.transformSync(fs.readFileSync(marketsFilename, 'utf8'), {
  configFile: false, babelrc: false,
  presets: [['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }]],
}).code, marketsFilename);
const { marketTokens, sortMarkets, loadTokens, loadVolume } = marketsModule.exports;
(async () => {
  const tokens = marketTokens([{token:'0'}, {token:'a',ticker:'A'}, {address:'b',ticker:'B'}, {token:'a',ticker:'Alpha'}]);
  assert.deepEqual(tokens.map(t => t.token), ['a', 'b']);
  assert.equal(tokens[0].ticker, 'Alpha');
  assert.deepEqual(marketTokens([{address:'unnamed'}], true), [{token:'unnamed', ticker:'unnamed'}]);
  assert.deepEqual(sortMarkets([{token:'low',ticker:'BTC'}, {token:'high',ticker:'btc'}, {token:'local',ticker:'local:BTC'}, {token:'other',ticker:'ETH'}], {low:1,high:20,other:5}).map(t => t.token), ['high','other']);
  assert.deepEqual(marketTokens([{token:'unnamed'}, {token:'a',ticker:'1641720199343x125838909314433020'}, {token:'b',ticker:'12345678901234567890'}, {token:'c',ticker:'8ESD3HYWekXCpPDLb2VSW7FKWkE7KxAp1aKvPsnZNMnnb5yxeH6'}, {token:'d',ticker:'TOKEN2'}]).map(t => t.token), ['d']);
  assert.deepEqual(sortMarkets([...tokens, {token:'c',ticker:'C'}], {a:0,b:20}).map(t => t.token), ['b','a','c']);
  const allTokens = await loadTokens(async (endpoint, params) => {
    assert.equal(endpoint, 'register/list/finance:token');
    return params.page === 0 ? Array.from({length:100}, (_, i) => ({token:`token-${i}`,ticker:`Token ${i}`})) : [{token:'last',ticker:'Last'}];
  });
  assert.equal(allTokens.length, 101);
  const offsets = [];
  const total = await loadVolume(async (endpoint, params) => {
    assert.equal(endpoint, 'market/list/executed');
    offsets.push(params.offset);
    return params.offset === 0 ? {bids:Array.from({length:100}, () => bid), asks:[order]} : {bids:[bid],asks:[]};
  }, 'token-id');
  assert.equal(total, 1020);
  assert.deepEqual(offsets, [0,100]);
  assert.equal(await loadVolume(async () => ({bids:[],asks:[]}), 'token-id'), 0);
  await assert.rejects(loadVolume(async () => undefined, 'token-id'));
  await assert.rejects(loadTokens(async () => undefined));
  let calls = 0;
  await loadTokens(async () => { calls++; return []; }, () => false);
  assert.equal(calls, 0);
  console.log('Market discovery checks passed: all tokens, volume ordering, pagination, empty/error responses and cancellation.');
})().catch(error => { console.error(error); process.exitCode = 1; });
