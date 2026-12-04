import {
  LINE_PRICES,
  SPIN_COST,
  type Grid,
  type LineCount,
  type Reels,
  type SymbolId
} from '@shared/game'
import { calculatePayout, findRule, scoreLines } from './payout'
import { PAYTABLE, type PaytableRule } from './paytable'
import { REEL_WEIGHTS, type ReelWeights } from './reels'

export interface PaytableOdds {
  /** Average payout per spin, in credits */
  expectedPayout: number
  /** Expected payout ÷ spin cost */
  returnToPlayer: number
  /** Chance that a spin pays anything */
  hitRate: number
  /** Chance that a spin comes out ahead */
  winRate: number
  /** Volatility: the standard deviation of a spin's payout, in credits */
  stdDev: number
}

function spread(expected: number, expectedSquare: number): number {
  return Math.sqrt(Math.max(0, expectedSquare - expected ** 2))
}

type Visit = (reels: Reels, probability: number) => void

/** Calls `visit` for each of the 27 reel results with its probability */
function forEachResult(weights: ReelWeights, visit: Visit): void {
  const symbols = Object.keys(weights) as SymbolId[]
  const total = symbols.reduce((sum, s) => sum + weights[s], 0)
  const p = (s: SymbolId): number => weights[s] / total
  for (const a of symbols) {
    for (const b of symbols) {
      for (const c of symbols) visit([a, b, c], p(a) * p(b) * p(c))
    }
  }
}

/** Exact odds. There are only 27 reel results, so it just walks them all. */
export function calculateOdds(
  paytable: readonly PaytableRule[] = PAYTABLE,
  weights: ReelWeights = REEL_WEIGHTS,
  bet: number = SPIN_COST
): PaytableOdds {
  let expectedPayout = 0
  let expectedSquare = 0
  let hitRate = 0
  let winRate = 0

  forEachResult(weights, (reels, probability) => {
    const payout = calculatePayout(reels, paytable)
    expectedPayout += probability * payout
    expectedSquare += probability * payout ** 2
    if (payout > 0) hitRate += probability
    if (payout > bet) winRate += probability
  })

  return {
    expectedPayout,
    returnToPlayer: expectedPayout / bet,
    hitRate,
    winRate,
    stdDev: spread(expectedPayout, expectedSquare)
  }
}

/** The chance of each paytable row hitting on one spin, keyed by rule id */
export function calculateRuleChances(
  paytable: readonly PaytableRule[] = PAYTABLE,
  weights: ReelWeights = REEL_WEIGHTS
): Record<string, number> {
  const chances: Record<string, number> = Object.fromEntries(paytable.map((r) => [r.id, 0]))
  forEachResult(weights, (reels, probability) => {
    const rule = findRule(reels, paytable)
    if (rule) chances[rule.id] += probability
  })
  return chances
}

/**
 * Exact odds for a spin of 1, 3 or 5 lines, over every possible grid (3^9 of
 * them). Return per line is the same at any line count; what changes is how
 * often a spin pays something, and how much it swings.
 */
export function calculateLineOdds(
  lines: LineCount,
  paytable: readonly PaytableRule[] = PAYTABLE,
  weights: ReelWeights = REEL_WEIGHTS
): PaytableOdds {
  const symbols = Object.keys(weights) as SymbolId[]
  const total = symbols.reduce((sum, s) => sum + weights[s], 0)
  const k = symbols.length
  const bet = LINE_PRICES[lines]
  const cells = 9
  let expectedPayout = 0
  let expectedSquare = 0
  let hitRate = 0
  let winRate = 0

  for (let n = 0; n < k ** cells; n++) {
    const picked: SymbolId[] = []
    let probability = 1
    for (let c = 0, rest = n; c < cells; c++, rest = Math.floor(rest / k)) {
      const symbol = symbols[rest % k]
      picked.push(symbol)
      probability *= weights[symbol] / total
    }
    const grid = [picked.slice(0, 3), picked.slice(3, 6), picked.slice(6, 9)] as Grid
    const payout = scoreLines(grid, lines, paytable).reduce((sum, w) => sum + w.payout, 0)
    expectedPayout += probability * payout
    expectedSquare += probability * payout ** 2
    if (payout > 0) hitRate += probability
    if (payout > bet) winRate += probability
  }

  return {
    expectedPayout,
    returnToPlayer: expectedPayout / bet,
    hitRate,
    winRate,
    stdDev: spread(expectedPayout, expectedSquare)
  }
}
