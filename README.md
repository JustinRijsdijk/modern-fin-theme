<div align="center">

# Modern Fin for Jellyfin

![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)
![jsDelivr](https://img.shields.io/jsdelivr/gh/hm/JustinRijsdijk/modern-fin-theme?style=for-the-badge&label=Usage)

A modern, deep-navy theme for Jellyfin with violet accents, Space Grotesk headings,
pill-shaped tabs and soft rounded cards. It restyles both the Desktop web client and the
Jellyfin 12 Modern interface.

[**View & install →**](https://justinrijsdijk.github.io/modern-fin-theme/)

</div>

---

## Features

- **Deep navy surfaces**: a layered dark palette (`#0A0C12` → `#1F2638`) with hairline borders instead of heavy shadows.
- **Four accents**: violet (default), Jellyfin blue, coral or green, swapped with one extra line.
- **Display type**: *Space Grotesk* for titles and section headings, *Inter* for everything else.
- **Docked sidebar & toolbar header**: on desktop the menu stays open on the left (server name, then your libraries) and the header becomes a toolbar with a search pill, square icon buttons and a round avatar. Works with both the classic and the new (10.11+/12) interface.
- **Spotlight banner** (optional script): a large featured banner on the home screen with what you're watching and your newest additions. See [Setup › Spotlight](SETUP.md#spotlight-banner-optional).
- **Pill tabs**: the active tab is a filled pill.
- **Cards that respond**: posters lift on hover with an accent ring, and progress bars and played indicators use the accent.
- **Detail pages**: large tight headlines, a backdrop that fades into the page, and pill-shaped action buttons with Play in the accent.
- **Player & now playing bar**: a darker OSD gradient, accent seek bar and a frosted now-playing bar.
- **Jellyfin 12 support**: sets the `--jf-palette-*` variables and styles the MUI app bar, drawer, menus, dialogs and inputs.
- **Lite mode**: turns off blur, shadows and entrance animations for TVs and low-power clients.
- **Accessible defaults**: visible focus rings, text contrast of at least 4.5:1, and `prefers-reduced-motion` support.

## Installation

### Quick install (any OS)

Go to **Dashboard › General › Custom CSS**, paste the line below and click **Save**:

```css
@import url("https://cdn.jsdelivr.net/gh/JustinRijsdijk/modern-fin-theme@main/modern-fin.css");
```

Then set **Settings › Display › Theme** to **Dark** in each client and hard-refresh.

### Installer scripts

The installers sign in to your server, add the import lines to your Custom CSS for you (keeping anything else you have there) and can remove them again.

**Linux & macOS** (needs `curl` and `python3`):

```bash
curl -fsSLO https://raw.githubusercontent.com/JustinRijsdijk/modern-fin-theme/main/setup.sh
chmod +x setup.sh
./setup.sh
```

**Windows** (PowerShell):

```powershell
Invoke-WebRequest https://raw.githubusercontent.com/JustinRijsdijk/modern-fin-theme/main/setup.ps1 -OutFile setup.ps1
powershell -ExecutionPolicy Bypass -File .\setup.ps1
```

See the [Setup Guide](SETUP.md) for flags, API-key installs and uninstalling.

## Variants

Add these **after** the main import:

| File | What it does |
| --- | --- |
| `styles/modern-fin-blue.css` | Jellyfin blue accent (`#00A4DC`) |
| `styles/modern-fin-coral.css` | Coral accent (`#FF8A65`) |
| `styles/modern-fin-green.css` | Green accent (`#4ADE80`) |
| `styles/modern-fin-lite.css` | No blur, shadows or entrance animations |
| `styles/modern-fin-classic-nav.css` | Keep Jellyfin's own top bar instead of the docked sidebar |

```css
@import url("https://cdn.jsdelivr.net/gh/JustinRijsdijk/modern-fin-theme@main/modern-fin.css");
@import url("https://cdn.jsdelivr.net/gh/JustinRijsdijk/modern-fin-theme@main/styles/modern-fin-blue.css");
```

## Customising

Every colour, radius, font and timing is a CSS variable. Override them below the import:

```css
@import url("https://cdn.jsdelivr.net/gh/JustinRijsdijk/modern-fin-theme@main/modern-fin.css");

:root {
    --mf-accent: 255, 196, 0;          /* R, G, B */
    --mf-accent-channel: 255 196 0;    /* same, space-separated (Jellyfin 12) */
    --mf-radius: 10px;
    --mf-font-display: 'Outfit', sans-serif;
}
```

| Variable | Default | Used for |
| --- | --- | --- |
| `--mf-accent` | `181, 123, 214` | Active states, progress, primary buttons |
| `--mf-on-accent` | `#0A0C12` | Text on accent backgrounds |
| `--mf-bg` | `#0A0C12` | Page background |
| `--mf-surface` / `-2` / `-3` | `#11151F` / `#161B27` / `#1F2638` | Cards, inputs, hover states |
| `--mf-border` | `#1B2130` | Hairline borders |
| `--mf-text` / `--mf-text-muted` | `#E8EAF0` / `#9AA3B5` | Body and secondary text |
| `--mf-radius` / `-sm` / `-lg` | `16px` / `10px` / `24px` | Corner rounding |
| `--mf-font-body` / `--mf-font-display` | Inter / Space Grotesk | Typography |
| `--mf-blur` | `18px` | Frosted header and now playing bar |

## Pinning a version

`@main` always follows the latest commit. To stay on a fixed release, use a tag instead, for example `@v1.0.0`.

## Development

```bash
npm test         # theme, installer and docs checks (Node 18+)
npm run check    # tests + bash syntax check of setup.sh
```

The `docs/` folder is the GitHub Pages site. Pushing to `main` runs the tests and purges the jsDelivr cache.

## License

[MIT](LICENSE) © Justin Rijsdijk. Jellyfin is a trademark of its respective owners; this project is not affiliated with the Jellyfin project.
