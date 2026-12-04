/** A source of random numbers in [0, 1), like Math.random */
export type RandomFn = () => number

export interface Weighted<T> {
  value: T
  weight: number
}

/**
 * Default randomness for real play: the Web Crypto API, which every Electron
 * renderer has. Math.random would also do for a play-money game, but crypto
 * costs nothing extra and is not predictable.
 */
export const cryptoRandom: RandomFn = () => {
  const buffer = new Uint32Array(1)
  globalThis.crypto.getRandomValues(buffer)
  return buffer[0] / 2 ** 32
}

/**
 * Deterministic generator (mulberry32) for tests and the simulation script:
 * the same seed always gives the same sequence.
 */
export function createSeededRandom(seed: number): RandomFn {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

/**
 * Pick one item with probability proportional to its weight.
 * Walks the cumulative weights until it passes a random point on [0, total).
 */
export function pickWeighted<T>(items: readonly Weighted<T>[], random: RandomFn): T {
  const total = items.reduce((sum, item) => sum + item.weight, 0)
  if (items.length === 0 || total <= 0) {
    throw new Error('pickWeighted needs at least one item with a positive weight')
  }

  let point = random() * total
  for (const item of items) {
    point -= item.weight
    if (point < 0) return item.value
  }
  // Only reachable through floating-point rounding when random() is close to 1
  return items[items.length - 1].value
}
