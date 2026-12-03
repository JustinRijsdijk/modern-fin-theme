# Setup Guide

There are three ways to install Modern Fin. They all end up with the same `@import` line(s) in your server's Custom CSS.

## 1. Manual (any OS, any server)

1. Sign in to Jellyfin as an administrator.
2. Open **Dashboard › General**, then scroll to **Custom CSS code**.
3. Paste the following at the **top** of the box (CSS `@import` rules must come before any other rules):

   ```css
   @import url("https://cdn.jsdelivr.net/gh/JustinRijsdijk/modern-fin-theme@main/modern-fin.css");
   ```

4. Optionally add a variant line underneath (see the README).
5. Click **Save**.
6. In every client, set **Settings › Display › Theme** to **Dark**.
7. Hard-refresh the web client (`Ctrl + Shift + R`, or `Cmd + Shift + R` on macOS).

## 2. Linux & macOS installer

```bash
curl -fsSLO https://raw.githubusercontent.com/JustinRijsdijk/modern-fin-theme/main/setup.sh
chmod +x setup.sh
./setup.sh
```

The script asks for:

1. **Install or uninstall**
2. **Server URL**: defaults to `http://localhost:8096`. Any reachable address works, including a reverse-proxied HTTPS domain.
3. **Admin username and password**: you get three tries. The password is read silently and is never written to disk.
4. **Accent colour** and **Lite mode**

### Flags

Every question can be answered with a flag instead, which is handy for scripts and Ansible:

| Flag | Meaning |
| --- | --- |
| `--server URL` | Jellyfin server address |
| `--user NAME` | Admin username (password is still prompted) |
| `--api-key KEY` | Use an API key (**Dashboard › API Keys**) instead of a username and password |
| `--accent violet\|blue\|coral\|green` | Accent colour |
| `--lite` / `--no-lite` | Turn Lite mode on or off |
| `--install` / `--uninstall` | Skip the first question |

Example, fully non-interactive:

```bash
./setup.sh --install --server https://media.example.com --api-key "$JELLYFIN_API_KEY" --accent blue --no-lite
```

Set `MODERN_FIN_REF=v1.0.0` to pin the import to a tag instead of `main`.

## 3. Windows installer

```powershell
Invoke-WebRequest https://raw.githubusercontent.com/JustinRijsdijk/modern-fin-theme/main/setup.ps1 -OutFile setup.ps1
powershell -ExecutionPolicy Bypass -File .\setup.ps1
```

It takes the same options as PowerShell parameters: `-Server`, `-User`, `-ApiKey`, `-Accent`, `-Lite`, `-Uninstall`.

## How the installers edit your Custom CSS

They wrap their lines in markers:

```css
/* modern-fin:start */
@import url("https://cdn.jsdelivr.net/gh/JustinRijsdijk/modern-fin-theme@main/modern-fin.css");
/* modern-fin:end */
```

Re-running the installer replaces that block; uninstalling removes it. Everything outside the markers is left as it was.

## Spotlight banner (optional)

The large featured banner at the top of the home screen comes from a small script, because Custom CSS can't add new content to Jellyfin. It shows what you're watching first, then your newest movies and shows. Each slide has backdrop art, details, and **Play/Resume** and **More info** buttons.

1. Install the **JavaScript Injector** plugin:
   - **Dashboard › Plugins › Repositories › +**
   - Name: `JavaScript Injector`
   - URL for Jellyfin 10.11: `https://raw.githubusercontent.com/n00bcodr/jellyfin-plugins/main/10.11/manifest.json`
     (for 10.10 use `…/main/10.10/manifest.json`)
   - Install **JavaScript Injector** from the **Catalog**, then restart Jellyfin.
2. Open **Dashboard › Plugins › JavaScript Injector**, add a script named `Modern Fin Spotlight`, paste this, enable it and save:

   ```js
   (function () {
       var s = document.createElement('script');
       s.src = 'https://cdn.jsdelivr.net/gh/JustinRijsdijk/modern-fin-theme@main/scripts/spotlight.js';
       s.defer = true;
       document.head.appendChild(s);
   })();
   ```

3. Hard-refresh the web client.

Optional settings go **above** the loader in the same script:

```js
window.ModernFinSpotlightConfig = {
    maxItems: 5,          // number of slides
    rotateSeconds: 9,     // 0 = no auto-rotation
    includeResume: true,  // Continue Watching first
    includeLatest: true   // then newest movies and shows
};
```

The banner only appears in clients that load the web interface: browsers, the desktop apps, and Android in web mode.

## Docker, Kubernetes and reverse proxies

Nothing special is needed: the theme lives in the server's branding settings, not on disk. Point `--server` at whatever URL you normally use. If your reverse proxy sets a strict `Content-Security-Policy`, allow `cdn.jsdelivr.net`, `fonts.googleapis.com` and `fonts.gstatic.com` in `style-src` / `font-src`.

## Uninstalling

- **Installer:** run it again and choose **Uninstall** (or pass `--uninstall`).
- **Manual:** delete the Modern Fin `@import` lines from **Dashboard › General › Custom CSS** and save.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Nothing changed | Hard-refresh, and check the client theme is set to **Dark**. |
| Old styles after an update | jsDelivr caches `@main` for up to 12 hours; pin a tag or wait. |
| Fonts look like the system font | Your network or CSP blocks Google Fonts; see the reverse proxy note above. |
| "That account isn't an administrator" | Sign in with an admin account or use an API key. |
| Some apps look unchanged | Native apps (Android TV, Swiftfin, Roku) don't load Custom CSS. Only the web client and clients that embed it do. |
