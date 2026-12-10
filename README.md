# Nexus Wallet Interface

[![Crowdin](https://badges.crowdin.net/nexus-interface/localized.svg)](https://crowdin.com/project/nexus-interface)

This is an Electron and React based interface to Nexus. It is an example of what can comprise the 6th and 7th layers of the Nexus software stack, which are the Logical and Interface layers respectively.

If you would like to learn more about Nexus we encourage you to visit the [Nexus Website.](https://nexus.io/)

## Downloads and documentation

- [Releases for this fork](https://github.com/NamecoinGithub/NexusInterface/releases) and [changelog](CHANGELOG.md)
- [Documentation index](docs/README.md), including [module development](docs/Modules/README.md), [translations](docs/Translation.md), and [architecture diagrams](docs/Diagrams/README.md)

## Build and Dev-server Instructions

To get started, install Node.js 22.12.0 or newer and npm 10.9.0 or newer.
This checkout uses Electron 43. From the repository directory, run:

```bash
npm ci
npm run dev
```

For production bundles, local installers, and release artifacts, see the
[build guide](docs/Build_Guide.md).

## Connection diagnostics

The overview's Connections tooltip reports Core API reachability, peer connectivity,
and synchronization separately. Core information becomes unknown after 30 seconds
without a successful refresh, or when a request fails or polling is paused. The
globe refreshes peer identities independently of the connection count; if the
peer list or location lookup fails, it removes peer locations and shows an error.

The wallet does not automatically restart Core or reset its peer records. The
former "Clear peer connections" action has been removed because it did not clear
them. Peer discovery and recovery are Core responsibilities.

## License

Nexus is released under the terms of the MIT license. See [COPYING](COPYING.MD) for more
information or see https://opensource.org/licenses/MIT.

## Contributing

See the [contribution guide](CONTRIBUTING.md) for setup, validation, and reporting bugs.
