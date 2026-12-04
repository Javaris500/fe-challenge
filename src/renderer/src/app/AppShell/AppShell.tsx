import { useEffect, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import type { SaveStatus } from '@shared/game'
import { cx } from '../../shared/lib/format'
import { Button, Popover } from '../../shared/ui'
import styles from './AppShell.module.css'

export interface AppShellProps {
  playerName: string
  soundOn: boolean
  saveStatus: SaveStatus
  /** True while a spin or auto-spin is running: Switch and Restart are unavailable. */
  locked: boolean
  onSwitchPlayer: () => void
  onOpenPaytable: () => void
  onToggleSound: () => void
  onRestart: () => void
  onRetrySave: () => void
  /** The main column and the rail. */
  children: ReactNode
}

/** How long "Click again to restart" stays armed. */
const CONFIRM_MS = 3000

const SAVE_LABEL: Record<SaveStatus, string> = {
  saved: 'Saved',
  saving: 'Saving…',
  error: "Scores aren't saving. You can keep playing."
}

/** Header, body and footer. Desktop shows header buttons and a footer; phone folds them into a Menu. */
export function AppShell({
  playerName,
  soundOn,
  saveStatus,
  locked,
  onSwitchPlayer,
  onOpenPaytable,
  onToggleSound,
  onRestart,
  onRetrySave,
  children
}: AppShellProps): ReactElement {
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    if (!confirming) return
    const timer = setTimeout(() => setConfirming(false), CONFIRM_MS)
    return (): void => clearTimeout(timer)
  }, [confirming])

  const handleRestart = (): void => {
    if (locked) return
    if (!confirming) {
      setConfirming(true)
      return
    }
    setConfirming(false)
    setMenuOpen(false)
    onRestart()
  }

  const fromMenu = (action: () => void) => (): void => {
    setMenuOpen(false)
    action()
  }

  const soundLabel = soundOn ? 'Sound on' : 'Sound off'
  const restartLabel = confirming ? 'Click again to restart' : 'Restart Game'

  return (
    <div className={styles.shell} data-screen-label="Game">
      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.mark} aria-hidden="true">
            <i className={styles.agent} />
            <i className={styles.token} />
            <i className={styles.prompt} />
          </span>
          AGENT FORGE
        </div>

        <div className={styles.actions}>
          <Button onClick={onSwitchPlayer} disabled={locked} title="Switch player">
            <span className={styles.playerName}>{playerName}</span>
            <span className={styles.muted}>Switch</span>
          </Button>
          <Button onClick={onOpenPaytable}>
            <span className={styles.glyph} aria-hidden="true">
              i
            </span>
            Paytable
          </Button>
          <Button onClick={onToggleSound} aria-pressed={soundOn}>
            {soundLabel}
          </Button>
        </div>

        <div className={styles.menu}>
          <Button
            onClick={() => setMenuOpen((open) => !open)}
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
          >
            Menu
          </Button>
          <Popover
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            label="Menu"
            placement="below"
            size="sm"
          >
            <Button
              variant="ghost"
              className={styles.menuItem}
              onClick={fromMenu(onSwitchPlayer)}
              disabled={locked}
            >
              <span className={styles.playerName}>{playerName}</span>
              <span className={styles.muted}>Switch</span>
            </Button>
            <Button variant="ghost" className={styles.menuItem} onClick={fromMenu(onOpenPaytable)}>
              Paytable
            </Button>
            <Button
              variant="ghost"
              className={styles.menuItem}
              onClick={onToggleSound}
              aria-pressed={soundOn}
            >
              {soundLabel}
            </Button>
            <Button
              variant="ghost"
              className={styles.menuItem}
              onClick={handleRestart}
              disabled={locked}
            >
              {restartLabel}
            </Button>
          </Popover>
        </div>
      </header>

      {saveStatus === 'error' && (
        <div className={styles.saveBar} role="status">
          <span className={cx(styles.dot, styles.dotError)} aria-hidden="true" />
          <span className={styles.saveBarText}>{SAVE_LABEL.error}</span>
          <Button variant="link" onClick={onRetrySave}>
            Retry
          </Button>
        </div>
      )}

      <div className={styles.body}>{children}</div>

      <footer className={styles.footer}>
        <span className={cx(styles.save, saveStatus === 'error' && styles.saveError)} role="status">
          <span className={cx(styles.dot, styles[`dot-${saveStatus}`])} aria-hidden="true" />
          {SAVE_LABEL[saveStatus]}
          {saveStatus === 'error' && (
            <Button variant="link" onClick={onRetrySave}>
              Retry
            </Button>
          )}
        </span>
        <span>{soundLabel}</span>
        <span className={styles.footerEnd}>
          Space or Enter to spin
          <Button
            variant="link"
            className={cx(confirming && styles.armed)}
            onClick={handleRestart}
            disabled={locked}
          >
            {restartLabel}
          </Button>
        </span>
      </footer>
    </div>
  )
}
