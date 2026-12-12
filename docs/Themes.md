# Theme Guide

Save custom themes as JSON files and use **Import custom theme** in the wallet's
style settings. For example:

```json
{
  "background": "#ffffff",
  "foreground": "#000000"
}
```

## Quick Guide
| Descriptor                    | Code                 | Valid Input                       |
|:----------------------------- |:--------------------:|:---------------------------------:|
| Background Image              | `"wallpaper"`        | String: Local or Remote File Path |
| Background Color              | `"background"`       | String: Hex                       |
| Foreground/Text Color         | `"foreground"`       | String: Hex                       |
| Primary Color                 | `"primary"`          | String: Hex                       |
| Primary Accent Color          | `"primaryAccent"`    | String: Hex                       |
| Error Color                   | `"danger"`           | String: Hex                       |
| Error Accent Color            | `"dangerAccent"`     | String: Hex                       |
| Globe Color                   | `"globeColor"`       | String: Hex                       |
| Globe Pillar Color            | `"globePillarColor"` | String: Hex                       |
| Globe Arch Color              | `"globeArchColor"`   | String: Hex                       |

# Documentation

## Table of Contents
-   [Background Image][1]
-   [Background Color][2]
-   [Foreground Color][3]
-   [Primary Color][4]
-   [Primary Accent Color][5]
-   [Error Color][6]
-   [Error Accent Color][7]
-   [Globe Color][8]
-   [Globe Pillar Color][9]
-   [Globe Arch Color][10]

### Background Image
The background image to use as the background for the app.
#### Input
`String`\
Use the custom wallpaper picker for a local file, or set `wallpaper` to a
direct HTTP(S) URL when importing a theme. The wallet downloads a remote
wallpaper to its interface data directory. Supported extensions are `.jpg`,
`.jpeg`, `.png`, `.webp`, `.bmp`, and `.gif`. Downloads cannot redirect and
must be at most 10 MiB.

### Background Color
The background color to be used by the background panels that contain the content. The app will automatically make a modification color to be used as contrast in the header and center fill. 
#### Input
`String`\
Must be a HEX value, a `#` followed by 6 numbers or characters.

### Foreground Color
Sets the color of the text as well as footer buttons.
#### Input
`String`\
Must be a HEX value, a `#` followed by 6 numbers or characters.

### Primary Color
The color of the header titles, overview buttons, and header buttons.
#### Input
`String`\
Must be a HEX value, a `#` followed by 6 numbers or characters.

### Primary Accent Color
Color to accent the Primary color.
#### Input
`String`\
Must be a HEX value, a `#` followed by 6 numbers or characters.

### Error Color
Color for showing errors or error/danger pop ups.
#### Input
`String`\
Must be a HEX value, a `#` followed by 6 numbers or characters.

### Error Accent Color
Color that accents the Error color. 
#### Input
`String`\
Must be a HEX value, a `#` followed by 6 numbers or characters.

### Globe Color
The Color of the globe. This color will be used to fill in the ocean areas. 
#### Input
`String`\
Must be a HEX value, a `#` followed by 6 numbers or characters.

### Globe Pillar Color
The color of the pillars that represent your connections on the globe.
#### Input
`String`\
Must be a HEX value, a `#` followed by 6 numbers or characters.

### Globe Arch Color
the color of the arches that represent the connection between you and the node you are connected to. 
#### Input
`String`\
Must be a HEX value, a `#` followed by 6 numbers or characters.

## Upgrading
This theme format is up to date and there is no changes necessary 

[1]: #background-image
[2]: #background-color
[3]: #foreground-color
[4]: #primary-color
[5]: #primary-accent-color
[6]: #error-color
[7]: #error-accent-color
[8]: #globe-color
[9]: #globe-pillar-color
[10]: #globe-arch-color