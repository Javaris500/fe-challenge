import { useCallback, useEffect, useRef } from 'react'
import type { Phase, SpinResult } from '@shared/game'
import { createSound, type SoundPlayer } from '../../../shared/lib/sound'

/** Payout at which the win chime gets its extra note. */
const TOP_PAYOUT = 50

export interface SpinSound {
  /** Pass to ReelSet's onReelStopped. */
  onReelStopped: () => void
}

/** Plays generated tones for a spin: start, each reel stop, then the result. Loss stays silent. */
export function useSpinSound(
  phase: Phase,
  lastResult: SpinResult | null,
  enabled: boolean
): SpinSound {
  const player = useRef<SoundPlayer | null>(null)
  player.current ??= createSound()
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled
  const previousPhase = useRef(phase)

  useEffect(() => {
    const was = previousPhase.current
    previousPhase.current = phase
    if (!enabledRef.current || was === phase) return
    if (phase === 'spinning') player.current?.play('start')
    else if (was === 'spinning' && lastResult) {
      if (lastResult.outcome === 'win')
        player.current?.play(lastResult.payout >= TOP_PAYOUT ? 'bigWin' : 'win')
      else if (lastResult.outcome === 'breakEven') player.current?.play('even')
    }
  }, [phase, lastResult])

  const onReelStopped = useCallback((): void => {
    if (enabledRef.current) player.current?.play('stop')
  }, [])

  return { onReelStopped }
}
