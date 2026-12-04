/** Game logic only: no React, Electron or database, so it all runs in plain tests. */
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
export { calculateOdds, calculateRuleChances, type PaytableOdds } from './odds'
export { createSpin } from './spin'
export {
  INITIAL_REELS,
  canSpin,
  gameReducer,
  initialGameState,
  selectBalanceHistory,
  selectSessionSummary,
  sessionNet,
  winRate,
  type GameAction,
  type GameState
} from './reducer'
