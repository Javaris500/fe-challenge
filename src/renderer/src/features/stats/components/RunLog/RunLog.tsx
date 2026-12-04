import type { ReactElement, ReactNode } from 'react'
import type { RunLogEntry } from '@shared/game'
import { cx, signed } from '../../../../shared/lib/format'
import { Button } from '../../../../shared/ui'
import { SymbolTile, describeLogEntry } from '../../../slot-machine'
import styles from './RunLog.module.css'

export interface RunLogProps {
  /** Newest first. */
  entries: RunLogEntry[]
  onClear: () => void
  /** Extra header controls (collapse on desktop, close on phone). */
  actions?: ReactNode
}

export function RunLog({ entries, onClear, actions }: RunLogProps): ReactElement {
  return (
    <section className={styles.log} aria-label="Spin log">
      <header className={styles.header}>
        <span className={styles.title}>
          SPIN LOG <span className={styles.count}>{entries.length}</span>
        </span>
        {entries.length > 0 && (
          <Button variant="link" className={styles.clear} onClick={onClear}>
            Clear log
          </Button>
        )}
        {actions}
      </header>

      <div className={styles.scroll}>
        {entries.length === 0 ? (
          <p className={styles.empty}>No spins yet. Each spin is listed here, newest first.</p>
        ) : (
          <ol className={styles.rows}>
            {entries.map((entry) => (
              <li key={entry.spinNumber} className={styles.row}>
                <span className={styles.number} title="Spin number">
                  {entry.spinNumber}
                </span>
                <span className={styles.tiles}>
                  {entry.reels.map((symbol, i) => (
                    <SymbolTile key={i} symbol={symbol} size="chip" />
                  ))}
                </span>
                <span className={cx(styles.outcome, entry.outcome === 'loss' && styles.quiet)}>
                  {describeLogEntry(entry)}
                </span>
                <span className={cx(styles.net, styles[entry.outcome])}>{signed(entry.net)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
