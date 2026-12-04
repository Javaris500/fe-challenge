import { useCallback, useEffect, useState } from 'react'
import type { AutoSpinState } from '@shared/game'
import type { SlotGame } from '../../slot-machine/hooks/useSlotGame'
import {
  AUTO_SPIN_PAUSE_MS,
  cancelAutoSpinSetup,
  countAutoSpin,
  decideAutoSpin,
  initialAutoSpin,
  openAutoSpinSetup,
  requestAutoSpinStop,
  startAutoSpin,
  stopAutoSpin,
  type AutoSpinCount,
  type AutoSpinStopReason
} from '../autoSpin'

export interface AutoSpin {
  auto: AutoSpinState
  /** Why the last run ended, for a short message; null while running or before any run */
  stopReason: AutoSpinStopReason | null
  openSetup: () => void
  cancelSetup: () => void
  start: (total: AutoSpinCount, stopBelow: number | null) => void
  /** Stops after the spin in progress */
  stop: () => void
}

/**
 * Drives auto-spin from the game state: after each spin settles it asks
 * decideAutoSpin whether to spin again, wait or stop. Every auto spin plays
 * its full reveal, with a short pause after it.
 */
export function useAutoSpin(game: Pick<SlotGame, 'state' | 'spin'>): AutoSpin {
  const [auto, setAuto] = useState<AutoSpinState>(initialAutoSpin)
  const [stopReason, setStopReason] = useState<AutoSpinStopReason | null>(null)
  const { state, spin } = game

  useEffect(() => {
    const decision = decideAutoSpin(auto, state)
    if (decision.action === 'wait') return

    if (decision.action === 'stop') {
      setAuto(stopAutoSpin)
      setStopReason(decision.reason)
      return
    }

    const timer = setTimeout(
      () => {
        setAuto(countAutoSpin)
        spin()
      },
      auto.completed === 0 ? 0 : AUTO_SPIN_PAUSE_MS
    )
    return (): void => clearTimeout(timer)
  }, [auto, state, spin])

  const openSetup = useCallback(() => setAuto(openAutoSpinSetup), [])
  const cancelSetup = useCallback(() => setAuto(cancelAutoSpinSetup), [])
  const start = useCallback((total: AutoSpinCount, stopBelow: number | null) => {
    setStopReason(null)
    setAuto(startAutoSpin(total, stopBelow))
  }, [])
  const stop = useCallback(() => setAuto(requestAutoSpinStop), [])

  return { auto, stopReason, openSetup, cancelSetup, start, stop }
}
