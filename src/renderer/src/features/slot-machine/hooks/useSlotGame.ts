import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { OpenGame, Player, SlotApi } from '@shared/api'
import { STARTING_CREDITS, type SaveStatus, type SessionSummary } from '@shared/game'
import { createSaveQueue, type SaveQueue } from '../../session/saveQueue'
import {
  canSpin,
  createSpin,
  cryptoRandom,
  gameReducer,
  initialGameState,
  restoreSpin,
  selectSessionSummary,
  type GameAction,
  type GameState,
  type RandomFn
} from '../engine'

export interface UseSlotGameOptions {
  /** Defaults to window.api; pass a fake for previews and tests */
  api?: SlotApi
  random?: RandomFn
  now?: () => number
}

export interface SlotGame {
  state: GameState
  summary: SessionSummary
  canSpin: boolean
  /** The signed-in player, or null on the player gate */
  player: Player | null
  /** An unfinished game the player can pick up again, or null */
  resumable: OpenGame | null
  saveStatus: SaveStatus

  /** Player gate: look up or create the player and check for an unfinished game */
  selectPlayer: (name: string) => Promise<void>
  /** Start a fresh 100-credit session (closes any unfinished game) */
  startSession: () => void
  /** Pick the unfinished game back up, rebuilt from its saved spins */
  resumeSession: () => void
  /** SPIN: take the spin cost and decide the result; the reels then reveal it */
  spin: () => void
  /** Call when the reels finish revealing (ReelSet's onAllStopped) */
  settleSpin: () => void
  /** Restart Game: close this session and start a new one */
  restart: () => void
  /** Back to the player gate; the game stays open until the app quits or this player starts again */
  switchPlayer: () => void
  /** Try failed saves again */
  retrySaves: () => void
}

/** How often the session clock ticks */
const CLOCK_TICK_MS = 1_000

/**
 * Connects the game engine to the database.
 *
 * The reducer owns the game; this hook adds what a pure reducer can't do:
 * randomness, time and persistence. Every write goes through one ordered save
 * queue, so the screen never waits on the database and writes always land in
 * order (start game → spins → end game).
 *
 * The game id is held as a promise: a session's spins can be queued before
 * startGame has returned, and each write waits for the id of the game it was
 * queued for, even if the player has since restarted or switched.
 */
export function useSlotGame(options: UseSlotGameOptions = {}): SlotGame {
  const { api = window.api, random = cryptoRandom, now = Date.now } = options

  const [state, dispatch] = useReducer(gameReducer, initialGameState)
  const [player, setPlayer] = useState<Player | null>(null)
  const [resumable, setResumable] = useState<OpenGame | null>(null)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved')
  const [clock, setClock] = useState(now)

  // Latest state, updated as each action is sent, so two quick calls (a
  // double click, auto-spin) both see the effect of the first
  const stateRef = useRef(state)
  const gameIdRef = useRef<Promise<number> | null>(null)
  const queueRef = useRef<SaveQueue | null>(null)
  queueRef.current ??= createSaveQueue({ onStatus: setSaveStatus })
  const queue = queueRef.current

  const send = useCallback((action: GameAction): GameState => {
    const next = gameReducer(stateRef.current, action)
    stateRef.current = next
    dispatch(action)
    return next
  }, [])

  /** Queue a startGame write and remember its id for the writes after it */
  const openGameInDb = useCallback(
    (playerId: number): void => {
      let resolveId!: (id: number) => void
      gameIdRef.current = new Promise((resolve) => (resolveId = resolve))
      queue.enqueue(async () => {
        const { gameId } = await api.startGame(playerId, STARTING_CREDITS)
        resolveId(gameId)
      })
    },
    [api, queue]
  )

  /** Queue an endGame write for the current game */
  const closeGameInDb = useCallback((): void => {
    const gameId = gameIdRef.current
    if (gameId) queue.enqueue(async () => api.endGame(await gameId))
  }, [api, queue])

  const selectPlayer = useCallback(
    async (name: string): Promise<void> => {
      const found = await api.getOrCreatePlayer(name)
      setResumable(await api.getOpenGame(found.player_id))
      setPlayer(found)
    },
    [api]
  )

  const startSession = useCallback((): void => {
    if (!player) return
    openGameInDb(player.player_id)
    setResumable(null)
    send({ type: 'SESSION_STARTED', startedAt: now() })
  }, [player, openGameInDb, send, now])

  const resumeSession = useCallback((): void => {
    if (!resumable) return
    gameIdRef.current = Promise.resolve(resumable.gameId)
    setResumable(null)
    send({
      type: 'SESSION_RESUMED',
      // The clock counts this sitting, not the hours the app was closed
      startedAt: now(),
      startingCredits: resumable.startingBalance,
      spins: resumable.spins.map((s) => restoreSpin(s.reels, s.bet, s.payout))
    })
  }, [resumable, send, now])

  const spin = useCallback((): void => {
    if (!canSpin(stateRef.current)) return
    send({ type: 'SPIN_STARTED', result: createSpin(random) })
  }, [send, random])

  const settleSpin = useCallback((): void => {
    const result = stateRef.current.pendingResult
    if (stateRef.current.phase !== 'spinning' || !result) return
    const next = send({ type: 'SPIN_SETTLED' })

    const gameId = gameIdRef.current
    if (gameId) {
      queue.enqueue(async () =>
        api.recordSpin(await gameId, result.reels, result.bet, result.payout)
      )
    }
    if (next.phase === 'gameOver') closeGameInDb()
  }, [send, queue, api, closeGameInDb])

  const restart = useCallback((): void => {
    if (!player || stateRef.current.phase === 'spinning') return
    // Order is kept by the queue: this game's pending spins, its close, then the new game
    closeGameInDb()
    openGameInDb(player.player_id)
    send({ type: 'RESTARTED', startedAt: now() })
  }, [player, closeGameInDb, openGameInDb, send, now])

  const switchPlayer = useCallback((): void => {
    if (stateRef.current.phase === 'spinning') return
    gameIdRef.current = null
    setPlayer(null)
    setResumable(null)
    send({ type: 'SESSION_CLEARED' })
  }, [send])

  const retrySaves = useCallback((): void => queue.retry(), [queue])

  // Tick the session clock while a session is being played
  const ticking = state.phase === 'idle' || state.phase === 'spinning'
  useEffect(() => {
    if (!ticking) return
    setClock(now())
    const timer = setInterval(() => setClock(now()), CLOCK_TICK_MS)
    return (): void => clearInterval(timer)
  }, [ticking, now])

  return {
    state,
    summary: selectSessionSummary(state, clock),
    canSpin: canSpin(state),
    player,
    resumable,
    saveStatus,
    selectPlayer,
    startSession,
    resumeSession,
    spin,
    settleSpin,
    restart,
    switchPlayer,
    retrySaves
  }
}
