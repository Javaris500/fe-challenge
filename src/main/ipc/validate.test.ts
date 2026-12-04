import { describe, expect, it } from 'vitest'
import * as valid from './validate'

describe('IPC argument checks', () => {
  it('tidies and accepts a player name', () => {
    expect(valid.playerName('  Ada   Lovelace ')).toBe('Ada Lovelace')
  })

  it('rejects empty, overlong or non-text names', () => {
    expect(() => valid.playerName('   ')).toThrow(/empty/)
    expect(() => valid.playerName('x'.repeat(25))).toThrow(/24 characters/)
    expect(() => valid.playerName(42)).toThrow(/text/)
  })

  it('accepts positive whole-number ids only', () => {
    expect(valid.id(7, 'Game id')).toBe(7)
    for (const bad of [0, -1, 1.5, '7', null, Number.NaN]) {
      expect(() => valid.id(bad, 'Game id')).toThrow(/Game id/)
    }
  })

  it('accepts whole credits of 0 or more', () => {
    expect(valid.credits(0, 'Payout')).toBe(0)
    expect(() => valid.credits(-10, 'Payout')).toThrow()
    expect(() => valid.credits(2.5, 'Payout')).toThrow()
  })

  it('only accepts the fixed spin cost as a bet', () => {
    expect(valid.bet(10)).toBe(10)
    expect(() => valid.bet(20)).toThrow(/must be 10/)
  })

  it('accepts 3 known symbols as reels', () => {
    expect(valid.reels(['agent', 'token', 'prompt'])).toEqual(['agent', 'token', 'prompt'])
    expect(() => valid.reels(['agent', 'token'])).toThrow()
    expect(() => valid.reels(['agent', 'token', 'gpu'])).toThrow()
    expect(() => valid.reels('agent,token,prompt')).toThrow()
  })
})
