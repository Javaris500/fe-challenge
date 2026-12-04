import { useCallback, useEffect, useState } from 'react'
import type { SlotGame } from '../../slot-machine'

export type GateStep = 'name' | 'checking' | 'choice' | 'error'

export interface PlayerGateController {
  /**
   * name: enter or pick a name. checking: looking the player up.
   * choice: an unfinished game exists, so offer Resume or Start. error: lookup failed.
   */
  step: GateStep
  submit: (name: string) => void
  /** Leave the Resume / Start choice and pick a different name. */
  back: () => void
}

type GateGame = Pick<
  SlotGame,
  'player' | 'resumable' | 'selectPlayer' | 'startSession' | 'switchPlayer'
>

/**
 * Runs the player gate: Start looks the player up, then either starts a
 * session straight away or, if they left a game unfinished, stops to offer Resume.
 */
export function usePlayerGate(game: GateGame): PlayerGateController {
  const { player, resumable, selectPlayer, startSession, switchPlayer } = game
  const [step, setStep] = useState<GateStep>('name')
  const [awaitingPlayer, setAwaitingPlayer] = useState(false)

  const submit = useCallback(
    (name: string): void => {
      setStep('checking')
      selectPlayer(name)
        .then(() => setAwaitingPlayer(true))
        .catch(() => setStep('error'))
    },
    [selectPlayer]
  )

  // startSession needs the render in which `player` is set, so finish the flow in an effect
  useEffect(() => {
    if (!awaitingPlayer || !player) return
    setAwaitingPlayer(false)
    if (resumable) {
      setStep('choice')
    } else {
      setStep('name')
      startSession()
    }
  }, [awaitingPlayer, player, resumable, startSession])

  const back = useCallback((): void => {
    switchPlayer()
    setStep('name')
  }, [switchPlayer])

  return { step, submit, back }
}
