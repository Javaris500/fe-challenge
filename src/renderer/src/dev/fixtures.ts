import type { LeaderboardEntry, OpenGame, Player, PlayerStats } from '@shared/api'
import type { AutoSpinState, Grid, LineCount, Reels } from '@shared/game'
import type { GameViewProps } from '../app/GameView/GameView'
import type { AutoSpin, AutoSpinStopReason } from '../features/auto-spin'
import type { PlayerGateController, PlayersData } from '../features/player'
import type { SlotGame } from '../features/slot-machine'
import {
  canSpin,
  evaluateLines,
  evaluateSpin,
  gameReducer,
  initialGameState,
  selectSessionSummary,
  type GameState
} from '../features/slot-machine/engine'
import type { LeaderboardData, PlayerStatsData } from '../features/stats'

/**
 * Fake SlotGame / AutoSpin objects for StatePreview. The states come from
 * running the real reducer, so they can't drift from it.
 */

const noop = (): void => {}
const STARTED_AT = 0
/** 4:12 on the session clock */
const NOW = 252_000

const WIN_50: Reels = ['agent', 'agent', 'agent']
const WIN_30: Reels = ['token', 'token', 'token']
const WIN_20: Reels = ['agent', 'token', 'agent']
const WIN_15: Reels = ['prompt', 'agent', 'agent']
/** Two Tokens and an Agent: looks close, pays nothing */
const NEAR_MISS: Reels = ['token', 'agent', 'token']
const LOSS: Reels = ['agent', 'token', 'prompt']
const LOSS_2: Reels = ['prompt', 'prompt', 'token']

function session(credits?: number): GameState {
  return gameReducer(initialGameState, { type: 'SESSION_STARTED', startedAt: STARTED_AT, credits })
}

function play(state: GameState, spins: Reels[]): GameState {
  return spins.reduce(
    (s, reels) =>
      gameReducer(gameReducer(s, { type: 'SPIN_STARTED', result: evaluateSpin(reels) }), {
        type: 'SPIN_SETTLED'
      }),
    state
  )
}

/** Play full grids at a line count */
function playLines(state: GameState, lines: LineCount, grids: Grid[]): GameState {
  return grids.reduce(
    (s, grid) =>
      gameReducer(
        gameReducer(gameReducer(s, { type: 'LINES_SET', lines }), {
          type: 'SPIN_STARTED',
          result: evaluateLines(grid, lines)
        }),
        { type: 'SPIN_SETTLED' }
      ),
    state
  )
}

function midSpin(state: GameState, reels: Reels): GameState {
  return gameReducer(state, { type: 'SPIN_STARTED', result: evaluateSpin(reels) })
}

const PLAYER: Player = {
  player_id: 1,
  name: 'ada_lovelace',
  created_at: '2026-12-01T09:00:00Z',
  highest_balance: 180,
  total_spins: 64
}

const LONG_PLAYER: Player = {
  ...PLAYER,
  player_id: 2,
  name: 'a_very_long_player_name'
}

function fakeGame(state: GameState, extra: Partial<SlotGame> = {}): SlotGame {
  return {
    state,
    summary: selectSessionSummary(state, NOW),
    canSpin: canSpin(state),
    player: PLAYER,
    resumable: null,
    saveStatus: 'saved',
    selectPlayer: async (): Promise<void> => {},
    startSession: noop,
    resumeSession: noop,
    spin: noop,
    setLines: noop,
    settleSpin: noop,
    restart: noop,
    switchPlayer: noop,
    retrySaves: noop,
    ...extra
  }
}

function fakeAuto(
  auto: Partial<AutoSpinState> = {},
  stopReason: AutoSpinStopReason | null = null
): AutoSpin {
  return {
    auto: { status: 'off', total: 10, completed: 0, stopBelow: null, ...auto },
    stopReason,
    openSetup: noop,
    cancelSetup: noop,
    start: noop,
    stop: noop
  }
}

function fakeGate(step: PlayerGateController['step'] = 'name'): PlayerGateController {
  return { step, submit: noop, back: noop }
}

const BOARD: LeaderboardEntry[] = [
  { name: 'grace_hopper', highest_balance: 410, total_spins: 212 },
  { name: 'turing_machine', highest_balance: 365, total_spins: 187 },
  { name: 'kernel_panic', highest_balance: 290, total_spins: 143 },
  { name: 'nullpointer', highest_balance: 240, total_spins: 98 },
  { name: 'a_very_long_player_name_that_has_to_truncate', highest_balance: 215, total_spins: 301 },
  { name: 'ada_lovelace', highest_balance: 180, total_spins: 64 },
  { name: 'yaml_whisperer', highest_balance: 160, total_spins: 64 },
  { name: 'cache_miss', highest_balance: 140, total_spins: 52 },
  { name: 'off_by_one', highest_balance: 120, total_spins: 31 },
  { name: 'rubber_duck', highest_balance: 110, total_spins: 18 }
]

