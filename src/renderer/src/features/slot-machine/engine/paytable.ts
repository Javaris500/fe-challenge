import type { SymbolId } from '@shared/game'

/** A winning mix: how many of each symbol, in any order. Counts add up to 3. */
export interface PaytableRule {
  id: string
  label: string
  counts: Partial<Record<SymbolId, number>>
  payout: number
}

/**
 * The brief's combinations plus two of ours (3 Prompts, 2 Agents + 1 Prompt).
 * With the reel weights it returns 74.4% and pays on 31% of spins, so a game
 * from 100 lasts about 29 spins (`yarn simulate`). Every rule pays more than the bet,
 * so nothing that looks like a win is secretly break-even.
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

/** The top prize: whatever the best row pays */
export const JACKPOT_PAYOUT = Math.max(...PAYTABLE.map((rule) => rule.payout))

/** ruleId reported when no row matches */
export const NO_RULE_ID = 'none'
