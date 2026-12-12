'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const loadModule = require('../helpers/load-module');
const {
  amountUnits,
  expandExponentialNotation,
  validateCoreAmount,
} = require('../../src/shared/utils/amount');
const { validateCoreRpcRequest } = require('../../src/main/ipc/contracts');
const { validateSendDraft } = require('../../src/main/ipc/moduleApiV2');
const { createSharedQuerySubscription } = require('../../src/shared/utils/sharedQuerySubscription');
const { createConfigOwner } = require('../../src/main/ipc/configOwner');
const { validateThemeUpdate } = require('../../src/main/ipc/contracts');

function temporaryDirectory(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-boundary-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test('Core RPC errors retain their code across the isolated preload bridge', async () => {
  const exposed = {};
  let response = { ok: false, error: {
    code: 'CORE_OUTCOME_UNKNOWN',
    message: 'Check transaction history before retrying',
  } };
  loadModule('src/main/preload.js', {
    electron: {
      contextBridge: { exposeInMainWorld: (name, value) => { exposed[name] = value; } },
      ipcRenderer: { invoke: async () => response },
    },
  }, {
    process: { contextIsolated: true, argv: [], platform: 'linux', arch: 'x64' },
    console: { info() {}, error() {} },
  });
  const crossBridge = (method) => async (...args) => {
    try {
      return structuredClone(await method(...args));
    } catch (error) {
      throw structuredClone(error);
    }
  };
  const rpc = exposed.nexusElectron.coreRpc;
  const api = loadModule('src/shared/lib/api.ts', {
    'lib/coreInfo': { coreInfoQuery: { valueAtom: {} } },
    'lib/session': { activeSessionIdAtom: {} },
    'lib/store': { store: { get: () => undefined } },
  }, { window: { nexusElectron: { coreRpc: {
    call: crossBridge(rpc.call),
    callByUrl: crossBridge(rpc.callByUrl),
  } } } });

  await assert.rejects(api.callAPI('finance/debit/any', {}), (error) =>
    error instanceof Error &&
    error.code === 'CORE_OUTCOME_UNKNOWN' &&
    /Check transaction history/.test(error.message)
  );
  await assert.rejects(api.callAPIByUrl('finance/get/any'), (error) =>
    error.code === 'CORE_OUTCOME_UNKNOWN'
  );
  response = { ok: true, value: { balance: 42 } };
  assert.deepEqual(await api.callAPI('finance/get/any'), { balance: 42 });
  assert.deepEqual(await api.callAPIByUrl('finance/get/any'), { balance: 42 });
  response = null;
  await assert.rejects(api.callAPI('finance/get/any'), /Invalid response/);
});

test('theme persistence batches edits and replaces obsolete preset fields', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { createStore } = require('jotai');
  const store = createStore();
  let persisted = { background: '#111111', wallpaperSize: 'cover' };
  const writes = [];
  const theme = loadModule('src/shared/lib/theme.ts', {
    'lib/store': {
      store,
      subscribe: (atom, listener) => store.sub(atom, () => listener(store.get(atom))),
    },
  }, { window: { nexusElectron: { theme: {
    getInitial: () => persisted,
    update: async (value) => {
      persisted = validateThemeUpdate(value);
      writes.push(persisted);
      return persisted;
    },
  } } } });
  theme.updateTheme({ background: '#222222' });
  theme.updateTheme({ foreground: '#ffffff' });
  t.mock.timers.tick(0);
  assert.deepEqual(persisted, {
    background: '#222222', foreground: '#ffffff', wallpaperSize: 'cover',
  });
  assert.equal(writes.length, 1);
  theme.setTheme(theme.darkTheme);
  t.mock.timers.tick(0);
  assert.deepEqual(persisted, theme.darkTheme);
  assert.equal('wallpaperSize' in persisted, false);
  theme.setTheme({});
  t.mock.timers.tick(0);
  assert.deepEqual(persisted, {});
  assert.throws(() => validateThemeUpdate({ unsupported: 'value' }));
  const mainSource = fs.readFileSync(path.join(__dirname, '../../src/main/main.js'), 'utf8');
  assert.match(mainSource, /registerOperation\(CHANNELS\.theme\.update,\s*validateThemeUpdate,\s*async \(theme\) =>\s*saveTheme\(theme\)/);
});

test('importing a theme replaces prior fields and leaves defaults to the renderer', async () => {
  let persisted = { background: '#111111', wallpaperSize: 'cover', featuredTokenName: 'OLD' };
  const theme = loadModule('src/main/theme.js', {
    'fs/promises': { readFile: async () => JSON.stringify({ foreground: '#ffffff' }) },
    electron: { dialog: { showOpenDialog: async () => ({
      canceled: false, filePaths: ['/theme.json'],
    }) } },
    './paths': { walletDataDir: '/wallet' },
    './settings': { loadTheme: () => persisted, saveTheme: (value) => { persisted = value; return value; } },
  });
  assert.deepEqual(await theme.importTheme({}), { foreground: '#ffffff' });
  assert.deepEqual(persisted, { foreground: '#ffffff' });
  const { createStore } = require('jotai');
  const store = createStore();
  const rendererTheme = loadModule('src/shared/lib/theme.ts', {
    'lib/store': { store, subscribe: () => {} },
  }, { window: { nexusElectron: { theme: { getInitial: () => persisted } } } });
  assert.deepEqual(store.get(rendererTheme.themeAtom), {
    ...rendererTheme.darkTheme,
    foreground: '#ffffff',
  });
});

test('theme wallpaper downloads enforce streaming size and timeout limits', async () => {
  let fetchImpl;
  let timeoutCallback;
  let writes = [];
  const url = 'https://github.com/wallpaper.png';
  const theme = loadModule('src/main/theme.js', {
    'fs/promises': {
      readFile: async () => JSON.stringify({ wallpaper: url }),
      writeFile: async (...args) => { writes.push(args); },
    },
    electron: { dialog: { showOpenDialog: async () => ({
      canceled: false, filePaths: ['/theme.json'],
    }) } },
    './paths': { walletDataDir: '/wallet' },
    './settings': { loadTheme: () => ({}), saveTheme: (value) => value },
  }, {
    fetch: (...args) => fetchImpl(...args),
    setTimeout: (callback) => { timeoutCallback = callback; return 1; },
    clearTimeout: () => {},
  });
  const makeResponse = (body, contentLength) => ({
    ok: true, body, headers: new Headers(contentLength ? { 'content-length': contentLength } : {}),
  });
  let reads = 0;
  fetchImpl = async () => makeResponse((async function* () {
    reads++;
    yield Buffer.alloc(5 * 1024 * 1024);
    reads++;
    yield Buffer.alloc(5 * 1024 * 1024);
  })());
  const imported = await theme.importTheme({});
  assert.equal(reads, 2);
  assert.equal(writes[0][1].length, 10 * 1024 * 1024);
  assert.match(imported.wallpaper, /^file:.*wallpaper\.png$/);

  writes = [];
  reads = 0;
  fetchImpl = async () => makeResponse((async function* () {
    reads++;
    yield Buffer.alloc(10 * 1024 * 1024);
    reads++;
    yield Buffer.from('x');
    reads++;
    yield Buffer.from('never read');
  })());
  await assert.rejects(theme.importTheme({}), /exceeds the 10 MB limit/);
  assert.equal(reads, 2);
  assert.equal(writes.length, 0);

  fetchImpl = async () => makeResponse((async function* () {
    throw new Error('body should not be read');
  })(), String(10 * 1024 * 1024 + 1));
  await assert.rejects(theme.importTheme({}), /exceeds the 10 MB limit/);

  let started;
  const reading = new Promise((resolve) => { started = resolve; });
  fetchImpl = async (_url, { signal }) => makeResponse((async function* () {
    started();
    await new Promise((_resolve, reject) =>
      signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true })
    );
    yield Buffer.from('unreachable');
  })());
  const pending = theme.importTheme({});
  await reading;
  timeoutCallback();
  await assert.rejects(pending, /download timed out/);
  assert.equal(writes.length, 0);
});

