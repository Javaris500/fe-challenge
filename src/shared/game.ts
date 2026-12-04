/** Game types and rules shared by the engine, the UI and the main process. */

/** Rules fixed by the brief */
export const STARTING_CREDITS = 100
export const SPIN_COST = 10
export const REEL_COUNT = 3

export type SymbolId = 'agent' | 'token' | 'prompt'
export type Reels = [SymbolId, SymbolId, SymbolId]
/** Top, middle and bottom rows, each left to right. The middle row is the classic payline. */
export type Grid = [Reels, Reels, Reels]

/** Paylines a spin can play. 1 is the brief's single line. */
export const LINE_OPTIONS = [1, 3, 5] as const
export type LineCount = (typeof LINE_OPTIONS)[number]

/** What a spin costs at each line count: the brief's 10 coins for every line played */
export const LINE_PRICES: Record<LineCount, number> = {
  1: SPIN_COST,
  3: 3 * SPIN_COST,
  5: 5 * SPIN_COST
}

export interface LineWin {
  lineId: string
  ruleId: string
  payout: number
}

/** setup → idle → spinning → idle … → gameOver */
export type Phase = 'setup' | 'idle' | 'spinning' | 'gameOver'

/** Judged on the net (payout − bet): only a positive net is a win */
export type Outcome = 'win' | 'breakEven' | 'loss'

export interface SymbolDef {
  id: SymbolId
  label: string
  /** CSS custom property defined in tokens.css */
  colorToken: string
}

/** The icons live in the renderer (SymbolIcon) */
export const SYMBOLS: Record<SymbolId, SymbolDef> = {
  agent: { id: 'agent', label: 'Agent', colorToken: '--color-symbol-agent' },
  token: { id: 'token', label: 'Token', colorToken: '--color-symbol-token' },
  prompt: { id: 'prompt', label: 'Prompt', colorToken: '--color-symbol-prompt' }
}

export interface SpinResult {
  /** The middle row */
  reels: Reels
  /** All three rows; null for spins saved before lines existed */
  grid: Grid | null
  lines: LineCount
  /** LINE_PRICES for the lines played */
  bet: number
  /** Everything the winning lines paid */
  payout: number
  /** payout − bet */
  net: number
  outcome: Outcome
  /** The best-paying line's rule, e.g. 'three-agent'; 'none' when nothing paid */
  ruleId: string
  /** One entry per line that paid */
  lineWins: LineWin[]
}

export interface RunLogEntry {
  spinNumber: number
  reels: Reels
  lines: LineCount
  net: number
  outcome: Outcome
  ruleId: string
  linesWon: number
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
