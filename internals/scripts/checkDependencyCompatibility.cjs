const assert = require('node:assert/strict');
const path = require('node:path');
const Module = require('node:module');
const babel = require('@babel/core');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { ThemeProvider } = require('@emotion/react');
const { atom, createStore } = require('jotai');
const { QueryClient } = require('@tanstack/react-query');
const { queryClientAtom } = require('jotai-tanstack-query');

global.__ = text => text;
global.__context = () => global.__;
function load(file, mocks = {}) {
  const filename = path.resolve(file);
  const loaded = new Module(filename);
  loaded.require = name => Object.hasOwn(mocks, name) ? mocks[name] : require(name);
  loaded._compile(babel.transformFileSync(filename, {
    configFile: false, babelrc: false,
    presets: [['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }],
      ['@babel/preset-typescript', { onlyRemoveTypeImports: false }],
      ['@babel/preset-react', { runtime: 'automatic' }]],
  }).code, filename);
  return loaded.exports;
}

(async () => {
  const pagination = load('src/shared/components/Table/Pagination.tsx', { 'utils/buttonStyles': { modernAction: {} } });
  const { default: Table } = load('src/shared/components/Table/index.tsx', {
    './Pagination': pagination, styles: { consts: { lineHeight: 1.5 } },
  });
  const theme = { background: '#111111', foreground: '#ffffff', primary: '#00b7fa', mixer: () => '#888888' };
  const tableMarkup = renderToStaticMarkup(React.createElement(ThemeProvider, { theme }, React.createElement(Table, {
    data: [{ name: 'Alice' }, { name: 'Bob' }], columns: [{ accessorKey: 'name', header: 'Name' }],
  })));
  assert.match(tableMarkup, /Alice/);
  assert.match(tableMarkup, /Bob/);
  assert.match(tableMarkup, /rows per page/);

  const { Form, Field } = require('react-final-form');
  const { FieldArray } = require('react-final-form-arrays');
  const arrayMutators = require('final-form-arrays').default;
  const formMarkup = renderToStaticMarkup(React.createElement(Form, {
    initialValues: { name: 'Creator', accounts: ['NXS'] }, mutators: { ...arrayMutators }, onSubmit() {},
    render: () => React.createElement(React.Fragment, null,
      React.createElement(Field, { name: 'name', component: 'input' }),
      React.createElement(FieldArray, { name: 'accounts', render: ({ fields }) => React.createElement('span', null, fields.value.join(',')) })),
  }));
  assert.match(formMarkup, /Creator/);
  assert.match(formMarkup, /NXS/);

  const store = createStore();
  const saved = { Alice: { name: 'Alice', addresses: [{ address: 'token-account', isMine: false }] } };
  const addressBook = load('src/shared/lib/addressBook.ts', {
    fs: { existsSync: () => true }, 'consts/paths': { walletDataDir: '.' },
    'consts/misc': { emailRegex: /@/ }, 'lib/store': { store, subscribe() {} },
    'utils/json': { readJson: () => ({ addressBook: saved }), writeJson: () => { throw new Error('Valid address book must not be overwritten'); } },
  });
  assert.deepEqual(store.get(addressBook.addressBookAtom), saved);

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  store.set(queryClientAtom, queryClient);
  const { default: jotaiQuery } = load('src/shared/utils/jotaiQuery.ts', { 'lib/store': { store } });
  const query = jotaiQuery({ alwaysOn: true, getQueryConfig: () => ({ queryKey: ['compatibility'], queryFn: async () => 'connected' }) });
  let unsubscribe;
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Jotai query did not resolve')), 3000);
      const check = () => { if (store.get(query.valueAtom) === 'connected') { clearTimeout(timeout); resolve(); } };
      unsubscribe = store.sub(query.valueAtom, check);
      check();
    });
  } finally { unsubscribe?.(); queryClient.clear(); }
  assert.equal(store.get(atom(7)), 7);
  console.log('PASS: real table pagination/rendering, form fields/arrays, Zod address-book preservation and Jotai/TanStack query interoperability.');
})().catch(error => { console.error(error); process.exitCode = 1; });
