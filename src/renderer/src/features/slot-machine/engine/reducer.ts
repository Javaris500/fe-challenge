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
 * Everything the game screen shows, owned by one reducer.
 *
 * A spin is two actions, matching the brief's order: SPIN_STARTED takes the
 * cost and holds the already-decided result while the reels animate;
 * SPIN_SETTLED pays out and records it. Phases make impossible states
 * unreachable: no spin while spinning, no spin after Game Over.
 */
export interface GameState {
  phase: Phase
  credits: number
  /** Credits the current session started with */
  startingCredits: number
  /** What the reels show; during a spin, the symbols they will stop on */
  reels: Reels
  /** The result being revealed while phase is 'spinning' */
  pendingResult: SpinResult | null
  /** The last settled spin, for the result message */
  lastResult: SpinResult | null
  /** Newest first */
  runLog: RunLogEntry[]
  totalSpins: number
  /** Spins that came out ahead (net > 0) */
  wins: number
  /** Largest single payout this session */
  bestWin: number
  /** Highest balance reached this session */
  bestBalance: number
  /** Epoch ms when the session started; null before one starts */
  startedAt: number | null
}

export type GameAction =
  | { type: 'SESSION_STARTED'; startedAt: number; credits?: number }
  | { type: 'SESSION_RESUMED'; startedAt: number; startingCredits: number; spins: SpinResult[] }
  | { type: 'SPIN_STARTED'; result: SpinResult }
  | { type: 'SPIN_SETTLED' }
  | { type: 'RESTARTED'; startedAt: number }
  | { type: 'SESSION_CLEARED' }

/** Reels shown before the first spin: one of each symbol */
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
      // Rebuild from the saved spins, the source of truth, instead of trusting a cached balance
      return action.spins.reduce(
        (s, spin) => settleSpin(startSpin(s, spin)),
        newSession(action.startedAt, action.startingCredits)
      )

    case 'SPIN_STARTED':
      return startSpin(state, action.result)

    case 'SPIN_SETTLED':
      return settleSpin(state)

    case 'RESTARTED':
      // Never throw away a spin that is still being revealed
      if (state.phase === 'spinning') return state
      return newSession(action.startedAt, STARTING_CREDITS)

    case 'SESSION_CLEARED':
      if (state.phase === 'spinning') return state
      return initialGameState
  }
}

/* Selectors: derived from state, never stored, so they can't drift out of sync */

export function canSpin(state: GameState): boolean {
  return state.phase === 'idle' && state.credits >= SPIN_COST
}

export function sessionNet(state: GameState): number {
  return state.credits - state.startingCredits
}

export function winRate(state: GameState): number {
  return state.totalSpins === 0 ? 0 : state.wins / state.totalSpins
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
