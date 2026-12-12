# Build Guide

- [Wallet](#wallet)
- [Core](#core)

## Wallet

### Requirements

- Node.js 22.12.0 or newer
- npm 10.9.0 or newer

### Development

From the root of your checkout:

```bash
npm ci
npm run dev
```

`npm ci` uses the committed `package-lock.json` and fails if it is out of sync
with `package.json`. Use `npm install` when intentionally changing dependencies.

### Local production builds

Run `npm run build` to generate production bundles without creating installers.
Run one of the following on the matching operating system to build and
package locally without publishing. Use x64 to match the bundled Core binaries.

- Linux: `npm run package-linux -- --x64 --publish never` (`.deb`, AppImage, and snap)
- macOS: `npm run package-mac -- --x64 --publish never` (`.dmg` and `.zip`)
- Windows: `npm run package-win -- --publish never` (x64 NSIS installer)

The installers are written to `release/`. The `npm run package` script is a
separate release helper that rewrites package metadata; use the platform
scripts above or the release workflow for unmodified local package inputs.

### Release candidates

The **Build release packages** workflow builds x64 installers on Linux, macOS
and Windows. Run it from the Actions tab with the desired commit selected.
Download all three `nexus-interface-*-x64` artifacts to obtain the installers,
update metadata, blockmaps and per-platform SHA-256 files. The workflow never
publishes a GitHub release; review and upload those files to a draft release.
Its verification checks the packaged core, notices, update destination and
update metadata against the built files, and runs the pinned Core source's
startup/version smoke test on each platform. When updating the embedded Core,
update the smoke-test source revision and expected version in the workflow.

The **Build experimental Linux ARM64 packages** workflow builds the ARM64 Core
and DEB and AppImage installers on a native ARM runner, runs the security and
startup checks, and uploads a separate `nexus-interface-linux-arm64` artifact.
ARM64 updates are manual: do not replace the x64 `beta-linux.yml` with ARM64
metadata. The generated ARM64 Core is not checked into the repository.

There is no RISC-V wallet release pipeline yet: the pinned Electron release
has no official Linux RISC-V binary, and the pinned electron-builder rejects
`riscv64`. A third-party Electron port exists, but its runtime and a compatible
packager require review and end-to-end testing before distributing a wallet.

The default macOS build is unsigned and unnotarized; Gatekeeper may block it,
and macOS automatic updates require a signed application. Windows builds are
also unsigned and may trigger SmartScreen. Do not enter signing credentials
in the repository or release workflow; use appropriately scoped secrets and
configure signing separately before distributing signed builds.

The packaged updater for this fork points at
`NamecoinGithub/NexusInterface`, not the upstream Nexusoft release feed.
The metadata and every file it references must be uploaded together before
publishing a release.

## Core

The wallet starts whichever bundled Core binary matches the current platform
and architecture. It does not require building Core separately.

- To package a replacement Nexus Core binary, place it at the matching path
  before building the installer:
  - Linux x64: `assets/linux/cores/nexus-linux-x64`
  - Linux ARM64: `assets/linux/cores/nexus-linux-arm64`
  - macOS x64: `assets/darwin/cores/nexus-darwin-x64`
  - Windows x64: `assets/win32/cores/nexus-win32-x64.exe`
- The embedded x64 cores are based on LLL-TAO NODE5 5.1.7-rc6 build 6,
  revision `c9213a614d5ca3cf6cdea57e2e8cec406d4497bb`. The macOS core
  targets 10.13 or later. Older macOS releases have not been verified.
- The Linux x64 and ARM64 cores include experimental mining Noise support; enable it with
  `mining=1` and `miningnoise=1` in the Core configuration and use a compatible
  miner. This disables plaintext mining on the mining ports. The macOS and
  Windows embedded cores do not include Noise support. Do not combine Noise
  with mining TLS settings; see the [Noise pilot instructions](https://github.com/NamecoinGithub/LLL-TAO/blob/c9213a614d5ca3cf6cdea57e2e8cec406d4497bb/docs/current/mining/encrypted-mining-transports.md#noise-v1-linux-solo-mining-pilot)
  for configuration and limitations.
- Back up wallet and core data before upgrading. In particular, test existing
  Windows legacy wallets before rollout: the embedded Windows build uses
  Berkeley DB 5.3, and compatibility with data created by other Berkeley DB
  major versions has not been verified.
- [Embedded Core dependency licenses and source locations](../assets/misc/licenses/embedded-cores.txt)
  are packaged with the wallet. The `Build embedded ... core` workflows produce
  candidate binaries; replace the assets only after platform validation.

For a standalone build, use the [LLL-TAO build guides](https://github.com/NamecoinGithub/LLL-TAO/tree/NODE5/docs/build).
For the wallet's bundled Core build inputs, consult the embedded-Core
[workflows](../.github/workflows) and the pinned source revision in the notices.
