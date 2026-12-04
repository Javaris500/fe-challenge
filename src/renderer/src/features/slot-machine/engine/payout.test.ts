import { describe, expect, it } from 'vitest'
import type { Grid, Reels, SymbolId } from '@shared/game'
import { calculateLineOdds, calculateOdds, calculateRuleChances } from './odds'
import { calculatePayout, evaluateLines, evaluateSpin, isJackpot, linesForBet } from './payout'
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
  // Agents weigh 9 and the others 10, so each result's weight is out of 29^3
  it('returns 181,500/24,389 credits per 10-credit spin (74.4%) and pays on 31% of spins', () => {
    const odds = calculateOdds()
    expect(odds.expectedPayout).toBeCloseTo(181_500 / 29 ** 3, 10)
    expect(odds.hitRate).toBeCloseTo(7_589 / 29 ** 3, 10)
  })

  it('gives each row its exact chance', () => {
    const chances = calculateRuleChances()
    expect(chances['three-agent']).toBeCloseTo(9 ** 3 / 29 ** 3, 10)
    expect(chances['two-agent-one-token']).toBeCloseTo((3 * 9 * 9 * 10) / 29 ** 3, 10)
  })

  it('maps the random source onto the reels', () => {
    const values = [0.1, 0.5, 0.9]
    expect(spinReels(() => values.shift()!)).toEqual(['agent', 'token', 'prompt'])
  })
})

describe('lines', () => {
  // Rows: top 3 Tokens (30), middle 2 Agents + 1 Prompt (15), bottom 2 Agents + 1 Prompt (15).
  // Both diagonals are 2 Agents + 1 Token (20).
  const grid: Grid = [
    ['token', 'token', 'token'],
    ['agent', 'agent', 'prompt'],
    ['agent', 'prompt', 'agent']
  ]

  it('plays the first 1, 3 or 5 lines at their price, and adds up what they pay', () => {
    expect(evaluateLines(grid, 1)).toMatchObject({ bet: 10, payout: 15 })
    expect(evaluateLines(grid, 3)).toMatchObject({ bet: 35, payout: 60, ruleId: 'three-token' })
    const five = evaluateLines(grid, 5)
    expect(five).toMatchObject({ bet: 60, payout: 100, net: 40, outcome: 'win' })
    expect(five.lineWins).toHaveLength(5)
    expect(isJackpot(five)).toBe(false)
    // Saved spins keep their line count, including ones from before the price change
    expect([10, 35, 60, 30, 50].map(linesForBet)).toEqual([1, 3, 5, 3, 5])
  })

  it('returns less as lines go up, because extra lines cost more', () => {
    const perLine = 181_500 / 29 ** 3
    expect(calculateLineOdds(1).returnToPlayer).toBeCloseTo(perLine / 10, 10)
    expect(calculateLineOdds(3).returnToPlayer).toBeCloseTo((3 * perLine) / 35, 10)
    expect(calculateLineOdds(5).returnToPlayer).toBeCloseTo((5 * perLine) / 60, 10)
  })
})
