import type { SpinResult } from '@shared/game'
import { evaluateSpin } from './payout'
import { spinReels } from './reels'
import { cryptoRandom, type RandomFn } from './rng'

/** Decide a whole spin up front: pick the reels, then score them */
export function createSpin(random: RandomFn = cryptoRandom): SpinResult {
  return evaluateSpin(spinReels(random))
}
