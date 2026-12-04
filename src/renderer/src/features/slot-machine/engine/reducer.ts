import {
  LINE_OPTIONS,
  LINE_PRICES,
  SPIN_COST,
  STARTING_CREDITS,
  type Grid,
  type LineCount,
  type Phase,
  type Reels,
  type RunLogEntry,
  type SessionSummary,
  type SpinResult
} from '@shared/game'

/**
 * The whole game in one reducer. A spin is two steps: SPIN_STARTED takes the
 * bet and holds the result while the reels animate, SPIN_SETTLED pays it out.
 */
export interface GameState {
  phase: Phase
  credits: number
  startingCredits: number
  /** During a spin, where the reels will stop */
  reels: Reels
  /** All three rows; the middle one is `reels` */
  grid: Grid
  /** Lines the next spin plays */
  lines: LineCount
  /** Set when the last spin left too few coins for the chosen lines */
  linesReducedFrom: LineCount | null
  pendingResult: SpinResult | null
  lastResult: SpinResult | null
  /** Newest first */
  runLog: RunLogEntry[]
  totalSpins: number
  /** Spins with net > 0 */
  wins: number
  bestWin: number
  bestBalance: number
  /** Epoch ms */
  startedAt: number | null
}

export type GameAction =
  | { type: 'SESSION_STARTED'; startedAt: number; credits?: number }
  | { type: 'SESSION_RESUMED'; startedAt: number; startingCredits: number; spins: SpinResult[] }
  | { type: 'SPIN_STARTED'; result: SpinResult }
  | { type: 'SPIN_SETTLED' }
  | { type: 'RESTARTED'; startedAt: number }
  | { type: 'SESSION_CLEARED' }
  | { type: 'LINES_SET'; lines: LineCount }

export const INITIAL_REELS: Reels = ['agent', 'token', 'prompt']

/** Rows above and below some reels, for spins saved without a grid. Only for show. */
export function fillGrid(reels: Reels): Grid {
  const next = { agent: 'token', token: 'prompt', prompt: 'agent' } as const
  const shift = (row: Reels): Reels => row.map((s) => next[s]) as Reels
  return [shift(shift(reels)), reels, shift(reels)]
}

/** The most lines, up to `wanted`, that these coins can pay for. Never below 1. */
export function affordableLines(credits: number, wanted: LineCount): LineCount {
  const fits = LINE_OPTIONS.filter((n) => n <= wanted && LINE_PRICES[n] <= credits)
  return fits[fits.length - 1] ?? 1
}

export const initialGameState: GameState = {
  phase: 'setup',
  credits: STARTING_CREDITS,
  startingCredits: STARTING_CREDITS,
  reels: INITIAL_REELS,
  grid: fillGrid(INITIAL_REELS),
  lines: 1,
  linesReducedFrom: null,
  pendingResult: null,
  lastResult: null,
  runLog: [],
  totalSpins: 0,
  wins: 0,
  bestWin: 0,
  bestBalance: STARTING_CREDITS,
  startedAt: null
}

function newSession(startedAt: number, credits: number, lines: LineCount): GameState {
  return {
    ...initialGameState,
    phase: credits < SPIN_COST ? 'gameOver' : 'idle',
    lines: affordableLines(credits, lines),
    credits,
    startingCredits: credits,
    bestBalance: credits,
    startedAt
  }
}

function startSpin(state: GameState, result: SpinResult): GameState {
  if (state.phase !== 'idle' || result.bet < SPIN_COST || result.bet > state.credits) return state
  return {
    ...state,
    phase: 'spinning',
    credits: state.credits - result.bet,
    reels: result.reels,
    grid: result.grid ?? fillGrid(result.reels),
    linesReducedFrom: null,
    pendingResult: result,
    lastResult: null
  }
}

function settleSpin(state: GameState): GameState {
  const result = state.pendingResult
  if (state.phase !== 'spinning' || !result) return state

  const credits = state.credits + result.payout
  const spinNumber = state.totalSpins + 1
  const over = credits < SPIN_COST
  // Step down to the lines these coins can pay for; Game Over still needs < SPIN_COST
  const lines = over ? state.lines : affordableLines(credits, state.lines)
  return {
    ...state,
    phase: over ? 'gameOver' : 'idle',
    credits,
    lines,
    linesReducedFrom: lines < state.lines ? state.lines : null,
    pendingResult: null,
    lastResult: result,
    runLog: [
      {
        spinNumber,
        reels: result.reels,
        lines: result.lines,
        net: result.net,
        outcome: result.outcome,
        ruleId: result.ruleId,
        linesWon: result.lineWins.length
      },
      ...state.runLog
    ],
    totalSpins: spinNumber,
    wins: state.wins + (result.outcome === 'win' ? 1 : 0),
    bestWin: Math.max(state.bestWin, result.payout),
    bestBalance: Math.max(state.bestBalance, credits)
  }
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'SESSION_STARTED':
      return newSession(action.startedAt, action.credits ?? STARTING_CREDITS, state.lines)

    case 'SESSION_RESUMED': {
      // Replay the saved spins rather than trust a stored balance
      const replayed = action.spins.reduce(
        (s, spin) => settleSpin(startSpin({ ...s, lines: spin.lines }, spin)),
        newSession(action.startedAt, action.startingCredits, state.lines)
      )
      return { ...replayed, linesReducedFrom: null }
    }

    case 'SPIN_STARTED':
      return startSpin(state, action.result)

    case 'SPIN_SETTLED':
      return settleSpin(state)

    case 'RESTARTED':
      // Don't drop a spin mid-reveal
      if (state.phase === 'spinning') return state
      return newSession(action.startedAt, STARTING_CREDITS, state.lines)

    case 'SESSION_CLEARED':
      if (state.phase === 'spinning') return state
      return initialGameState

    case 'LINES_SET':
      if (
        state.phase === 'spinning' ||
        LINE_PRICES[action.lines] > Math.max(state.credits, SPIN_COST)
      ) {
        return state
      }
      return { ...state, lines: action.lines, linesReducedFrom: null }
  }
}

// Selectors: computed from state, not stored

export function canSpin(state: GameState): boolean {
  return state.phase === 'idle' && state.credits >= LINE_PRICES[state.lines]
}

/** What the next spin costs */
export function spinCost(state: GameState): number {
  return LINE_PRICES[state.lines]
}

export function sessionNet(state: GameState): number {
  return state.credits - state.startingCredits
}

export function winRate(state: GameState): number {
  return state.totalSpins === 0 ? 0 : state.wins / state.totalSpins
}

/** The balance before the first spin, then after each one */
export function selectBalanceHistory(state: GameState): number[] {
  const history = [state.startingCredits]
  for (let i = state.runLog.length - 1; i >= 0; i--) {
    history.push(history[history.length - 1] + state.runLog[i].net)
  }
  return history
}

export function selectSessionSummary(state: GameState, now: number): SessionSummary {
  return {
    credits: state.credits,
    sessionNet: sessionNet(state),
    elapsedMs: state.startedAt === null ? 0 : Math.max(0, now - state.startedAt),
    totalSpins: state.totalSpins,
    winRate: winRate(state),
    bestWin: state.bestWin,
    bestBalance: state.bestBalance
  }
}
