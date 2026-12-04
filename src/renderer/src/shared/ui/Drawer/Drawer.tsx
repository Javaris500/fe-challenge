import { useRef } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { IconButton } from '../IconButton/IconButton'
import { useFocusTrap } from '../useFocusTrap'
import styles from './Drawer.module.css'

export interface DrawerProps {
  open: boolean
  onClose: () => void
  title: string
  screenLabel?: string
  children: ReactNode
}

/** Right-hand drawer on desktop, bottom sheet on narrow windows. The game stays visible behind it. */
export function Drawer({
  open,
  onClose,
  title,
  screenLabel,
  children
}: DrawerProps): ReactElement | null {
  const panelRef = useRef<HTMLDivElement>(null)
  useFocusTrap(panelRef, open, onClose)

  if (!open) return null

  return (
    <>
      <div className={styles.scrim} onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-screen-label={screenLabel}
        className={styles.panel}
      >
        <div className={styles.header}>
          <span className={styles.title}>{title}</span>
          <IconButton label={`Close ${title.toLowerCase()}`} onClick={onClose} data-autofocus>
            ×
          </IconButton>
        </div>
        <div className={styles.body}>{children}</div>
      </div>
    </>
  )
}
