import type { ReactElement } from 'react'
import { SPIN_COST, SYMBOLS, type SpinResult, type SymbolId } from '@shared/game'
import { cx, formatChance } from '../../../../shared/lib/format'
import { Drawer } from '../../../../shared/ui'
import { PAYTABLE, calculateOdds, calculateRuleChances, type PaytableRule } from '../../engine'
import { SymbolTile } from '../SymbolTile/SymbolTile'
import styles from './PaytableDrawer.module.css'

export interface PaytableDrawerProps {
  open: boolean
  /** The row that just hit is outlined. */
  lastResult: SpinResult | null
  onClose: () => void
}

/** Keep each count with its symbol, so "2 Agents + 1 Prompt" wraps at the plus */
function wrapLabel(label: string): string {
  return label.replace(/(\d) /g, '$1\u00a0')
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

const ODDS = calculateOdds()
const CHANCES = calculateRuleChances()
const RETURN_PERCENT = Math.round(ODDS.returnToPlayer * 100)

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
            <span className={styles.name}>
              {wrapLabel(rule.label)}
              <span className={styles.chance}>{formatChance(CHANCES[rule.id])}</span>
            </span>
            <span className={styles.pay}>
              <span className={styles.payout}>{rule.payout}</span>
              <span className={styles.net}>
                {rule.payout > SPIN_COST ? `net +${rule.payout - SPIN_COST}` : 'net 0'}
              </span>
            </span>
          </li>
        ))}
        <li className={styles.other}>
          <span className={styles.name}>
            Anything else
            <span className={styles.chance}>{formatChance(1 - ODDS.hitRate)}</span>
          </span>
          <span className={styles.payout}>0</span>
        </li>
      </ul>
      <p className={styles.note}>
        Any order counts. Pays on {formatChance(ODDS.hitRate)} spins and returns about{' '}
        {RETURN_PERCENT}% of what you bet over time.
      </p>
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
          title={`${rule.label} · ${formatChance(CHANCES[rule.id])}`}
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
