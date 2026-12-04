import { useState } from 'react'
import type { ReactElement } from 'react'
import { LINE_OPTIONS, LINE_PRICES, type LineCount } from '@shared/game'
import { cx } from '../../../../shared/lib/format'
import { Button, Popover } from '../../../../shared/ui'
import styles from './LinesControl.module.css'

export interface LinesControlProps {
  lines: LineCount
  credits: number
  /** False while a spin or auto-spin is running */
  enabled: boolean
  onChange: (lines: LineCount) => void
}

const WHERE: Record<LineCount, string> = {
  1: 'the middle row',
  3: 'every row',
  5: 'every row and both diagonals'
}

const plural = (n: number): string => `${n} ${n === 1 ? 'line' : 'lines'}`

/** "1 line ▾" opens a picker for 1, 3 or 5 lines. Lines the player can't afford are disabled. */
export function LinesControl({
  lines,
  credits,
  enabled,
  onChange
}: LinesControlProps): ReactElement {
  const [open, setOpen] = useState(false)

  const pick = (n: LineCount): void => {
    onChange(n)
    setOpen(false)
  }

  return (
    <div className={styles.control}>
      <Button
        size="lg"
        className={cx(styles.trigger, lines > 1 && styles.active)}
        onClick={() => setOpen((o) => !o)}
        disabled={!enabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Lines: ${lines}. Change lines`}
      >
        {plural(lines)} ▾
      </Button>

      <Popover open={open} onClose={() => setOpen(false)} label="Lines" screenLabel="Lines popover">
        <div className={styles.heading}>LINES</div>
        <div role="radiogroup" aria-label="Lines to play" className={styles.options}>
          {LINE_OPTIONS.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={lines === n}
              className={cx(styles.option, lines === n && styles.optionOn)}
              disabled={LINE_PRICES[n] > credits}
              onClick={() => pick(n)}
              data-autofocus={lines === n ? true : undefined}
            >
              <span className={styles.count}>{n}</span>
              <span className={styles.cost}>{LINE_PRICES[n]} coins</span>
            </button>
          ))}
        </div>
        <ul className={styles.legend}>
          {LINE_OPTIONS.map((n) => (
            <li key={n}>
              <span className={styles.legendCount}>{n}</span> pays on {WHERE[n]}
            </li>
          ))}
        </ul>
        <p className={styles.note}>
          Each line pays on its own, so more lines means more ways to win. Extra lines cost a bit
          more than 10 coins each, so over time they return less.
        </p>
      </Popover>
    </div>
  )
}
