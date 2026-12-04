import type { Grid, Reels, SymbolId } from '@shared/game'

const SYMBOL_IDS: readonly SymbolId[] = ['agent', 'token', 'prompt']

/** Reels are stored as symbol ids joined by commas, e.g. 'agent,token,prompt' */
export function serializeReels(reels: Reels): string {
  return reels.join(',')
}

/** null if it isn't 3 known symbol ids */
export function parseReels(text: string): Reels | null {
  const parts = text.split(',')
  if (parts.length !== 3 || !parts.every((p) => SYMBOL_IDS.includes(p as SymbolId))) return null
  return parts as Reels
}

/** A grid is its three rows, top to bottom, joined by semicolons */
export function serializeGrid(grid: Grid): string {
  return grid.map(serializeReels).join(';')
}

/** null if it isn't 3 rows of 3 known symbol ids */
export function parseGrid(text: string | null): Grid | null {
  if (text === null) return null
  const rows = text.split(';').map(parseReels)
  if (rows.length !== 3 || rows.some((row) => row === null)) return null
  return rows as Grid
}
