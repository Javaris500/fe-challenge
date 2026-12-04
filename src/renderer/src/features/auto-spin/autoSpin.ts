import type { AutoSpinState } from '@shared/game'
import { canSpin, type GameState } from '../slot-machine/engine'

/**
 * Auto-spin as a pre-commitment: the player picks how many spins and an
 * optional stop-loss before it starts. It never unlocks from a win streak,
 * because spins are independent and a streak predicts nothing.
 */

export const AUTO_SPIN_COUNTS = [5, 10, 25] as const
export type AutoSpinCount = (typeof AUTO_SPIN_COUNTS)[number]

/** A payout this size (any three of a kind) stops auto-spin so the player sees it */
export const BIG_WIN_PAYOUT = 30

/** Pause between auto spins, so each result can be read */
export const AUTO_SPIN_PAUSE_MS = 700

export type AutoSpinStopReason =
  | 'completed'
  | 'stoppedByPlayer'
  | 'bigWin'
  | 'stopLoss'
  | 'gameOver'
  | 'cannotAfford'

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

/** Stop after the spin in progress finishes; never cut a spin off mid-reveal */
export function requestAutoSpinStop(auto: AutoSpinState): AutoSpinState {
  return auto.status === 'running' ? { ...auto, status: 'stopping' } : auto
}

export function countAutoSpin(auto: AutoSpinState): AutoSpinState {
  return { ...auto, completed: auto.completed + 1 }
}

export function stopAutoSpin(auto: AutoSpinState): AutoSpinState {
  return { ...auto, status: 'off' }
}

/** What auto-spin should do now, given the game. Checked whenever either changes. */
export function decideAutoSpin(auto: AutoSpinState, game: GameState): AutoSpinDecision {
  if (auto.status !== 'running' && auto.status !== 'stopping') return { action: 'wait' }
  if (game.phase === 'spinning') return { action: 'wait' }

  if (auto.status === 'stopping') return { action: 'stop', reason: 'stoppedByPlayer' }
  if (game.phase === 'gameOver') return { action: 'stop', reason: 'gameOver' }
  if (auto.completed > 0 && (game.lastResult?.payout ?? 0) >= BIG_WIN_PAYOUT) {
    return { action: 'stop', reason: 'bigWin' }
  }
  if (auto.completed >= auto.total) return { action: 'stop', reason: 'completed' }
  if (auto.stopBelow !== null && game.credits < auto.stopBelow) {
    return { action: 'stop', reason: 'stopLoss' }
  }
  if (!canSpin(game)) return { action: 'stop', reason: 'cannotAfford' }
  return { action: 'spin' }
}
