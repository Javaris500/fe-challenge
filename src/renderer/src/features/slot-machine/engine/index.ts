/**
 * The slot machine's game logic: plain TypeScript with no React, Electron or
 * database code, so all of it runs and is tested on its own.
 */
export { PAYTABLE, NO_RULE_ID, type PaytableRule } from './paytable'
export {
  calculatePayout,
  countSymbols,
  evaluateSpin,
  findRule,
  outcomeFor,
  restoreSpin
} from './payout'
export { cryptoRandom, createSeededRandom, pickWeighted, type RandomFn, type Weighted } from './rng'
export { REEL_WEIGHTS, spinReels, type ReelWeights } from './reels'
export { calculateOdds, type PaytableOdds } from './odds'
export { createSpin } from './spin'
export {
  INITIAL_REELS,
  canSpin,
  gameReducer,
  initialGameState,
  selectSessionSummary,
  sessionNet,
  winRate,
  type GameAction,
  type GameState
} from './reducer'
