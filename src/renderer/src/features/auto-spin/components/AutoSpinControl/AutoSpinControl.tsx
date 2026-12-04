import { useState } from 'react'
import type { ChangeEvent, ReactElement } from 'react'
import type { AutoSpinState } from '@shared/game'
import { cx } from '../../../../shared/lib/format'
import { Button, Popover } from '../../../../shared/ui'
import { AUTO_SPIN_COUNTS, BIG_WIN_PAYOUT, type AutoSpinCount } from '../../autoSpin'
import styles from './AutoSpinControl.module.css'

export interface AutoSpinControlProps {
  auto: AutoSpinState
  credits: number
  /** What each spin costs at the current lines */
  bet: number
  /** False while a spin is running or the player cannot afford one. */
  canOpen: boolean
  onOpen: () => void
  onCancel: () => void
  onStart: (total: AutoSpinCount, stopBelow: number | null) => void
  onStop: () => void
}

/** "Auto ▾" opens the setup popover; while running the same button reads "Auto 3/10 · Stop". */
export function AutoSpinControl({
  auto,
  credits,
  bet,
  canOpen,
  onOpen,
  onCancel,
  onStart,
  onStop
}: AutoSpinControlProps): ReactElement {
  const [total, setTotal] = useState<AutoSpinCount>(auto.total)
  const [stopText, setStopText] = useState('')

  const running = auto.status === 'running'
  const stopping = auto.status === 'stopping'
  const configuring = auto.status === 'configuring'
  const label = running
    ? `Auto ${auto.completed}/${auto.total} · Stop`
    : stopping
      ? 'Stopping…'
      : 'Auto ▾'

  const handleClick = (): void => {
    if (running) onStop()
    else if (configuring) onCancel()
    else if (!stopping) onOpen()
  }

  const handleStopText = (event: ChangeEvent<HTMLInputElement>): void => {
    setStopText(event.target.value.replace(/\D/g, ''))
  }

  const handleStart = (): void => {
    const limit = parseInt(stopText, 10)
    onStart(total, Number.isNaN(limit) ? null : limit)
  }

  return (
    <div className={styles.control}>
      <Button
        size="lg"
        className={cx(styles.trigger, (running || stopping) && styles.active)}
        onClick={handleClick}
        disabled={stopping || (auto.status === 'off' && !canOpen)}
        aria-haspopup="dialog"
        aria-expanded={configuring}
        aria-label={
          running ? `Stop auto-spin, ${auto.completed} of ${auto.total} done` : 'Auto-spin'
        }
      >
        {label}
      </Button>

      <Popover
        open={configuring}
        onClose={onCancel}
        label="Auto-spin"
        screenLabel="Auto-spin popover"
      >
        <div className={styles.heading}>AUTO-SPIN</div>
        <div role="radiogroup" aria-label="Number of spins" className={styles.counts}>
          {AUTO_SPIN_COUNTS.map((count) => (
            <button
              key={count}
              type="button"
              role="radio"
              aria-checked={total === count}
              className={cx(styles.count, total === count && styles.countOn)}
              onClick={() => setTotal(count)}
            >
              {count}
            </button>
          ))}
        </div>
        <p className={styles.note}>
          {total} spins cost up to {total * bet} coins. You have {credits}.
        </p>
        <label className={styles.field}>
          <span>
            Stop if coins drop below <span className={styles.optional}>(optional)</span>
          </span>
          <input
            className={styles.input}
            value={stopText}
            onChange={handleStopText}
            inputMode="numeric"
            maxLength={4}
            placeholder="No limit"
          />
        </label>
        <p className={styles.note}>
          Also stops on Game Over or when a line pays {BIG_WIN_PAYOUT} or more.
        </p>
        <Button
          variant="primary"
          block
          className={styles.start}
          onClick={handleStart}
          data-autofocus
        >
          Start {total} spins
        </Button>
      </Popover>
    </div>
  )
}
