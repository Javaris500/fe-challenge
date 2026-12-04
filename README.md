<div align="center">

# Agent Forge

**A three-reel slot machine built on Electron, React, TypeScript and SQLite.**

Spin for coins with Agents, Tokens and Prompts. Every spin is saved to a local database,
and the leaderboard remembers your best game.

![Electron](https://img.shields.io/badge/Electron-34-47848F?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-better--sqlite3-003B57?logo=sqlite&logoColor=white)
![Tests](https://img.shields.io/badge/tests-23%20passing-2EA44F)

<img src=".github/readme/game.png" alt="The game screen after a 3 Agents win: three green reels, a +50 coins banner, the spin log and stats" width="900" />

</div>

---

## Contents

1. [Quick start](#quick-start)
2. [How to play](#how-to-play)
3. [Features](#features)
4. [Screenshots](#screenshots)
5. [Architecture](#architecture)
6. [Game logic](#game-logic)
7. [Data and persistence](#data-and-persistence)
8. [Design decisions and trade-offs](#design-decisions-and-trade-offs)
9. [Testing](#testing)
10. [Fixes to the starter](#fixes-to-the-starter)
11. [Known issues and limitations](#known-issues-and-limitations)
12. [Reading the commit history](#reading-the-commit-history)

---

## Quick start

### Prerequisites

| Tool              | Version        | Notes                                                                                                                                                                                              |
| ----------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js           | 20 or newer    | Developed on Node 24                                                                                                                                                                               |
| Yarn              | 1.x            | The lockfile is Yarn's                                                                                                                                                                             |
| C/C++ build tools | Only if needed | `better-sqlite3` is a native module. If no prebuilt binary matches your platform, it compiles: `build-essential` on Linux, Xcode Command Line Tools on macOS, Visual Studio Build Tools on Windows |

### Install and run

```bash
yarn install   # also rebuilds better-sqlite3 for Electron (postinstall)
yarn dev       # opens the game window with hot reload
```

The database is created on first launch in Electron's user-data folder:

| Platform | Location                                                       |
| -------- | -------------------------------------------------------------- |
| Windows  | `%APPDATA%\webai-challenge\slotmachine.db`                     |
| macOS    | `~/Library/Application Support/webai-challenge/slotmachine.db` |
| Linux    | `~/.config/webai-challenge/slotmachine.db`                     |

A copy with real game data is included at [`database/slotmachine.db`](database/slotmachine.db).

### Scripts

| Command          | What it does                                                              |
| ---------------- | ------------------------------------------------------------------------- |
| `yarn dev`       | Run the app in development, with hot reload                               |
| `yarn build`     | Typecheck, then build the main, preload and renderer bundles into `out/`  |
| `yarn start`     | Run the built app from `out/`                                             |
| `yarn test`      | Run every test: renderer on Node, main process on Electron's Node         |
| `yarn typecheck` | TypeScript strict check for the main and renderer projects                |
| `yarn lint`      | ESLint                                                                    |
| `yarn simulate`  | Play 20,000 seeded games and print the paytable's odds (`--lines 3` or 5) |
| `yarn db:export` | Copy the live database into `database/slotmachine.db`                     |

---

## How to play

1. **Enter a name**, or pick a saved player. Your scores are saved under that name.
2. **Press Spin.** Each spin costs **10 coins**, and you start with **100**. Play 1 line by default, or pick 3 or 5 lines from the **lines** button at 10 coins a line.
3. **Match symbols** to win coins. Order doesn't matter.
4. When you can't afford a spin, it's **Game Over**. Press **Restart Game** to start again with 100 coins.

### Paytable

The three symbols carry the brief's colours, plus an icon and a label so colour is never the only signal.

| Symbol     | Colour | Icon          |
| ---------- | ------ | ------------- |
| **Agent**  | Green  | Robot         |
| **Token**  | Blue   | Gem           |
| **Prompt** | Pink   | Speech bubble |

| Combination                          | Brief's equivalent      |   Pays | Net |  Chance |
| ------------------------------------ | ----------------------- | -----: | --: | ------: |
| 3 Agents                             | 3 Greens                | **50** | +40 | 1 in 33 |
| 3 Tokens                             | 3 Blues                 | **30** | +20 | 1 in 24 |
| 3 Prompts                            |                         | **30** | +20 | 1 in 24 |
| 2 Agents + 1 Token                   | 2 Greens + 1 Blue       | **20** | +10 | 1 in 10 |
| 2 Agents + 1 Prompt                  |                         | **15** |  +5 | 1 in 10 |
| Anything else, including one of each | 1 Green, 1 Blue, 1 Pink |  **0** | −10 | 7 in 10 |

Every rule from the brief is implemented exactly. The two blank rows in the middle column are rules this game adds. Every match pays more than the 10-coin cost, so every match is a real win. The paytable in the app shows the same chances, worked out by the engine.

### Lines

At 1 line the game is exactly the brief's: only the middle row pays. 3 lines add the top and bottom rows, and 5 add both diagonals. Each line costs the brief's 10 coins and is scored against the same paytable on its own, so every line count returns the same 74.4%. More lines pay more often and swing harder; the swing is the standard deviation of a spin's result (volatility):

| Lines | Cost | Returns | Pays something | Comes out ahead | Swing per spin | Median game |
| ----: | ---: | ------: | -------------: | --------------: | -------------: | ----------: |
|     1 |   10 |   74.4% |          31.1% |           31.1% |          ±12.5 |    29 spins |
|     3 |   30 |   74.4% |          67.3% |           25.2% |          ±21.6 |    12 spins |
|     5 |   50 |   74.4% |          81.4% |           25.0% |          ±30.4 |     8 spins |

With more lines a spin often pays something and still loses. The game says so: amber is kept for spins that came out ahead, a line that paid on a losing spin is outlined in white, and the banner reads "2 Agents + 1 Prompt paid 15. −15 coins overall." When coins run short the game steps down to the most lines you can afford, and Game Over still means fewer than 10 coins.

---

## Features

### Core requirements

| Requirement                         | How it's met                                                                                     | Where                                                                                                                                                            |
| ----------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3 reels, a random symbol each       | Independent weighted pick per reel, from `crypto.getRandomValues`                                | [`engine/reels.ts`](src/renderer/src/features/slot-machine/engine/reels.ts), [`engine/rng.ts`](src/renderer/src/features/slot-machine/engine/rng.ts)             |
| Start with 100 coins, 10 per spin   | Fixed rules shared by main and renderer                                                          | [`shared/game.ts`](src/shared/game.ts)                                                                                                                           |
| Can't spin under 10 coins           | `canSpin` gates the reducer and disables the button                                              | [`engine/reducer.ts`](src/renderer/src/features/slot-machine/engine/reducer.ts)                                                                                  |
| Winning combinations                | Data-driven paytable, evaluated by symbol counts                                                 | [`engine/paytable.ts`](src/renderer/src/features/slot-machine/engine/paytable.ts), [`engine/payout.ts`](src/renderer/src/features/slot-machine/engine/payout.ts) |
| Feedback after every spin           | Banner with the result, coins won or lost, and the net                                           | [`ResultBanner`](src/renderer/src/features/slot-machine/components/ResultBanner/ResultBanner.tsx)                                                                |
| Game Over with restart              | Summary panel with a **Restart Game** button                                                     | [`GameOverPanel`](src/renderer/src/features/slot-machine/components/GameOverPanel/GameOverPanel.tsx)                                                             |
| Coin balance always visible         | Counter that counts up and down to the new value                                                 | [`CoinCounter`](src/renderer/src/features/slot-machine/components/CoinCounter/CoinCounter.tsx)                                                                   |
| Spin button disabled under 10 coins | Disabled in the Game Over state and while reels move                                             | [`SpinButton`](src/renderer/src/features/slot-machine/components/SpinButton/SpinButton.tsx)                                                                      |
| Responsive                          | Two-column desktop layout; below 720px, a phone layout with the Spin button pinned to the bottom | [`GameView`](src/renderer/src/app/GameView/GameView.tsx)                                                                                                         |
| CSS styling                         | CSS Modules on top of a design-token file                                                        | [`tokens.css`](src/renderer/src/shared/styles/tokens.css)                                                                                                        |
| State management                    | A pure reducer for the game, plus hooks for side effects                                         | [`useSlotGame`](src/renderer/src/features/slot-machine/hooks/useSlotGame.ts)                                                                                     |
| Reusable components                 | `SlotReel`, `SpinButton`, `CoinCounter` and more, grouped by feature                             | [`features/`](src/renderer/src/features)                                                                                                                         |
| Deduct before, pay after            | The cost is taken when the spin starts; the payout lands when the last reel stops                | [`engine/reducer.ts`](src/renderer/src/features/slot-machine/engine/reducer.ts)                                                                                  |
| Restart Game button                 | On the Game Over panel, and in the footer at any time (press it twice to confirm)                | [`AppShell`](src/renderer/src/app/AppShell/AppShell.tsx)                                                                                                         |

### Bonus features

| Feature        | Details                                                                                                                                                                                                                                                                                            |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Auto-spin**  | Choose 5, 10 or 25 spins and an optional stop-loss before it starts. It stops when any line pays 30 or more, on Game Over, when you can't afford the next spin, or when your coins can only pay for fewer lines, and you can stop it at any time. It finishes the spin in progress before stopping |
| **Animations** | Reels stop left to right, winning tiles light up, and the matching paytable row highlights. 3 Agents is a **jackpot**: each reel pops and bursts with light in turn. All motion turns off under the OS **reduced motion** setting                                                                  |
| **More lines** | Play 1, 3 or 5 lines across three rows: the middle row, then the top and bottom rows, then both diagonals. Each line costs 10 coins and pays on its own. See [Lines](#lines)                                                                                                                       |
| **Sound**      | Tones generated with the Web Audio API, so there are no audio files. A click per reel, a chime on wins and a longer fanfare for the jackpot. Losses are silent. Toggle it in the top bar                                                                                                           |

### Beyond the brief

- **Players and a leaderboard**: a player gate, the top 10 by best balance, and all-time stats for each player.
- **Spin log**: every spin in the session, newest first, with its symbols and net result.
- **Balance chart**: Game Over charts the balance across the game, with the best point marked. Hover to see any spin.
- **Odds in the paytable**: each combination shows how often it hits, from the engine's exact odds.
- **Crash recovery**: if the app closes mid-game without quitting cleanly, you're offered your unfinished game on the next launch. It's rebuilt from the saved spins.
- **Saves that never block play**: spins are saved in the background, in order, with retries. If saving fails you can keep playing, and a **Retry** link appears.
- **Accessibility**: real buttons and keyboard support, focus trapped in dialogs, results announced to screen readers, and the reduced-motion setting respected.

---

## Screenshots

<table>
  <tr>
    <td width="50%"><img src=".github/readme/auto-spin.png" alt="Auto-spin setup: choose 5, 10 or 25 spins and an optional stop-loss" /></td>
    <td width="50%"><img src=".github/readme/game-over.png" alt="Game Over panel with the session summary, a balance chart, the top 3 players and Restart Game" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Auto-spin</b>: pick the count and an optional stop-loss up front</sub></td>
    <td align="center"><sub><b>Game Over</b>: session summary, balance chart, top scores, Restart Game</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/readme/leaderboard.png" alt="Leaderboard: the top 10 players by best balance, with the current player highlighted" /></td>
    <td width="50%"><img src=".github/readme/mobile.png" alt="Phone layout: a jackpot, the paytable sheet with odds, and Game Over" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Leaderboard</b>: top 10 by best balance, your row highlighted</sub></td>
    <td align="center"><sub><b>Phone</b>: the game, the paytable and Game Over at 375px</sub></td>
  </tr>
</table>

> **Every UI state at once.** While `yarn dev` runs, open DevTools (F12) and run `location.hash = '#preview'; location.reload()`.
> A development-only state preview renders all 33 states from fixture data: loading, empty, error, spinning, every result, 3 and 5 lines, auto-spin and Game Over.
> It isn't reachable in a production build.

---

## Architecture

```mermaid
flowchart LR
  subgraph Renderer["Renderer (React)"]
    UI["Components<br/>features/*/components"] --> Hooks["Hooks<br/>useSlotGame, useAutoSpin"]
    Hooks --> Engine["Engine (pure TS)<br/>reducer, paytable, RNG"]
    Hooks --> Queue["Save queue<br/>ordered, retried"]
  end
  Queue -- "window.api (typed)" --> Preload["Preload<br/>contextBridge"]
  Preload -- "IPC invoke" --> IPC["IPC handlers<br/>validate every argument"]
  subgraph Main["Main process (Node)"]
    IPC --> Repos["Repositories<br/>all SQL lives here"]
    Repos --> DB[("SQLite<br/>better-sqlite3")]
  end
```

**The renderer owns the game.** The reels, coins and rules run in a pure TypeScript engine with no React and no I/O, so they're simple to test.
**The main process owns the data.** SQLite runs there, behind repository functions that hold every SQL statement.
**One typed contract joins them.** [`src/shared/api.ts`](src/shared/api.ts) defines the API, its channel names and its types once, for main, preload and renderer alike, so a mismatch fails the typecheck.

### Project structure

The renderer is organized by **feature**, not by file type. Everything about auto-spin lives in `features/auto-spin`, and so on.

```text
src/
├── shared/                    # Imported by main, preload and renderer (@shared)
│   ├── api.ts                 # The IPC contract: channels and types
│   └── game.ts                # Rules (100 coins, 10 per spin), symbols, domain types
├── main/                      # Electron main process
│   ├── index.ts               # App lifecycle: open the DB, register IPC, close on quit
│   ├── window.ts
│   ├── ipc/
│   │   ├── handlers.ts        # Thin handlers: validate, then call a repository
│   │   └── validate.ts        # Every IPC argument is checked here
│   └── db/
│       ├── connection.ts      # WAL mode, foreign keys, migrations
│       ├── schema.ts          # Versioned migrations (PRAGMA user_version)
│       ├── reelsCodec.ts
│       └── repositories/      # players, games, spins (+ tests)
├── preload/                   # Exposes the typed window.api
└── renderer/src/
    ├── app/                   # App, AppShell (top bar and footer), GameView (layout)
    ├── features/
    │   ├── slot-machine/
    │   │   ├── engine/        # Pure game logic: paytable, payout, RNG, reducer (+ tests)
    │   │   ├── hooks/         # useSlotGame, useSpinSound
    │   │   └── components/    # SlotReel, ReelSet, SpinButton, CoinCounter, ResultBanner, …
    │   ├── auto-spin/         # Stop rules, hook and control
    │   ├── session/           # Background save queue
    │   ├── stats/             # Spin log, stats panel, leaderboard
    │   └── player/            # Player gate
    ├── shared/                # Design tokens, UI primitives (Button, Dialog, Drawer, Popover), helpers
    └── dev/                   # The #preview state preview and its fixtures
scripts/
├── simulate-paytable.ts       # yarn simulate
└── export-db.mjs              # yarn db:export
```

---

## Game logic

### A spin, start to finish

```mermaid
stateDiagram-v2
  direction LR
  [*] --> setup
  setup --> idle: SESSION_STARTED / SESSION_RESUMED
  idle --> spinning: SPIN_STARTED (cost taken, result decided)
  spinning --> idle: SPIN_SETTLED (payout added)
  spinning --> gameOver: SPIN_SETTLED and coins < 10
  gameOver --> idle: RESTARTED (back to 100)
  idle --> idle: RESTARTED
```

1. **The result is decided when the spin starts.** `SPIN_STARTED` draws the symbols, works out the payout, and takes the cost (10 coins a line) straight away. That's the brief's "deduct before each spin".
2. **The reels only reveal it.** The animation can't change the outcome, and a second spin is ignored while one is in progress.
3. **The payout lands when the last reel stops.** `SPIN_SETTLED` adds the winnings, records the spin in the spin log, and moves to `gameOver` if fewer than 10 coins remain.

The reducer is pure, so the whole game can be replayed from a list of results. Crash recovery works exactly that way.

### Randomness and odds

Each reel picks a symbol independently using `crypto.getRandomValues`. Agents are weighted 9 and the others 10, so an Agent comes up 9 times in 29. Every spin draws all three rows, middle row first; at 1 line only the middle row is scored. Tests and the simulation use a seeded generator (mulberry32) instead, so their results repeat exactly.

There are only 27 possible results on a line, each with a known probability, so the odds are exact rather than estimated. For 3 and 5 lines the engine checks all 19,683 grids. At 1 line:

| Measure                                            | Value                                               |
| -------------------------------------------------- | --------------------------------------------------- |
| Return to player                                   | **74.4%**                                           |
| Spins that pay something                           | **31.1%**                                           |
| Spins that come out ahead                          | **31.1%**: every payout beats the cost              |
| Median game length (`yarn simulate`, 20,000 games) | **29 spins**, with the middle 80% between 13 and 74 |
| Median best balance in a game                      | **110 coins**                                       |

The random source was also checked against this math, outside the test suite: over 1,000,000 spins with the real crypto generator, symbol counts fit the 9 / 10 / 10 weights (chi-square p = 0.56), the observed return was 74.38%, and a win was no more likely right after a win (30.98% against 31.12%). Turning a 32-bit random number into a weighted pick is off by under 1 value in a billion, so no rejection sampling is needed.

A win is judged on the **net**, not the payout. No rule pays 10 or less, because getting your 10 coins back, or 5 of them, would look like a win without being one. An earlier version paid 10 for 2 Tokens + 1 Agent: it made 44% of spins "match" and stretched the median game to 56 spins, with 1 game in 10 lasting more than 236. Removing it brought the game to the numbers above.

---

## Data and persistence

### Schema

The starter's three tables are kept as they were. Migration 2 adds a unique index on player names and two lookup indexes. Migration 3 adds a nullable `grid` column to `spins` for all three rows; `symbols` stays the middle row, and the bet shows how many lines were played (10, 30 or 50).

```mermaid
erDiagram
  players ||--o{ games : plays
  games ||--o{ spins : contains
  players {
    int player_id PK
    text name UK
    timestamp created_at
    int highest_balance
    int total_spins
  }
  games {
    int game_id PK
    int player_id FK
    timestamp start_time
    timestamp end_time
    int starting_balance
    int ending_balance
  }
  spins {
    int spin_id PK
    int game_id FK
    timestamp timestamp
    text symbols
    int bet_amount
    int win_amount
    text grid
  }
```

### How a game is stored

| Moment                        | What's written                                                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Start or restart**          | A new `games` row. Any game the player left open is closed first, so each player has at most one open game |
| **Every spin**                | A `spins` row, plus the player's `total_spins` and `highest_balance`, all in **one transaction**           |
| **Game Over or Restart Game** | `end_time` and `ending_balance`, worked out from the saved spins rather than trusted from the renderer     |
| **Quitting the app**          | Every open game is closed                                                                                  |
| **Next launch after a crash** | The player's unfinished game is offered as **Resume session**                                              |

**The `spins` table is the source of truth.** A game's balance is always `starting_balance + SUM(win − bet)`, so the stored totals can't drift from the spin history.

### The included database

[`database/slotmachine.db`](database/slotmachine.db) is a copy of real play. It holds 18 games and 296 spins. Spins from before lines existed have no `grid`, and a few 3- and 5-line spins were played when lines cost 10 each, so their bets are 30 and 50; the app reads both. Open it with any SQLite viewer, or regenerate it from your own games:

```bash
yarn db:export   # safe while the app is running: uses SQLite's online backup
```

---

## Design decisions and trade-offs

<details open>
<summary><b>A pure engine with <code>useReducer</code>, and no state library</b></summary>

The game is a small state machine: setup, idle, spinning, Game Over. A pure reducer models it exactly, can be tested without React, and makes replay-based resume possible. Redux or Zustand would add a dependency without solving a problem this app has.

</details>

<details open>
<summary><b>A data-driven paytable, matched by symbol counts</b></summary>

Each rule is data, such as `{ agent: 2, token: 1 }`, and the evaluator compares symbol counts. "Any order counts" therefore needs no extra code, and changing a payout means editing one row. The test checks all 27 possible results against a paytable written out by hand.

</details>

<details open>
<summary><b>Weighted reels and a 74.4% return</b></summary>

The game started with equal weights and a 79.6% return. It felt too generous, so Agents were made slightly rarer (9 in 29 instead of 1 in 3) rather than cutting any payout: every rule from the brief stays as written, and a game lasts about 29 spins instead of 33. The odds are still exact, because each of the 27 results has a known probability. Lines cost the brief's 10 coins each, so 3 and 5 lines return the same as 1; they only make the game swingier. A surcharge on extra lines (35 for 3, 60 for 5) was tried to make them harder, then dropped: it would have made a spin cost something other than the brief's 10 coins a line. The trade-off is that the chances no longer divide evenly, so the paytable shows them rounded, such as 1 in 33.

</details>

<details>
<summary><b>The main process re-checks everything</b></summary>

The renderer is treated as untrusted. Every IPC argument is validated: name length, positive integer ids, the bet must be 10 coins a line for 1, 3 or 5 lines, and reels must be three known symbols. The ending balance is calculated from the saved spins, never accepted from the renderer.

</details>

<details>
<summary><b>Saving in the background, never blocking the game</b></summary>

Writes go through an ordered queue that retries after 500 ms, 2 s and 5 s. The player never waits on the disk. If saving keeps failing, the footer says so and offers **Retry**, and play continues, because losing the score is better than freezing the game. The trade-off is that a crash during a save outage can lose those unsaved spins.

</details>

<details>
<summary><b>Auto-spin is chosen up front</b></summary>

You choose the number of spins and an optional stop-loss before starting, and auto-spin never extends itself after a win streak. It stops on any win of 30 or more so a big result isn't missed. It's the more responsible pattern for a game of chance, and every stop rule can be tested.

</details>

<details>
<summary><b>SVG icons instead of emoji</b></summary>

Emoji depend on the operating system's font. On Linux without a colour emoji font, every symbol rendered as an empty box. Inline SVG looks the same everywhere and needs no font or network.

</details>

<details>
<summary><b>CSS Modules and design tokens, not SCSS or Tailwind</b></summary>

Every colour, size, radius, duration and z-index is a CSS custom property in `tokens.css`. Components only refer to tokens, so styles stay consistent and can be themed in one place. Modern CSS already covers what SCSS would add here: custom properties for variables, `clamp()` for fluid sizes and `dvh` for mobile viewports.

</details>

<details>
<summary><b>A theme on top of the brief's colours</b></summary>

Agents, Tokens and Prompts give the game a theme that suits an AI company, down to Game Over's "Out of compute". The brief's requirements still map one to one: Agent is green, Token is blue and Prompt is pink. Everything the player acts on keeps the brief's own words: **Spin**, **Game Over** and **Restart Game**.

</details>

<details>
<summary><b>What was left out on purpose</b></summary>

- **A fourth reel** (optional bonus): it would mean 81 results and a new paytable, and the brief asks for 3 reels. Extra lines give more ways to win without changing that.
- **Component and end-to-end tests**: the suite covers the logic most likely to break, the payouts, the state machine and the database, and stays small. Every UI state can be reviewed by eye through `#preview` instead.
- **Packaging**: the starter's `build:win`, `build:mac` and `build:linux` scripts are unchanged and weren't tested. Run the game with `yarn dev`, or `yarn build && yarn start`.
</details>

---

## Testing

```bash
yarn test
```

| Suite                                  | Runs on                           | Tests | Covers                                                                                                                                                                                                                  |
| -------------------------------------- | --------------------------------- | ----: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `engine/payout.test.ts`                | Node                              |     9 | All 27 results against the paytable, the brief's examples, win / break-even / loss judged by net, exact odds and each row's chance, the jackpot, mapping randomness to reels, scoring each line, odds for 3 and 5 lines |
| `engine/reducer.test.ts`               | Node                              |     7 | Cost before and payout after, no double spin, Game Over below 10 coins, balance history, restart, resume equal to replay, fewer lines when coins run short, coins never created or lost under 20,000 random actions     |
| `db/repositories/repositories.test.ts` | Electron's Node, in-memory SQLite |     7 | Unique players, spin transactions and stats, rollback, one open game, crash cleanup, close on quit, a 3-line spin's grid saved and read back                                                                            |

The database tests run on **Electron's Node** (`ELECTRON_RUN_AS_NODE=1`). `better-sqlite3` is compiled for Electron, so this tests exactly the binary the app uses.

---

## Fixes to the starter

The brief says the starter "may have some minor issues". These were found and fixed before the game was built, each in its own commit:

| Problem                                                           | Effect                                                                            | Fix                                                                               |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `window.api` typed as `unknown`                                   | `yarn typecheck` failed                                                           | One typed IPC contract in `src/shared/api.ts`, used by main, preload and renderer |
| `DatabaseTest` read `game_id` and passed the wrong argument types | The test component's IPC calls failed                                             | Corrected, then removed with the rest of the sample UI                            |
| A spin and its player-stats update were separate writes           | A failure between them left the stats wrong                                       | One transaction                                                                   |
| The database only closed on `window-all-closed`                   | On macOS the app stays open after its windows close, so the database never closed | Closed on `will-quit` on every platform                                           |
| Player names weren't unique                                       | Two players with one name could be created, splitting their scores                | A unique index, and an insert that returns the existing player                    |
| 10 lint errors                                                    | `yarn lint` failed                                                                | Fixed                                                                             |

---

## Known issues and limitations

| Issue                                                                                                                                                                                        | Workaround                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **No sound on WSL.** Electron needs the PulseAudio client library to reach WSLg's audio bridge                                                                                               | `sudo apt install libpulse0`, then restart the app. Windows and macOS need nothing   |
| **`better-sqlite3` version error after `yarn add` or `yarn remove`.** Yarn rebuilds native modules for your system Node, not for Electron, and the app then fails with `NODE_MODULE_VERSION` | Run `yarn postinstall` to rebuild it for Electron                                    |
| **Unsaved spins can be lost** if the app crashes while saving is failing                                                                                                                     | The footer warns you as soon as saving fails                                         |
| **Long names are shortened** in narrow layouts, such as the leaderboard on a phone                                                                                                           | Names are capped at 24 characters; the desktop leaderboard has room for most of them |
| **The spin log shows only the middle row** at 3 or 5 lines, so a row can read "2 lines" beside symbols that don't match                                                                      | The label counts the lines that paid; the reels show the whole grid                  |
| **Packaged builds weren't tested**                                                                                                                                                           | Use `yarn dev`, or `yarn build && yarn start`                                        |

---

## Reading the commit history

The history tells the story in order. Each commit is one logical change. Every commit from the typed IPC fix onward passes the typecheck on its own; the starter as provided did not.

| Phase                | Commits                                                        | What happens                                                     |
| -------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------- |
| **1. Starter**       | `Initial commit`                                               | The project as provided                                          |
| **2. Starter fixes** | `fix(renderer)` … `fix(db): enforce unique player names`       | The problems listed above                                        |
| **3. Engine**        | `chore(config)` … `feat(scripts): add a paytable simulation`   | Rules, paytable, randomness, odds, reducer                       |
| **4. Data layer**    | `refactor(main)` … `feat(main): end any game in progress`      | Module split, migrations, game lifecycle, validation, save queue |
| **5. Interface**     | `feat(ui)` … `feat(app): compose the game screen`              | Design tokens, components, layout                                |
| **6. Polish**        | `fix(ui)`                                                      | Cross-platform icons, copy, mobile viewport                      |
| **7. Extras**        | `feat(paytable)` … `feat(slot-machine): celebrate the jackpot` | Odds in the paytable, the balance chart, the jackpot moment      |
| **8. Paylines**      | `feat(engine)` … `docs: list lines as a bonus`                 | Lines, the grid column, harder odds, volatility, invariants      |

```bash
git log --oneline --reverse
```
