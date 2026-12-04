import type { Reels, SymbolId } from '@shared/game'

const SYMBOL_IDS: readonly SymbolId[] = ['agent', 'token', 'prompt']

/** Reels are stored as symbol ids joined by commas, e.g. 'agent,token,prompt' */
export function serializeReels(reels: Reels): string {
  return reels.join(',')
}

/** The stored text back to reels, or null if it isn't 3 known symbol ids */
export function parseReels(text: string): Reels | null {
  const parts = text.split(',')
  if (parts.length !== 3 || !parts.every((p) => SYMBOL_IDS.includes(p as SymbolId))) return null
  return parts as Reels
}
