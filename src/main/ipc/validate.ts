import { SPIN_COST, type Reels, type SymbolId } from '@shared/game'

/**
 * Checks for values arriving over IPC. TypeScript types end at the process
 * boundary, so the main process checks every argument before it reaches SQL.
 * Each check returns the clean value or throws, and the error goes back to
 * the renderer as a rejected promise.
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

export function bet(value: unknown): number {
  if (value !== SPIN_COST) fail('Bet', `must be ${SPIN_COST}`, value)
  return SPIN_COST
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
