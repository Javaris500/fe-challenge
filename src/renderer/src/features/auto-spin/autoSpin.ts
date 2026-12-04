import type { AutoSpinState } from '@shared/game'
import { canSpin, type GameState } from '../slot-machine/engine'

/**
 * The player sets the spin count and an optional stop-loss up front. A win
 * streak never extends it: spins are independent, so a streak means nothing.
 */

export const AUTO_SPIN_COUNTS = [5, 10, 25] as const
export type AutoSpinCount = (typeof AUTO_SPIN_COUNTS)[number]

/** Any three of a kind, on any line, stops auto-spin so the player sees it */
export const BIG_WIN_PAYOUT = 30

/** Pause between auto spins */
export const AUTO_SPIN_PAUSE_MS = 700

export type AutoSpinStopReason =
  | 'completed'
  | 'stoppedByPlayer'
  | 'bigWin'
  | 'stopLoss'
  | 'gameOver'
  | 'cannotAfford'
  | 'linesReduced'

export type AutoSpinDecision =
  | { action: 'wait' }
  | { action: 'spin' }
  | { action: 'stop'; reason: AutoSpinStopReason }

export const initialAutoSpin: AutoSpinState = {
  status: 'off',
  total: 10,
  completed: 0,
  stopBelow: null
}

export function openAutoSpinSetup(auto: AutoSpinState): AutoSpinState {
  return auto.status === 'off' ? { ...auto, status: 'configuring' } : auto
}

export function cancelAutoSpinSetup(auto: AutoSpinState): AutoSpinState {
  return auto.status === 'configuring' ? { ...auto, status: 'off' } : auto
}

export function startAutoSpin(total: AutoSpinCount, stopBelow: number | null): AutoSpinState {
  return { status: 'running', total, completed: 0, stopBelow }
}

/** Stops after the current spin lands, not mid-reveal */
export function requestAutoSpinStop(auto: AutoSpinState): AutoSpinState {
  return auto.status === 'running' ? { ...auto, status: 'stopping' } : auto
}

export function countAutoSpin(auto: AutoSpinState): AutoSpinState {
  return { ...auto, completed: auto.completed + 1 }
}

export function stopAutoSpin(auto: AutoSpinState): AutoSpinState {
  return { ...auto, status: 'off' }
}

/** Spin, wait or stop. Re-checked whenever the game or auto-spin changes. */
export function decideAutoSpin(auto: AutoSpinState, game: GameState): AutoSpinDecision {
  if (auto.status !== 'running' && auto.status !== 'stopping') return { action: 'wait' }
  if (game.phase === 'spinning') return { action: 'wait' }

  if (auto.status === 'stopping') return { action: 'stop', reason: 'stoppedByPlayer' }
  if (game.phase === 'gameOver') return { action: 'stop', reason: 'gameOver' }
  const bigWin = game.lastResult?.lineWins.some((w) => w.payout >= BIG_WIN_PAYOUT) ?? false
  if (auto.completed > 0 && bigWin) {
    return { action: 'stop', reason: 'bigWin' }
  }
  // The player chose the bet, so don't carry on at fewer lines without them
  if (auto.completed > 0 && game.linesReducedFrom !== null) {
    return { action: 'stop', reason: 'linesReduced' }
  }
  if (auto.completed >= auto.total) return { action: 'stop', reason: 'completed' }
  if (auto.stopBelow !== null && game.credits < auto.stopBelow) {
    return { action: 'stop', reason: 'stopLoss' }
  }
  if (!canSpin(game)) return { action: 'stop', reason: 'cannotAfford' }
  return { action: 'spin' }
}
