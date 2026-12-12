# Analytics Policy Statement

Nexus Wallet enables Aptabase usage analytics by default. Nexus uses this
information to develop and maintain the wallet, not to sell data or ads.
Aptabase replaced Google Analytics in December 2023.

## What the wallet sends

The wallet reports app startup, selected actions such as signing in, sending,
or installing a module, and some errors. Some events have additional fields,
such as token type, module name, or an error type and message. Screen-view
tracking is disabled. See the [usage tracking code](../src/shared/lib/usageTracking.ts)
for the collected app events and fields.

## Turn off usage analytics

In the wallet, go to **Settings → Application** and turn off
**Send anonymous usage data**. This option controls usage analytics, not
network requests required for other features.

## Opt out before the first launch

With the wallet closed, add `"sendUsageData": false` to the existing
`settings.json` in the wallet's interface data directory without replacing its
other settings. If the file does not exist, create it with these values to
preserve the wallet's normal first-launch Lite mode defaults:

```json
{ "sendUsageData": false, "liteMode": true, "liteModeNoticeDisabled": true }
```

Default interface data directories:

| Operating system | Directory |
|---|---|
| Windows | `%APPDATA%\Nexus Wallet` |
| macOS | `~/Library/Application Support/Nexus Wallet` |
| Linux | `$XDG_CONFIG_HOME/Nexus Wallet`, or `~/.config/Nexus Wallet` if unset |

If the directory does not exist, create it before saving the file. The
wallet's **Help → Open Interface Data Folder** command opens this directory
after launch.
