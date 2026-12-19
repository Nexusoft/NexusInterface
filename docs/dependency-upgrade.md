# Dependency refresh — December 18, 2026

All 94 direct dependencies were checked against npm's current stable `latest`
tags, including their installed versions. The manifest and lockfile were updated;
indirect dependencies were refreshed within their parents' supported ranges.
`electron-builder` is pinned to 26.18.0 because that is its current `latest` tag,
although a higher version exists in the registry.

## Development requirements

Use Node **22.18 or newer in the 22.x line, or 24.11 or newer**, and npm 11+.
The upgrade was tested using Node 26.15.1 and npm 11.6.2. The machine's system
Node installation was subsequently upgraded from 22.13 to 26.15.1 LTS using the
official Windows installer, after verifying its SHA-256 checksum and signature.
The existing installation path, `D:\Windows\Programs\NodeJS`, was retained.

Install from the lockfile with `npm ci` after switching to a supported Node version.
Run `npm run check:dependencies` to compare declared and installed direct packages
with the registry. This command requires network access and fails on mismatches.

## Compatibility changes

- Babel 8 uses explicit registration, a separate core-js polyfill plugin, and
  explicit CommonJS transforms for test scripts. Deprecated Babel plugins were
  removed. TypeScript-only imports continue to be erased.
- Jotai 3 uses the separate `jotai-babel` package.
- TanStack Table 9 uses its supported legacy adapter for existing table
  definitions, with the renamed pagination API.
- tsParticles 4 uses `@tsparticles/react` and `ParticlesProvider`.
- Zod 4 record schemas explicitly specify string keys.
- Three.js imports, disk-space checks, subprocess spawning, Markdown rendering,
  and SVGO configuration were adjusted for their new APIs.
- macOS notarization uses `@electron/notarize` with `APPLE_ID`,
  `APPLE_APP_SPECIFIC_PASSWORD`, and `APPLE_TEAM_ID`. Signing was not exercised.

## Validation and limitations

Production renderer, main, and both preload targets passed. Development DLL,
main, and preload builds passed. The development server served application HTML
and the compiled renderer. All existing `.cjs` regression checks passed, along
with `npm run test:compatibility` covering real table rendering, forms/arrays,
address-book preservation, and Jotai/TanStack queries. `npm ls --depth=0` passed.
Installer creation and live wallet transactions were not tested.

The main build retains Express's dynamic view-engine import warning. Babel's
config loading and older Three.js test imports also emit non-fatal warnings.

After compatible audit fixes, npm reports **30 advisories: 23 moderate and 7
high, none critical**. The production-only audit reports **one high-severity
finding for `extract-zip` 2.0.1**, which remains the package's latest release and
has no published fix. See the [symlink extraction advisory](https://github.com/advisories/GHSA-7pqw-9j4j-h8q3).
Updating to current releases does not eliminate these upstream advisories;
replacing affected libraries requires separate review. No forced major-version
overrides were added to conceal incompatible indirect dependencies.
