import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { createHash } from 'crypto';
// Temporarily disable chalk import because of a webpack error
// Try enabling this again at some point
// import chalk from 'chalk';

const dllPath = path.resolve(process.cwd(), 'dll');
const manifest = path.resolve(dllPath, 'renderer.json');
const bundle = path.resolve(dllPath, 'renderer.dev.dll.js');
const fingerprintPath = path.resolve(dllPath, 'dependencies.sha256');
const hash = createHash('sha256');
// Include installed dependency metadata as well as the branch's declarations.
for (const file of [
  'package.json',
  'package-lock.json',
  'node_modules/.package-lock.json',
  'node_modules/react/package.json',
  'node_modules/react-dom/package.json',
  'configs/webpack.config.dll.dev.babel.js',
  'configs/webpack.config.base.babel.js',
  'configs/webpack.config.base.dev.babel.js',
]) {
  hash.update(file);
  hash.update(fs.existsSync(file) ? fs.readFileSync(file) : 'missing');
}
const fingerprint = hash.digest('hex');
const isCurrent =
  fs.existsSync(manifest) &&
  fs.existsSync(bundle) &&
  fs.existsSync(fingerprintPath) &&
  fs.readFileSync(fingerprintPath, 'utf8') === fingerprint;

if (!isCurrent) {
  console.log(
    // chalk.black.bgYellow.bold(
    'The DLL files are missing or outdated. Rebuilding with "npm run build-dll"'
    // )
  );
  execSync('npm run build-dll', { stdio: 'inherit' });
  fs.writeFileSync(fingerprintPath, fingerprint);
}
