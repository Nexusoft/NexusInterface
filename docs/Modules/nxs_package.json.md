# nxs_package.json

`nxs_package.json` is a mandatory file that **all** Nexus Wallet Modules **must** have, and must be located in the top-level directory of the module.

`nxs_package.json` contains metadata about the module, and helps Nexus Wallet identify if a directory is a module or not.

As the name suggests, the `nxs_package.json` concept and schema are inspired by [`npm`'s `package.json`](https://docs.npmjs.com/cli/v10/configuring-npm/package-json) file.

## Schema

### `name`

- **Mandatory**
- Type: `string`
- Constraints: use lowercase letters, digits, underscores (`_`), and dashes (`-`); at least one lowercase letter is required.

This will be used as the **unique identifier** of your module. If more than one modules with the same `name` are installed in a wallet, only one of them will work. Currently there hasn't been a central "module store" that hosts all the Nexus Wallet Modules available, so naming collision must be taken care by the module developers yourself. When you need to name your module, please do some basic searching to see if there is already an existing module with the same name on the public.

### `displayName`

- **Mandatory**
- Type: `string`
- Constraints: no newline characters

A human-friendly name to be displayed on the GUI and most other places where your module name is needed.

Should not be too different from the `name` field.

### `version`

- **Mandatory**
- Type: `string`
- Constraints: must be a valid [semver](https://semver.org/) version

The version of your module.

### `targetWalletVersion`

- Required unless a nonempty `specVersion` is supplied (recommended)
- Type: `string`
- Constraints: must be a valid [semver](https://semver.org/) version

The Nexus Wallet version that your module was built and tested on.

If omitted (with a nonempty `specVersion`) or below the wallet's supported
baseline, the wallet marks the module as potentially incompatible. Omitting
both fields, or supplying an empty `specVersion` without `targetWalletVersion`,
causes manifest validation to fail.

### `specVersion`

- Required if `targetWalletVersion` is omitted; otherwise optional
- Type: `string`
- Constraints: must be nonempty when used instead of `targetWalletVersion`

This legacy field satisfies the manifest's version-field requirement, but does
not prevent the missing-`targetWalletVersion` incompatibility warning.

### `type`

- **Mandatory**
- Type: `string`
- Constraints: for now the only possible value is `app`

The type of your module. This decides how your module will be used in the wallet. See [Module types](./module-types.md) for more details.

### `options`

- Optional
- Type: `object`
- Constraints:

  - Available options:

  <!-- prettier-ignore -->
  ```js
  {
    // Whether the module's webview is wrapped inside a panel
    // Only available with `app` type modules
    wrapInPanel: boolean
  }
  ```

### `files`

- **Mandatory**
- Type: `string[]`
- Constraints:
  - Each item must be a valid [internal file paths](#internal-file-paths)
  - Reserved paths: `nxs_package.json`, `nxs_package.dev.json`, `repo_info.json`, `storage.json` (must be different from these)
  - All listed files must exist

This is where you should list ALL the files needed to run your module (without wildcards). Only those files that's in this list will be copied over when users install your module, so if you miss any file, your module might not work. Also, you don't have to include the uncompiled source code files which is not used in the production environment here.

### `description`

- Optional
- Type: `string`
- Constraints: none

A brief description about your module.

### `entry`

- Optional
- Type: `string`
- Constraints: [internal file paths](#internal-file-paths)

Path to the module's HTML entry file. Defaults to `index.html`. The entry must
be listed in `files`. See [HTML entry file](./module-types.md#html-entry-file).

### `icon`

- Optional
- Type: `string`
- Constraints: [internal file paths](#internal-file-paths)

Path to the icon of you module. See [Module icon](./module-icon.md) for more details.

### `author`

- Optional
- Type: `object`
- Constraints:
  - Object schema:
  ```js
  {
    name?: string,
    email?: string
  }
  ```

Information about the module's author.

## Commonly used constraints

### Internal file paths

- Must be relative paths, absolute paths are not allowed.
- Wildcards are not allowed.
- Parent directory notations (`../`) are not allowed.

### `capabilities`

- Optional
- Type: `string[]`
- Default: NEXUS v2 baseline capabilities (`wallet.context`, `ui.notify`,
  `ui.confirm`, `storage`, `state`, `wallet.requestSend`)

Declares which isolated NEXUS v2 capabilities this module may use. Unknown values
are rejected. `ui.openExternal` and `ui.copyText` are opt-in, user-confirmed,
and rate-limited. `legacy.api` is not allowed for production modules.

See [NEXUS v2 migration](./nexus-v2-migration.md) and
[Module WebView isolation](../security/module-webview-isolation.md).
