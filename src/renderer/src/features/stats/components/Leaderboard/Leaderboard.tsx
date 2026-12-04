import type { ReactElement } from 'react'
import type { LeaderboardEntry } from '@shared/api'
import type { LoadStatus } from '../../../../shared/lib/loadStatus'
import { cx } from '../../../../shared/lib/format'
import { Button, Dialog, IconButton } from '../../../../shared/ui'
import styles from './Leaderboard.module.css'

export interface LeaderboardProps {
  open: boolean
  status: LoadStatus
  /** Already sorted by best balance, at most 10. */
  entries: LeaderboardEntry[]
  /** Marks the current player's row with a "YOU" tag. */
  playerName: string | null
  onClose: () => void
  onRetry: () => void
}

const SKELETON_ROWS = 5

export function Leaderboard({
  open,
  status,
  entries,
  playerName,
  onClose,
  onRetry
}: LeaderboardProps): ReactElement {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      labelledBy="leaderboard-title"
      size="lg"
      layer="top"
      screenLabel="Leaderboard"
    >
      <header className={styles.header}>
        <div>
          <h2 id="leaderboard-title" className={styles.title}>
            Leaderboard
          </h2>
          <p className={styles.subtitle}>Top 10 by best balance</p>
        </div>
        <IconButton label="Close leaderboard" onClick={onClose} data-autofocus>
          ×
        </IconButton>
      </header>

      <div className={cx(styles.columns, styles.head)} aria-hidden="true">
        <span>#</span>
        <span>PLAYER</span>
        <span className={styles.right}>BEST</span>
        <span className={styles.right}>SPINS</span>
      </div>

      <div className={styles.body}>
        {status === 'loading' && (
          <div role="status" aria-label="Loading scores">
            {Array.from({ length: SKELETON_ROWS }, (_, i) => (
              <div key={i} className={cx(styles.columns, styles.row)}>
                <span className={styles.rank} />
                <span className={styles.bone} />
                <span className={cx(styles.bone, styles.boneShort)} />
                <span className={cx(styles.bone, styles.boneShort)} />
              </div>
            ))}
            <p className={styles.message}>Loading scores…</p>
          </div>
        )}

        {status === 'error' && (
          <div className={styles.message} role="status">
            <p>The leaderboard couldn&apos;t be loaded. Your game is not affected.</p>
            <Button className={styles.retry} onClick={onRetry}>
              Try again
            </Button>
          </div>
        )}

        {status === 'ready' && entries.length === 0 && (
          <p className={styles.message}>No scores yet. Finish a run to appear here.</p>
        )}

        {status === 'ready' && entries.length > 0 && (
          <ol>
            {entries.map((entry, i) => {
              const you = entry.name === playerName
              return (
                <li
                  key={`${entry.name}-${i}`}
                  className={cx(styles.columns, styles.row, you && styles.you)}
                >
                  <span className={cx(styles.rank, i === 0 && styles.first)}>{i + 1}</span>
                  <span className={styles.player}>
                    <span className={styles.name}>{entry.name}</span>
                    {you && <span className={styles.youTag}>YOU</span>}
                  </span>
                  <span className={cx(styles.best, styles.right)}>{entry.highest_balance}</span>
                  <span className={cx(styles.spins, styles.right)}>{entry.total_spins}</span>
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </Dialog>
  )
}