test('amounts preserve exact strings and enforce asset precision and uint64 units', () => {
  assert.equal(amountUnits('001.2300', 4), 12300n);
  assert.equal(amountUnits('184467440737.09551615', 8), 18446744073709551615n);
  assert.equal(expandExponentialNotation(1e-8), '0.00000001');
  assert.equal(amountUnits(expandExponentialNotation(1e-8), 8), 1n);
  assert.equal(validateCoreAmount(1e-8), '0.00000001');
  assert.equal(validateCoreAmount(1.2e-7), '0.00000012');
  assert.throws(() => validateCoreAmount(1e-9), TypeError);
  for (const [amount, decimals] of [
    ['1,5', 6], ['1e2', 6], ['1.2x', 6], ['1.', 6], ['.1', 6],
    ['-1', 6], ['0', 6], ['1.001', 2], ['184467440737.09551616', 8],
    ['1', undefined], ['1', 9],
  ]) {
    assert.throws(() => amountUnits(amount, decimals), TypeError, String(amount));
  }
  for (const [amount, expected] of [
    ['9007199254740993', '9007199254740993'],
    ['001.2300', '001.2300'],
    [1e-8, '0.00000001'],
    [500000000.0000001, '500000000.0000001'],
  ]) {
    const request = validateCoreRpcRequest({
      endpoint: 'finance/debit/any',
      params: { pin: '1234', from: 'fromaddress', recipients: [{ address_to: 'toaddress', amount }] },
    });
    assert.equal(JSON.parse(JSON.stringify(request.params)).recipients[0].amount, expected);
  }
  for (const amount of ['1,5', '0', '1.000000001', '18446744073709551616', 9007199254740992]) {
    assert.throws(() => validateCoreRpcRequest({
      endpoint: 'finance/debit/token',
      params: { pin: '1234', from: 'fromaddress', recipients: [{ address_to: 'toaddress', amount }] },
    }));
  }
});

