import { useEffect, useRef, useState } from 'react'

function readDurationToken(name: string): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name)
  const value = parseFloat(raw)
  return Number.isFinite(value) ? value : 0
}

/** Animates a displayed number towards `target`. Duration comes from --dur-count. */
export function useCountUp(target: number, reducedMotion: boolean): number {
  const [shown, setShown] = useState(target)
  const shownRef = useRef(target)

  useEffect(() => {
    const from = shownRef.current
    const duration = reducedMotion ? 0 : readDurationToken('--dur-count')
    if (from === target || duration === 0) {
      shownRef.current = target
      setShown(target)
      return
    }
    let frame = 0
    const startedAt = performance.now()
    const step = (now: number): void => {
      const progress = Math.min(1, (now - startedAt) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      const value = Math.round(from + (target - from) * eased)
      shownRef.current = value
      setShown(value)
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return (): void => cancelAnimationFrame(frame)
  }, [target, reducedMotion])

  return shown
}
