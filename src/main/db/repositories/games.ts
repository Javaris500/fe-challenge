import type { EndedGame, OpenGame, SavedSpin, StartedGame } from '@shared/api'
import type { Db } from '../connection'
import { parseGrid, parseReels } from '../reelsCodec'

/** SQLite's CURRENT_TIMESTAMP is UTC 'YYYY-MM-DD HH:MM:SS'; make it ISO 8601 */
function toIso(sqliteTimestamp: string): string {
  return `${sqliteTimestamp.replace(' ', 'T')}Z`
}

/** Starting balance plus every spin's net. Always recomputed, never stored. */
export function getGameBalance(db: Db, gameId: number): number {
  const row = db
    .prepare(
      `SELECT g.starting_balance + COALESCE(SUM(s.win_amount - s.bet_amount), 0) AS balance
       FROM games g LEFT JOIN spins s ON s.game_id = g.game_id
       WHERE g.game_id = ?
       GROUP BY g.game_id`
    )
    .get(gameId) as { balance: number } | undefined
  if (!row) throw new Error(`Game ${gameId} not found`)
  return row.balance
}

/** Closes a game with the balance its spins add up to. No-op if already closed. */
export function endGame(db: Db, gameId: number): EndedGame {
  return db.transaction((): EndedGame => {
    const game = db
      .prepare('SELECT end_time, ending_balance FROM games WHERE game_id = ?')
      .get(gameId) as { end_time: string | null; ending_balance: number | null } | undefined
    if (!game) throw new Error(`Game ${gameId} not found`)

    if (game.end_time !== null && game.ending_balance !== null) {
      return { gameId, endingBalance: game.ending_balance }
    }

    const endingBalance = getGameBalance(db, gameId)
    db.prepare(
      `UPDATE games SET end_time = CURRENT_TIMESTAMP, ending_balance = ? WHERE game_id = ?`
    ).run(endingBalance, gameId)
    return { gameId, endingBalance }
  })()
}

/** Starts a game, closing any game this player left open (same transaction). */
export function startGame(db: Db, playerId: number, startingBalance: number): StartedGame {
  return db.transaction((): StartedGame => {
    const open = db
      .prepare('SELECT game_id FROM games WHERE player_id = ? AND end_time IS NULL')
      .all(playerId) as { game_id: number }[]
    for (const { game_id } of open) endGame(db, game_id)

    const result = db
      .prepare('INSERT INTO games (player_id, starting_balance) VALUES (?, ?)')
      .run(playerId, startingBalance)

    // The starting balance counts toward highest_balance
    db.prepare(
      'UPDATE players SET highest_balance = MAX(highest_balance, ?) WHERE player_id = ?'
    ).run(startingBalance, playerId)

    return { gameId: Number(result.lastInsertRowid) }
  })()
}

/** The player's open game and its spins, for Resume */
export function getOpenGame(db: Db, playerId: number): OpenGame | null {
  const game = db
    .prepare(
      `SELECT game_id, starting_balance, start_time
       FROM games
       WHERE player_id = ? AND end_time IS NULL
       ORDER BY game_id DESC
       LIMIT 1`
    )
    .get(playerId) as { game_id: number; starting_balance: number; start_time: string } | undefined
  if (!game) return null

  const rows = db
    .prepare(
      `SELECT spin_id, symbols, bet_amount, win_amount, grid
       FROM spins WHERE game_id = ? ORDER BY spin_id`
    )
    .all(game.game_id) as {
    spin_id: number
    symbols: string
    bet_amount: number
    win_amount: number
    grid: string | null
  }[]

  const spins: SavedSpin[] = []
  for (const row of rows) {
    const reels = parseReels(row.symbols)
    if (!reels) {
      console.warn(`Skipping spin ${row.spin_id}: unreadable symbols "${row.symbols}"`)
      continue
    }
    spins.push({
      reels,
      bet: row.bet_amount,
      payout: row.win_amount,
      grid: parseGrid(row.grid)
    })
  }

  return {
    gameId: game.game_id,
    startingBalance: game.starting_balance,
    startedAt: toIso(game.start_time),
    spins
  }
}

/**
 * Startup cleanup after a crash: closes every open game except each player's
 * latest, which is kept for Resume. Returns how many it closed.
 */
export function closeStaleGames(db: Db): number {
  const stale = db
    .prepare(
      `SELECT game_id FROM games g
       WHERE end_time IS NULL
         AND game_id < (SELECT MAX(game_id) FROM games
                        WHERE player_id = g.player_id AND end_time IS NULL)`
    )
    .all() as { game_id: number }[]

  db.transaction(() => {
    for (const { game_id } of stale) endGame(db, game_id)
  })()
  return stale.length
}

/** Runs on quit, so any open game found later was left by a crash */
export function closeOpenGames(db: Db): number {
  const open = db.prepare('SELECT game_id FROM games WHERE end_time IS NULL').all() as {
    game_id: number
  }[]
  db.transaction(() => {
    for (const { game_id } of open) endGame(db, game_id)
  })()
  return open.length
}
