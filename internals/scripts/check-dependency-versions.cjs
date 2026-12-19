// Check every direct dependency against npm's current latest release.
// --write updates manifest ranges; npm install must then refresh the lockfile.
const fs = require('node:fs');
const path = require('node:path');
const manifestPath = path.resolve(__dirname, '../../package.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const jobs = ['dependencies', 'devDependencies'].flatMap(section =>
  Object.entries(manifest[section] || {}).map(([name, version]) => ({ section, name, version })));
let next = 0;
const changes = [];

(async () => {
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (next < jobs.length) {
      const { section, name, version } = jobs[next++];
      const response = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}/latest`, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`${name}: registry HTTP ${response.status}`);
      const latest = await response.json();
      if (!/^\d+\.\d+\.\d+$/.test(latest.version)) throw new Error(`${name}: latest tag is not a stable version (${latest.version})`);
      const target = version.startsWith('^') ? `^${latest.version}` : latest.version;
      if (version !== target) changes.push(`${name}: ${version} -> ${target}`);
      if (!process.argv.includes('--write')) {
        const installed = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../node_modules', name, 'package.json'), 'utf8')).version;
        if (installed !== latest.version) changes.push(`${name}: installed ${installed}, latest ${latest.version}`);
      }
      manifest[section][name] = target;
    }
  }));
  if (process.argv.includes('--write')) fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(changes.sort().join('\n') || `All ${jobs.length} direct dependencies target their latest stable releases.`);
  if (changes.length && !process.argv.includes('--write')) process.exitCode = 1;
})().catch(error => { console.error(error.message); process.exitCode = 1; });
