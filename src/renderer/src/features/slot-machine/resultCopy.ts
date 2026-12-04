import type { RunLogEntry, SpinResult } from '@shared/game'
import { PAYTABLE, findRule, isJackpot } from './engine'

const MINUS = '\u2212'

export interface ResultCopy {
  tag: string
  lead: string
  amount: string
  /** Shown only on net-positive spins. */
  netChip: string | null
  /** The full sentence announced to screen readers. */
  live: string
}

function ruleLabel(ruleId: string): string {
  return PAYTABLE.find((rule) => rule.id === ruleId)?.label ?? 'Win'
}

/** User-facing words for a settled spin, built from the SpinResult alone. */
export function describeResult(result: SpinResult): ResultCopy {
  if (result.outcome === 'win') {
    const name = ruleLabel(result.ruleId)
    const jackpot = isJackpot(result)
    return {
      tag: jackpot ? 'JACKPOT' : 'WIN',
      lead: `${name}!`,
      amount: `+${result.payout} coins`,
      netChip: `net +${result.net}`,
      live: `${jackpot ? 'Jackpot! ' : ''}${name}! +${result.payout} coins (net +${result.net})`
    }
  }
  if (result.outcome === 'breakEven') {
    return {
      tag: 'EVEN',
      lead: 'Break even.',
      amount: `Your ${result.bet} coins came back.`,
      netChip: null,
      live: `Break even. Your ${result.bet} coins came back.`
    }
  }
  return {
    tag: 'LOSS',
    lead: 'No match.',
    amount: `${MINUS}${result.bet} coins.`,
    netChip: null,
    live: `No match. ${MINUS}${result.bet} coins.`
  }
}

/** Short outcome label for a run-log row. */
export function describeLogEntry(entry: RunLogEntry): string {
  if (entry.outcome === 'win') return findRule(entry.reels)?.label ?? 'Win'
  return entry.outcome === 'breakEven' ? 'Break even' : 'No match'
}
