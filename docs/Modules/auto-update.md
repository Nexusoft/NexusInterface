# Module Auto-update

In order for Nexus Wallet's "Check for updates" feature to work on your module, make sure to follow the instructions below:

1. Follow [semver](https://semver.org/) for module versioning. Module version is specified in [nxs_package.json](./nxs_package.json.md) and should also be used in release tag name (see more details below).

2. Publish a GitHub release in the repository named in the verified [`repo_info.json`](./repo_info.json.md). The wallet checks GitHub's latest release for installed production modules, not tags alone.

3. Put your module version into your release tag name. An optional 'v' prefix is acceptable. For example, if your module version is 1.1.0, you can set either '1.1.0' or 'v1.1.0' as your release tag name.

4. Attach a verified `.zip` module archive to the release. Its file name must
   begin with the `name` from `nxs_package.json`, not `displayName`, and end in
   `.zip`. For example, `market_data_module_v1.4.0.zip` is a valid name for
   `market_data_module`.
