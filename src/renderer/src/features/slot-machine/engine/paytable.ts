import type { SymbolId } from '@shared/game'

/**
 * One winning combination. `counts` says how many of each symbol must appear
 * on the reels, in any order. Every rule's counts add up to the reel count,
 * so a rule matches only when the reels hold exactly that mix.
 */
export interface PaytableRule {
  id: string
  label: string
  counts: Partial<Record<SymbolId, number>>
  payout: number
}

/**
 * The brief's examples (3 Green 50, 2 Green + 1 Blue 20, 3 Blue 30,
 * one of each 0) plus two rules we defined. With equally likely symbols this
 * table returns 215/27 ≈ 79.6% of every bet and pays on 9/27 ≈ 33% of spins,
 * so a game from 100 credits lasts about 34 spins (median, `yarn simulate`).
 *
 * Every rule pays more than the spin cost, so every match is a real win:
 * a payout of 10 (break-even) or 5 on a 10-credit spin would look like a win
 * without being one.
 */
export const PAYTABLE: readonly PaytableRule[] = [
  { id: 'three-agent', label: '3 Agents', counts: { agent: 3 }, payout: 50 },
  { id: 'three-token', label: '3 Tokens', counts: { token: 3 }, payout: 30 },
  { id: 'three-prompt', label: '3 Prompts', counts: { prompt: 3 }, payout: 30 },
  {
    id: 'two-agent-one-token',
    label: '2 Agents + 1 Token',
    counts: { agent: 2, token: 1 },
    payout: 20
  },
  {
    id: 'two-agent-one-prompt',
    label: '2 Agents + 1 Prompt',
    counts: { agent: 2, prompt: 1 },
    payout: 15
  }
]

/** ruleId reported when no row matches */
export const NO_RULE_ID = 'none'
