const vm = require('vm'), assert = require('assert/strict'), babel = require('@babel/core');
const React = require('react'), { renderToStaticMarkup } = require('react-dom/server');
let core = {}, settings = {};
const mocks = {
  jotai: { useAtomValue: read => read() },
  'lib/settings': { settingsAtom: () => settings },
  'lib/coreInfo': { useCoreConnected: () => !!core.connected, coreInfoPausedAtom: () => !!core.paused, coreInfoQuery: { queryAtom: () => ({ isError: !!core.failed }) } },
};
const moduleMock = { exports: {} };
const code = babel.transformFileSync('src/shared/components/CoreStatus.tsx', { configFile: false, babelrc: false, presets: ['@babel/preset-typescript', ['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }], ['@babel/preset-react', { runtime: 'automatic' }]] }).code;
vm.runInNewContext(code, { module: moduleMock, exports: moduleMock.exports, require: name => mocks[name] || require(name), __: text => text });
function render(next) { core = next; return renderToStaticMarkup(React.createElement(moduleMock.exports.default)); }
assert.match(render({}), /data-state="connecting"/);
assert.match(render({ failed: true }), /data-state="failed"/);
assert.match(render({ paused: true, failed: true }), /data-state="stopped"/);
assert.equal(render({ connected: true }), '');
settings.manualDaemon = true;
assert.match(render({ paused: true }), /Remote Core is disconnected/);
assert.match(render({ failed: true }), /Retrying/);
console.log('PASS: Jotai connection failure, retry, stopped, remote and connected status rendering.');
