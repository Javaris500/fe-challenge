import { useState } from 'react'
import type { ReactElement } from 'react'
import { GameView } from '../app/GameView/GameView'
import { SCENARIOS } from './fixtures'
import styles from './StatePreview.module.css'

const GROUPS = Array.from(new Set(SCENARIOS.map((s) => s.group)))

/**
 * Dev-only review tool: renders the real GameView in any state from fixtures.
 * Reached with #preview in a dev build; not part of the game UI.
 * Callbacks are no-ops, so buttons that change game state do nothing here.
 */
export default function StatePreview(): ReactElement {
  const [id, setId] = useState(SCENARIOS[0].id)
  const [reducedMotion, setReducedMotion] = useState(false)
  const current = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0]

  return (
    <div className={styles.preview}>
      <div className={styles.bar}>
        <span className={styles.tag}>STATE PREVIEW</span>
        <label className={styles.field}>
          <span className="sr-only">State</span>
          <select
            className={styles.select}
            value={id}
            onChange={(event) => setId(event.target.value)}
          >
            {GROUPS.map((group) => (
              <optgroup key={group} label={group}>
                {SCENARIOS.filter((s) => s.group === group).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(event) => setReducedMotion(event.target.checked)}
          />
          Reduced motion
        </label>
      </div>
      <div className={styles.frame}>
        <GameView key={`${id}-${reducedMotion}`} {...current.props} reducedMotion={reducedMotion} />
      </div>
    </div>
  )
}
