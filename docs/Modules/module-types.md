# Module types

The only supported `type` in [`nxs_package.json`](./nxs_package.json.md) is
`app`. An app module appears in the wallet's navigation bar and opens in
the main content area.

## WebView

An app module runs in an isolated Electron WebView and communicates with the
wallet through the [NEXUS v2 API](./nexus-v2-migration.md#v2-api-surface).
Bundle your own UI libraries and assets. See
[WebView security](./module-security.md#webview-security-nexus-v2) for details.

## HTML entry file

The wallet loads `index.html` from the module root by default. To use a
different HTML file, specify a module-relative path in
[`entry`](./nxs_package.json.md#entry). List the entry, scripts, styles, and
other required assets in [`files`](./nxs_package.json.md#files).

## `wrapInPanel` option

By default, the WebView takes up the area between the header and the
navigation bar. For a custom layout, render your own panel in the module.

![Default WebView layout](./img/webview.JPG)

To use the wallet's built-in panel around the WebView, set
`options.wrapInPanel` to `true` in the manifest:

```json
{
  "options": {
    "wrapInPanel": true
  }
}
```

The panel displays the module's icon and `displayName`.

![WebView layout with wrapInPanel enabled](./img/webview-wrapInPanel.JPG)
