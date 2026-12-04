import { describe, expect, it } from 'vitest'
import type { SymbolId } from '@shared/game'
import { calculateOdds } from './odds'
import { spinReels } from './reels'
import { createSeededRandom, cryptoRandom, pickWeighted } from './rng'

/** A RandomFn that returns the given values in order */
function sequence(...values: number[]): () => number {
  let i = 0
  return () => values[i++]
}

describe('pickWeighted', () => {
  const items = [
    { value: 'a', weight: 1 },
    { value: 'b', weight: 2 },
    { value: 'c', weight: 1 }
  ]

  it('maps the random point onto cumulative weights', () => {
    // total 4: a covers [0,1), b [1,3), c [3,4)
    expect(pickWeighted(items, () => 0)).toBe('a')
    expect(pickWeighted(items, () => 0.24)).toBe('a')
    expect(pickWeighted(items, () => 0.25)).toBe('b')
    expect(pickWeighted(items, () => 0.74)).toBe('b')
    expect(pickWeighted(items, () => 0.75)).toBe('c')
    expect(pickWeighted(items, () => 0.999999)).toBe('c')
  })

  it('never picks a zero-weight item', () => {
    const withZero = [
      { value: 'never', weight: 0 },
      { value: 'always', weight: 1 }
    ]
    expect(pickWeighted(withZero, () => 0)).toBe('always')
  })

  it('rejects an empty or weightless list', () => {
    expect(() => pickWeighted([], () => 0.5)).toThrow()
    expect(() => pickWeighted([{ value: 'x', weight: 0 }], () => 0.5)).toThrow()
  })

  it('lands close to the weights over many picks', () => {
    const random = createSeededRandom(42)
    const counts: Record<string, number> = { a: 0, b: 0, c: 0 }
    const draws = 40_000
    for (let i = 0; i < draws; i++) counts[pickWeighted(items, random)] += 1
    expect(counts.a / draws).toBeCloseTo(0.25, 1)
    expect(counts.b / draws).toBeCloseTo(0.5, 1)
    expect(counts.c / draws).toBeCloseTo(0.25, 1)
  })
})

describe('createSeededRandom', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = createSeededRandom(7)
    const b = createSeededRandom(7)
    for (let i = 0; i < 5; i++) expect(a()).toBe(b())
  })

  it('stays in [0, 1)', () => {
    const random = createSeededRandom(1)
    for (let i = 0; i < 10_000; i++) {
      const n = random()
      expect(n).toBeGreaterThanOrEqual(0)
      expect(n).toBeLessThan(1)
    }
  })
})

describe('cryptoRandom', () => {
  it('stays in [0, 1)', () => {
    for (let i = 0; i < 1_000; i++) {
      const n = cryptoRandom()
      expect(n).toBeGreaterThanOrEqual(0)
      expect(n).toBeLessThan(1)
    }
  })
})

describe('spinReels', () => {
  it('picks one symbol per reel from the random source', () => {
    // equal weights: [0,1/3) agent, [1/3,2/3) token, [2/3,1) prompt
    expect(spinReels(sequence(0.1, 0.5, 0.9))).toEqual(['agent', 'token', 'prompt'])
  })

  it('always returns 3 known symbols', () => {
    const random = createSeededRandom(3)
    const known: SymbolId[] = ['agent', 'token', 'prompt']
    for (let i = 0; i < 1_000; i++) {
      const reels = spinReels(random)
      expect(reels).toHaveLength(3)
      for (const symbol of reels) expect(known).toContain(symbol)
    }
  })
})

describe('calculateOdds (default paytable and weights)', () => {
  const odds = calculateOdds()

  it('returns exactly 245/27 credits per spin, about 90.7%', () => {
    expect(odds.expectedPayout).toBeCloseTo(245 / 27, 10)
    expect(odds.returnToPlayer).toBeCloseTo(0.9074, 4)
  })

  it('keeps the house edge in a sensible range so every game ends', () => {
    expect(odds.returnToPlayer).toBeGreaterThan(0.85)
    expect(odds.returnToPlayer).toBeLessThan(0.95)
  })

  it('pays on 12 of 27 spins and comes out ahead on 9 of 27', () => {
    expect(odds.hitRate).toBeCloseTo(12 / 27, 10)
    expect(odds.winRate).toBeCloseTo(9 / 27, 10)
  })
})
