'use strict';

const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const test = require('node:test');
const loadModule = require('../helpers/load-module');

function keyboardPreload(port = '') {
  const ipcRenderer = new EventEmitter();
  const exposed = {};
  loadModule('src/keyboard/preload.js', {
    electron: {
      ipcRenderer,
      contextBridge: { exposeInMainWorld: (name, value) => { exposed[name] = value; } },
    },
  }, {
    process: { env: { NODE_ENV: 'development' } },
    window: { location: { port } },
  });
  return { ipcRenderer, keyboard: exposed.virtualKeyboard, env: exposed.nexusEnv };
}

test('keyboard uses the active dev-server port rather than a process variable', () => {
  const { env } = keyboardPreload('4321');
  assert.equal(env.PORT, '4321');
});

for (const early of [true, false]) {
  test(`keyboard delivers options ${early ? 'before' : 'after'} the renderer subscribes`, () => {
    const { ipcRenderer, keyboard } = keyboardPreload();
    const options = { defaultText: 'abc', maskable: true, placeholder: '' };
    const received = [];
    if (early) ipcRenderer.emit('options', {}, options);
    keyboard.onOptions((value) => received.push(value));
    if (!early) ipcRenderer.emit('options', {}, options);
    assert.deepEqual(received, [options]);
  });
}
