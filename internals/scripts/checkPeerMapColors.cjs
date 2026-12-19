// Render the actual map shader in an isolated, hidden Electron window.
// Pure primary colors do not expose a missing sRGB conversion, so use the
// real theme colors and a custom midtone as well as translucent fills.
const assert = require('node:assert/strict');
const path = require('node:path');

if (!process.versions.electron) {
  const { spawnSync } = require('node:child_process');
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  const result = spawnSync(require('electron'), [__filename], {
    env, encoding: 'utf8', windowsHide: true, timeout: 60000,
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.status !== 0) {
    if (result.stderr) process.stderr.write(result.stderr);
    throw result.error || new Error(`Map color check exited with ${result.status}`);
  }
} else {
  const { app, BrowserWindow } = require('electron');
  const fs = require('node:fs');
  const os = require('node:os');
  const Module = require('node:module');
  const babel = require('@babel/core');
  const workspace = path.resolve(__dirname, '../..');
  const tempRoot = path.resolve(os.tmpdir());
  const profile = fs.mkdtempSync(path.join(tempRoot, 'nexus-map-color-check-'));
  app.setPath('userData', profile);
  // Use a deterministic software renderer, independent of the machine's GPU.
  app.commandLine.appendSwitch('use-angle', 'swiftshader');
  app.commandLine.appendSwitch('enable-unsafe-swiftshader');
  process.on('exit', () => {
    if (path.dirname(profile) === tempRoot && path.basename(profile).startsWith('nexus-map-color-check-')) {
      try { fs.rmSync(profile, { recursive: true, force: true }); } catch (_) { /* Chromium may still hold a temporary file. */ }
    }
  });
  function load(relative, mocks = {}) {
    const filename = path.join(workspace, relative);
    const loaded = new Module(filename);
    loaded.require = name => mocks[name] || require(name);
    loaded._compile(babel.transformFileSync(filename, {
      configFile: false, babelrc: false,
      presets: [['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }]],
    }).code, filename);
    return loaded.exports;
  }
  app.whenReady().then(async () => {
    let window;
    try {
      const THREE = require('three');
      const projection = load('src/App/Overview/mapProjection.js');
      const createMaterial = load('src/App/Overview/PeerMapMaterial.js', { './mapProjection': projection }).default;
      const source = createMaterial(new THREE.Texture());
      const payload = { vertexShader: source.vertexShader, fragmentShader: source.fragmentShader,
        threePath: require.resolve('three'), longitudeOffset: projection.MAP_CENTER_LONGITUDE / 360 };
      source.dispose();
      window = new BrowserWindow({ show: false, webPreferences: { nodeIntegration: true, contextIsolation: false, sandbox: false } });
      await window.loadURL('about:blank');
      const pixels = await window.webContents.executeJavaScript(`(function () {
        const config = ${JSON.stringify(payload)};
        const THREE = require(config.threePath);
        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true });
        renderer.setSize(8, 8);
        renderer.setClearColor(0x000000, 0);
        const scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
        camera.position.z = 1;
        const texture = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
        texture.needsUpdate = true;
        const material = new THREE.ShaderMaterial({
          vertexShader: config.vertexShader, fragmentShader: config.fragmentShader, transparent: true, depthWrite: false,
          uniforms: { worldMap: { value: texture }, longitudeOffset: { value: config.longitudeOffset },
            landColor: { value: new THREE.Color() }, glowColor: { value: new THREE.Color() },
            landOpacity: { value: 1 }, glowOpacity: { value: 1 } }
        });
        const geometry = new THREE.PlaneGeometry(2, 2);
        scene.add(new THREE.Mesh(geometry, material));
        const results = [];
        for (const color of ['#0097e4', '#58BCFE', '#0CA4FB', '#a180c0']) {
          for (const alpha of [1, 0.5, 0]) {
            material.uniforms.landColor.value.set(color);
            material.uniforms.glowColor.value.set(color);
            material.uniforms.landOpacity.value = alpha;
            material.uniforms.glowOpacity.value = alpha;
            renderer.render(scene, camera);
            const pixel = new Uint8Array(4);
            const gl = renderer.getContext();
            gl.readPixels(4, 4, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            results.push({ color, alpha, pixel: Array.from(pixel), error: gl.getError() });
          }
        }
        material.dispose(); texture.dispose(); geometry.dispose(); renderer.dispose();
        return results;
      })()`);
      for (const { color, alpha, pixel, error } of pixels) {
        assert.equal(error, 0, 'WebGL render must succeed');
        // Black geographic-mask texels are solid land: the original shader
        // outputs 38% of each selected sRGB channel, then alpha blends it.
        const expected = color.slice(1).match(/../g).map(channel => Math.round(parseInt(channel, 16) * 0.38 * alpha));
        expected.push(Math.round(alpha * 255));
        pixel.forEach((channel, i) => assert.ok(Math.abs(channel - expected[i]) <= 2,
          `${color} alpha ${alpha}: rendered ${pixel}, expected ${expected}`));
      }
      console.log('PASS: rendered map colors match pre-upgrade sRGB shading for all themes, custom colors, live changes and opacity.');
      window.destroy();
      app.exit(0);
    } catch (error) {
      console.error(error);
      window?.destroy();
      app.exit(1);
    }
  });
}
