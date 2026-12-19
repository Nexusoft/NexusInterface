const assert = require('assert/strict'), fs = require('fs'), vm = require('vm'), babel = require('@babel/core');
const React = require('react'), { renderToStaticMarkup } = require('react-dom/server');
const { createStore, Provider } = require('jotai');
const { ThemeProvider } = require('@emotion/react');
const styled = require('@emotion/styled').default;
function load(file, mocks = {}) {
  const module = { exports: {} };
  const code = babel.transformSync(fs.readFileSync(file, 'utf8'), { filename: file, configFile: false, babelrc: false, presets: ['@babel/preset-typescript', ['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }], ['@babel/preset-react', { runtime: 'automatic' }]] }).code;
  vm.runInNewContext(code, { module, exports: module.exports, require: name => mocks[name] || require(name), __: text => text, __context: () => text => text, setTimeout: fn => { fn(); return 0; }, clearTimeout() {} });
  return module.exports;
}
let saved;
const store = createStore();
function loadTheme() {
  return load('src/shared/lib/theme.ts', {
    fs: { existsSync: () => saved !== undefined },
    'lib/store': { store, subscribe: (a, cb) => store.sub(a, () => cb(store.get(a))) },
    'consts/paths': { walletDataDir: '/test' },
    'utils/json': { readJson: () => saved, writeJson: (_, value) => { saved = value; } },
  });
}
const theme = loadTheme();
assert.equal(store.get(theme.themeAtom).modern, true);
for (const preset of [theme.modernTheme, theme.darkTheme, theme.lightTheme, theme.nexusTheme]) {
  theme.setTheme(preset);
  assert.deepEqual(JSON.parse(JSON.stringify(store.get(theme.themeAtom))), JSON.parse(JSON.stringify(preset)));
  assert.deepEqual(JSON.parse(JSON.stringify(store.get(loadTheme().themeAtom))), JSON.parse(JSON.stringify(preset)));
}
theme.setTheme(theme.modernTheme);
theme.updateTheme({ primary: '#123456' });
assert.equal(store.get(theme.themeAtom).modern, true);
theme.resetColors();
assert.deepEqual(store.get(theme.themeAtom), theme.modernTheme);
theme.setTheme(theme.darkTheme); theme.resetColors();
assert.deepEqual(store.get(theme.themeAtom), theme.darkTheme);
saved = { primary: '#123456' };
assert.equal(store.get(loadTheme().themeAtom).modern, undefined);
const styles = load('src/shared/utils/themeStyles.js').default;
const Surface = styled.div(styles([{ padding: 4, position: 'fixed' }], [({ theme }) => ({ padding: 16, color: theme.primary })]));
const html = modern => renderToStaticMarkup(React.createElement(ThemeProvider, { theme: { modern, primary: '#123456' } }, React.createElement(Surface)));
assert.match(html(false), /position:fixed/); assert.doesNotMatch(html(true), /position:fixed/); assert.match(html(true), /padding:16px/);
const Picker = load('src/App/Settings/Style/ThemePicker.tsx', { 'lib/theme': theme, 'components/Button': ({ skin, children }) => React.createElement('button', { 'data-skin': skin }, children) }).default;
for (const [name, preset] of [['Modern', theme.modernTheme], ['Dark', theme.darkTheme], ['Light', theme.lightTheme], ['Nexus.io', theme.nexusTheme]]) {
  theme.setTheme(preset);
  const markup = renderToStaticMarkup(React.createElement(Provider, { store }, React.createElement(Picker)));
  assert.ok(markup.includes(`<button data-skin="filled-primary">${name}</button>`), name);
}
console.log('PASS: Jotai Modern defaults, preset persistence, classic compatibility, color reset and theme picker.');
