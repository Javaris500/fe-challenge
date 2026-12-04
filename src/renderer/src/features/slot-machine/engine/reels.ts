import type { Reels, SymbolId } from '@shared/game'
import { cryptoRandom, pickWeighted, type RandomFn, type Weighted } from './rng'

export type ReelWeights = Record<SymbolId, number>

/**
 * Agents come up slightly less often (9 in 29 instead of 1 in 3), which takes
 * the return from 79.6% to 74.4% without touching the brief's payouts.
 * Re-run `yarn simulate` if you change these.
 */
export const REEL_WEIGHTS: ReelWeights = { agent: 9, token: 10, prompt: 10 }

export function toWeightedSymbols(weights: ReelWeights): Weighted<SymbolId>[] {
  return (Object.keys(weights) as SymbolId[]).map((value) => ({ value, weight: weights[value] }))
}

/** Pick an independent symbol for each of the 3 reels */
export function spinReels(
  random: RandomFn = cryptoRandom,
  weights: ReelWeights = REEL_WEIGHTS
): Reels {
  const symbols = toWeightedSymbols(weights)
  return [
    pickWeighted(symbols, random),
    pickWeighted(symbols, random),
    pickWeighted(symbols, random)
  ]
}
