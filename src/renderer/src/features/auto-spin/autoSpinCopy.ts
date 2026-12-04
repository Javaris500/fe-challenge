import type { AutoSpinState } from '@shared/game'
import type { AutoSpinStopReason } from './autoSpin'

/** One short sentence saying why auto-spin ended, or null when the screen already says it. */
export function describeAutoStop(reason: AutoSpinStopReason, auto: AutoSpinState): string | null {
  switch (reason) {
    case 'completed':
      return `Auto finished: ${auto.completed} of ${auto.total} spins.`
    case 'stoppedByPlayer':
      return `Auto stopped after ${auto.completed} of ${auto.total} spins.`
    case 'bigWin':
      return 'Auto stopped on a big win.'
    case 'stopLoss':
      return `Auto stopped: below ${auto.stopBelow ?? 0} coins.`
    case 'cannotAfford':
      return 'Auto stopped: not enough coins.'
    case 'linesReduced':
      // The lines note beside it says why
      return 'Auto stopped.'
    case 'gameOver':
      return null
  }
}
