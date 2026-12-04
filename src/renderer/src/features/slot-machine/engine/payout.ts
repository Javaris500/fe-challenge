import { SPIN_COST, type Outcome, type Reels, type SpinResult, type SymbolId } from '@shared/game'
import { JACKPOT_PAYOUT, NO_RULE_ID, PAYTABLE, type PaytableRule } from './paytable'

type SymbolCounts = Record<SymbolId, number>

export function countSymbols(reels: Reels): SymbolCounts {
  const counts: SymbolCounts = { agent: 0, token: 0, prompt: 0 }
  for (const symbol of reels) counts[symbol] += 1
  return counts
}

/** The paytable row these reels hit, in any order, or undefined */
export function findRule(
  reels: Reels,
  paytable: readonly PaytableRule[] = PAYTABLE
): PaytableRule | undefined {
  const counts = countSymbols(reels)
  return paytable.find((rule) =>
    (Object.keys(counts) as SymbolId[]).every(
      (symbol) => counts[symbol] === (rule.counts[symbol] ?? 0)
    )
  )
}

/** Credits paid back for these reels (before the spin cost is subtracted) */
export function calculatePayout(
  reels: Reels,
  paytable: readonly PaytableRule[] = PAYTABLE
): number {
  return findRule(reels, paytable)?.payout ?? 0
}

/** A spin is only a win if it comes out ahead; getting the bet back is break-even */
export function outcomeFor(net: number): Outcome {
  if (net > 0) return 'win'
  if (net === 0) return 'breakEven'
  return 'loss'
}

export function isJackpot(result: SpinResult): boolean {
  return result.outcome === 'win' && result.payout >= JACKPOT_PAYOUT
}

/** Score a finished spin: payout, net and outcome */
export function evaluateSpin(
  reels: Reels,
  bet: number = SPIN_COST,
  paytable: readonly PaytableRule[] = PAYTABLE
): SpinResult {
  const rule = findRule(reels, paytable)
  const payout = rule?.payout ?? 0
  const net = payout - bet
  return { reels, bet, payout, net, outcome: outcomeFor(net), ruleId: rule?.id ?? NO_RULE_ID }
}

/**
 * Rebuilds a SpinResult from a saved spin. Keeps the saved payout even if the
 * paytable has changed since; the database is what actually happened.
 */
export function restoreSpin(reels: Reels, bet: number, payout: number): SpinResult {
  const net = payout - bet
  return {
    reels,
    bet,
    payout,
    net,
    outcome: outcomeFor(net),
    ruleId: findRule(reels)?.id ?? NO_RULE_ID
  }
}