test('send precision follows the selected token or account metadata', () => {
  const { getSourcePrecision } = loadModule('src/shared/lib/send.ts', {
    react: {},
    'react-router': {},
    'lib/wallet': {},
    'lib/form': {},
    'lib/coreConfig': {},
    'lib/user': {},
    'utils/misc': {},
    'lib/store': { store: {} },
    'utils/memoize': { __esModule: true, default: (fn) => fn },
    'lib/api': {},
  });
  const balances = [{ decimals: 6 }, [{ token: 'token-1', decimals: 2 }]];
  assert.equal(getSourcePrecision({ account: { token: '0' } }, balances), 6);
  assert.equal(getSourcePrecision({ account: { token: 'token-1' } }, balances), 2);
  assert.equal(getSourcePrecision({ token: { decimals: 8 } }, balances), 8);
  assert.equal(getSourcePrecision({ account: { token: 'unknown' } }, balances), undefined);
  assert.equal(getSourcePrecision({ token: { decimals: 9 } }, balances), undefined);
  assert.equal(getSourcePrecision(null, undefined), undefined);
});

test('module send drafts never truncate amounts or accept unsafe numeric inputs', () => {
  for (const amount of ['00000001.2300', 1.5]) {
    const draft = validateSendDraft({ recipients: [{ address: 'abc', amount }] });
    assert.equal(draft.recipients[0].amount, String(amount));
  }
  for (const [amount, expected, units] of [
    [1e-8, '0.00000001', 1n],
    [1.2e-7, '0.00000012', 12n],
  ]) {
    const draft = validateSendDraft({ recipients: [{ address: 'abc', amount }] });
    assert.equal(draft.recipients[0].amount, expected);
    assert.equal(amountUnits(draft.recipients[0].amount, 8), units);
  }
  for (const amount of [
    '1'.repeat(65),
    '0',
    0,
    '1e2',
    '1.000000001',
    '18446744073709551616',
    'not-an-amount',
    Number.MAX_SAFE_INTEGER + 1,
    Infinity,
    NaN,
  ]) {
    assert.throws(() => validateSendDraft({ recipients: [{ address: 'abc', amount }] }));
  }
});

