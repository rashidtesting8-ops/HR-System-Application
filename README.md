# EditVista HR — desktop application

The EditVista HR system as a Windows desktop app. It opens the EditVista website (`https://hrsystem.editvista.com`) in its own window, with a Start-menu entry, a desktop shortcut and a taskbar icon.

The website lives in a separate repository, [EditVista-HR-Management-System](https://github.com/rashidtesting8-ops/EditVista-HR-Management-System). This repository holds only the desktop app.

Read [Desktop readiness](DESKTOP-READINESS.md) before building or releasing this branch.

## Tech stack

| Part | What it uses |
|---|---|
| App shell | [Electron](https://www.electronjs.org/) (Chromium + Node.js), plain JavaScript, no framework |
| Installer | [electron-builder](https://www.electron.build/), Windows NSIS installer (`EditVista-HR-Setup.exe`) |
| Website shown inside | HTML, CSS and JavaScript pages hosted on Netlify (the other repository) |
| Data and rules | Supabase: PostgreSQL database functions and Edge Functions (Deno/TypeScript), used by the website |
| Tests | Node's built-in test runner (`npm test`) |
| Builds | GitHub Actions (`.github/workflows/build.yml`) |

## Does it need hosting?

**No hosting of its own.**
- **Screens and data:** the app shows the website, which stays on Netlify, and the data stays on Supabase. Both are already hosted.
- **Releases:** a new version of the website appears in the app without reinstalling.
- **The installer:** a `.exe` file published on this repository's **Releases** page, free on GitHub. Staff download it from there.
- **SmartScreen warning:** the installer isn't code-signed yet, so Windows SmartScreen shows "Windows protected your PC" (More info → Run anyway). Buying a code-signing certificate removes that warning.

## Starts with the laptop and clocks you in

- **Start with Windows:** off by default. Choose Start with Windows in the dashboard or Tools to enable or disable it for your own Windows account.
- **Opens when the laptop is opened:** it brings its window up when the laptop wakes from sleep, or is unlocked after 30 minutes or more away.
- **Stays running:** closing the window keeps it in the system tray (bottom right, next to the clock). To close it completely, right-click the tray icon → **Quit EditVista HR**.
- **Automatic clock-in:** at those moments the app asks the website to clock the person in. The website does it only when the person is signed in and has not clocked in yet today. It never clocks in twice, and never after the person clocked out themselves that day. If the person is late, the usual late-reason box appears.
- **Clock-out stays manual:** the time runs until the person clicks **Clock Out**. Closing the app or the laptop does not stop it.
- **Uninstalling** removes the start-up entry. The developer copy (`npm start`, `npm run dev`) never adds itself to start-up.

## Security

- The website runs isolated: no Node.js access, sandboxed, an origin-checked bridge for app information and the user's Windows startup preference.
- **Where links open:**
  - Only EditVista pages open inside the app.
  - Other links open in the normal browser.
  - Anything else (files, other programs) is blocked.
- **Permissions:** only copying to the clipboard, full screen and notifications are allowed. Camera, microphone, location and device access are refused.
- **What the app stores:** its window size and position, and the address of the last dashboard page (never a login, invitation or payroll set-up page, and never anything after `?`). Sign-in and data are handled by the website as in a browser.
- **Stays signed in:** the website keeps the sign-in in the app's own storage, which survives restarts. The app opens the last dashboard page, so the person is signed in straight away (and the automatic clock-in can run). Signing out forgets the page, so the next start shows the login page.
- **Downloads** (salary slips, CSV exports) are saved to your Downloads folder without overwriting existing files, with a notification that opens the folder.
- **Offline:** if the website can't be reached, the app shows an offline screen and tries again every 15 seconds.

## Run it on your computer

Needs [Node.js](https://nodejs.org) 22 or newer.

```powershell
npm install        # once: downloads Electron (about 160 MB) and the installer builder
npm start          # opens the app on the live website
npm run dev        # opens the app on your local copy of the website (http://127.0.0.1:4500), with developer tools
npm run dev -- --autostart   # the same, as if Windows had just started it (automatic clock-in)
npm test           # address and window rules; needs no download
```

### Edit the website and the app together

1. **Start the website's local copy:** in the website repository, double-click `Start EditVista (local).cmd`. It uses made-up people and real database rules, and reloads when you save.
2. **Open the app on it:** here, run `npm run dev`. The app shows your local copy.
3. **Edit website files** (pages, scripts, styles) in the website repository and save. The app window reloads by itself.
4. **Edit app files** (`src/`), then close the app and run `npm run dev` again:
   - `src/main.js` — window, menu, offline screen, tray;
   - `src/navigation.js` — which addresses open where;
   - `src/autostart.js` — start with Windows and the clock-in request;
   - `src/last-page.js` — which page opens at start (stays signed in).

## Open it without installing

After `npm run dist`, double-click `release\win-unpacked\EditVista HR.exe`.

## Build the installer

```powershell
npm run dist       # creates release\EditVista-HR-Setup-<version>.exe on this computer
```

Or let GitHub build it:
1. Raise `version` in `package.json` and commit.
2. Tag the commit `v<version>` (for example `v1.0.1`) and push the tag.
3. The **Build** workflow makes the installer on a Windows machine and publishes it as a GitHub Release.

## Desktop 1.3 migration

The combined Windows installer includes Work Tracker. Opening the packaged HR app launches the tracker and requests the normal website clock-in flow; pairing, monitoring consent, breaks and manual clock-out guards still apply. A paired tracker launches in the tray; an unpaired tracker stays visible for setup.

Start with Windows is opt-in through the dashboard shortcut or Tools menu. Preferences apply per Windows account and can be disabled later. First launch of 1.3 removes legacy automatic startup defaults; subsequent launches respect Windows Startup apps restrictions. Website and older desktop versions show the current installer link when this setting is selected. The bridge accepts only a boolean and rejects external pages and child frames.

Validation: 23 desktop tests cover origin checks, preference persistence, Windows blocking, launch arguments and packaged wiring; native installer build is verified separately. A physical installation/reboot pilot is still required. Unsigned builds require a manual upgrade and keep automatic binary updates disabled.

## Version 1.4 updates

HR and the bundled Work Tracker use version 1.4.0. App updates is available inside the dashboard and Help > Check for updates. Signed releases retain the signed updater. Current unsigned releases use an explicit manual update flow: official GitHub release metadata, exact repository/asset validation, bounded streaming download, SHA-256 verification, then user approval before restart/install. No renderer chooses an installer path or URL. Pairing and browser-profile sign-in are preserved.

Startup/desktop IPC remains restricted to top-level HR pages. Work Activity and HR now share a theme; native dashboards hide app downloads. The update installer handles an older tracker running outside its installed folder, within the current Windows session only. Native installation/reboot testing remains pending.
