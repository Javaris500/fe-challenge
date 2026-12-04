import { useRef } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { cx } from '../../lib/format'
import { useFocusTrap } from '../useFocusTrap'
import styles from './Popover.module.css'

export interface PopoverProps {
  open: boolean
  onClose: () => void
  label: string
  /** Where the panel sits relative to its positioned parent. */
  placement?: 'above' | 'below'
  size?: 'md' | 'sm'
  screenLabel?: string
  children: ReactNode
}

/** Anchored to the nearest positioned ancestor. Traps focus; closes on Esc or outside click. */
export function Popover({
  open,
  onClose,
  label,
  placement = 'above',
  size = 'md',
  screenLabel,
  children
}: PopoverProps): ReactElement | null {
  const panelRef = useRef<HTMLDivElement>(null)
  useFocusTrap(panelRef, open, onClose)

  if (!open) return null

  return (
    <>
      <div className={styles.scrim} onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-label={label}
        data-screen-label={screenLabel}
        className={cx(styles.panel, styles[placement], styles[size])}
      >
        {children}
      </div>
    </>
  )
}