test('settings failures preserve the original file and only missing files use defaults', (t) => {
  const directory = temporaryDirectory(t);
  const settingsPath = path.join(directory, 'settings.json');
  const settings = loadModule('src/main/settings.js', {
    './paths': {
      settingsFilePath: settingsPath,
      themeFilePath: path.join(directory, 'theme.json'),
      addressBookFilePath: path.join(directory, 'addressbook.json'),
      defaultCoreDataDir: directory,
      walletDataDir: directory,
    },
    macaddress: { networkInterfaces: () => ({}) },
  });
  assert.equal(settings.loadSettingsFromFile().liteMode, true);
  fs.writeFileSync(settingsPath, '{"locale":"fr","liteMode":false}');
  const originalRead = fs.readFileSync;
  try {
    fs.readFileSync = function (file, ...args) {
      if (file === settingsPath) throw Object.assign(new Error('transient read failure'), { code: 'EIO' });
      return originalRead.call(this, file, ...args);
    };
    assert.throws(() => settings.updateSettingsFile({ locale: 'en' }), /transient read failure/);
  } finally {
    fs.readFileSync = originalRead;
  }
  assert.equal(fs.readFileSync(settingsPath, 'utf8'), '{"locale":"fr","liteMode":false}');
  fs.writeFileSync(settingsPath, '{invalid');
  assert.throws(() => settings.updateSettingsFile({ locale: 'en' }), SyntaxError);
  assert.equal(fs.readFileSync(settingsPath, 'utf8'), '{invalid');
  fs.writeFileSync(settingsPath, '[]');
  assert.throws(() => settings.updateSettingsFile({ locale: 'en' }), /Invalid JSON object/);
});

test('shared query keeps one subscription until the last consumer leaves', () => {
  let starts = 0;
  let stops = 0;
  let active = 0;
  const subscribe = createSharedQuerySubscription(
    () => {
      starts++;
      active++;
      return () => { active--; };
    },
    () => { stops++; }
  );
  const first = subscribe();
  const second = subscribe();
  first();
  first();
  assert.equal(active, 1);
  second();
  assert.equal(active, 0);
  const third = subscribe();
  assert.equal(active, 1);
  third();
  assert.deepEqual([starts, stops, active], [2, 2, 0]);
});

test('invalidated config loads cannot publish and new loads wait for old work', async () => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const events = [];
  const owner = createConfigOwner(async (value, assertCurrent) => {
    events.push(`start:${value}`);
    if (value === 'old') await gate;
    assertCurrent();
    events.push(`commit:${value}`);
    return value;
  });
  const old = owner.get('old');
  await Promise.resolve();
  owner.invalidate();
  const next = owner.get('new');
  const alsoNext = owner.get('new');
  release();
  await assert.rejects(old, /configuration changed/);
  assert.equal(await next, 'new');
  assert.equal(await alsoNext, 'new');
  assert.equal(await owner.get('ignored'), 'new');
  assert.deepEqual(events, ['start:old', 'start:new', 'commit:new']);
});

test('Core config read errors and invalidated writes never overwrite nexus.conf', async (t) => {
  const directory = temporaryDirectory(t);
  const configPath = path.join(directory, 'nexus.conf');
  const original = 'apiuser=existing\napipassword=existing-secret\napissl=1\napiport=8080\napisslport=8443';
  fs.writeFileSync(configPath, original);
  const settings = { coreDataDir: directory };
  let readFailure = true;
  let pauseWrite;
  let writeStarted;
  const started = new Promise((resolve) => { writeStarted = resolve; });
  const fsPromises = {
    ...fs.promises,
    async readFile(...args) {
      if (readFailure) throw Object.assign(new Error('read failed'), { code: 'EIO' });
      return fs.promises.readFile(...args);
    },
    async writeFile(...args) {
      if (pauseWrite) {
        writeStarted();
        await pauseWrite;
      }
      return fs.promises.writeFile(...args);
    },
  };
  const rpc = loadModule('src/main/coreRpc.js', {
    './settings': { loadSettingsFromFile: () => settings },
    'fs/promises': fsPromises,
  });
  await assert.rejects(rpc.getCoreConfiguration(), /read failed/);
  assert.equal(fs.readFileSync(configPath, 'utf8'), original);
  readFailure = false;
  let release;
  pauseWrite = new Promise((resolve) => { release = resolve; });
  settings.embeddedCoreApiPort = '9001';
  const stale = rpc.getCoreConfiguration();
  await started;
  settings.embeddedCoreApiPort = '9002';
  rpc.clearCoreConfigCache();
  const current = rpc.getCoreConfiguration();
  release();
  await assert.rejects(stale, /configuration changed/);
  assert.equal((await current).apiPort, '9002');
  assert.match(fs.readFileSync(configPath, 'utf8'), /apiport=9002/);
  assert.equal(fs.readdirSync(directory).filter((name) => name.endsWith('.tmp')).length, 0);
});

