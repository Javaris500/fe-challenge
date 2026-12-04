import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactElement, TransitionEvent } from 'react'
import { SYMBOLS, type SymbolId } from '@shared/game'
import { cx } from '../../../../shared/lib/format'
import { SymbolTile } from '../SymbolTile/SymbolTile'
import styles from './SlotReel.module.css'

export interface SlotReelProps {
  /**
   * What this reel shows, top to bottom: one symbol, or three when more than
   * one line is in play. During a spin, where it will stop.
   */
  symbols: SymbolId[]
  /** 0, 1 or 2. Later reels travel further and stop later. */
  index: number
  /** True while the set is spinning; the reel holds what it showed until its strip starts. */
  spinning: boolean
  /** Increments once per spin; 0 means no spin yet. */
  spinKey: number
  reducedMotion: boolean
  /** Lights the whole reel (single row) */
  highlighted: boolean
  /** Rows on a winning line, lit one by one (three rows) */
  winRows?: number[]
  /** Amber for a spin that came out ahead, white for one that paid but lost */
  ahead?: boolean
  /** Jackpot: a one-time burst of light from the tile */
  burst?: boolean
  onStopped: (index: number) => void
}

interface Run {
  strip: SymbolId[]
  moving: boolean
}

const SYMBOL_IDS = Object.keys(SYMBOLS) as SymbolId[]
const FILLER_BASE = 12
const FILLER_PER_REEL = 6

/**
 * Filler tiles for the scroll. Just for looks; the result is already decided.
 * Three rows means tiles a third the height, so three times as many keep the speed.
 */
function filler(index: number, spinKey: number, rows: number): SymbolId[] {
  const length = (FILLER_BASE + index * FILLER_PER_REEL) * rows
  return Array.from(
    { length },
    (_, i) => SYMBOL_IDS[(i * (index + 2) + spinKey + index) % SYMBOL_IDS.length]
  )
}

/** The last column shown, resized if the number of rows changed since */
function fitColumn(column: SymbolId[], rows: number): SymbolId[] {
  if (column.length === rows) return column
  const middle = column[Math.floor(column.length / 2)]
  return Array.from({ length: rows }, () => middle)
}

export function SlotReel({
  symbols,
  index,
  spinning,
  spinKey,
  reducedMotion,
  highlighted,
  winRows = [],
  ahead = true,
  burst = false,
  onStopped
}: SlotReelProps): ReactElement {
  const rows = symbols.length
  const [run, setRun] = useState<Run | null>(null)
  const [landCount, setLandCount] = useState(0)
  const shownRef = useRef<SymbolId[]>(symbols)
  const latest = useRef({ symbols, index, reducedMotion })
  latest.current = { symbols, index, reducedMotion }

  useEffect(() => {
    if (spinKey === 0) return
    const now = latest.current
    if (now.reducedMotion) {
      shownRef.current = now.symbols
      setRun(null)
      return
    }
    const n = now.symbols.length
    // Strip scrolls downward: [pad, ...final, ...filler, ...previous]. It starts on the previous column.
    const strip: SymbolId[] = [
      now.symbols[0],
      ...now.symbols,
      ...filler(now.index, spinKey, n),
      ...fitColumn(shownRef.current, n)
    ]
    setRun({ strip, moving: false })
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setRun((r) => (r ? { ...r, moving: true } : r)))
    })
    return (): void => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [spinKey])

  const handleTransitionEnd = (event: TransitionEvent<HTMLDivElement>): void => {
    if (event.target !== event.currentTarget || event.propertyName !== 'transform') return
    if (!run || !run.moving) return
    shownRef.current = symbols
    setRun(null)
    setLandCount((n) => n + 1)
    onStopped(index)
  }

  useEffect(() => {
    if (!spinning) shownRef.current = symbols
  }, [spinning, symbols])

  const resting = spinning ? fitColumn(shownRef.current, rows) : symbols
  const tiles: SymbolId[] = run ? run.strip : [resting[0], ...resting]
  const shownAt = run && !run.moving ? tiles.length - rows : 1
  const shift = { '--reel-shift': String(shownAt / tiles.length) } as CSSProperties
  const order = { '--reel-index': String(index) } as CSSProperties
  const lit = (i: number): boolean => !run && !spinning && winRows.includes(i - 1)

  return (
    <div
      className={cx(
        styles.window,
        highlighted && styles.highlighted,
        burst && !reducedMotion && styles.jackpot
      )}
      style={order}
    >
      <div
        key={reducedMotion ? `fade-${spinKey}` : 'strip'}
        className={cx(styles.strip, run?.moving && styles.moving, reducedMotion && styles.fade)}
        style={shift}
        onTransitionEnd={handleTransitionEnd}
      >
        {tiles.map((id, i) =>
          rows === 1 ? (
            <SymbolTile key={i} symbol={id} />
          ) : (
            <div
              key={i}
              className={cx(
                styles.cell,
                lit(i) && styles.cellWin,
                lit(i) && !ahead && styles.cellPaid
              )}
            >
              <SymbolTile symbol={id} size="row" />
            </div>
          )
        )}
      </div>
      {landCount > 0 && <span key={`flash-${landCount}`} className={styles.flash} />}
      {burst && !reducedMotion && <span key={`burst-${spinKey}`} className={styles.burst} />}
      <span className={styles.ring} />
    </div>
  )
}
