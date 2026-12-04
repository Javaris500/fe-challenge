import { describe, expect, it } from 'vitest'
import type { AutoSpinState } from '@shared/game'
import { evaluateSpin, gameReducer, initialGameState, type GameState } from '../slot-machine/engine'
import {
  countAutoSpin,
  decideAutoSpin,
  initialAutoSpin,
  openAutoSpinSetup,
  requestAutoSpinStop,
  startAutoSpin
} from './autoSpin'

const idle = gameReducer(initialGameState, { type: 'SESSION_STARTED', startedAt: 0 })

function play(game: GameState, reels: Parameters<typeof evaluateSpin>[0]): GameState {
  const started = gameReducer(game, { type: 'SPIN_STARTED', result: evaluateSpin(reels) })
  return gameReducer(started, { type: 'SPIN_SETTLED' })
}

const running = (overrides: Partial<AutoSpinState> = {}): AutoSpinState => ({
  ...startAutoSpin(10, null),
  ...overrides
})

describe('auto-spin setup', () => {
  it('opens setup from off, then starts with the chosen limits', () => {
    const setup = openAutoSpinSetup(initialAutoSpin)
    expect(setup.status).toBe('configuring')
    expect(startAutoSpin(25, 50)).toEqual({
      status: 'running',
      total: 25,
      completed: 0,
      stopBelow: 50
    })
  })

  it('does nothing while off or configuring', () => {
    expect(decideAutoSpin(initialAutoSpin, idle)).toEqual({ action: 'wait' })
    expect(decideAutoSpin(openAutoSpinSetup(initialAutoSpin), idle)).toEqual({ action: 'wait' })
  })
})

describe('decideAutoSpin', () => {
  it('spins while running and affordable', () => {
    expect(decideAutoSpin(running(), idle)).toEqual({ action: 'spin' })
  })

  it('waits for the current spin to finish', () => {
    const spinning = gameReducer(idle, {
      type: 'SPIN_STARTED',
      result: evaluateSpin(['agent', 'token', 'prompt'])
    })
    expect(decideAutoSpin(running(), spinning)).toEqual({ action: 'wait' })
    expect(decideAutoSpin(requestAutoSpinStop(running()), spinning)).toEqual({ action: 'wait' })
  })

  it('stops after the chosen number of spins', () => {
    expect(decideAutoSpin(running({ completed: 10 }), idle)).toEqual({
      action: 'stop',
      reason: 'completed'
    })
  })

  it('stops when the player asks, once the spin in progress is done', () => {
    expect(decideAutoSpin(requestAutoSpinStop(running()), idle)).toEqual({
      action: 'stop',
      reason: 'stoppedByPlayer'
    })
  })

  it('stops on a big win so the player sees it', () => {
    const afterJackpot = play(idle, ['agent', 'agent', 'agent'])
    expect(decideAutoSpin(countAutoSpin(running()), afterJackpot)).toEqual({
      action: 'stop',
      reason: 'bigWin'
    })
  })

  it('ignores a big win from before auto-spin started', () => {
    const afterJackpot = play(idle, ['agent', 'agent', 'agent'])
    expect(decideAutoSpin(running(), afterJackpot)).toEqual({ action: 'spin' })
  })

  it('keeps going after a small win', () => {
    const afterSmallWin = play(idle, ['agent', 'agent', 'token']) // pays 20
    expect(decideAutoSpin(countAutoSpin(running()), afterSmallWin)).toEqual({ action: 'spin' })
  })

  it('stops when credits drop below the stop-loss', () => {
    const after = play(idle, ['agent', 'token', 'prompt']) // 90 credits
    expect(decideAutoSpin(countAutoSpin(running({ stopBelow: 95 })), after)).toEqual({
      action: 'stop',
      reason: 'stopLoss'
    })
    expect(decideAutoSpin(countAutoSpin(running({ stopBelow: 90 })), after)).toEqual({
      action: 'spin'
    })
  })

  it('stops on Game Over', () => {
    const over = gameReducer(initialGameState, {
      type: 'SESSION_STARTED',
      startedAt: 0,
      credits: 5
    })
    expect(decideAutoSpin(running(), over)).toEqual({ action: 'stop', reason: 'gameOver' })
  })
})
