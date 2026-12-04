import { describe, expect, it } from 'vitest'
import type { Reels, SymbolId } from '@shared/game'
import { calculatePayout, evaluateSpin, outcomeFor, restoreSpin } from './payout'
import { PAYTABLE } from './paytable'

const SYMBOL_IDS: SymbolId[] = ['agent', 'token', 'prompt']

/** All 27 ordered reel results */
const ALL_REELS: Reels[] = SYMBOL_IDS.flatMap((a) =>
  SYMBOL_IDS.flatMap((b) => SYMBOL_IDS.map((c): Reels => [a, b, c]))
)

/** Expected payout for a mix of symbols, written out by hand from the paytable */
function expectedPayout(reels: Reels): number {
  const key = [...reels].sort().join(',')
  const table: Record<string, number> = {
    'agent,agent,agent': 50,
    'token,token,token': 30,
    'prompt,prompt,prompt': 30,
    'agent,agent,token': 20,
    'agent,agent,prompt': 15,
    'agent,token,token': 10
  }
  return table[key] ?? 0
}

describe('calculatePayout', () => {
  it.each(ALL_REELS.map((reels) => [reels.join(' '), reels] as const))(
    '%s pays the paytable amount',
    (_name, reels) => {
      expect(calculatePayout(reels)).toBe(expectedPayout(reels))
    }
  )

  it('covers all 27 outcomes', () => {
    expect(ALL_REELS).toHaveLength(27)
  })

  it('matches the brief: 3 Green 50, 2 Green + 1 Blue 20, 3 Blue 30, one of each 0', () => {
    expect(calculatePayout(['agent', 'agent', 'agent'])).toBe(50)
    expect(calculatePayout(['agent', 'token', 'agent'])).toBe(20)
    expect(calculatePayout(['token', 'token', 'token'])).toBe(30)
    expect(calculatePayout(['agent', 'token', 'prompt'])).toBe(0)
  })

  it('ignores order', () => {
    expect(calculatePayout(['token', 'agent', 'agent'])).toBe(20)
    expect(calculatePayout(['agent', 'agent', 'token'])).toBe(20)
    expect(calculatePayout(['agent', 'token', 'agent'])).toBe(20)
  })

  it('never pays between 0 and the spin cost (no losses disguised as wins)', () => {
    for (const rule of PAYTABLE) expect(rule.payout).toBeGreaterThanOrEqual(10)
  })

  it('has rules whose counts each add up to 3 reels', () => {
    for (const rule of PAYTABLE) {
      const total = Object.values(rule.counts).reduce((sum, n) => sum + (n ?? 0), 0)
      expect(total, rule.id).toBe(3)
    }
  })
})

describe('evaluateSpin', () => {
  it('reports payout, net and a win for a net-positive spin', () => {
    expect(evaluateSpin(['agent', 'agent', 'agent'])).toEqual({
      reels: ['agent', 'agent', 'agent'],
      bet: 10,
      payout: 50,
      net: 40,
      outcome: 'win',
      ruleId: 'three-agent'
    })
  })

  it('treats getting the bet back as break-even, not a win', () => {
    const result = evaluateSpin(['token', 'agent', 'token'])
    expect(result).toMatchObject({ payout: 10, net: 0, outcome: 'breakEven' })
  })

  it('reports a loss with ruleId none when nothing matches', () => {
    const result = evaluateSpin(['agent', 'token', 'prompt'])
    expect(result).toMatchObject({ payout: 0, net: -10, outcome: 'loss', ruleId: 'none' })
  })
})

describe('outcomeFor', () => {
  it('classifies by net', () => {
    expect(outcomeFor(5)).toBe('win')
    expect(outcomeFor(0)).toBe('breakEven')
    expect(outcomeFor(-10)).toBe('loss')
  })
})

describe('restoreSpin', () => {
  it('matches evaluateSpin for a spin saved under the current paytable', () => {
    expect(restoreSpin(['agent', 'agent', 'token'], 10, 20)).toEqual(
      evaluateSpin(['agent', 'agent', 'token'])
    )
  })

  it('keeps the recorded payout rather than re-scoring it', () => {
    expect(restoreSpin(['agent', 'agent', 'token'], 10, 25)).toMatchObject({
      payout: 25,
      net: 15,
      outcome: 'win'
    })
  })
})
