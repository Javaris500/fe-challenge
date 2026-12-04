import { describe, expect, it } from 'vitest'
import type { Reels, SpinResult } from '@shared/game'
import { evaluateSpin } from './payout'
import {
  canSpin,
  gameReducer,
  initialGameState,
  selectSessionSummary,
  sessionNet,
  winRate,
  type GameAction,
  type GameState
} from './reducer'

const JACKPOT = evaluateSpin(['agent', 'agent', 'agent']) // +50, net +40
const BREAK_EVEN = evaluateSpin(['token', 'agent', 'token']) // +10, net 0
const MISS = evaluateSpin(['agent', 'token', 'prompt']) // +0, net -10

function run(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state)
}

function spin(result: SpinResult): GameAction[] {
  return [{ type: 'SPIN_STARTED', result }, { type: 'SPIN_SETTLED' }]
}

const started = run(initialGameState, { type: 'SESSION_STARTED', startedAt: 1_000 })

describe('starting a session', () => {
  it('begins in setup and cannot spin', () => {
    expect(initialGameState.phase).toBe('setup')
    expect(canSpin(initialGameState)).toBe(false)
  })

  it('starts idle with 100 credits', () => {
    expect(started).toMatchObject({ phase: 'idle', credits: 100, startingCredits: 100 })
    expect(canSpin(started)).toBe(true)
  })
})

describe('a spin', () => {
  it('takes the 10-credit cost when it starts, before the result is paid', () => {
    const spinning = gameReducer(started, { type: 'SPIN_STARTED', result: JACKPOT })
    expect(spinning).toMatchObject({ phase: 'spinning', credits: 90, pendingResult: JACKPOT })
    expect(spinning.reels).toEqual(JACKPOT.reels)
    expect(spinning.lastResult).toBeNull()
    expect(canSpin(spinning)).toBe(false)
  })

  it('pays out when it settles', () => {
    const settled = run(started, ...spin(JACKPOT))
    expect(settled).toMatchObject({ phase: 'idle', credits: 140, lastResult: JACKPOT })
    expect(settled.pendingResult).toBeNull()
  })

  it('ignores a second spin while one is still spinning', () => {
    const spinning = gameReducer(started, { type: 'SPIN_STARTED', result: MISS })
    expect(gameReducer(spinning, { type: 'SPIN_STARTED', result: JACKPOT })).toBe(spinning)
  })

  it('ignores a settle with no spin in progress', () => {
    expect(gameReducer(started, { type: 'SPIN_SETTLED' })).toBe(started)
  })

  it('cannot spin before a session starts', () => {
    expect(gameReducer(initialGameState, { type: 'SPIN_STARTED', result: JACKPOT })).toBe(
      initialGameState
    )
  })
})

describe('run log and stats', () => {
  const state = run(started, ...spin(MISS), ...spin(JACKPOT), ...spin(BREAK_EVEN))

  it('logs every spin, newest first', () => {
    expect(state.runLog.map((e) => [e.spinNumber, e.net, e.outcome])).toEqual([
      [3, 0, 'breakEven'],
      [2, 40, 'win'],
      [1, -10, 'loss']
    ])
  })

  it('counts only net-positive spins as wins', () => {
    expect(state.totalSpins).toBe(3)
    expect(state.wins).toBe(1)
    expect(winRate(state)).toBeCloseTo(1 / 3)
  })

  it('tracks best win, best balance and session net', () => {
    // 100 → 90 → 130 → 130
    expect(state.credits).toBe(130)
    expect(state.bestWin).toBe(50)
    expect(state.bestBalance).toBe(130)
    expect(sessionNet(state)).toBe(30)
  })

  it('summarises the session with elapsed time', () => {
    expect(selectSessionSummary(state, 61_000)).toEqual({
      credits: 130,
      sessionNet: 30,
      elapsedMs: 60_000,
      totalSpins: 3,
      winRate: 1 / 3,
      bestWin: 50,
      bestBalance: 130
    })
  })
})

describe('Game Over', () => {
  it('ends the game when credits drop below the spin cost', () => {
    const misses = Array.from({ length: 10 }, () => spin(MISS)).flat()
    const over = run(started, ...misses)
    expect(over).toMatchObject({ phase: 'gameOver', credits: 0 })
    expect(canSpin(over)).toBe(false)
  })

  it('also ends at 1–9 credits, since a spin is no longer affordable', () => {
    const state = run(initialGameState, { type: 'SESSION_STARTED', startedAt: 0, credits: 15 })
    const after = run(state, ...spin(MISS))
    expect(after).toMatchObject({ phase: 'gameOver', credits: 5 })
  })

  it('refuses spins after Game Over', () => {
    const over = run(initialGameState, { type: 'SESSION_STARTED', startedAt: 0, credits: 5 })
    expect(over.phase).toBe('gameOver')
    expect(gameReducer(over, { type: 'SPIN_STARTED', result: JACKPOT })).toBe(over)
  })
})

describe('restart', () => {
  it('resets to a fresh 100-credit session', () => {
    const played = run(started, ...spin(JACKPOT))
    const restarted = gameReducer(played, { type: 'RESTARTED', startedAt: 5_000 })
    expect(restarted).toMatchObject({
      phase: 'idle',
      credits: 100,
      totalSpins: 0,
      runLog: [],
      lastResult: null,
      startedAt: 5_000
    })
  })

  it('works from Game Over', () => {
    const over = run(initialGameState, { type: 'SESSION_STARTED', startedAt: 0, credits: 5 })
    expect(gameReducer(over, { type: 'RESTARTED', startedAt: 1 }).phase).toBe('idle')
  })

  it('is ignored mid-spin, so a revealed spin is never lost', () => {
    const spinning = gameReducer(started, { type: 'SPIN_STARTED', result: JACKPOT })
    expect(gameReducer(spinning, { type: 'RESTARTED', startedAt: 9 })).toBe(spinning)
  })
})

describe('resume', () => {
  it('rebuilds balance, log and stats from saved spins', () => {
    const spins = [MISS, JACKPOT, BREAK_EVEN]
    const resumed = gameReducer(initialGameState, {
      type: 'SESSION_RESUMED',
      startedAt: 1_000,
      startingCredits: 100,
      spins
    })
    const played = run(started, ...spins.flatMap(spin))
    expect(resumed).toEqual(played)
  })

  it('resumes straight into Game Over if the saved spins ran out the credits', () => {
    const reels: Reels = ['agent', 'token', 'prompt']
    const spins = Array.from({ length: 10 }, () => evaluateSpin(reels))
    const resumed = gameReducer(initialGameState, {
      type: 'SESSION_RESUMED',
      startedAt: 0,
      startingCredits: 100,
      spins
    })
    expect(resumed).toMatchObject({ phase: 'gameOver', credits: 0, totalSpins: 10 })
  })
})

describe('switching player', () => {
  it('clears back to setup', () => {
    const played = run(started, ...spin(JACKPOT))
    expect(gameReducer(played, { type: 'SESSION_CLEARED' })).toEqual(initialGameState)
  })
})

describe('createSpin', () => {
  it('picks reels and scores them in one step', async () => {
    const { createSpin, createSeededRandom } = await import('./index')
    const result = createSpin(createSeededRandom(11))
    expect(result).toEqual(evaluateSpin(result.reels))
  })
})
