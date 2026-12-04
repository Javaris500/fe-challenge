import type { ReactElement } from 'react'
import type { LeaderboardEntry } from '@shared/api'
import type { SessionSummary } from '@shared/game'
import { formatClock } from '../../../../shared/lib/format'
import { Button, Dialog } from '../../../../shared/ui'
import { BalanceChart } from '../BalanceChart/BalanceChart'
import styles from './GameOverPanel.module.css'

export interface GameOverPanelProps {
  open: boolean
  summary: SessionSummary
  /** Balance at the start, then after each spin */
  history: number[]
  /** Top of the leaderboard; the first three are previewed. */
  leaderboard: LeaderboardEntry[]
  onRestart: () => void
  onOpenLeaderboard: () => void
}

const PREVIEW_ROWS = 3

export function GameOverPanel({
  open,
  summary,
  history,
  leaderboard,
  onRestart,
  onOpenLeaderboard
}: GameOverPanelProps): ReactElement {
  const rows: Array<[string, string]> = [
    ['Final coins', String(summary.credits)],
    ['Best balance', String(summary.bestBalance)],
    ['Spins', String(summary.totalSpins)],
    ['Best win', summary.bestWin > 0 ? String(summary.bestWin) : '—'],
    ['Time', formatClock(summary.elapsedMs)]
  ]
  const preview = leaderboard.slice(0, PREVIEW_ROWS)

  return (
    <Dialog open={open} labelledBy="game-over-title" screenLabel="Game Over">
      <div className={styles.panel}>
        <h2 id="game-over-title" className={styles.title}>
          Game Over
        </h2>
        <p className={styles.subtitle}>OUT OF COMPUTE</p>

        <dl className={styles.summary}>
          {rows.map(([label, value]) => (
            <div key={label} className={styles.pair}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <BalanceChart history={history} />

        {preview.length > 0 && (
          <ol className={styles.preview} aria-label="Leaderboard preview">
            {preview.map((entry, i) => (
              <li key={`${entry.name}-${i}`} className={styles.previewRow}>
                <span className={styles.rank}>{i + 1}</span>
                <span className={styles.name}>{entry.name}</span>
                <span className={styles.best}>{entry.highest_balance}</span>
              </li>
            ))}
          </ol>
        )}

        <div className={styles.actions}>
          <Button variant="primary" size="lg" block onClick={onRestart} data-autofocus>
            Restart Game
          </Button>
          <Button block onClick={onOpenLeaderboard}>
            View leaderboard
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
