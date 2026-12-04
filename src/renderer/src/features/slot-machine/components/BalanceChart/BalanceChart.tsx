import { useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactElement } from 'react'
import styles from './BalanceChart.module.css'

export interface BalanceChartProps {
  /** The balance at the start, then after each spin */
  history: number[]
}

/** Room around the plot: the top holds the "Best" label, the left the axis labels */
const PAD = { top: 22, right: 10, bottom: 4, left: 34 }
const MARKER_R = 4
const LABEL_GAP = 9
const TOOLTIP_HALF = 46

interface Size {
  width: number
  height: number
}

function describe(history: number[]): string {
  const last = history.length - 1
  const best = Math.max(...history)
  const peak =
    best > history[0] ? `best ${best} after spin ${history.indexOf(best)}` : 'never above the start'
  return `Balance over ${last} spins: started at ${history[0]}, ${peak}, ended at ${history[last]}.`
}

/** The game's balance, spin by spin. The end gets no label: Final coins already shows it. */
export function BalanceChart({ history }: BalanceChartProps): ReactElement | null {
  const plotRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<Size>({ width: 0, height: 0 })
  const [hover, setHover] = useState<number | null>(null)

  useLayoutEffect(() => {
    const el = plotRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width, height })
    })
    observer.observe(el)
    return (): void => observer.disconnect()
  }, [])

  if (history.length < 2) return null

  const { width, height } = size
  const last = history.length - 1
  const start = history[0]
  const end = history[last]
  const best = Math.max(...history)
  const bestAt = history.indexOf(best)
  const top = Math.max(best, start, 1)

  const plotW = Math.max(0, width - PAD.left - PAD.right)
  const plotH = Math.max(0, height - PAD.top - PAD.bottom)
  const x = (i: number): number => PAD.left + (i / last) * plotW
  const y = (v: number): number => PAD.top + (1 - v / top) * plotH

  const line = history.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  const area = `${x(0)},${y(0)} ${line} ${x(last)},${y(0)}`
  const showBest = best > start && bestAt !== last
  const bestAnchor = x(bestAt) < PAD.left + 40 ? 'start' : x(bestAt) > width - 40 ? 'end' : 'middle'

  const onMove = (event: PointerEvent<SVGSVGElement>): void => {
    const left = event.currentTarget.getBoundingClientRect().left
    const i = Math.round(((event.clientX - left - PAD.left) / plotW) * last)
    setHover(Math.min(last, Math.max(0, i)))
  }

  return (
    <figure className={styles.chart}>
      <figcaption className={styles.caption}>Balance</figcaption>
      <div ref={plotRef} className={styles.plot}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={describe(history)}
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
          >
            <line
              className={styles.grid}
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(start)}
              y2={y(start)}
            />
            <line
              className={styles.grid}
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(0)}
              y2={y(0)}
            />
            <text className={styles.tick} x={PAD.left - 8} y={y(start)}>
              {start}
            </text>
            <text className={styles.tick} x={PAD.left - 8} y={y(0)}>
              0
            </text>

            <polygon className={styles.area} points={area} />
            <polyline className={styles.line} points={line} />

            {showBest && (
              <g>
                <circle className={styles.best} cx={x(bestAt)} cy={y(best)} r={MARKER_R} />
                <text
                  className={styles.label}
                  x={x(bestAt)}
                  y={y(best) - LABEL_GAP}
                  textAnchor={bestAnchor}
                >
                  Best {best}
                </text>
              </g>
            )}
            <circle className={styles.dot} cx={x(last)} cy={y(end)} r={MARKER_R} />

            {hover !== null && (
              <g aria-hidden="true">
                <line
                  className={styles.crosshair}
                  x1={x(hover)}
                  x2={x(hover)}
                  y1={PAD.top}
                  y2={y(0)}
                />
                <circle className={styles.dot} cx={x(hover)} cy={y(history[hover])} r={MARKER_R} />
              </g>
            )}
          </svg>
        )}
        {hover !== null && (
          <div
            className={styles.tooltip}
            style={{ left: Math.min(width - TOOLTIP_HALF, Math.max(TOOLTIP_HALF, x(hover))) }}
            aria-hidden="true"
          >
            <span className={styles.tooltipLabel}>{hover === 0 ? 'Start' : `Spin ${hover}`}</span>
            <span className={styles.tooltipValue}>{history[hover]} coins</span>
          </div>
        )}
      </div>
      <div
        className={styles.axis}
        style={{ paddingLeft: PAD.left, paddingRight: PAD.right }}
        aria-hidden="true"
      >
        <span>Start</span>
        <span>Spin {last}</span>
      </div>
    </figure>
  )
}
