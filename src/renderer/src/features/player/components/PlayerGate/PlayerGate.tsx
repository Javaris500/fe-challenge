import { useRef, useState } from 'react'
import type { FormEvent, ReactElement } from 'react'
import type { OpenGame, Player } from '@shared/api'
import { STARTING_CREDITS } from '@shared/game'
import type { LoadStatus } from '../../../../shared/lib/loadStatus'
import { cx } from '../../../../shared/lib/format'
import { Button, useFocusTrap } from '../../../../shared/ui'
import type { GateStep } from '../../hooks/usePlayerGate'
import styles from './PlayerGate.module.css'

export interface PlayerGateProps {
  step: GateStep
  players: Player[]
  playersStatus: LoadStatus
  /** Set once the player has been looked up. */
  playerName: string | null
  /** The player's unfinished game, if any. */
  resumable: OpenGame | null
  onSubmit: (name: string) => void
  onStart: () => void
  onResume: () => void
  onBack: () => void
}

const MAX_NAME = 24
const MAX_SAVED = 5

export function PlayerGate({
  step,
  players,
  playersStatus,
  playerName,
  resumable,
  onSubmit,
  onStart,
  onResume,
  onBack
}: PlayerGateProps): ReactElement {
  const formRef = useRef<HTMLFormElement>(null)
  const [name, setName] = useState(() => players[0]?.name ?? '')
  useFocusTrap(formRef, true)

  const trimmed = name.trim()
  const checking = step === 'checking'
  const pending = step === 'choice' ? resumable : null

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    if (pending) onStart()
    else if (trimmed && !checking) onSubmit(trimmed)
  }

  return (
    <div className={styles.gate} data-screen-label="Player gate">
      <form ref={formRef} className={styles.form} onSubmit={handleSubmit}>
        <div className={styles.brand}>AGENT FORGE</div>

        {pending ? (
          <>
            <h1 className={styles.title}>Welcome back, {playerName}</h1>
            <p className={styles.lead}>
              You left a game unfinished with {pending.spins.length} spins saved. Pick it up, or
              start again with {STARTING_CREDITS} coins.
            </p>
            <Button variant="primary" size="lg" block onClick={onResume} data-autofocus>
              Resume session
            </Button>
            <Button size="lg" block type="submit">
              Start new session
            </Button>
            <p className={styles.note}>Starting a new session closes the unfinished one.</p>
            <Button variant="link" onClick={onBack}>
              Use a different name
            </Button>
          </>
        ) : (
          <>
            <h1 className={styles.title}>Who&apos;s playing?</h1>
            <p className={styles.lead}>
              Scores are saved under this name. You start with {STARTING_CREDITS} coins.
            </p>

            <label className={styles.field}>
              <span className={styles.label}>PLAYER NAME</span>
              <input
                className={styles.input}
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={MAX_NAME}
                autoComplete="off"
                spellCheck={false}
                disabled={checking}
                data-autofocus
              />
            </label>

            <div className={styles.field}>
              <span className={styles.label}>SAVED PLAYERS</span>
              {playersStatus === 'loading' && <p className={styles.note}>Loading players…</p>}
              {playersStatus === 'error' && (
                <p className={styles.note}>
                  Saved players couldn&apos;t be loaded. You can still type a name.
                </p>
              )}
              {playersStatus === 'ready' && players.length === 0 && (
                <p className={styles.note}>None yet. Yours will be the first.</p>
              )}
              {playersStatus === 'ready' && players.length > 0 && (
                <div className={styles.saved}>
                  {players.slice(0, MAX_SAVED).map((player) => (
                    <Button
                      key={player.player_id}
                      className={cx(styles.savedName, player.name === trimmed && styles.picked)}
                      aria-pressed={player.name === trimmed}
                      onClick={() => setName(player.name)}
                      disabled={checking}
                    >
                      <span className={styles.ellipsis}>{player.name}</span>
                    </Button>
                  ))}
                </div>
              )}
            </div>

            <Button variant="primary" size="lg" block type="submit" disabled={!trimmed || checking}>
              {checking ? 'Checking…' : 'Start'}
            </Button>
            {step === 'error' && (
              <p className={styles.note} role="status">
                That didn&apos;t work. Check the name and press Start again.
              </p>
            )}
          </>
        )}
      </form>
    </div>
  )
}
