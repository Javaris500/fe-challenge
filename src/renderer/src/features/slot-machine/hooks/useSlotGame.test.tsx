// @vitest-environment jsdom
import { act, renderHook, waitFor, type RenderHookResult } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { OpenGame, Player, SlotApi } from '@shared/api'
import type { Reels } from '@shared/game'
import { useAutoSpin } from '../../auto-spin/hooks/useAutoSpin'
import { useSlotGame, type SlotGame } from './useSlotGame'

/** A random source that lands every reel on the given symbol index (0 agent, 1 token, 2 prompt) */
function fixedReels(...indexes: number[]): () => number {
  let i = 0
  return () => (indexes[i++ % indexes.length] + 0.5) / 3
}

const ALL_AGENTS = fixedReels(0) // pays 50
const ONE_OF_EACH = fixedReels(0, 1, 2) // pays 0

/** An in-memory SlotApi that logs every write in the order it arrives */
function fakeApi(openGame: OpenGame | null = null): { api: SlotApi; calls: string[] } {
  const calls: string[] = []
  let nextGameId = 1
  const player: Player = {
    player_id: 7,
    name: 'Ada',
    created_at: '',
    highest_balance: 0,
    total_spins: 0
  }
  const api: SlotApi = {
    getOrCreatePlayer: async () => player,
    listPlayers: async () => [player],
    getPlayerStats: async () => ({
      gamesPlayed: 0,
      totalSpins: 0,
      wins: 0,
      bestWin: 0,
      highestBalance: 0
    }),
    getOpenGame: async () => openGame,
    startGame: async () => {
      const gameId = nextGameId++
      calls.push(`start ${gameId}`)
      return { gameId }
    },
    endGame: async (gameId) => {
      calls.push(`end ${gameId}`)
      return { gameId, endingBalance: 0 }
    },
    recordSpin: async (gameId, reels: Reels, bet, payout) => {
      calls.push(`spin ${gameId} ${reels.join(',')} ${bet}->${payout}`)
      return { spinId: calls.length }
    },
    getLeaderboard: async () => []
  }
  return { api, calls }
}

async function signedIn(
  api: SlotApi,
  random = ALL_AGENTS
): Promise<RenderHookResult<SlotGame, unknown>> {
  const hook = renderHook(() => useSlotGame({ api, random, now: () => 0 }))
  await act(() => hook.result.current.selectPlayer('Ada'))
  return hook
}

describe('useSlotGame', () => {
  it('plays a spin: cost first, payout after the reveal, then saves it', async () => {
    const { api, calls } = fakeApi()
    const { result } = await signedIn(api)

    act(() => result.current.startSession())
    expect(result.current.state).toMatchObject({ phase: 'idle', credits: 100 })

    act(() => result.current.spin())
    expect(result.current.state).toMatchObject({ phase: 'spinning', credits: 90 })

    act(() => result.current.settleSpin())
    expect(result.current.state).toMatchObject({ phase: 'idle', credits: 140 })
    expect(result.current.state.lastResult).toMatchObject({ payout: 50, net: 40, outcome: 'win' })

    await waitFor(() => expect(result.current.saveStatus).toBe('saved'))
    expect(calls).toEqual(['start 1', 'spin 1 agent,agent,agent 10->50'])
  })

  it('ignores a double click on RUN', async () => {
    const { api } = fakeApi()
    const { result } = await signedIn(api)
    act(() => result.current.startSession())
    act(() => {
      result.current.spin()
      result.current.spin()
    })
    expect(result.current.state.credits).toBe(90)
  })

  it('closes the game in the database on Game Over', async () => {
    const { api, calls } = fakeApi()
    const { result } = await signedIn(api, ONE_OF_EACH)
    act(() => result.current.startSession())
    for (let i = 0; i < 10; i++) {
      act(() => result.current.spin())
      act(() => result.current.settleSpin())
    }
    expect(result.current.state).toMatchObject({ phase: 'gameOver', credits: 0 })
    await waitFor(() => expect(calls.at(-1)).toBe('end 1'))
    expect(calls.filter((c) => c.startsWith('spin'))).toHaveLength(10)
  })

  it('restart saves in order: old spins, close old game, start new game, new spins', async () => {
    const { api, calls } = fakeApi()
    const { result } = await signedIn(api)
    act(() => result.current.startSession())
    act(() => result.current.spin())
    act(() => result.current.settleSpin())
    act(() => result.current.restart())
    expect(result.current.state).toMatchObject({ phase: 'idle', credits: 100, totalSpins: 0 })
    act(() => result.current.spin())
    act(() => result.current.settleSpin())

    await waitFor(() => expect(calls).toHaveLength(5))
    expect(calls).toEqual([
      'start 1',
      'spin 1 agent,agent,agent 10->50',
      'end 1',
      'start 2',
      'spin 2 agent,agent,agent 10->50'
    ])
  })

  it('offers and resumes an unfinished game from its saved spins', async () => {
    const open: OpenGame = {
      gameId: 42,
      startingBalance: 100,
      startedAt: '2026-12-03T10:00:00Z',
      spins: [
        { reels: ['agent', 'token', 'prompt'], bet: 10, payout: 0 },
        { reels: ['token', 'token', 'token'], bet: 10, payout: 30 }
      ]
    }
    const { api, calls } = fakeApi(open)
    const { result } = await signedIn(api)
    expect(result.current.resumable).toEqual(open)

    act(() => result.current.resumeSession())
    expect(result.current.state).toMatchObject({ phase: 'idle', credits: 110, totalSpins: 2 })
    expect(result.current.resumable).toBeNull()

    act(() => result.current.spin())
    act(() => result.current.settleSpin())
    await waitFor(() => expect(calls).toEqual(['spin 42 agent,agent,agent 10->50']))
  })

  it('switching player returns to the gate and keeps earlier saves going to the right game', async () => {
    const { api, calls } = fakeApi()
    const { result } = await signedIn(api)
    act(() => result.current.startSession())
    act(() => result.current.spin())
    act(() => result.current.settleSpin())
    act(() => result.current.switchPlayer())
    expect(result.current.state.phase).toBe('setup')
    expect(result.current.player).toBeNull()
    await waitFor(() => expect(calls).toEqual(['start 1', 'spin 1 agent,agent,agent 10->50']))
  })
})

describe('useAutoSpin', () => {
  it('runs the chosen number of spins, each one revealed, then stops', async () => {
    const { api } = fakeApi()
    const hook = renderHook(() => {
      const game = useSlotGame({ api, random: ONE_OF_EACH, now: () => 0 })
      return { game, autoSpin: useAutoSpin(game) }
    })
    await act(() => hook.result.current.game.selectPlayer('Ada'))
    act(() => hook.result.current.game.startSession())
    act(() => hook.result.current.autoSpin.start(5, null))

    // Play the reveal for each auto spin as the reels would
    for (let i = 0; i < 5; i++) {
      await waitFor(() => expect(hook.result.current.game.state.phase).toBe('spinning'), {
        timeout: 2_000
      })
      act(() => hook.result.current.game.settleSpin())
    }

    await waitFor(() => expect(hook.result.current.autoSpin.auto.status).toBe('off'), {
      timeout: 2_000
    })
    expect(hook.result.current.autoSpin.stopReason).toBe('completed')
    expect(hook.result.current.game.state).toMatchObject({ credits: 50, totalSpins: 5 })
  })
})
