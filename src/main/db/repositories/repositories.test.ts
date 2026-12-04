import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Grid } from '@shared/game'
import { closeDatabase, openDatabase, type Db } from '../connection'
import { closeOpenGames, closeStaleGames, endGame, getOpenGame, startGame } from './games'
import { getLeaderboard, getOrCreatePlayer, getPlayerStats } from './players'
import { recordSpin } from './spins'

let db: Db
let playerId: number

beforeEach(() => {
  db = openDatabase(':memory:')
  playerId = getOrCreatePlayer(db, 'Ada').player_id
})

afterEach(() => closeDatabase())

const isOpen = (gameId: number): boolean =>
  (db.prepare('SELECT end_time FROM games WHERE game_id = ?').get(gameId) as { end_time: unknown })
    .end_time === null

describe('database', () => {
  it('never creates the same player twice, and leaves no gaps in ids', () => {
    expect(getOrCreatePlayer(db, 'Ada').player_id).toBe(playerId)
    expect(getOrCreatePlayer(db, 'Grace').player_id).toBe(playerId + 1)
  })

  it('saves spins with player stats, and ends a game with the balance its spins add up to', () => {
    const { gameId } = startGame(db, playerId, 100)
    recordSpin(db, gameId, ['agent', 'agent', 'agent'], 10, 50) // 140
    recordSpin(db, gameId, ['agent', 'prompt', 'agent'], 10, 15) // 145
    recordSpin(db, gameId, ['agent', 'token', 'prompt'], 10, 0) // 135

    expect(endGame(db, gameId)).toEqual({ gameId, endingBalance: 135 })
    expect(getLeaderboard(db)[0]).toEqual({ name: 'Ada', highest_balance: 145, total_spins: 3 })
    expect(getPlayerStats(db, playerId)).toMatchObject({ totalSpins: 3, wins: 2, bestWin: 50 })
  })

  it('rolls back a spin that fails, and refuses spins for an ended game', () => {
    expect(() => recordSpin(db, 999, ['agent', 'agent', 'agent'], 10, 50)).toThrow()
    expect(db.prepare('SELECT COUNT(*) AS n FROM spins').get()).toEqual({ n: 0 })

    const { gameId } = startGame(db, playerId, 100)
    endGame(db, gameId)
    expect(() => recordSpin(db, gameId, ['agent', 'agent', 'agent'], 10, 50)).toThrow(/ended/)
  })

  it('keeps one open game per player and returns it, with its spins, for resume', () => {
    const first = startGame(db, playerId, 100).gameId
    const second = startGame(db, playerId, 100).gameId
    recordSpin(db, second, ['agent', 'token', 'prompt'], 10, 0)

    expect(isOpen(first)).toBe(false)
    expect(getOpenGame(db, playerId)).toMatchObject({
      gameId: second,
      startingBalance: 100,
      spins: [{ reels: ['agent', 'token', 'prompt'], bet: 10, payout: 0 }]
    })
  })

  it('stores a multi-line spin with its grid, and returns both for resume', () => {
    const { gameId } = startGame(db, playerId, 100)
    const grid: Grid = [
      ['token', 'token', 'token'],
      ['agent', 'agent', 'prompt'],
      ['agent', 'prompt', 'agent']
    ]
    recordSpin(db, gameId, grid[1], 35, 60, grid)
    recordSpin(db, gameId, ['agent', 'token', 'prompt'], 10, 0)
    expect(getOpenGame(db, playerId)?.spins).toEqual([
      { reels: grid[1], bet: 35, payout: 60, grid },
      { reels: ['agent', 'token', 'prompt'], bet: 10, payout: 0, grid: null }
    ])
    expect(endGame(db, gameId).endingBalance).toBe(115)
  })

  it("closes games left open by a crash on startup, except each player's latest", () => {
    const insert = db.prepare('INSERT INTO games (player_id, starting_balance) VALUES (?, 100)')
    const old = Number(insert.run(playerId).lastInsertRowid)
    const latest = Number(insert.run(playerId).lastInsertRowid)

    expect(closeStaleGames(db)).toBe(1)
    expect(isOpen(old)).toBe(false)
    expect(isOpen(latest)).toBe(true)
  })

  it('closes every open game on quit', () => {
    const { gameId } = startGame(db, playerId, 100)
    expect(closeOpenGames(db)).toBe(1)
    expect(isOpen(gameId)).toBe(false)
  })
})
