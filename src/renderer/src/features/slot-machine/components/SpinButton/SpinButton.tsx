import type { ReactElement } from 'react'
import type { Phase } from '@shared/game'
import { cx } from '../../../../shared/lib/format'
import styles from './SpinButton.module.css'

export interface SpinButtonProps {
  phase: Phase
  bet: number
  /** From the game hook: idle and able to afford the bet. */
  canSpin: boolean
  /** Auto-spin owns the reels; the button shows AUTO and is disabled. */
  autoActive: boolean
  onRun: () => void
}

/** The one primary action. A native button, so Space and Enter run a spin when it has focus. */
export function SpinButton({
  phase,
  bet,
  canSpin,
  autoActive,
  onRun
}: SpinButtonProps): ReactElement {
  const spinning = phase === 'spinning'
  const disabled = !canSpin || autoActive
  const label = autoActive ? 'AUTO' : spinning ? 'RUNNING' : 'RUN'

  return (
    <button
      type="button"
      className={cx(styles.button, spinning && styles.spinning, autoActive && styles.auto)}
      disabled={disabled}
      onClick={onRun}
      aria-label={`${label}, costs ${bet} coins`}
    >
      <span className={styles.fill} aria-hidden="true" />
      <span className={styles.text}>{label}</span>
      <span className={styles.text}>−{bet}</span>
    </button>
  )
}
