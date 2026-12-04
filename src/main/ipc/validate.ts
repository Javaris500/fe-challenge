import { LINE_OPTIONS, SPIN_COST, type Grid, type Reels, type SymbolId } from '@shared/game'

/**
 * TypeScript types don't survive the IPC boundary, so main checks every
 * argument before it gets near SQL. A bad value throws, and the renderer
 * gets a rejected promise.
 */

export const MAX_NAME_LENGTH = 24
const SYMBOL_IDS: readonly SymbolId[] = ['agent', 'token', 'prompt']

function fail(label: string, rule: string, value: unknown): never {
  throw new TypeError(`${label} ${rule} (got ${JSON.stringify(value)})`)
}

export function playerName(value: unknown): string {
  if (typeof value !== 'string') fail('Player name', 'must be text', value)
  const name = value.trim().replace(/\s+/g, ' ')
  if (name.length === 0) fail('Player name', 'cannot be empty', value)
  if (name.length > MAX_NAME_LENGTH) {
    fail('Player name', `must be ${MAX_NAME_LENGTH} characters or fewer`, value)
  }
  return name
}

export function id(value: unknown, label: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 1) {
    fail(label, 'must be a positive whole number', value)
  }
  return value as number
}

export function credits(value: unknown, label: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0) {
    fail(label, 'must be a whole number of credits, 0 or more', value)
  }
  return value as number
}

const BETS = LINE_OPTIONS.map((lines) => lines * SPIN_COST)

/** The spin cost times 1, 3 or 5 lines */
export function bet(value: unknown): number {
  if (!BETS.includes(value as number)) fail('Bet', `must be one of ${BETS.join(', ')}`, value)
  return value as number
}

export function reels(value: unknown): Reels {
  if (
    !Array.isArray(value) ||
    value.length !== 3 ||
    !value.every((s) => SYMBOL_IDS.includes(s as SymbolId))
  ) {
    fail('Reels', `must be 3 of ${SYMBOL_IDS.join(', ')}`, value)
  }
  return [...value] as Reels
}

/** Optional. When given, its middle row must be the reels that were sent. */
export function grid(value: unknown, middle: Reels): Grid | null {
  if (value === null || value === undefined) return null
  if (!Array.isArray(value) || value.length !== 3) fail('Grid', 'must be 3 rows', value)
  const rows = value.map((row) => reels(row)) as Grid
  if (rows[1].join() !== middle.join()) fail('Grid', 'middle row must match the reels', value)
  return rows
}
