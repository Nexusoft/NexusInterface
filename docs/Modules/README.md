# Developing Nexus Wallet modules

Nexus Wallet modules are third-party extensions written with HTML, CSS, and
JavaScript. This guide targets the isolated **NEXUS v2** API in this repository.
Modules must bundle their own libraries and UI components. The wallet does not
inject React, Emotion, wallet components, or generic Core RPC functions.

## Build and run a development module

1. Use a [build of this wallet](../../README.md#build-and-dev-server-instructions)
   or a [release of this fork](https://github.com/NamecoinGithub/NexusInterface/releases)
   that includes NEXUS v2.
2. Start with the [NEXUS v2 smoke fixture](../../fixtures/modules/nexus-v2-smoke)
   or create your own static application. Add an
   [`nxs_package.dev.json`](./nxs_package.dev.json.md) manifest alongside the
   production manifest, with a different `name` if both will be installed.
3. If you use a bundler, write its output to disk within the module directory.
   Set `entry` to a module-relative HTML file (or use the default `index.html`)
   and list all required assets in `files`. The wallet serves those files from
   its private loopback asset server; a development-server URL and network-based
   hot reload do not work in the isolated module.
4. Open **Help → Open Interface Data Folder**, quit the wallet, and set
   `"devMode": true` in its `settings.json`, preserving other entries.
   Restart the wallet: **Developer mode** under **Settings → Application**
   is a startup-only indicator, not an interactive switch.
5. In **Settings → Modules**, choose **Add a development module** and select
   the directory containing `nxs_package.dev.json`. Open the module and use
   **View → Toggle Module's Developer Tools** if needed. Rebuild and reopen the
   module to load changes.

For wallet context, storage, notifications, and send review, see the
[NEXUS v2 API and migration guide](./nexus-v2-migration.md). For module layout
and icons, see [module types](./module-types.md) and [module icon](./module-icon.md).

## Test and release a production module

1. Build the production files and check that
   [`nxs_package.json`](./nxs_package.json.md) lists the entry and every asset
   it needs. Package the manifest and listed files in a `.zip` archive.
2. Test the production archive through **Settings → Modules**. To install your
   own unsigned test module, use a test wallet with Developer
   mode enabled and temporarily disable **Module open source policy** in
   **Settings → Application**. Re-enable the policy after testing.
3. Follow the [repository verification process](./repo-verification-process.md)
   before distribution. Put the issued [`repo_info.json`](./repo_info.json.md)
   next to `nxs_package.json` inside the archive; do not modify the verified
   files afterward. Enable the
   [module open source policy](./module-security.md#module-open-source-policy)
   to check the final archive without a development override.
4. For automatic updates, attach the archive to a GitHub release using the
   [module auto-update naming rules](./auto-update.md).

## Legacy modules

The [historical v1 global object reference](./nexus-global-variable.md) and
[v3.1 upgrade notes](./upgrade-to-v3.1.md) are preserved for migration. Modules
built against those APIs must be ported to NEXUS v2 for production.
