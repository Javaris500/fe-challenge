import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import type { Grid, LineWin, Phase, SymbolId } from '@shared/game'
import { cx } from '../../../../shared/lib/format'
import { PAYLINES } from '../../engine'
import { SlotReel } from '../SlotReel/SlotReel'
import styles from './ReelSet.module.css'

export interface ReelSetProps {
  phase: Phase
  /** All three rows. Already decided before the animation starts. */
  grid: Grid
  /** 1 shows the middle row only; 3 shows every row */
  rows: 1 | 3
  reducedMotion: boolean
  /** The lines that paid on the result shown, for highlights */
  lineWins?: LineWin[]
  /** The spin came out ahead. Lines that paid on a losing spin light up white, not amber. */
  ahead?: boolean
  /** True for the top prize: each reel bursts as well as glowing. */
  jackpot?: boolean
  /** Fires as each reel lands (for sound). */
  onReelStopped?: (index: number) => void
  /** Fires once per spin after the last reel lands. */
  onAllStopped: () => void
}

const REELS = [0, 1, 2]

/** Reveals a decided result: reels stop left to right, then reports back. */
export function ReelSet({
  phase,
  grid,
  rows,
  reducedMotion,
  lineWins = [],
  ahead = false,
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
    if (stopped.current === REELS.length) latest.current.onAllStopped()
  }

  const settled = phase !== 'spinning'
  const wins = settled ? PAYLINES.filter((line) => lineWins.some((w) => w.lineId === line.id)) : []
  // One row: the whole reel lights when the middle line paid
  const middleWon = wins.some((line) => line.id === 'middle')
  const column = (reel: number): SymbolId[] =>
    rows === 1 ? [grid[1][reel]] : [grid[0][reel], grid[1][reel], grid[2][reel]]

  return (
    <div className={cx(styles.set, rows === 3 && styles.rows, !ahead && styles.behind)}>
      {REELS.map((reel) => (
        <SlotReel
          key={reel}
          symbols={column(reel)}
          index={reel}
          spinning={!settled}
          spinKey={spinKey}
          reducedMotion={reducedMotion}
          highlighted={rows === 1 && middleWon}
          winRows={rows === 3 ? wins.map((line) => line.rows[reel]) : []}
          ahead={ahead}
          burst={jackpot && settled}
          onStopped={handleStopped}
        />
      ))}
      {rows === 3 && wins.length > 0 && (
        <svg
          className={styles.lines}
          viewBox="0 0 3 3"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {wins.map((line) => (
            <polyline
              key={line.id}
              className={styles.line}
              pathLength={1}
              points={line.rows.map((row, reel) => `${reel + 0.5},${row + 0.5}`).join(' ')}
            />
          ))}
        </svg>
      )}
    </div>
  )
}
