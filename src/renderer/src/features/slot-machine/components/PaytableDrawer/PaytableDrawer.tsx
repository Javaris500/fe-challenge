import type { ReactElement } from 'react'
import { SPIN_COST, SYMBOLS, type SpinResult, type SymbolId } from '@shared/game'
import { cx } from '../../../../shared/lib/format'
import { Drawer } from '../../../../shared/ui'
import { PAYTABLE, calculateOdds, type PaytableRule } from '../../engine'
import { SymbolTile } from '../SymbolTile/SymbolTile'
import styles from './PaytableDrawer.module.css'

export interface PaytableDrawerProps {
  open: boolean
  /** The row that just hit is outlined. */
  lastResult: SpinResult | null
  onClose: () => void
}

/** Expand a rule's counts into the tiles to draw, in SYMBOLS order. */
function ruleSymbols(rule: PaytableRule): SymbolId[] {
  return (Object.keys(SYMBOLS) as SymbolId[]).flatMap((id) =>
    Array.from({ length: rule.counts[id] ?? 0 }, () => id)
  )
}

function hitClass(ruleId: string, lastResult: SpinResult | null): string | false {
  if (!lastResult || lastResult.ruleId !== ruleId) return false
  return lastResult.outcome === 'win' ? styles.hitWin : styles.hit
}

const RETURN_PERCENT = Math.round(calculateOdds().returnToPlayer * 100)

export function PaytableDrawer({ open, lastResult, onClose }: PaytableDrawerProps): ReactElement {
  return (
    <Drawer open={open} onClose={onClose} title="Paytable" screenLabel="Paytable drawer">
      <ul className={styles.rows}>
        {PAYTABLE.map((rule) => (
          <li key={rule.id} className={cx(styles.row, hitClass(rule.id, lastResult))}>
            <span className={styles.tiles}>
              {ruleSymbols(rule).map((symbol, i) => (
                <SymbolTile key={i} symbol={symbol} size="chipLg" />
              ))}
            </span>
            <span className={styles.name}>{rule.label}</span>
            <span className={styles.pay}>
              <span className={styles.payout}>{rule.payout}</span>
              <span className={styles.net}>
                {rule.payout > SPIN_COST ? `net +${rule.payout - SPIN_COST}` : 'net 0'}
              </span>
            </span>
          </li>
        ))}
        <li className={styles.other}>
          <span>Anything else</span>
          <span className={styles.payout}>0</span>
        </li>
      </ul>
      <p className={styles.note}>Any order counts. Returns about {RETURN_PERCENT}% over time.</p>
      <p className={styles.note}>
        Each spin costs {SPIN_COST} coins. Net is the payout minus that cost.
      </p>
    </Drawer>
  )
}

export interface PaytableStripProps {
  lastResult: SpinResult | null
}

/** Compact paytable shown under SPIN on tall windows. */
export function PaytableStrip({ lastResult }: PaytableStripProps): ReactElement {
  return (
    <ul className={styles.strip} aria-label="Paytable">
      {PAYTABLE.map((rule) => (
        <li
          key={rule.id}
          className={cx(
            styles.cell,
            Object.keys(rule.counts).length > 1 && styles.pair,
            hitClass(rule.id, lastResult)
          )}
          title={rule.label}
        >
          <span className={styles.tiles}>
            {ruleSymbols(rule).map((symbol, i) => (
              <SymbolTile key={i} symbol={symbol} size="chipSm" />
            ))}
          </span>
          <span className={styles.payout}>{rule.payout}</span>
        </li>
      ))}
    </ul>
  )
}
