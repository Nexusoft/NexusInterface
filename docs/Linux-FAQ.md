# Linux FAQ

The x64 [release packaging workflow](../.github/workflows/release-packages.yml)
builds `.deb`, AppImage, and snap packages on `ubuntu-latest`. This is the build
runner, not a list of supported Linux distributions.

## Build only the Debian package

From a NexusInterface checkout with the [build prerequisites](Build_Guide.md#requirements):

```bash
npm ci
npm run build
npx electron-builder --linux deb --x64 --publish never
```

The `.deb` is written to `release/`. To build all configured Linux formats,
use `npm run package-linux -- --x64 --publish never` after `npm ci`.
