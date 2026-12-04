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

/**
 * A probability as "1 in 27" or "2 in 3", using the smallest denominator up to
 * `maxDenominator` that fits exactly. Falls back to a percentage.
 */
export function formatChance(probability: number, maxDenominator = 27): string {
  for (let d = 1; d <= maxDenominator; d++) {
    const n = Math.round(probability * d)
    if (n > 0 && Math.abs(probability - n / d) < 1e-9) return `${n} in ${d}`
  }
  return formatPercent(probability)
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}
