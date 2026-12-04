import type { ReactElement, ReactNode } from 'react'
import type { SessionSummary } from '@shared/game'
import { formatPercent } from '../../../../shared/lib/format'
import { Button } from '../../../../shared/ui'
import type { PlayerStatsData } from '../../hooks/usePlayerStats'
import styles from './StatsPanel.module.css'

export interface StatsPanelProps {
  summary: SessionSummary
  /** The player's saved totals across every game. */
  allTime: PlayerStatsData
  onOpenLeaderboard: () => void
  /** Extra header controls (close on phone). */
  actions?: ReactNode
}

function allTimeLine(allTime: PlayerStatsData): string {
  if (allTime.status === 'error') return 'All-time stats are unavailable.'
  if (allTime.status === 'loading' || !allTime.stats) return 'All time: loading…'
  const { gamesPlayed, totalSpins, highestBalance } = allTime.stats
  return `All time: ${gamesPlayed} games · ${totalSpins} spins · top balance ${highestBalance}`
}

export function StatsPanel({
  summary,
  allTime,
  onOpenLeaderboard,
  actions
}: StatsPanelProps): ReactElement {
  const played = summary.totalSpins > 0
  const cells: Array<[string, string]> = [
    ['Total spins', String(summary.totalSpins)],
    ['Win rate', played ? formatPercent(summary.winRate) : '—'],
    ['Best win', summary.bestWin > 0 ? String(summary.bestWin) : '—'],
    ['Best balance', String(summary.bestBalance)]
  ]

  return (
    <section className={styles.stats} aria-label="Stats">
      <header className={styles.header}>
        <span className={styles.title}>STATS</span>
        {actions}
      </header>
      <div className={styles.body}>
        <dl className={styles.grid}>
          {cells.map(([label, value]) => (
            <div key={label} className={styles.cell}>
              <dd className={styles.value}>{value}</dd>
              <dt className={styles.label}>{label}</dt>
            </div>
          ))}
        </dl>
        <p className={styles.allTime}>{allTimeLine(allTime)}</p>
        <Button block className={styles.link} onClick={onOpenLeaderboard}>
          <span>Leaderboard</span>
          <span className={styles.hint}>Top 10 →</span>
        </Button>
      </div>
    </section>
  )
}
