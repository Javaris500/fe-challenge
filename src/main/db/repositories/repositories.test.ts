import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, openDatabase, type Db } from '../connection'
import { parseReels, serializeReels } from '../reelsCodec'
import { closeStaleGames, endGame, getGameBalance, getOpenGame, startGame } from './games'
import { getLeaderboard, getOrCreatePlayer, getPlayerStats, listPlayers } from './players'
import { recordSpin } from './spins'

let db: Db
let playerId: number

beforeEach(() => {
  db = openDatabase(':memory:')
  playerId = getOrCreatePlayer(db, 'Ada').player_id
})

afterEach(() => {
  closeDatabase()
})

function isOpen(gameId: number): boolean {
  const row = db.prepare('SELECT end_time FROM games WHERE game_id = ?').get(gameId) as {
    end_time: string | null
  }
  return row.end_time === null
}

describe('schema', () => {
  it('seeds a default player', () => {
    expect(getLeaderboard(db).map((p) => p.name)).toContain('Player 1')
  })
})

describe('players', () => {
  it('returns the same player for the same name', () => {
    expect(getOrCreatePlayer(db, 'Ada').player_id).toBe(playerId)
    expect(db.prepare('SELECT COUNT(*) AS n FROM players WHERE name = ?').get('Ada')).toEqual({
      n: 1
    })
  })
})

describe('reelsCodec', () => {
  it('round-trips reels', () => {
    expect(parseReels(serializeReels(['agent', 'token', 'prompt']))).toEqual([
      'agent',
      'token',
      'prompt'
    ])
  })

  it('rejects anything that is not 3 known symbols', () => {
    expect(parseReels('🍒🍋🍊')).toBeNull()
    expect(parseReels('agent,token')).toBeNull()
    expect(parseReels('agent,token,gpu')).toBeNull()
  })
})

describe('spins', () => {
  it('records spins and keeps player stats in step', () => {
    const { gameId } = startGame(db, playerId, 100)
    recordSpin(db, gameId, ['agent', 'agent', 'agent'], 10, 50) // 140
    recordSpin(db, gameId, ['agent', 'token', 'prompt'], 10, 0) // 130

    expect(getGameBalance(db, gameId)).toBe(130)
    expect(getLeaderboard(db)[0]).toEqual({ name: 'Ada', highest_balance: 140, total_spins: 2 })
  })

  it('rolls back the whole spin when any part fails', () => {
    const before = db.prepare('SELECT COUNT(*) AS n FROM spins').get()
    expect(() => recordSpin(db, 9999, ['agent', 'agent', 'agent'], 10, 50)).toThrow(/not found/)
    expect(db.prepare('SELECT COUNT(*) AS n FROM spins').get()).toEqual(before)
  })

  it('refuses spins for a game that has ended', () => {
    const { gameId } = startGame(db, playerId, 100)
    endGame(db, gameId)
    expect(() => recordSpin(db, gameId, ['agent', 'agent', 'agent'], 10, 50)).toThrow(/ended/)
  })
})

describe('game lifecycle', () => {
  it('counts the starting balance as the best balance reached', () => {
    startGame(db, playerId, 100)
    expect(getLeaderboard(db)[0]).toMatchObject({ name: 'Ada', highest_balance: 100 })
  })

  it('ends a game with the balance its spins add up to', () => {
    const { gameId } = startGame(db, playerId, 100)
    recordSpin(db, gameId, ['token', 'token', 'token'], 10, 30) // 120
    expect(endGame(db, gameId)).toEqual({ gameId, endingBalance: 120 })
    expect(isOpen(gameId)).toBe(false)
  })

  it('is safe to end a game twice', () => {
    const { gameId } = startGame(db, playerId, 100)
    endGame(db, gameId)
    expect(endGame(db, gameId)).toEqual({ gameId, endingBalance: 100 })
  })

  it('keeps one open game per player: starting a game closes the previous one', () => {
    const first = startGame(db, playerId, 100).gameId
    recordSpin(db, first, ['agent', 'token', 'prompt'], 10, 0)
    const second = startGame(db, playerId, 100).gameId

    expect(isOpen(first)).toBe(false)
    expect(isOpen(second)).toBe(true)
    const row = db.prepare('SELECT ending_balance FROM games WHERE game_id = ?').get(first)
    expect(row).toEqual({ ending_balance: 90 })
  })
})

describe('resume', () => {
  it('returns the open game with its spins in order', () => {
    const { gameId } = startGame(db, playerId, 100)
    recordSpin(db, gameId, ['agent', 'token', 'prompt'], 10, 0)
    recordSpin(db, gameId, ['agent', 'agent', 'agent'], 10, 50)

    const open = getOpenGame(db, playerId)
    expect(open).toMatchObject({
      gameId,
      startingBalance: 100,
      spins: [
        { reels: ['agent', 'token', 'prompt'], bet: 10, payout: 0 },
        { reels: ['agent', 'agent', 'agent'], bet: 10, payout: 50 }
      ]
    })
    expect(open?.startedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
  })

  it('returns null when the player has no open game', () => {
    expect(getOpenGame(db, playerId)).toBeNull()
    const { gameId } = startGame(db, playerId, 100)
    endGame(db, gameId)
    expect(getOpenGame(db, playerId)).toBeNull()
  })
})

describe('closeStaleGames', () => {
  it("closes every open game except each player's latest", () => {
    const bob = getOrCreatePlayer(db, 'Bob').player_id
    // Simulate games left open by a crash (startGame would close them itself)
    const insert = db.prepare('INSERT INTO games (player_id, starting_balance) VALUES (?, 100)')
    const adaOld = Number(insert.run(playerId).lastInsertRowid)
    const adaLatest = Number(insert.run(playerId).lastInsertRowid)
    const bobOnly = Number(insert.run(bob).lastInsertRowid)

    expect(closeStaleGames(db)).toBe(1)
    expect(isOpen(adaOld)).toBe(false)
    expect(isOpen(adaLatest)).toBe(true)
    expect(isOpen(bobOnly)).toBe(true)
  })
})

describe('player stats', () => {
  it('totals games, spins, wins and best win across games', () => {
    const g1 = startGame(db, playerId, 100).gameId
    recordSpin(db, g1, ['agent', 'agent', 'agent'], 10, 50) // win, 140
    recordSpin(db, g1, ['token', 'agent', 'token'], 10, 10) // break-even, not a win
    const g2 = startGame(db, playerId, 100).gameId
    recordSpin(db, g2, ['agent', 'token', 'prompt'], 10, 0) // loss

    expect(getPlayerStats(db, playerId)).toEqual({
      gamesPlayed: 2,
      totalSpins: 3,
      wins: 1,
      bestWin: 50,
      highestBalance: 140
    })
  })

  it('is all zeros for a player who has not played', () => {
    expect(getPlayerStats(db, playerId)).toEqual({
      gamesPlayed: 0,
      totalSpins: 0,
      wins: 0,
      bestWin: 0,
      highestBalance: 0
    })
  })

  it('throws for an unknown player', () => {
    expect(() => getPlayerStats(db, 9999)).toThrow(/not found/)
  })
})

describe('listPlayers', () => {
  it('lists the most recently played first, then players who never played', () => {
    const bob = getOrCreatePlayer(db, 'Bob').player_id
    startGame(db, bob, 100)
    startGame(db, playerId, 100)
    expect(listPlayers(db).map((p) => p.name)).toEqual(['Ada', 'Bob', 'Player 1'])
  })
})
