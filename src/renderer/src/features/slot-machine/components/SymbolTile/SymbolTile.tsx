import type { CSSProperties, ReactElement } from 'react'
import { SYMBOLS, type SymbolId } from '@shared/game'
import { cx } from '../../../../shared/lib/format'
import { SymbolIcon } from './SymbolIcon'
import styles from './SymbolTile.module.css'

export interface SymbolTileProps {
  symbol: SymbolId
  /** 'reel' is the full tile; chips are for lists; 'bar' is a colour-only tick used beside text. */
  size?: 'reel' | 'chipLg' | 'chip' | 'chipSm' | 'bar'
}

/** Colour, icon and word, so colour is never the only cue. */
export function SymbolTile({ symbol, size = 'reel' }: SymbolTileProps): ReactElement {
  const def = SYMBOLS[symbol]
  const paint: CSSProperties = { background: `var(${def.colorToken})` }

  if (size === 'reel') {
    return (
      <div className={styles.tile}>
        <div className={styles.face} style={paint}>
          <span className={styles.icon}>
            <SymbolIcon symbol={symbol} />
          </span>
          <span className={styles.label}>{def.label}</span>
        </div>
      </div>
    )
  }

  return (
    <span className={cx(styles.swatch, styles[size])} style={paint} title={def.label}>
      {size !== 'bar' && <SymbolIcon symbol={symbol} />}
      <span className="sr-only">{def.label}</span>
    </span>
  )
}
