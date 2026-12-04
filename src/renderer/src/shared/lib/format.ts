const MINUS = '\u2212'

/** +20, 0, −10 (true minus sign). */
export function signed(value: number): string {
  if (value > 0) return `+${value}`
  if (value < 0) return `${MINUS}${Math.abs(value)}`
  return '0'
}

/** 4:12 from milliseconds. */
export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000)
  const minutes = Math.floor(total / 60)
  const seconds = String(total % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}

export function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)}%`
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}
