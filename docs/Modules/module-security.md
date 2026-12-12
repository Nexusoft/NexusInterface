# Module Security

Since Nexus Wallet Modules can be developed by third-party developers, security is a primary concern in the design of our module system.

This article outlines the main security mechanisms we've implemented to minimize risks that third-party modules may pose to wallet users.

## WebView Security (NEXUS v2)

> Production module WebViews run with `contextIsolation: true`,
> `nodeIntegration: false`, and `sandbox: true`. The page receives only the
> documented `window.NEXUS` API via `contextBridge`. See
> [Module WebView isolation](../security/module-webview-isolation.md) and
> [NEXUS v2 migration](./nexus-v2-migration.md).

Production and development modules load their entry and assets through a
module-scoped loopback server. Only files listed in the production or
[development manifest](./nxs_package.dev.json.md#files) are served. Module
WebViews cannot use `file:` URLs or directly issue HTTP(S) or WebSocket
requests to external hosts.

The bridge exposes named capabilities rather than arbitrary IPC or Core RPC.
For example, `wallet.requestSend` opens the wallet's send review, and clipboard
and external-link requests require opt-in capabilities and user confirmation.
See the [NEXUS v2 API guide](./nexus-v2-migration.md#v2-api-surface) for supported
methods.

## SVG Icon Security

Module SVG icons are rendered in the wallet interface, outside the module
WebView. The wallet sanitizes SVG icons with
[DOMPurify](https://github.com/cure53/DOMPurify) before rendering them.

## Module Open Source Policy

To further enhance security, we have implemented an open-source policy for all modules.

This policy requires that every module has a publicly accessible source code repository in order to be installed or run on Nexus Wallet. When this policy is enabled (which is the default), Nexus Wallet performs the following checks when loading or installing a module:

- Verifies that the module includes a valid [`repo_info.json`](./repo_info.json.md) file containing repository details, module hash, and an `RSA-SHA256` signature from the Nexus team. This signature ensures that the provided repository matches the compiled module hash. The hash is computed based on the contents of all module files, including `nxs_package.json`.

- Verifies that the provided module hash matches the computed hash.

- Confirms that the repository is publicly accessible via the GitHub API.

If any of these checks fail, the module will be marked as _invalid_, preventing it from being loaded or installed.

Signed verification establishes provenance, not that a module is safe.
See the [repository verification process](./repo-verification-process.md)
before distributing a module.
