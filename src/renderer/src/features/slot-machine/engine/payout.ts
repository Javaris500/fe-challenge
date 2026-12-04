import {
  LINE_OPTIONS,
  LINE_PRICES,
  SPIN_COST,
  type Grid,
  type LineCount,
  type LineWin,
  type Outcome,
  type Reels,
  type SpinResult,
  type SymbolId
} from '@shared/game'
import { activeLines, lineReels } from './paylines'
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

/** Jackpot means a line paid the top prize, not just a big total across lines */
export function isJackpot(result: SpinResult): boolean {
  return result.outcome === 'win' && result.lineWins.some((w) => w.payout >= JACKPOT_PAYOUT)
}

/** Every active line that pays, scored on its own */
export function scoreLines(
  grid: Grid,
  lines: LineCount,
  paytable: readonly PaytableRule[] = PAYTABLE
): LineWin[] {
  return activeLines(lines).flatMap((line) => {
    const rule = findRule(lineReels(grid, line), paytable)
    return rule && rule.payout > 0
      ? [{ lineId: line.id, ruleId: rule.id, payout: rule.payout }]
      : []
  })
}

function score(
  reels: Reels,
  grid: Grid | null,
  lines: LineCount,
  bet: number,
  payout: number,
  lineWins: LineWin[]
): SpinResult {
  const net = payout - bet
  const best = lineWins.reduce<LineWin | null>((a, w) => (a && a.payout >= w.payout ? a : w), null)
  return {
    reels,
    grid,
    lines,
    bet,
    payout,
    net,
    outcome: outcomeFor(net),
    ruleId: best?.ruleId ?? NO_RULE_ID,
    lineWins
  }
}

/** The middle line alone, as a list of line wins */
function middleWins(reels: Reels, paytable: readonly PaytableRule[]): LineWin[] {
  const rule = findRule(reels, paytable)
  return rule && rule.payout > 0 ? [{ lineId: 'middle', ruleId: rule.id, payout: rule.payout }] : []
}

/** Score a single-line spin from its three reels */
export function evaluateSpin(
  reels: Reels,
  bet: number = SPIN_COST,
  paytable: readonly PaytableRule[] = PAYTABLE
): SpinResult {
  const lineWins = middleWins(reels, paytable)
  return score(reels, null, 1, bet, calculatePayout(reels, paytable), lineWins)
}

/** Score a full grid across 1, 3 or 5 lines, at that line count's price */
export function evaluateLines(
  grid: Grid,
  lines: LineCount = 1,
  paytable: readonly PaytableRule[] = PAYTABLE
): SpinResult {
  const lineWins = scoreLines(grid, lines, paytable)
  const payout = lineWins.reduce((sum, w) => sum + w.payout, 0)
  return score(grid[1], grid, lines, LINE_PRICES[lines], payout, lineWins)
}

/**
 * The line count a bet pays for. Spins saved before LINE_PRICES cost 10 a line
 * (30 and 50), so those still read as 3 and 5. Anything else counts as 1 line.
 */
export function linesForBet(bet: number): LineCount {
  return (
    LINE_OPTIONS.find((n) => LINE_PRICES[n] === bet) ??
    LINE_OPTIONS.find((n) => n * SPIN_COST === bet) ??
    1
  )
}

/**
 * Rebuilds a SpinResult from a saved spin. Keeps the saved payout even if the
 * paytable has changed since; the database is what actually happened.
 */
export function restoreSpin(
  reels: Reels,
  bet: number,
  payout: number,
  grid: Grid | null = null
): SpinResult {
  const lines = linesForBet(bet)
  const lineWins = grid ? scoreLines(grid, lines) : middleWins(reels, PAYTABLE)
  return score(reels, grid, lines, bet, payout, lineWins)
}
