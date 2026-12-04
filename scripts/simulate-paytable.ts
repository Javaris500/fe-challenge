/**
 * Plays many full games with the real engine and reports how long they last.
 *
 *   yarn simulate                 # 20,000 games, seed 1
 *   yarn simulate --games 50000 --seed 7
 *
 * The exact return comes from calculateOdds; game length can only be measured
 * by playing, because it depends on the order of wins and losses.
 */
import { SPIN_COST, STARTING_CREDITS } from '@shared/game'
import {
  calculateOdds,
  createSeededRandom,
  createSpin,
  gameReducer,
  initialGameState
} from '@renderer/features/slot-machine/engine'

/** A game still running after this many spins is counted as never ending */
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
const random = createSeededRandom(seed)

const lengths: number[] = []
const peaks: number[] = []
let capped = 0

for (let g = 0; g < games; g++) {
  let state = gameReducer(initialGameState, { type: 'SESSION_STARTED', startedAt: 0 })
  while (state.phase !== 'gameOver' && state.totalSpins < SPIN_CAP) {
    state = gameReducer(state, { type: 'SPIN_STARTED', result: createSpin(random) })
    state = gameReducer(state, { type: 'SPIN_SETTLED' })
  }
  if (state.phase !== 'gameOver') capped++
  lengths.push(state.totalSpins)
  peaks.push(state.bestBalance)
}

lengths.sort((a, b) => a - b)
peaks.sort((a, b) => a - b)
const odds = calculateOdds()
const pct = (n: number): string => `${(n * 100).toFixed(1)}%`
const mean = lengths.reduce((s, n) => s + n, 0) / games

console.log(`Agent Forge paytable — ${games.toLocaleString()} games, seed ${seed}`)
console.log(`Start ${STARTING_CREDITS} credits, ${SPIN_COST} per spin\n`)
console.log('Exact odds (all 27 results)')
console.log(
  `  Return to player   ${pct(odds.returnToPlayer)}  (${odds.expectedPayout.toFixed(3)} credits per spin)`
)
console.log(`  Pays something     ${pct(odds.hitRate)} of spins`)
console.log(`  Comes out ahead    ${pct(odds.winRate)} of spins\n`)
console.log('Game length (spins until Game Over)')
console.log(`  Median ${percentile(lengths, 0.5)} · mean ${mean.toFixed(1)}`)
console.log(
  `  10th percentile ${percentile(lengths, 0.1)} · 90th percentile ${percentile(lengths, 0.9)}`
)
console.log(`  Never ended within ${SPIN_CAP.toLocaleString()} spins: ${pct(capped / games)}\n`)
console.log('Best balance reached in a game')
console.log(`  Median ${percentile(peaks, 0.5)} · 90th percentile ${percentile(peaks, 0.9)}`)
