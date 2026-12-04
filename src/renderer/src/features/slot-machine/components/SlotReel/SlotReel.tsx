import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactElement, TransitionEvent } from 'react'
import { SYMBOLS, type SymbolId } from '@shared/game'
import { cx } from '../../../../shared/lib/format'
import { SymbolTile } from '../SymbolTile/SymbolTile'
import styles from './SlotReel.module.css'

export interface SlotReelProps {
  /** The symbol this reel shows at rest; during a spin, the symbol it will stop on. */
  symbol: SymbolId
  /** 0, 1 or 2. Later reels travel further and stop later. */
  index: number
  /** True while the set is spinning; the reel holds its previous symbol until its strip starts. */
  spinning: boolean
  /** Increments once per spin; 0 means no spin yet. */
  spinKey: number
  reducedMotion: boolean
  highlighted: boolean
  onStopped: (index: number) => void
}

interface Run {
  strip: SymbolId[]
  moving: boolean
}

const SYMBOL_IDS = Object.keys(SYMBOLS) as SymbolId[]
const FILLER_BASE = 12
const FILLER_PER_REEL = 6

/** Decorative tiles that scroll past. A fixed pattern, not random: outcomes never come from here. */
function filler(index: number, spinKey: number): SymbolId[] {
  const length = FILLER_BASE + index * FILLER_PER_REEL
  return Array.from(
    { length },
    (_, i) => SYMBOL_IDS[(i * (index + 2) + spinKey + index) % SYMBOL_IDS.length]
  )
}

export function SlotReel({
  symbol,
  index,
  spinning,
  spinKey,
  reducedMotion,
  highlighted,
  onStopped
}: SlotReelProps): ReactElement {
  const [run, setRun] = useState<Run | null>(null)
  const [landCount, setLandCount] = useState(0)
  const shownRef = useRef<SymbolId>(symbol)
  const latest = useRef({ symbol, index, reducedMotion })
  latest.current = { symbol, index, reducedMotion }

  useEffect(() => {
    if (spinKey === 0) return
    const now = latest.current
    if (now.reducedMotion) {
      shownRef.current = now.symbol
      setRun(null)
      return
    }
    // Strip scrolls downward: [pad, final, ...filler, previous]. It starts on the last tile.
    const strip: SymbolId[] = [
      now.symbol,
      now.symbol,
      ...filler(now.index, spinKey),
      shownRef.current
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
    shownRef.current = symbol
    setRun(null)
    setLandCount((n) => n + 1)
    onStopped(index)
  }

  useEffect(() => {
    if (!spinning) shownRef.current = symbol
  }, [spinning, symbol])

  const resting: SymbolId = spinning ? shownRef.current : symbol
  const tiles: SymbolId[] = run ? run.strip : [resting, resting]
  const shownAt = run && !run.moving ? tiles.length - 1 : 1
  const vars = {
    '--reel-shift': String(shownAt / tiles.length),
    '--reel-index': String(index)
  } as CSSProperties

  return (
    <div className={cx(styles.window, highlighted && styles.highlighted)}>
      <div
        key={reducedMotion ? `fade-${spinKey}` : 'strip'}
        className={cx(styles.strip, run?.moving && styles.moving, reducedMotion && styles.fade)}
        style={vars}
        onTransitionEnd={handleTransitionEnd}
      >
        {tiles.map((id, i) => (
          <SymbolTile key={i} symbol={id} />
        ))}
      </div>
      {landCount > 0 && <span key={landCount} className={styles.flash} />}
      <span className={styles.ring} />
    </div>
  )
}
