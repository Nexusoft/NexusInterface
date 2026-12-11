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

## Node configuration and mining

The interface can launch a bundled Core node or connect to a separately
managed node. Each node uses the `nexus.conf` in its own Core data directory;
editing one node's file does not configure another node. In **Settings > Core >
Embedded Core**, check **Core Data Directory** for the wallet-managed node.
Its default configuration paths are:

- Linux: `~/.Nexus/nexus.conf`
- macOS: `~/Library/Application Support/Nexus/nexus.conf`
- Windows: `%APPDATA%\Nexus\nexus.conf`

For **Remote Core**, edit the configuration in that node's data directory
instead and configure the connection in the interface. Preserve existing
settings and credentials when editing; restrict access to the file because it
may contain secrets. Restart the affected node after changing its configuration.
The interface manages its embedded node's API credentials and connection
settings, and its launch arguments can override corresponding file settings.

To allow miners to connect to a full node, add `mining=1` to its `nexus.conf`.
The embedded node's **Enable mining** setting also passes `-mining=1` when
enabled; turning that switch off does not disable `mining=1` in the file.
Restrict mining access to trusted miners and configure the miner separately.

For the experimental Noise mining transport, a supported node and miner can
instead use:

```ini
mining=1
miningnoise=1
```

Noise requires a full, synchronized node with an unlocked mining session,
a native 64-bit Linux node built with `MINING_NOISE=1`, and a Noise-enabled
miner. The currently bundled 5.1.7-rc6 build 4 cores do not include mining
Noise support; use a compatible node build (selectable with **Core Binary
Path**) or a separately managed node. Noise replaces plaintext on both mining
listeners, so older miners cannot connect; it cannot be combined with mining
TLS. Verify the node identity and miner pin as described in the guide below.
Do not expose plaintext mining to untrusted networks.

See the LLL-TAO [node configuration reference](https://github.com/NamecoinGithub/LLL-TAO/blob/NODE5/docs/reference/nexus.conf.md)
and [encrypted mining transport guide](https://github.com/NamecoinGithub/LLL-TAO/blob/NODE5/docs/current/mining/encrypted-mining-transports.md)
for settings, setup, security requirements, and verification.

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
