/** Game logic only: no React, Electron or database, so it all runs in plain tests. */
export { PAYTABLE, JACKPOT_PAYOUT, NO_RULE_ID, type PaytableRule } from './paytable'
export { PAYLINES, activeLines, lineReels, type Payline } from './paylines'
export {
  calculatePayout,
  countSymbols,
  evaluateLines,
  evaluateSpin,
  findRule,
  isJackpot,
  linesForBet,
  outcomeFor,
  restoreSpin,
  scoreLines
} from './payout'
export { cryptoRandom, createSeededRandom, pickWeighted, type RandomFn, type Weighted } from './rng'
export { REEL_WEIGHTS, spinReels, type ReelWeights } from './reels'
export { calculateLineOdds, calculateOdds, calculateRuleChances, type PaytableOdds } from './odds'
export { createSpin } from './spin'
export {
  INITIAL_REELS,
  affordableLines,
  canSpin,
  fillGrid,
  spinCost,
  gameReducer,
  initialGameState,
  selectBalanceHistory,
  selectSessionSummary,
  sessionNet,
  winRate,
  type GameAction,
  type GameState
} from './reducer'