function fakeBoard(
  status: LeaderboardData['status'],
  entries: LeaderboardEntry[] = []
): LeaderboardData {
  return { status, entries, reload: noop }
}

const ALL_TIME: PlayerStats = {
  gamesPlayed: 12,
  totalSpins: 340,
  wins: 96,
  bestWin: 50,
  highestBalance: 180
}

const STATS_READY: PlayerStatsData = { status: 'ready', stats: ALL_TIME }

const PLAYERS_READY: PlayersData = {
  status: 'ready',
  players: [
    PLAYER,
    ...BOARD.slice(0, 4).map((e, i) => ({ ...PLAYER, player_id: i + 10, name: e.name }))
  ]
}

const OPEN_GAME: OpenGame = {
  gameId: 7,
  startingBalance: 100,
  startedAt: '2026-12-02T18:30:00Z',
  spins: [LOSS, WIN_20, NEAR_MISS].map((reels) => {
    const result = evaluateSpin(reels)
    return { reels, bet: result.bet, payout: result.payout, grid: null }
  })
}

const SETUP = initialGameState
const FRESH = session()
const PLAYED = play(FRESH, [LOSS, WIN_20, LOSS_2, NEAR_MISS, LOSS, WIN_15])
const LONG_LOG = play(
  session(9990),
  Array.from({ length: 200 }, (_, i) => [LOSS, NEAR_MISS, WIN_20, LOSS_2, WIN_30][i % 5])
)
const BROKE = play(session(15), [LOSS])
/** 3 lines: the top row pays 30 and the bottom 15, on a 30-coin bet */
const TWO_ROWS: Grid = [
  ['token', 'token', 'token'],
  ['agent', 'prompt', 'token'],
  ['prompt', 'agent', 'agent']
]
/** 5 lines: only one diagonal pays (20), on a 50-coin bet */
const ONE_DIAGONAL: Grid = [
  ['agent', 'token', 'prompt'],
  ['prompt', 'agent', 'token'],
  ['token', 'prompt', 'token']
]
/** 5 lines: 3 Agents in the middle and 3 Tokens on top */
const JACKPOT_GRID: Grid = [
  ['token', 'token', 'token'],
  ['agent', 'agent', 'agent'],
  ['prompt', 'prompt', 'token']
]

/** A full game: up to 145, then down to 0 */
const ARC = play(FRESH, [
  ...[LOSS, WIN_20, LOSS, WIN_50, LOSS, WIN_15, WIN_30, LOSS, LOSS, LOSS, WIN_20, LOSS],
  ...[LOSS, LOSS, LOSS, WIN_15, LOSS, LOSS, LOSS, LOSS, WIN_20, LOSS, LOSS, LOSS, LOSS, LOSS, LOSS]
])

type ScenarioProps = Omit<GameViewProps, 'reducedMotion'>

function scenario(props: Partial<ScenarioProps>): ScenarioProps {
  return {
    game: fakeGame(PLAYED),
    autoSpin: fakeAuto(),
    gate: fakeGate(),
    players: PLAYERS_READY,
    leaderboard: fakeBoard('ready', BOARD),
    playerStats: STATS_READY,
    ...props
  }
}

export interface Scenario {
  id: string
  group: string
  label: string
  props: ScenarioProps
}

const gateGame = (extra: Partial<SlotGame> = {}): SlotGame =>
  fakeGame(SETUP, { player: null, ...extra })

