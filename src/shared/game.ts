/**
 * Game domain types and fixed rules, shared by the engine, the UI and the
 * main process. UI components import from here (as `@shared/game`) and never
 * redefine these shapes.
 */

/** Rules fixed by the brief */
export const STARTING_CREDITS = 100
export const SPIN_COST = 10
export const REEL_COUNT = 3

export type SymbolId = 'agent' | 'token' | 'prompt'
export type Reels = [SymbolId, SymbolId, SymbolId]

/** setup → idle → spinning → idle … → gameOver */
export type Phase = 'setup' | 'idle' | 'spinning' | 'gameOver'

/** Judged on the net (payout − bet): only a positive net is a win */
export type Outcome = 'win' | 'breakEven' | 'loss'

export interface SymbolDef {
  id: SymbolId
  label: string
  emoji: string
  /** CSS custom property defined in tokens.css */
  colorToken: string
}

/** Each symbol is colour + emoji + word, so colour is never the only signal */
export const SYMBOLS: Record<SymbolId, SymbolDef> = {
  agent: { id: 'agent', label: 'Agent', emoji: '🤖', colorToken: '--color-symbol-agent' },
  token: { id: 'token', label: 'Token', emoji: '🔷', colorToken: '--color-symbol-token' },
  prompt: { id: 'prompt', label: 'Prompt', emoji: '💬', colorToken: '--color-symbol-prompt' }
}

export interface SpinResult {
  reels: Reels
  /** Always SPIN_COST */
  bet: number
  /** 0, 10, 15, 20, 30 or 50 */
  payout: number
  /** payout − bet */
  net: number
  outcome: Outcome
  /** Paytable row that hit, e.g. 'three-agent'; 'none' when no row matched */
  ruleId: string
}

export interface RunLogEntry {
  spinNumber: number
  reels: Reels
  net: number
  outcome: Outcome
}

export interface SessionSummary {
  credits: number
  sessionNet: number
  elapsedMs: number
  totalSpins: number
  /** 0..1 */
  winRate: number
  bestWin: number
  bestBalance: number
}

export interface AutoSpinState {
  status: 'off' | 'configuring' | 'running' | 'stopping'
  total: 5 | 10 | 25
  completed: number
  stopBelow: number | null
}

export type SaveStatus = 'saved' | 'saving' | 'error'

export type { LeaderboardEntry } from './api'
