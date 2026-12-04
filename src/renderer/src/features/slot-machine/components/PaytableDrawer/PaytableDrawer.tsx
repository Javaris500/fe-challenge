import type { ReactElement } from 'react'
import {
  LINE_OPTIONS,
  LINE_PRICES,
  SPIN_COST,
  SYMBOLS,
  type SpinResult,
  type SymbolId
} from '@shared/game'
import { cx, formatChance, formatPercent } from '../../../../shared/lib/format'
import { Drawer } from '../../../../shared/ui'
import {
  PAYTABLE,
  calculateLineOdds,
  calculateOdds,
  calculateRuleChances,
  type PaytableOdds,
  type PaytableRule
} from '../../engine'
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

/** Exact odds per line count. 3 and 5 lines walk ~20,000 grids, so work them out once, on first open. */
let lineOddsCache: PaytableOdds[] | null = null
function lineOdds(): PaytableOdds[] {
  lineOddsCache ??= LINE_OPTIONS.map((n) => (n === 1 ? ODDS : calculateLineOdds(n)))
  return lineOddsCache
}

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

      <h3 className={styles.subhead}>Lines</h3>
      <p className={styles.note}>
        Play 1, 3 or 5 lines. 1 is the middle row, 3 adds the top and bottom rows, and 5 adds both
        diagonals. Each line pays on its own, but 3 lines cost {LINE_PRICES[3]} and 5 cost{' '}
        {LINE_PRICES[5]}, so extra lines return less.
      </p>
      {open && (
        <table className={styles.lines}>
          <thead>
            <tr>
              <th scope="col">Lines</th>
              <th scope="col">Cost</th>
              <th scope="col">Returns</th>
              <th scope="col">Pays something</th>
              <th scope="col">Comes out ahead</th>
            </tr>
          </thead>
          <tbody>
            {lineOdds().map((odds, i) => (
              <tr key={LINE_OPTIONS[i]}>
                <th scope="row">{LINE_OPTIONS[i]}</th>
                <td>{LINE_PRICES[LINE_OPTIONS[i]]}</td>
                <td>{formatPercent(odds.returnToPlayer)}</td>
                <td>{formatPercent(odds.hitRate)}</td>
                <td>{formatPercent(odds.winRate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className={styles.note}>
        More lines pay more often, but often less than the bet: a spin can pay and still lose.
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
