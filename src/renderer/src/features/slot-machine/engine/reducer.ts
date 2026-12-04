import {
  SPIN_COST,
  STARTING_CREDITS,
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

export const INITIAL_REELS: Reels = ['agent', 'token', 'prompt']

export const initialGameState: GameState = {
  phase: 'setup',
  credits: STARTING_CREDITS,
  startingCredits: STARTING_CREDITS,
  reels: INITIAL_REELS,
  pendingResult: null,
  lastResult: null,
  runLog: [],
  totalSpins: 0,
  wins: 0,
  bestWin: 0,
  bestBalance: STARTING_CREDITS,
  startedAt: null
}

function newSession(startedAt: number, credits: number): GameState {
  return {
    ...initialGameState,
    phase: credits < SPIN_COST ? 'gameOver' : 'idle',
    credits,
    startingCredits: credits,
    bestBalance: credits,
    startedAt
  }
}

function startSpin(state: GameState, result: SpinResult): GameState {
  if (!canSpin(state)) return state
  return {
    ...state,
    phase: 'spinning',
    credits: state.credits - result.bet,
    reels: result.reels,
    pendingResult: result,
    lastResult: null
  }
}

function settleSpin(state: GameState): GameState {
  const result = state.pendingResult
  if (state.phase !== 'spinning' || !result) return state

  const credits = state.credits + result.payout
  const spinNumber = state.totalSpins + 1
  return {
    ...state,
    phase: credits < SPIN_COST ? 'gameOver' : 'idle',
    credits,
    pendingResult: null,
    lastResult: result,
    runLog: [
      { spinNumber, reels: result.reels, net: result.net, outcome: result.outcome },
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
      return newSession(action.startedAt, action.credits ?? STARTING_CREDITS)

    case 'SESSION_RESUMED':
      // Replay the saved spins rather than trust a stored balance
      return action.spins.reduce(
        (s, spin) => settleSpin(startSpin(s, spin)),
        newSession(action.startedAt, action.startingCredits)
      )

    case 'SPIN_STARTED':
      return startSpin(state, action.result)

    case 'SPIN_SETTLED':
      return settleSpin(state)

    case 'RESTARTED':
      // Don't drop a spin mid-reveal
      if (state.phase === 'spinning') return state
      return newSession(action.startedAt, STARTING_CREDITS)

    case 'SESSION_CLEARED':
      if (state.phase === 'spinning') return state
      return initialGameState
  }
}

// Selectors: computed from state, not stored

export function canSpin(state: GameState): boolean {
  return state.phase === 'idle' && state.credits >= SPIN_COST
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
