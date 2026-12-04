import { describe, expect, it } from 'vitest'
import type { SpinResult } from '@shared/game'
import { evaluateLines, evaluateSpin } from './payout'
import {
  canSpin,
  gameReducer,
  initialGameState,
  selectBalanceHistory,
  type GameAction,
  type GameState
} from './reducer'

const JACKPOT = evaluateSpin(['agent', 'agent', 'agent']) // pays 50
const MISS = evaluateSpin(['agent', 'token', 'prompt']) // pays 0

const run = (state: GameState, ...actions: GameAction[]): GameState =>
  actions.reduce(gameReducer, state)

const spin = (result: SpinResult): GameAction[] => [
  { type: 'SPIN_STARTED', result },
  { type: 'SPIN_SETTLED' }
]

const started = run(initialGameState, { type: 'SESSION_STARTED', startedAt: 0 })

describe('gameReducer', () => {
  it('takes the cost when a spin starts and pays out when it settles', () => {
    const spinning = gameReducer(started, { type: 'SPIN_STARTED', result: JACKPOT })
    expect(spinning).toMatchObject({ phase: 'spinning', credits: 90 })
    expect(canSpin(spinning)).toBe(false)

    const settled = gameReducer(spinning, { type: 'SPIN_SETTLED' })
    expect(settled).toMatchObject({ phase: 'idle', credits: 140, lastResult: JACKPOT })
    expect(settled.runLog[0]).toMatchObject({ spinNumber: 1, net: 40, outcome: 'win' })
  })

  it('ignores a second spin while one is revealing', () => {
    const spinning = gameReducer(started, { type: 'SPIN_STARTED', result: MISS })
    expect(gameReducer(spinning, { type: 'SPIN_STARTED', result: JACKPOT })).toBe(spinning)
  })

  it('ends the game once credits drop below the spin cost, and refuses further spins', () => {
    const over = run(started, ...Array.from({ length: 10 }, () => spin(MISS)).flat())
    expect(over).toMatchObject({ phase: 'gameOver', credits: 0 })
    expect(selectBalanceHistory(over)).toEqual([100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 0])
    expect(gameReducer(over, { type: 'SPIN_STARTED', result: JACKPOT })).toBe(over)
  })

  it('charges for every line and steps down to the lines the player can afford', () => {
    const miss = evaluateLines([MISS.reels, MISS.reels, MISS.reels], 3)
    const threeLines = run(started, { type: 'LINES_SET', lines: 3 })
    expect(run(threeLines, ...spin(miss))).toMatchObject({ credits: 70, lines: 3 })

    const short = run(threeLines, ...spin(miss), ...spin(miss), ...spin(miss))
    expect(short).toMatchObject({ phase: 'idle', credits: 10, lines: 1, linesReducedFrom: 3 })
    expect(canSpin(short)).toBe(true)
  })

  it('restarts to a fresh 100-credit session, but never mid-spin', () => {
    const played = run(started, ...spin(JACKPOT))
    expect(gameReducer(played, { type: 'RESTARTED', startedAt: 1 })).toMatchObject({
      phase: 'idle',
      credits: 100,
      totalSpins: 0
    })
    const spinning = gameReducer(started, { type: 'SPIN_STARTED', result: JACKPOT })
    expect(gameReducer(spinning, { type: 'RESTARTED', startedAt: 1 })).toBe(spinning)
  })

  it('resumes by replaying saved spins, ending in the same state as playing them', () => {
    const resumed = gameReducer(initialGameState, {
      type: 'SESSION_RESUMED',
      startedAt: 0,
      startingCredits: 100,
      spins: [MISS, JACKPOT]
    })
    expect(resumed).toEqual(run(started, ...spin(MISS), ...spin(JACKPOT)))
  })
})
