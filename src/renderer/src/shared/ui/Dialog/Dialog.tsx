import { useRef } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { cx } from '../../lib/format'
import { useFocusTrap } from '../useFocusTrap'
import styles from './Dialog.module.css'

export interface DialogProps {
  open: boolean
  /** Omit to make the dialog non-dismissable (Game Over). */
  onClose?: () => void
  labelledBy: string
  size?: 'md' | 'lg'
  /** 'top' sits above other dialogs (leaderboard over Game Over). */
  layer?: 'base' | 'top'
  screenLabel?: string
  children: ReactNode
}

/** Centred on desktop; full screen on narrow windows. Traps focus, closes on Esc. */
export function Dialog({
  open,
  onClose,
  labelledBy,
  size = 'md',
  layer = 'base',
  screenLabel,
  children
}: DialogProps): ReactElement | null {
  const panelRef = useRef<HTMLDivElement>(null)
  useFocusTrap(panelRef, open, onClose)

  if (!open) return null

  return (
    <div className={cx(styles.root, layer === 'top' && styles.top)}>
      <div className={styles.scrim} onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        data-screen-label={screenLabel}
        className={cx(styles.panel, styles[size])}
      >
        {children}
      </div>
    </div>
  )
}
