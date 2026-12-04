import type { Reels, SymbolId } from '@shared/game'
import { cryptoRandom, pickWeighted, type RandomFn, type Weighted } from './rng'

export type ReelWeights = Record<SymbolId, number>

/**
 * How often each symbol lands on a reel. Equal weights keep the odds easy to
 * reason about (27 equally likely results) and give the 79.6% return the
 * paytable was designed for. Changing a weight changes the return, so
 * re-run `yarn simulate` after any change.
 */
export const REEL_WEIGHTS: ReelWeights = { agent: 1, token: 1, prompt: 1 }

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
