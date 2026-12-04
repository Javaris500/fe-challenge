import { LINE_PRICES, type RunLogEntry, type SpinResult } from '@shared/game'
import { PAYTABLE, isJackpot } from './engine'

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

/** "3 Agents" for one paying line, "2 lines" for several */
function winName(result: SpinResult): string {
  const paid = result.lineWins.length
  return paid > 1 ? `${paid} lines` : ruleLabel(result.ruleId)
}

/** User-facing words for a settled spin, built from the SpinResult alone. */
export function describeResult(result: SpinResult): ResultCopy {
  if (result.outcome === 'win') {
    const name = winName(result)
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
  // A line paid, but less than the bet: say so, and still call it a loss
  if (result.payout > 0) {
    const lead = `${winName(result)} paid ${result.payout}.`
    const amount = `${MINUS}${-result.net} coins overall.`
    return { tag: 'LOSS', lead, amount, netChip: null, live: `${lead} ${amount}` }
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
  const name = entry.linesWon > 1 ? `${entry.linesWon} lines` : ruleLabel(entry.ruleId)
  if (entry.outcome === 'win') return name
  if (entry.outcome === 'breakEven') return 'Break even'
  // A line paid but less than the bet; the row's net shows the loss
  return entry.linesWon > 0 ? `Paid ${entry.net + LINE_PRICES[entry.lines]}` : 'No match'
}