test('embedded Core configuration removes a BOM before the first peer TLS setting', async (t) => {
  for (const [setting, overridePort] of [
    ['ssl=1', false],
    ['ssl=0', true],
    ['p2pssl=0', false],
  ]) {
    const directory = temporaryDirectory(t);
    const configPath = path.join(directory, 'nexus.conf');
    const original = `\uFEFF${setting}\r\napiuser=existing\r\napipassword=existing-secret\r\n` +
      'apissl=1\r\napiport=8080\r\napisslport=8443\r\nconnect=one\r\nconnect=two\r\n';
    fs.writeFileSync(configPath, original);
    const rpc = loadModule('src/main/coreRpc.js', {
      './settings': { loadSettingsFromFile: () => ({
        coreDataDir: directory,
        ...(overridePort ? { embeddedCoreApiPort: '18080' } : {}),
      }) },
    });

    const configuration = await rpc.getCoreConfiguration();
    assert.ok(!configuration.legacyPeerTlsDefaults.includes(`-${setting.split('=')[0]}=1`));
    const expected = overridePort
      ? original.slice(1).replace('apiport=8080', 'apiport=18080')
      : original.slice(1);
    assert.equal(fs.readFileSync(configPath, 'utf8'), expected);
  }
});

test('Core transport terminates truncated, slow and oversized responses and never retries debits', async (t) => {
  let count = 0;
  let received;
  const server = http.createServer((request, response) => {
    count++;
    let body = '';
    request.on('data', (chunk) => { body += chunk; });
    request.on('end', () => {
      received = body && JSON.parse(body);
      if (request.url === '/finance/debit/any') {
        response.writeHead(200, { 'Content-Length': '100' });
        response.write('{"result":');
        setTimeout(() => response.destroy(), 20);
      } else if (request.url === '/finance/debit/token') {
        response.end(JSON.stringify({ result: { success: false } }));
      } else if (request.url === '/finance/debit/token-missing') {
        response.end(JSON.stringify({ result: {} }));
      } else if (request.url === '/finance/credit/any') {
        response.end('{invalid');
      } else if (request.url === '/system/get/slow') {
        response.writeHead(200);
        const timer = setInterval(() => response.write(' '), 10);
        response.on('close', () => clearInterval(timer));
      } else if (request.url === '/system/get/large') {
        response.writeHead(200);
        response.end(Buffer.alloc(32 * 1024 * 1024 + 1, 32));
      } else {
        response.end(JSON.stringify({ result: { ok: true } }));
      }
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const settings = {
    manualDaemon: true, manualDaemonIP: '127.0.0.1',
    manualDaemonApiSSL: false, manualDaemonApiPort: String(server.address().port),
  };
  const rpc = loadModule('src/main/coreRpc.js', { './settings': { loadSettingsFromFile: () => settings } });
  assert.deepEqual(await rpc.callCoreRpc({ endpoint: 'system/get/ok', timeout: 500 }), { ok: true });
  const before = count;
  await assert.rejects(
    rpc.callCoreRpc({
      endpoint: 'finance/debit/any',
      params: { recipients: [{ amount: '9007199254740993' }] },
      timeout: 500,
    }),
    (error) => error.code === 'CORE_OUTCOME_UNKNOWN' && /Check transaction history/.test(error.message)
  );
  assert.equal(count, before + 1);
  assert.equal(received.recipients[0].amount, '9007199254740993');
  await assert.rejects(
    rpc.callCoreRpc({ endpoint: 'finance/debit/token', timeout: 500 }),
    (error) => error.code !== 'CORE_OUTCOME_UNKNOWN' && /rejected the transaction/.test(error.message)
  );
  await assert.rejects(
    rpc.callCoreRpc({ endpoint: 'finance/debit/token-missing', timeout: 500 }),
    (error) => error.code === 'CORE_OUTCOME_UNKNOWN' && /did not confirm/.test(error.message)
  );
  await assert.rejects(
    rpc.callCoreRpcByUrl('/finance/credit/any'),
    (error) => error.code === 'CORE_OUTCOME_UNKNOWN' && /Check its state/.test(error.message)
  );
  await assert.rejects(rpc.callCoreRpc({ endpoint: 'system/get/slow', timeout: 80 }), /deadline/);
  await assert.rejects(rpc.callCoreRpc({ endpoint: 'system/get/large', timeout: 3000 }), /32 MiB/);
});
