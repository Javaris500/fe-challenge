import type { ReactElement } from 'react'
import { SPIN_COST, type Phase, type SpinResult } from '@shared/game'
import { cx } from '../../../../shared/lib/format'
import { isJackpot } from '../../engine'
import { describeResult } from '../../resultCopy'
import styles from './ResultBanner.module.css'

export interface ResultBannerProps {
  phase: Phase
  result: SpinResult | null
  /** What the next spin costs: SPIN_COST per line */
  bet: number
  lines: number
  /** Short notes shown after the result, e.g. why auto-spin ended. */
  note: string | null
}

interface View {
  tone: 'neutral' | 'muted' | 'win' | 'jackpot'
  tag: string
  lead: string
  amount: string
  netChip: string | null
  live: string
}

function toView({ phase, result, bet, lines, note }: ResultBannerProps): View {
  if (phase === 'spinning') {
    return {
      tone: 'muted',
      tag: 'SPINNING',
      lead: 'Reels in motion…',
      amount: '',
      netChip: null,
      live: ''
    }
  }
  const cannotAfford = phase === 'gameOver'
  if (!result) {
    if (cannotAfford) {
      const lead = `A spin costs ${SPIN_COST} coins.`
      const amount = 'Not enough coins to spin.'
      return {
        tone: 'neutral',
        tag: 'HALT',
        lead,
        amount,
        netChip: null,
        live: `${lead} ${amount}`
      }
    }
    return {
      tone: 'neutral',
      tag: 'READY',
      lead:
        lines > 1
          ? `${lines} lines: each spin costs ${bet} coins.`
          : `Each spin costs ${bet} coins.`,
      amount: '',
      netChip: null,
      live: ''
    }
  }
  const copy = describeResult(result)
  const extras = [note, cannotAfford ? 'Not enough coins to spin again.' : null]
    .filter(Boolean)
    .join(' ')
  return {
    tone: isJackpot(result)
      ? 'jackpot'
      : result.outcome === 'win'
        ? 'win'
        : result.outcome === 'loss'
          ? 'muted'
          : 'neutral',
    tag: copy.tag,
    lead: copy.lead,
    // Middle dot so the note doesn't run into the result
    amount: extras ? `${copy.amount} · ${extras}` : copy.amount,
    netChip: copy.netChip,
    live: extras ? `${copy.live} ${extras}` : copy.live
  }
}

/** Payout and net after every spin. Only wins get amber. */
export function ResultBanner(props: ResultBannerProps): ReactElement {
  const view = toView(props)

  return (
    <div className={cx(styles.banner, styles[view.tone])}>
      <div className={styles.visual} aria-hidden="true">
        <span className={styles.tag}>{view.tag}</span>
        <span className={styles.lead}>{view.lead}</span>
        {view.amount && <span className={styles.amount}>{view.amount}</span>}
        {view.netChip && <span className={styles.net}>{view.netChip}</span>}
      </div>
      <div className="sr-only" role="status" aria-live="polite">
        {view.live}
      </div>
    </div>
  )
}
