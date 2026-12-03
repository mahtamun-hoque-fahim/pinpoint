# pinpoint

![Version](https://img.shields.io/github/v/release/mahtamun-hoque-fahim/pinpoint?style=flat-square&color=5fd39a)
![License](https://img.shields.io/github/license/mahtamun-hoque-fahim/pinpoint?style=flat-square)
![Stars](https://img.shields.io/github/stars/mahtamun-hoque-fahim/pinpoint?style=flat-square)

A small desktop widget that shows the one next step in a learning roadmap, so there is never a "what do I do now?" moment.

- The current step in large type, its course and phase, a phase progress bar, and the next two steps faded below.
- **Done** marks the step complete and moves to the next one. Chevrons browse earlier and later steps.
- Sits on the desktop below other windows, out of the taskbar, remembers its position and size, and starts at login.
- Follows the system light/dark theme and accent colour, or your own choice in Settings.
- Settings edits the roadmap: rename, tick off, add and delete steps and phases.
- Tray icon: click to show or hide the widget; menu for Settings, Check for updates and Quit.
- Updates itself from GitHub releases on launch, or on demand from the tray.

Runs on Windows 10/11 and Ubuntu (GNOME).

## Install

Download the latest installer from [Releases](https://github.com/mahtamun-hoque-fahim/pinpoint/releases/latest):

- Windows: `pinpoint_x.y.z_x64-setup.exe`
- Ubuntu: `pinpoint_x.y.z_amd64.deb` or the `.AppImage`

## Your data

The roadmap lives in `roadmap.json` in the app data folder:

- Windows: `%APPDATA%\com.pinpoint.app\roadmap.json`
- Linux: `~/.local/share/com.pinpoint.app/roadmap.json`

On first run it is created from the `roadmap.json` in this repo. Schema:

```json
{
  "phases": [
    { "id": "string", "title": "string", "steps": [
      { "id": "string", "title": "string", "course": "string", "status": "todo | done", "doneAt": "ISO date | null" }
    ]}
  ]
}
```

## Develop

Needs Node 22+, Rust, and the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

```sh
npm install
npm run tauri dev   # run the widget
npm test            # roadmap logic tests
```

## Release

Bump the version in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`, then push a tag:

```sh
git tag v1.0.1
git push origin v1.0.1
```

The `release` workflow builds signed Windows and Linux installers and publishes them with `latest.json`, which installed copies check on launch. It needs the repo secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.

Built with Tauri 2, React, TypeScript and Tailwind CSS. MIT licensed.
