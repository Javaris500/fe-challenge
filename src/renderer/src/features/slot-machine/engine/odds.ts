import { SPIN_COST, type Reels, type SymbolId } from '@shared/game'
import { calculatePayout } from './payout'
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
}

/** Exact odds. There are only 27 reel results, so it just walks them all. */
export function calculateOdds(
  paytable: readonly PaytableRule[] = PAYTABLE,
  weights: ReelWeights = REEL_WEIGHTS,
  bet: number = SPIN_COST
): PaytableOdds {
  const symbols = Object.keys(weights) as SymbolId[]
  const total = symbols.reduce((sum, s) => sum + weights[s], 0)
  const p = (s: SymbolId): number => weights[s] / total

  let expectedPayout = 0
  let hitRate = 0
  let winRate = 0

  for (const a of symbols) {
    for (const b of symbols) {
      for (const c of symbols) {
        const reels: Reels = [a, b, c]
        const probability = p(a) * p(b) * p(c)
        const payout = calculatePayout(reels, paytable)
        expectedPayout += probability * payout
        if (payout > 0) hitRate += probability
        if (payout > bet) winRate += probability
      }
    }
  }

  return { expectedPayout, returnToPlayer: expectedPayout / bet, hitRate, winRate }
}
