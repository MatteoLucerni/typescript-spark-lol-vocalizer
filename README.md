<p align="center">
  <img src="brand/spark-mark.svg" alt="Spark logo" width="96">
</p>

<h1 align="center">Spark</h1>

<p align="center">Voice callouts for League of Legends, so you never miss what happens off screen.</p>

Spark is an [Overwolf](https://www.overwolf.com/) app that listens to League of Legends game events and speaks short, prioritized callouts: objective spawns, jungle camp respawns, cannon waves, gold thresholds and more. It keeps you aware of the match context without taking your eyes off the lane.

## Features

- **Voice callouts** for:
  - Objectives: Dragon, Voidgrubs, Rift Herald and Baron Nashor spawns, plus 60-second warnings and kill callouts for Dragon and Baron.
  - Jungle camps: your Red and Blue Buff, and optionally the enemy buffs.
  - Scuttle Crabs: top and bottom river.
  - Cannon waves, up to a configurable minute.
  - Gold: an alert when you reach a configurable amount of gold (off by default).
- **Presets**: Lane, Jungle and Everything, plus your own saved presets.
- **Live Timers** view: during a match the Spark window switches to Dragon, Baron and cannon wave timers with a log of recent callouts. A Live and Settings switch in the header moves between the two.
- **In-game box**: a small box that shows whether callouts are muted, with a click to mute or unmute. Drag it to move it; its position is remembered.
- **On-screen notices** (optional): short text notices that mirror the callouts, shown next to the in-game box, with a configurable duration and number of visible notices, and an "objectives only" filter.
- **Auto-accept** for the League client ready check, with a configurable delay.
- **Hotkeys**, all rebindable from the app:

  | Action | Default |
  | --- | --- |
  | Show or hide the Spark window | `Ctrl+F` |
  | Mute or unmute all callouts | `Ctrl+Shift+M` |
  | Turn on-screen notices on or off | `Ctrl+Shift+N` |

- Volume control and the option to turn voice output off and keep only on-screen notices.

Callouts are currently in English.

## Requirements

- Windows 10 or later
- [Overwolf](https://www.overwolf.com/) client
- League of Legends

## Installation

Spark is not published on the Overwolf Appstore yet and there are no prebuilt releases. To try it, build it from source and load it as an unpacked app (see below). Loading unpacked apps requires an Overwolf account with developer access: see the [Overwolf developer docs](https://dev.overwolf.com/).

## Development

### Prerequisites

- Node.js 22 (CI runs on 22; `package.json` requires 20 or later)
- npm

### Setup and build

```bash
git clone https://github.com/MatteoLucerni/typescript-spark-lol-vocalizer.git
cd typescript-spark-lol-vocalizer
npm ci
npm run build
```

| Script | What it does |
| --- | --- |
| `npm run build` | Development build into `dist/` and an `.opk` package in `releases/` |
| `npm run build:prod` | Production build and `.opk` package |
| `npm run dev` | Development build in watch mode |
| `npm run typecheck` | TypeScript type check |
| `npm test` | Unit tests (Vitest) |
| `npm run check` | Type check and tests |

### Load the app in Overwolf

1. Open Overwolf, then **Settings > About > Development options**.
2. Click **Load unpacked extension** and select the `dist/` folder.
3. Launch League of Legends: Spark starts with the game. With `npm run dev` running, Overwolf reloads the app when `dist/` changes.

### Project structure

```text
public/                 Static files copied into dist/ (manifest.json, icons, images, voice mp3s)
src/
  background/           Background window: game events, match tracking, alerts
    match/              Pure logic for objectives, jungle camps, cannon waves, gold, players
    services/           Overwolf game events, League client (LCU), settings, windows, alert dispatch
  shared/               Code shared by all windows: settings, callouts, presets, messages, notices
  windows/
    common/             Shared UI: window chrome, settings form, hotkey editor, audio, styles
    desktop/            Main window: settings and, during a match, Live Timers
    desktop/live/       Live Timers view of the main window
    notices/            Click-through on-screen notices overlay
tests/                  Vitest unit tests and GEP fixtures
overwolf.webpack.js     Webpack plugin that packages dist/ as an .opk
webpack.config.js       One entry per window
```

### Testing

```bash
npm run check
```

Tests cover the parsers and trackers in `src/background/match`, settings and presets, notice queueing and placement, and timer rows. CI (`.github/workflows/ci.yml`) runs the type check, the tests and a production build on every pull request and on pushes to `development` and `main`.

## Contributing

1. Fork the repository and create a branch from `development` using Git Flow names, for example `feature/baron-timer` or `fix/scuttle-callout`.
2. Use [Conventional Commits](https://www.conventionalcommits.org/) for commit messages, for example `feat: add herald timer`.
3. Run `npm run check` before opening a pull request.
4. Open a pull request against `development` with a short summary of the change and how to test it.

## License

Spark is licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for attribution.

The license covers the source code. The Spark name, logo and icons are not covered by it: forks and derivative works must use a different name and branding.

## Legal

Spark isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

Spark is not affiliated with or endorsed by Overwolf.