export const SCENARIOS: Scenario[] = [
  {
    id: 'gate',
    group: 'Player gate',
    label: 'Enter or pick a name',
    props: scenario({ game: gateGame() })
  },
  {
    id: 'gate-loading',
    group: 'Player gate',
    label: 'Saved players loading',
    props: scenario({ game: gateGame(), players: { status: 'loading', players: [] } })
  },
  {
    id: 'gate-empty',
    group: 'Player gate',
    label: 'No saved players',
    props: scenario({ game: gateGame(), players: { status: 'ready', players: [] } })
  },
  {
    id: 'gate-error',
    group: 'Player gate',
    label: 'Players failed to load',
    props: scenario({ game: gateGame(), players: { status: 'error', players: [] } })
  },
  {
    id: 'gate-checking',
    group: 'Player gate',
    label: 'Checking name',
    props: scenario({ game: gateGame(), gate: fakeGate('checking') })
  },
  {
    id: 'gate-failed',
    group: 'Player gate',
    label: 'Lookup failed',
    props: scenario({ game: gateGame(), gate: fakeGate('error') })
  },
  {
    id: 'gate-resume',
    group: 'Player gate',
    label: 'Resume session offered',
    props: scenario({ game: fakeGame(SETUP, { resumable: OPEN_GAME }), gate: fakeGate('choice') })
  },

  {
    id: 'idle-empty',
    group: 'Game',
    label: 'Idle, no spins yet',
    props: scenario({ game: fakeGame(FRESH) })
  },
  { id: 'idle', group: 'Game', label: 'Idle, populated', props: scenario({}) },
  {
    id: 'spinning',
    group: 'Game',
    label: 'Spinning',
    props: scenario({ game: fakeGame(midSpin(PLAYED, WIN_30)) })
  },
  {
    id: 'win-50',
    group: 'Game',
    label: 'Win: 3 Agents (50)',
    props: scenario({ game: fakeGame(play(PLAYED, [WIN_50])) })
  },
  {
    id: 'win-15',
    group: 'Game',
    label: 'Win: smallest (15)',
    props: scenario({ game: fakeGame(play(PLAYED, [WIN_15])) })
  },
  {
    id: 'loss',
    group: 'Game',
    label: 'Loss',
    props: scenario({ game: fakeGame(play(PLAYED, [LOSS])) })
  },
  {
    id: 'broke',
    group: 'Game',
    label: 'Cannot afford, then Game Over',
    props: scenario({ game: fakeGame(BROKE) })
  },
  {
    id: 'lines-3-win',
    group: 'Lines',
    label: '3 lines, two rows pay',
    props: scenario({ game: fakeGame(playLines(PLAYED, 3, [TWO_ROWS])) })
  },
  {
    id: 'lines-5-loss',
    group: 'Lines',
    label: '5 lines, a line pays but the spin loses',
    props: scenario({ game: fakeGame(playLines(FRESH, 5, [ONE_DIAGONAL])) })
  },
  {
    id: 'lines-5-jackpot',
    group: 'Lines',
    label: '5 lines, jackpot plus another line',
    props: scenario({ game: fakeGame(playLines(PLAYED, 5, [JACKPOT_GRID])) })
  },
  {
    id: 'lines-stepped-down',
    group: 'Lines',
    label: 'Coins ran short: down to fewer lines',
    props: scenario({ game: fakeGame(playLines(PLAYED, 5, [ONE_DIAGONAL])) })
  },
  {
    id: 'game-over',
    group: 'Game',
    label: 'Game Over after a full game',
    props: scenario({ game: fakeGame(ARC) })
  },
  {
    id: 'long',
    group: 'Game',
    label: 'Long name, 4-digit balance, 200-row log',
    props: scenario({ game: fakeGame(LONG_LOG, { player: LONG_PLAYER }) })
  },

  {
    id: 'paytable',
    group: 'Overlays',
    label: 'Paytable (row hit)',
    props: scenario({ game: fakeGame(play(PLAYED, [WIN_20])), initialOverlay: 'paytable' })
  },
  {
    id: 'board',
    group: 'Overlays',
    label: 'Leaderboard',
    props: scenario({ initialOverlay: 'leaderboard' })
  },
  {
    id: 'board-loading',
    group: 'Overlays',
    label: 'Leaderboard loading',
    props: scenario({ leaderboard: fakeBoard('loading'), initialOverlay: 'leaderboard' })
  },
  {
    id: 'board-empty',
    group: 'Overlays',
    label: 'Leaderboard empty',
    props: scenario({ leaderboard: fakeBoard('ready'), initialOverlay: 'leaderboard' })
  },
  {
    id: 'board-error',
    group: 'Overlays',
    label: 'Leaderboard failed',
    props: scenario({ leaderboard: fakeBoard('error'), initialOverlay: 'leaderboard' })
  },

  {
    id: 'auto-setup',
    group: 'Auto-spin',
    label: 'Configuring',
    props: scenario({ autoSpin: fakeAuto({ status: 'configuring' }) })
  },
  {
    id: 'auto-running',
    group: 'Auto-spin',
    label: 'Auto-spinning 3/10',
    props: scenario({
      game: fakeGame(midSpin(PLAYED, LOSS)),
      autoSpin: fakeAuto({ status: 'running', completed: 3 })
    })
  },
  {
    id: 'auto-stopping',
    group: 'Auto-spin',
    label: 'Stopping',
    props: scenario({
      game: fakeGame(midSpin(PLAYED, LOSS)),
      autoSpin: fakeAuto({ status: 'stopping', completed: 4 })
    })
  },
  {
    id: 'auto-stopped',
    group: 'Auto-spin',
    label: 'Stopped by stop-loss',
    props: scenario({
      game: fakeGame(play(PLAYED, [LOSS])),
      autoSpin: fakeAuto({ completed: 4, stopBelow: 90 }, 'stopLoss')
    })
  },

  {
    id: 'saving',
    group: 'Save status',
    label: 'Saving',
    props: scenario({ game: fakeGame(PLAYED, { saveStatus: 'saving' }) })
  },
  {
    id: 'save-error',
    group: 'Save status',
    label: 'Error',
    props: scenario({ game: fakeGame(PLAYED, { saveStatus: 'error' }) })
  },
  {
    id: 'stats-loading',
    group: 'Save status',
    label: 'All-time stats loading',
    props: scenario({ playerStats: { status: 'loading', stats: null } })
  },
  {
    id: 'stats-error',
    group: 'Save status',
    label: 'All-time stats failed',
    props: scenario({ playerStats: { status: 'error', stats: null } })
  }
]
