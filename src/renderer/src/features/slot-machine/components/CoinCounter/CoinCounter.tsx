import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { cx, formatClock, signed } from '../../../../shared/lib/format'
import { useCountUp } from '../../../../shared/lib/useCountUp'
import styles from './CoinCounter.module.css'

export interface CoinCounterProps {
  credits: number
  sessionNet: number
  elapsedMs: number
  /** True when the latest change came from a net-positive spin. */
  celebrate: boolean
  reducedMotion: boolean
}

interface Delta {
  amount: number
  id: number
}

/** Balance (always visible), with the last change floating off it, plus session net and time. */
export function CoinCounter({
  credits,
  sessionNet,
  elapsedMs,
  celebrate,
  reducedMotion
}: CoinCounterProps): ReactElement {
  const shown = useCountUp(credits, reducedMotion)
  const previous = useRef(credits)
  const [delta, setDelta] = useState<Delta | null>(null)

  useEffect(() => {
    const amount = credits - previous.current
    previous.current = credits
    if (amount !== 0) setDelta((d) => ({ amount, id: (d?.id ?? 0) + 1 }))
  }, [credits])

  const direction = sessionNet > 0 ? 'up' : sessionNet < 0 ? 'down' : 'flat'
  const arrow = direction === 'up' ? '▲' : direction === 'down' ? '▼' : '■'

  return (
    <div className={styles.counter}>
      <div className={styles.balance}>
        <span className={styles.label}>COINS</span>
        <span className={styles.value} aria-label={`Coin balance ${credits}`}>
          {shown}
        </span>
        {delta && (
          <span
            key={delta.id}
            className={cx(styles.delta, celebrate && delta.amount > 0 && styles.deltaWin)}
            aria-hidden="true"
          >
            {signed(delta.amount)}
          </span>
        )}
      </div>

      <div className={styles.session}>
        <div title="Coins won or lost this session">
          <div className={styles.label}>SESSION NET</div>
          <div className={cx(styles.net, direction === 'up' && styles.netUp)}>
            <span className={styles.arrow} aria-hidden="true">
              {arrow}
            </span>
            <span>{signed(sessionNet)}</span>
          </div>
        </div>
        <div className={styles.divider} />
        <div title="Time played this session">
          <div className={styles.label}>TIME</div>
          <div className={styles.time}>{formatClock(elapsedMs)}</div>
        </div>
      </div>
    </div>
  )
}
