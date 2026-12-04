/**
 * Plays lots of games with the real engine to see how long they last.
 *
 *   yarn simulate                 # 20,000 games, seed 1
 *   yarn simulate --games 50000 --seed 7
 *   yarn simulate --lines 5
 *
 * The return % is exact (calculateOdds). Game length depends on the order of
 * wins and losses, so that part has to be simulated.
 */
import { LINE_OPTIONS, LINE_PRICES, STARTING_CREDITS } from '@shared/game'
import {
  calculateLineOdds,
  calculateOdds,
  createSeededRandom,
  createSpin,
  gameReducer,
  initialGameState
} from '@renderer/features/slot-machine/engine'

/** Give up on a game after this many spins */
const SPIN_CAP = 10_000

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? fallback : Number(process.argv[i + 1])
}

function percentile(sorted: number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]
}

const games = arg('games', 20_000)
const seed = arg('seed', 1)
const lines = LINE_OPTIONS.find((n) => n === arg('lines', 1)) ?? 1
const random = createSeededRandom(seed)

const lengths: number[] = []
const peaks: number[] = []
let capped = 0

for (let g = 0; g < games; g++) {
  let state = gameReducer(initialGameState, { type: 'LINES_SET', lines })
  state = gameReducer(state, { type: 'SESSION_STARTED', startedAt: 0 })
  while (state.phase !== 'gameOver' && state.totalSpins < SPIN_CAP) {
    state = gameReducer(state, { type: 'SPIN_STARTED', result: createSpin(random, state.lines) })
    state = gameReducer(state, { type: 'SPIN_SETTLED' })
  }
  if (state.phase !== 'gameOver') capped++
  lengths.push(state.totalSpins)
  peaks.push(state.bestBalance)
}

lengths.sort((a, b) => a - b)
peaks.sort((a, b) => a - b)
const odds = lines === 1 ? calculateOdds() : calculateLineOdds(lines)
const pct = (n: number): string => `${(n * 100).toFixed(1)}%`
const mean = lengths.reduce((s, n) => s + n, 0) / games

console.log(`Agent Forge paytable — ${games.toLocaleString()} games, seed ${seed}`)
console.log(
  `Start ${STARTING_CREDITS} credits, ${lines} line(s) for ${LINE_PRICES[lines]}, fewer once coins run short\n`
)
console.log(`Exact odds (all ${lines === 1 ? 27 : 3 ** 9} results)`)
console.log(
  `  Return to player   ${pct(odds.returnToPlayer)}  (${odds.expectedPayout.toFixed(3)} credits per ${LINE_PRICES[lines]}-credit spin)`
)
console.log(`  Pays something     ${pct(odds.hitRate)} of spins`)
console.log(`  Comes out ahead    ${pct(odds.winRate)} of spins`)
console.log(`  Volatility         ±${odds.stdDev.toFixed(1)} credits per spin (std dev)\n`)
console.log('Game length (spins until Game Over)')
console.log(`  Median ${percentile(lengths, 0.5)} · mean ${mean.toFixed(1)}`)
console.log(
  `  10th percentile ${percentile(lengths, 0.1)} · 90th percentile ${percentile(lengths, 0.9)}`
)
console.log(`  Never ended within ${SPIN_CAP.toLocaleString()} spins: ${pct(capped / games)}\n`)
console.log('Best balance reached in a game')
console.log(`  Median ${percentile(peaks, 0.5)} · 90th percentile ${percentile(peaks, 0.9)}`)
