<p align="center">
  <img src="brand/spark-mark.svg" alt="Spark logo" width="96">
</p>

<h1 align="center">Spark</h1>

<p align="center">Voice callouts for League of Legends, so you never miss what happens off screen.</p>

Spark is a desktop app built on [ow-electron](https://overwolf.github.io/docs/start/ow-electron) that listens to League of Legends game events and speaks short, prioritized callouts: objective spawns, jungle camp respawns, cannon waves, gold thresholds and more. It keeps you aware of the match context without taking your eyes off the lane.

## Features

- **Voice callouts** for:
  - Objectives: Dragon, Voidgrubs, Rift Herald and Baron Nashor spawns, plus 60-second warnings and kill callouts for Dragon and Baron.
  - Jungle camps: your Red and Blue Buff, and optionally the enemy buffs.
  - Scuttle Crabs: top and bottom river.
  - Callouts that arrive together are combined: both Scuttles or both buffs in one phrase, and three or more camps in one summary.
  - Cannon waves, up to a configurable minute.
  - Gold: an alert when you reach a configurable amount of gold.
  - Key deaths: the enemy jungler, your lane opponent and your own jungler, with the respawn time on screen, plus a warning before the enemy jungler respawns.
  - Turrets and inhibitors: destroyed turrets and inhibitors in your lane or in every lane, ours and the enemy's, and inhibitors about to respawn.
  - Laning: a one-time gank window warning, CS checks against your target at configurable minutes, and your own ultimate ready after a long cooldown.
- **Hold during fights**: while you trade or teamfight, minor callouts wait until the fight is over. Objective callouts always play right away.
- **Quiet late game**: from a configurable minute or level, only objectives, key deaths, turrets and inhibitors keep playing.
- **Acknowledge mode**: camp and objective notices stay on screen with a repeating voice reminder until you dismiss them or the camp is taken. The Baron Nashor reminder is off by default.
- **What's new** page: the changelog of every version, with a dot in the sidebar after an update.
- **Support Spark** page: in the sidebar under Help and support, with links to donate on [Ko-fi](https://ko-fi.com/slivehcs) and to contribute to Spark on GitHub.
- **Presets**: Lane, Jungle and Everything, plus your own saved presets. During a match you can switch preset from the Callouts card in Live Timers, and it applies right away.
- **Live Timers** view: during a match the Spark window switches to Dragon, Baron and cannon wave timers with a log of recent callouts. A button in the header moves between Live Timers and Settings. While League loads match data the timers show a syncing state. If you open Spark after the match has started, it picks up the match in progress: Dragon, Elder and Baron timers, camps already taken and the enemy jungler respawn are rebuilt from the game data, nothing that happened before it opened is called out, and objectives already on the map show as up. The view also shows the role Spark detected, with the official role icons: pick another role if you are playing a different lane, and lane callouts (lane opponent deaths, your lane's turrets, the gank window) follow your choice until the match ends.
- **In-game box**: a small box that shows whether callouts are muted, with a click to mute or unmute. Drag it to move it; its position is remembered and kept on screen when the resolution changes. Its size follows the game resolution and Windows display scaling.
- **On-screen notices** (optional): short text notices that mirror the callouts, shown next to the in-game box, with a configurable duration and number of visible notices, and an "objectives only" filter.
- **Auto-accept** for the League client ready check, with a configurable delay (off by default).
- **Champ select**: a callout when your ban or pick turn starts, and an optional hover of your first available favorite (off by default). You set up to five favorite picks and five favorite bans in order, and you can reorder them by dragging a champion or with its up and down arrows. Spark never locks in for you.
- **Hotkeys** (off by default: turn them on in the Hotkeys page), all rebindable from the app, also while the game has focus, with a button to restore the default combinations:

  | Action | Default |
  | --- | --- |
  | Show or hide the Spark window | `Ctrl+F` |
  | Mute or unmute all callouts | `Ctrl+Shift+M` |
  | Turn on-screen notices on or off | `Ctrl+Shift+N` |
  | Acknowledge the oldest reminder | `Ctrl+Shift+A` |

- Volume control and the option to turn voice output off and keep only on-screen notices.

Voice callouts are available in English, Italian, Spanish, French, German and Brazilian Portuguese.

## Requirements

- Windows 10 or later
- League of Legends

## Installation

There are no prebuilt releases yet. To try Spark, run it from source (see below). The Overwolf client is not needed.

## Development

### Prerequisites

- Windows 10 or later (the ow-electron game packages run only on Windows)
- Node.js 22 (CI runs on 22; `package.json` requires 20 or later)
- npm
- Overwolf developer credentials: an email and an API key from the [Overwolf Developer Console](https://console.overwolf.com/) (**Profile > API Keys**). ow-electron needs them to download the game event and overlay packages in development. If your account has no access to the console, ask Overwolf at developers@overwolf.com.

### Setup and build

```bash
git clone https://github.com/MatteoLucerni/typescript-spark-lol-vocalizer.git
cd typescript-spark-lol-vocalizer
npm ci
cp .env.example .env
```

Fill in `.env` with your developer credentials. The file is ignored by git:

```bash
OW_CLI_EMAIL=you@example.com
OW_CLI_API_KEY=your-api-key
```

Then start Spark:

```bash
npm start
```

`npm start` builds the app and launches it with ow-electron. Spark opens its main window and a tray icon, and switches to Live Timers when a match starts.

| Script | What it does |
| --- | --- |
| `npm start` | Development build, then launch Spark with ow-electron using the credentials in `.env` |
| `npm run build` | Development build into `dist/` |
| `npm run build:prod` | Production build into `dist/` |
| `npm run dev` | Development build in watch mode |
| `npm run dist` | Production build and Windows installer in `releases/` |
| `npm run typecheck` | TypeScript type check |
| `npm test` | Unit and integration tests (Vitest) |
| `npm run test:watch` | Tests in watch mode |
| `npm run test:coverage` | Tests with a coverage report in `coverage/`, failing under the minimum coverage |
| `npm run test:e2e` | Production build, then the UI tests in Chromium (Playwright) |
| `npm run test:e2e:update` | Same as `test:e2e`, rewriting the approved screenshots |
| `npm run check` | Type check and tests |
| `npm run site:build` | Build the website into `website/dist/` and check its links, titles and audio samples |
| `npm run site:images` | Regenerate the website images |

### Project structure

```text
public/                 Static files copied into dist/ (icons, voice mp3s)
src/
  background/           Background window: game events, match tracking, alerts
    match/              Pure logic for objectives, jungle camps, cannon waves, gold, players
    services/           Game events, League client (LCU), settings, windows, alert dispatch
  main/                 ow-electron main process: windows, tray, overlay, game events, LCU, hotkeys, settings file, IPC checks
  preload/              Bridge exposed to the windows as window.spark
  shared/               Code shared by all windows: settings, callouts, presets, messages, notices
  windows/
    common/             Shared UI: window chrome, settings form, hotkey editor, audio, styles, bundled fonts
    desktop/            Main window: settings and, during a match, Live Timers
    desktop/live/       Live Timers view of the main window
    notices/            Click-through on-screen notices overlay
tests/                  Vitest unit tests and GEP fixtures
.env.example            Template for the Overwolf developer credentials
webpack.config.js       Builds the windows, the main process and the preload script
```

### Testing

```bash
npm run check
```

The tests run in layers:

- **Unit tests** (`tests/*.test.ts`) cover the parsers and trackers in `src/background/match`, settings and presets, notice queueing and placement, timer rows, hotkeys and the main process helpers.
- **Integration tests** (`tests/integration/`) start the real background app on a fake `window.spark` bridge (`tests/support/fakeBridge.ts`) and feed it game events: callouts and notices on time, a match joined after it started, fights holding minor callouts, mute, settings, acknowledge reminders and the end of a match.
- **Consistency checks** fail when the interface uses a text key that does not exist, a translation is missing or left in English, the README or the website drift from the app (hotkeys, voice languages, scripts, cannon wave times, homepage audio samples and phrases), or a website language misses a text.
- **UI tests** (`tests/e2e/`, Playwright) load the built background, settings and overlay windows in Chromium, wired together by a fake bridge (`tests/e2e/support/fakeBridge.ts`) that plays the role of the ow-electron main process. They cover every settings page, saving and presets, language switching, hotkeys, Live Timers syncing, callout log, role picker, mute, the overlay notices and reminders, and joining a match already under way. They also check WCAG 2.2 AA with axe on every page, Live Timers and the overlay, that no page scrolls sideways at 720, 1100 and 1280 px in all 7 languages, and compare screenshots of key screens with the approved ones in `tests/e2e/__screenshots__/`. The approved screenshots are taken on Linux, so on Windows and macOS the screenshot comparison is skipped and the rest runs. When a UI change is intended, run the CI workflow by hand with **update screenshots** on, and commit the screenshots it attaches to the run.
- **Coverage**: `npm run test:coverage` fails when coverage drops under the minimum set in `vitest.config.mjs`, for the whole app and, more strictly, for `src/background` and `src/shared`.

CI (`.github/workflows/ci.yml`) runs on every pull request and on pushes to `development` and `main`: type check, tests with coverage, production build, UI tests and website build with its link check, plus a reminder on pull requests that change user-facing files without touching the changelog or the docs.

What CI cannot cover, because it needs Windows, ow-electron with its Overwolf packages, and a running League of Legends: the main process (windows, tray, overlay injection, global hotkeys, game event and League client connections), real game event timing, audio output and Windows display scaling. Those need a manual check in a real match before a release.

## Contributing

1. Fork the repository and create a branch from `development` using Git Flow names, for example `feature/baron-timer` or `fix/scuttle-callout`.
2. Use [Conventional Commits](https://www.conventionalcommits.org/) for commit messages, for example `feat: add herald timer`.
3. Run `npm run check` before opening a pull request.
4. Open a pull request against `development` with a short summary of the change and how to test it.

## License

Spark is licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for attribution.

The license covers the source code. The Spark name, logo and icons are not covered by it: forks and derivative works must use a different name and branding.

## Legal

Spark was created under Riot Games' "Legal Jibber Jabber" policy using assets owned by Riot Games. Spark isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

Spark is not affiliated with or endorsed by Overwolf.
