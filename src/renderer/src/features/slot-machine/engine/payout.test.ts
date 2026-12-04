import { describe, expect, it } from 'vitest'
import type { Reels, SymbolId } from '@shared/game'
import { calculateOdds, calculateRuleChances } from './odds'
import { calculatePayout, evaluateSpin, isJackpot } from './payout'
import { spinReels } from './reels'

const SYMBOL_IDS: SymbolId[] = ['agent', 'token', 'prompt']

/** All 27 ordered reel results */
const ALL_REELS: Reels[] = SYMBOL_IDS.flatMap((a) =>
  SYMBOL_IDS.flatMap((b) => SYMBOL_IDS.map((c): Reels => [a, b, c]))
)

/** The paytable written out by hand, keyed by the sorted symbols */
const EXPECTED: Record<string, number> = {
  'agent,agent,agent': 50,
  'token,token,token': 30,
  'prompt,prompt,prompt': 30,
  'agent,agent,token': 20,
  'agent,agent,prompt': 15
}

describe('calculatePayout', () => {
  it('pays every one of the 27 reel results correctly, in any order', () => {
    for (const reels of ALL_REELS) {
      expect(calculatePayout(reels), reels.join(' ')).toBe(EXPECTED[[...reels].sort().join()] ?? 0)
    }
  })

  it("matches the brief's examples", () => {
    expect(calculatePayout(['agent', 'agent', 'agent'])).toBe(50) // 3 Green
    expect(calculatePayout(['agent', 'token', 'agent'])).toBe(20) // 2 Green + 1 Blue
    expect(calculatePayout(['token', 'token', 'token'])).toBe(30) // 3 Blue
    expect(calculatePayout(['agent', 'token', 'prompt'])).toBe(0) // one of each
  })
})

describe('evaluateSpin', () => {
  it('judges the outcome on the net, so getting the bet back is not a win', () => {
    expect(evaluateSpin(['agent', 'agent', 'agent'])).toMatchObject({ net: 40, outcome: 'win' })
    // No rule in the game pays exactly the cost, so check with a one-rule table
    const evenTable = [{ id: 'even', label: 'Even', counts: { token: 3 }, payout: 10 }]
    expect(evaluateSpin(['token', 'token', 'token'], 10, evenTable)).toMatchObject({
      net: 0,
      outcome: 'breakEven'
    })
    expect(evaluateSpin(['agent', 'token', 'prompt'])).toMatchObject({
      net: -10,
      outcome: 'loss',
      ruleId: 'none'
    })
  })

  it('treats only the top payout as the jackpot', () => {
    expect(isJackpot(evaluateSpin(['agent', 'agent', 'agent']))).toBe(true)
    expect(isJackpot(evaluateSpin(['token', 'token', 'token']))).toBe(false)
  })
})

describe('odds', () => {
  it('returns 215/27 credits per 10-credit spin (79.6%) and pays on 9 of 27 spins', () => {
    const odds = calculateOdds()
    expect(odds.expectedPayout).toBeCloseTo(215 / 27, 10)
    expect(odds.hitRate).toBeCloseTo(9 / 27, 10)
  })

  it('gives each row its exact chance', () => {
    const chances = calculateRuleChances()
    expect(chances['three-agent']).toBeCloseTo(1 / 27, 10)
    expect(chances['two-agent-one-token']).toBeCloseTo(3 / 27, 10)
  })

  it('maps the random source onto the reels', () => {
    const values = [0.1, 0.5, 0.9]
    expect(spinReels(() => values.shift()!)).toEqual(['agent', 'token', 'prompt'])
  })
})
