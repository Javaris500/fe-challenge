import type { LineCount, SpinResult } from '@shared/game'
import { evaluateLines } from './payout'
import { spinReels } from './reels'
import { cryptoRandom, type RandomFn } from './rng'

/**
 * Decide a whole spin up front: pick all three rows, then score the lines in
 * play. The middle row takes each spin's first three random numbers, the
 * same way a single-line spin always picked its reels.
 */
export function createSpin(random: RandomFn = cryptoRandom, lines: LineCount = 1): SpinResult {
  const middle = spinReels(random)
  const top = spinReels(random)
  const bottom = spinReels(random)
  return evaluateLines([top, middle, bottom], lines)
}
