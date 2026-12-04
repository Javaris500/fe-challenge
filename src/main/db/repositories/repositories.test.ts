import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, openDatabase, type Db } from '../connection'
import { endGame, startGame } from './games'
import { getLeaderboard, getOrCreatePlayer } from './players'
import { recordSpin } from './spins'

let db: Db

beforeEach(() => {
  db = openDatabase(':memory:')
})

afterEach(() => {
  closeDatabase()
})

describe('schema', () => {
  it('seeds a default player', () => {
    expect(getLeaderboard(db).map((p) => p.name)).toEqual(['Player 1'])
  })
})

describe('players', () => {
  it('returns the same player for the same name', () => {
    const a = getOrCreatePlayer(db, 'Ada')
    const b = getOrCreatePlayer(db, 'Ada')
    expect(b.player_id).toBe(a.player_id)
    expect(db.prepare('SELECT COUNT(*) AS n FROM players WHERE name = ?').get('Ada')).toEqual({
      n: 1
    })
  })
})

describe('spins', () => {
  it('records spins and keeps player stats in step', () => {
    const player = getOrCreatePlayer(db, 'Ada')
    const { gameId } = startGame(db, player.player_id, 100)
    recordSpin(db, gameId, 'agent,agent,agent', 10, 50) // 140
    recordSpin(db, gameId, 'agent,token,prompt', 10, 0) // 130

    expect(getLeaderboard(db)[0]).toEqual({ name: 'Ada', highest_balance: 140, total_spins: 2 })
  })

  it('rolls back the whole spin when any part fails', () => {
    const before = db.prepare('SELECT COUNT(*) AS n FROM spins').get()
    expect(() => recordSpin(db, 9999, 'agent,agent,agent', 10, 50)).toThrow(/FOREIGN KEY/)
    expect(db.prepare('SELECT COUNT(*) AS n FROM spins').get()).toEqual(before)
  })
})

describe('games', () => {
  it('closes a game with its ending balance', () => {
    const player = getOrCreatePlayer(db, 'Ada')
    const { gameId } = startGame(db, player.player_id, 100)
    endGame(db, gameId, 90)
    const row = db
      .prepare('SELECT ending_balance, end_time FROM games WHERE game_id = ?')
      .get(gameId) as { ending_balance: number; end_time: string | null }
    expect(row.ending_balance).toBe(90)
    expect(row.end_time).not.toBeNull()
  })
})
