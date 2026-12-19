// Render the merged UI against staging's Jotai interfaces without a live wallet.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const babel = require('@babel/core');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { ThemeProvider } = require('@emotion/react');
const { MemoryRouter, Routes, Route } = require('react-router');
const { atom, createStore, Provider, useAtomValue } = require('jotai');
const root = path.resolve(__dirname, '../..');
const store = createStore();
const noop = () => {};
const translate = (text, values = {}) => String(text).replace(/%\{([^}]+)\}/g, (_, k) => values[k] ?? k);
const query = (value) => {
  const valueAtom = atom(value);
  return { valueAtom, queryAtom: atom({ data: value, isPending: false, isError: false, isFetching: false }), use: () => useAtomValue(valueAtom), refetch: async () => {} };
};
const settings = { renderGlobe: false, modernOverviewLayout: 'map', overviewDisplay: 'standard', fiatCurrency: 'USD', locale: 'en', enableStaking: true, addressStyle: 'raw', disabledModules: [], devModulePaths: [], manualDaemon: false };
const session = { username: 'Tester', genesis: 'a'.repeat(64), unlocked: { staking: true } };
const core = { version: '5.1.4', blocks: 100, connections: 3, litemode: true, private: false };
const account = { name: 'default', address: '8'.repeat(51), token: '0', ticker: 'NXS', balance: 10, decimals: 6, created: 1700000000 };
const mocks = {
  electron: { shell: { openExternal: noop }, clipboard: { writeText: noop }, ipcRenderer: { on: noop, send: noop, invoke: async () => {} } },
  'lib/store': { store, subscribe: noop, subscribeWithPrevious: noop, queryClient: { clear: noop } },
  'lib/settings': { settingsAtom: atom(settings), settingAtoms: new Proxy({}, { get: (_, key) => atom(settings[key]) }), updateSettings: noop },
  'lib/session': { loggedInAtom: atom(true), usernameAtom: atom('Tester'), userGenesisAtom: atom(session.genesis), activeSessionAtom: atom(session), activeSessionIdAtom: atom('session'), hasRecoveryPhraseAtom: atom(false), recoveryPendingAtom: atom(false), profileStatusQuery: query({ ...session, recovery: false }), userStatusQuery: query(session), stakeInfoQuery: query({ balance: 10, stake: 0, trust: 0, staking: false }), stakingAtom: atom(false), sessionsQuery: query([]), logOut: noop, markRecoveryPending: noop },
  'lib/coreInfo': { useCoreInfo: () => core, useCoreConnected: () => true, useSynchronized: () => true, coreInfoQuery: query(core), coreInfoPausedAtom: atom(false), blocksAtom: atom(100), blockDateAtom: atom(new Date()), synchronizedAtom: atom(true) },
  'lib/user': { accountsQuery: query([account]), tokensQuery: query([]), nameRecordsQuery: query([]), assetsQuery: query([]), namespacesQuery: query([]), balancesQuery: query([{ available: 10, stake: 0, unclaimed: 0, unconfirmed: 0 }, []]) },
  'lib/addressBook': { addressBookAtom: atom({}), contactsAtom: atom([]), searchQueryAtom: atom(''), selectedContactNameAtom: atom(null), selectContact: noop, searchContact: noop, lookupAddress: noop },
  'lib/modules': { modulesAtom: atom([]), modulesMapAtom: atom({}), failedModulesAtom: atom([]), moduleUpdateCountAtom: atom(0) },
  'lib/market': { marketDataQuery: query({ price: 1, currency: 'USD', marketCap: 1000, change24h: 0 }), marketCapAtom: atom(1000) },
  'lib/ledger': { ledgerInfoQuery: query({}) },
  'lib/coreConfig': { coreConfigAtom: atom({}), defaultConfig: {} },
  'lib/coreOutput': { coreOutputAtom: atom([]), coreOutputPausedAtom: atom(false), togglePaused: noop },
  'lib/transactions': { transactionsQuery: query([]), pageAtom: atom(1), addressQueryAtom: atom(''), operationAtom: atom(null), timeSpanAtom: atom(null), getDeltaSign: () => '', fetchAllTransactions: async () => [], updatePage: noop, loadTransactions: noop },
  'lib/ui': { modalsAtom: atom([]), openModal: noop, removeModal: noop, showNotification: noop, showBackgroundTask: noop },
  'lib/dialog': { confirm: async () => false, confirmPin: async () => null, openErrorDialog: noop, openInfoDialog: noop, openSuccessDialog: noop },
  'lib/api': { callAPI: async () => [], listAll: async () => [] },
  'lib/wallet': { navigate: noop },
  'lib/usageTracking': new Proxy({}, { get: () => noop }),
  'lib/intl': { formatNumber: value => String(value ?? 0), formatCurrency: value => String(value ?? 0), formatDateTime: () => 'Date', formatRelativeTime: () => 'recently', getLocale: () => 'en', intlEvents: { on: noop, off: noop } },
  'three/examples/jsm/controls/OrbitControls.js': { OrbitControls: class {} },
  'lib/modules/repo': { getModuleRepoInfo: async () => ({}), verifyModuleRepo: async () => true },
  'data/geoip': { lookup: () => null },
  'consts/paths': { walletDataDir: '/test', homeDir: '/test', defaultCoreDataDir: '/test', settingsFilePath: '/test/settings.json' },
  'utils/json': { readJson: () => ({}), writeJson: noop },
  'lib/contextMenu': { popupContextMenu: noop },
  'components/ControlledModal': Object.assign(({ children }) => React.createElement('section', null, typeof children === 'function' ? children(noop) : children), { Body: ({ children }) => React.createElement('div', null, children), Header: ({ children }) => React.createElement('header', null, children) }),
  'components/Overlay': ({ children }) => React.createElement('div', null, children),
};
const cache = new Map();
function load(name, parent = root) {
  if (Object.hasOwn(mocks, name)) return mocks[name];
  if (/\.(svg|png|jpg|woff2?|ttf)$/.test(name)) return name.endsWith('.svg') ? { id: name, viewBox: '0 0 24 24' } : name;
  let base = name.startsWith('.') ? path.resolve(parent, name) : path.resolve(root, 'src/shared', name);
  if (path.isAbsolute(name)) base = name;
  const file = [base, ...['.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx', '/index.js'].map(ext => base + ext)].find(f => fs.existsSync(f) && fs.statSync(f).isFile());
  if (!file) return require(name);
  const alias = path.relative(path.resolve(root, 'src/shared'), file).replace(/\\/g, '/').replace(/\.[jt]sx?$/, '');
  if (Object.hasOwn(mocks, alias)) return mocks[alias];
  if (/\.md$/i.test(file)) return fs.readFileSync(file, 'utf8');
  if (/\.json$/i.test(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} }; cache.set(file, module);
  const code = babel.transformSync(fs.readFileSync(file, 'utf8'), { filename: file, configFile: false, babelrc: false, presets: [['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }], ['@babel/preset-react', { runtime: 'automatic' }], '@babel/preset-typescript'], plugins: ['@emotion/babel-plugin'] }).code;
  vm.runInNewContext(code, { module, exports: module.exports, require: n => load(n, path.dirname(file)), __: translate, __context: () => translate, console, process, Buffer, URL, URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval, APP_VERSION: '3.2.0-beta.3', BUILD_DATE: '', BACKWARD_COMPATIBLE_VERSION: '3.2.0', LOCK_TESTNET: false, AbortController }, { filename: file });
  return module.exports;
}
const color = load('utils/color');
const theme = { modern: true, background: '#1c1d1f', foreground: '#ebebe6', primary: '#00b7fa', primaryAccent: '#ffffff', danger: '#8f240e', dangerAccent: '#ffffff', mixer: x => color.mix('#1c1d1f', '#ebebe6', x), raise: (c, x) => color.lighten(c, x), lower: (c, x) => color.darken(c, x) };
mocks['lib/theme'] = { themeAtom: atom(theme), darkTheme: { ...theme, modern: false }, modernTheme: theme, lightTheme: {}, nexusTheme: {}, setTheme: noop, updateTheme: noop, resetColors: noop };
const routes = [
 ['Navigation', '/'], ['Header', '/'], ['Overview', '/'], ['AddressBook', '/AddressBook'], ['Dex', '/Dex'], ['Wallets', '/Wallets'], ['UserPage', '/User/Accounts'], ['Registry', '/Registry/Names'], ['Registry', '/Registry/Tokens'], ['Registry', '/Registry/Assets'], ['Registry', '/Registry/Namespaces'], ['Transactions', '/Transactions'], ['Staking', '/Staking'], ['Send', '/Send'], ['Settings', '/Settings/App'], ['Terminal', '/Terminal/Console'],
 ['Settings', '/Settings/Style'], ['Settings', '/Settings/Core'], ['Terminal', '/Terminal/Core'],
];
let failures = 0;
for (const modern of [true, false]) for (const [component, route] of routes) {
 try {
  const current = { ...theme, modern }; store.set(mocks['lib/theme'].themeAtom, current);
  const Component = load(path.resolve(root, 'src/App', component)).default;
  const mount = ['UserPage', 'Settings', 'Terminal'].includes(component) ? `/${route.split('/')[1]}/*` : '*';
  const html = renderToStaticMarkup(React.createElement(Provider, { store }, React.createElement(MemoryRouter, { initialEntries: [route] }, React.createElement(ThemeProvider, { theme: current }, React.createElement(Routes, null, React.createElement(Route, { path: mount, element: React.createElement(Component) }))))));
  assert.ok(html.length, `${component} rendered empty`);
  console.log(`PASS ${modern ? 'modern' : 'classic'} ${route} (${component})`);
 } catch (error) { failures++; cache.clear(); console.error(`FAIL ${modern ? 'modern' : 'classic'} ${component}: ${error.stack}`); }
}
process.exitCode = failures ? 1 : 0;
