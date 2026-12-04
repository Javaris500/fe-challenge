import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import type { Phase, Reels } from '@shared/game'
import { SlotReel } from '../SlotReel/SlotReel'
import styles from './ReelSet.module.css'

export interface ReelSetProps {
  phase: Phase
  /** The final symbols. Already decided before the animation starts. */
  reels: Reels
  reducedMotion: boolean
  /** True only for net-positive results. */
  highlight?: boolean
  /** True for the top prize: each reel bursts as well as glowing. */
  jackpot?: boolean
  /** Fires as each reel lands (for sound). */
  onReelStopped?: (index: number) => void
  /** Fires once per spin after the last reel lands. */
  onAllStopped: () => void
}

/** Reveals a decided result: reels stop left to right, then reports back. */
export function ReelSet({
  phase,
  reels,
  reducedMotion,
  highlight = false,
  jackpot = false,
  onReelStopped,
  onAllStopped
}: ReelSetProps): ReactElement {
  const [spinKey, setSpinKey] = useState(0)
  const stopped = useRef(0)
  const latest = useRef({ reducedMotion, onReelStopped, onAllStopped })
  latest.current = { reducedMotion, onReelStopped, onAllStopped }

  useEffect(() => {
    if (phase !== 'spinning') return
    stopped.current = 0
    setSpinKey((key) => key + 1)
    if (latest.current.reducedMotion) latest.current.onAllStopped()
  }, [phase])

  const handleStopped = (index: number): void => {
    stopped.current += 1
    latest.current.onReelStopped?.(index)
    if (stopped.current === reels.length) latest.current.onAllStopped()
  }

  return (
    <div className={styles.set}>
      {reels.map((symbol, index) => (
        <SlotReel
          key={index}
          symbol={symbol}
          index={index}
          spinning={phase === 'spinning'}
          spinKey={spinKey}
          reducedMotion={reducedMotion}
          highlighted={highlight && phase !== 'spinning'}
          burst={jackpot && phase !== 'spinning'}
          onStopped={handleStopped}
        />
      ))}
    </div>
  )
}
