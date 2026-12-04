import type { Grid, LineCount, Reels } from '@shared/game'

export interface Payline {
  id: string
  label: string
  /** The row each reel contributes, left to right (0 top, 1 middle, 2 bottom) */
  rows: [number, number, number]
}

/** In play order: 1 line plays the first, 3 the first three, 5 all of them */
export const PAYLINES: readonly Payline[] = [
  { id: 'middle', label: 'Middle row', rows: [1, 1, 1] },
  { id: 'top', label: 'Top row', rows: [0, 0, 0] },
  { id: 'bottom', label: 'Bottom row', rows: [2, 2, 2] },
  { id: 'diagonal-down', label: 'Diagonal, top left to bottom right', rows: [0, 1, 2] },
  { id: 'diagonal-up', label: 'Diagonal, bottom left to top right', rows: [2, 1, 0] }
]

export function activeLines(lines: LineCount): readonly Payline[] {
  return PAYLINES.slice(0, lines)
}

/** The three symbols a line runs through */
export function lineReels(grid: Grid, line: Payline): Reels {
  return [grid[line.rows[0]][0], grid[line.rows[1]][1], grid[line.rows[2]][2]]
}
