import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { OpenGame, Player, SlotApi } from '@shared/api'
import {
  STARTING_CREDITS,
  type LineCount,
  type SaveStatus,
  type SessionSummary
} from '@shared/game'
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
  /** Defaults to window.api; tests pass a fake */
  api?: SlotApi
  random?: RandomFn
  now?: () => number
}

export interface SlotGame {
  state: GameState
  summary: SessionSummary
  canSpin: boolean
  player: Player | null
  /** A game a crash left open, offered as Resume */
  resumable: OpenGame | null
  saveStatus: SaveStatus

  selectPlayer: (name: string) => Promise<void>
  /** New game at 100 coins; closes any unfinished one */
  startSession: () => void
  resumeSession: () => void
  /** Charges the bet and picks the result; the reels just animate to it */
  spin: () => void
  /** Lines for the next spin: 1, 3 or 5 */
  setLines: (lines: LineCount) => void
  /** Call once the reels stop (ReelSet's onAllStopped) */
  settleSpin: () => void
  restart: () => void
  /** Back to the name screen; the game stays open so it can be resumed */
  switchPlayer: () => void
  retrySaves: () => void
}

const CLOCK_TICK_MS = 1_000

/**
 * Glues the reducer to the database. The reducer stays pure; randomness,
 * time and saving live here.
 *
 * Saves go through a queue so the UI never waits on them and they land in
 * order. The game id is a promise because spins can be queued before
 * startGame has even returned.
 */
export function useSlotGame(options: UseSlotGameOptions = {}): SlotGame {
  const { api = window.api, random = cryptoRandom, now = Date.now } = options

  const [state, dispatch] = useReducer(gameReducer, initialGameState)
  const [player, setPlayer] = useState<Player | null>(null)
  const [resumable, setResumable] = useState<OpenGame | null>(null)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved')
  const [clock, setClock] = useState(now)

  // Updated on every dispatch so a double click doesn't read stale state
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
      // Time this sitting, not the hours since the crash
      startedAt: now(),
      startingCredits: resumable.startingBalance,
      spins: resumable.spins.map((s) => restoreSpin(s.reels, s.bet, s.payout, s.grid))
    })
  }, [resumable, send, now])

  const spin = useCallback((): void => {
    if (!canSpin(stateRef.current)) return
    send({ type: 'SPIN_STARTED', result: createSpin(random, stateRef.current.lines) })
  }, [send, random])

  const setLines = useCallback(
    (lines: LineCount): void => {
      send({ type: 'LINES_SET', lines })
    },
    [send]
  )

  const settleSpin = useCallback((): void => {
    const result = stateRef.current.pendingResult
    if (stateRef.current.phase !== 'spinning' || !result) return
    const next = send({ type: 'SPIN_SETTLED' })

    const gameId = gameIdRef.current
    if (gameId) {
      queue.enqueue(async () =>
        api.recordSpin(await gameId, result.reels, result.bet, result.payout, result.grid)
      )
    }
    if (next.phase === 'gameOver') closeGameInDb()
  }, [send, queue, api, closeGameInDb])

  const restart = useCallback((): void => {
    if (!player || stateRef.current.phase === 'spinning') return
    // The queue keeps these in order: pending spins, close, new game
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
    setLines,
    settleSpin,
    restart,
    switchPlayer,
    retrySaves
  }
}
