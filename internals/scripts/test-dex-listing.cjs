const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const babel = require('@babel/core');
const filename = require('node:path').resolve('src/shared/lib/dexListing.js');
const loaded = new Module(filename);
loaded._compile(babel.transformSync(fs.readFileSync(filename, 'utf8'), {
  configFile: false, babelrc: false,
  presets: [['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }]],
}).code, filename);
const { LISTING_PROTOCOL, loadListings, publishListing, latestDecision, tokenCreator } = loaded.exports;
const event = (address, owner, enabled, created) => ({ address, owner, action: 'CREATE', created, dex_protocol: LISTING_PROTOCOL, dex_token: 'token', dex_quote: '0', dex_enabled: enabled });
let records = [];
let writes = [];
let tokenOwner = 'creator';
const api = async (endpoint, params) => {
  if (endpoint === 'register/list/assets:asset') {
    assert.equal(typeof params.limit, 'string');
    assert.equal(typeof params.page, 'string');
    return records.slice(Number(params.page) * 100, (Number(params.page) + 1) * 100);
  }
  if (endpoint === 'assets/history/asset') return [records.find(row => row.address === params.address).original || records.find(row => row.address === params.address)];
  if (endpoint === 'finance/history/token') return [{ address: 'token', action: 'CREATE', owner: tokenOwner }];
  if (endpoint === 'assets/create/asset') { writes.push(params); return { success: true, address: 'decision' }; }
  throw new Error(endpoint);
};
(async () => {
  assert.equal((await loadListings(api)).get('token'), undefined);
  records = [event('forged', 'attacker', '1', 20)];
  assert.equal((await loadListings(api)).get('token'), undefined);
  records.push(event('enabled', 'creator', '1', 10));
  assert.equal((await loadListings(api)).get('token'), true);
  records.push(event('disabled', 'creator', '0', 30));
  assert.equal((await loadListings(api)).get('token'), false);
  assert.equal(latestDecision([event('a', 'creator', '1', 30), event('b', 'creator', '0', 30)]), false);
  // A transferred or edited record cannot impersonate its new owner.
  records = [{ ...event('transfer', 'creator', '1', 40), original: event('transfer', 'attacker', '1', 40) }];
  assert.equal((await loadListings(api)).get('token'), undefined);
  records = [{ ...event('modified', 'creator', '1', 50), original: event('modified', 'creator', '0', 50) }];
  assert.equal((await loadListings(api)).get('token'), false);
  records = [{ ...event('wrong-quote', 'creator', '1', 50), dex_quote: 'another-token' }];
  assert.equal((await loadListings(api)).get('token'), undefined);
  records = Array.from({ length: 101 }, (_, i) => event(`event-${i}`, 'creator', i === 100 ? '0' : '1', i));
  assert.equal((await loadListings(api)).get('token'), false);
  await assert.rejects(loadListings(async () => undefined));
  await assert.rejects(loadListings(api, () => false));
  await assert.rejects(tokenCreator(async () => [], 'token'));
  await assert.rejects(publishListing(api, { token: 'token', genesis: 'attacker', enabled: true, pin: 'test' }));
  await assert.rejects(publishListing(api, { token: 'token', genesis: 'creator', enabled: true, pin: 'test', isCurrent: () => false }));
  assert.equal(writes.length, 0);
  await publishListing(api, { token: 'token', genesis: 'creator', enabled: true, pin: 'test' });
  assert.equal(writes.length, 1);
  assert.ok(writes[0].json.every(field => field.mutable === false));
  assert.equal(writes[0].json.find(field => field.name === 'dex_enabled').value, '1');
  await publishListing(api, { token: 'token', genesis: 'creator', enabled: false, pin: 'test' });
  assert.equal(writes[1].json.find(field => field.name === 'dex_enabled').value, '0');
  console.log('DEX listing checks passed: opt-in, opt-out, original creator, spoofed ownership, pagination, conflicts, failures, session changes and immutable writes.');
})().catch(error => { console.error(error); process.exitCode = 1; });
