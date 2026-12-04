import type { RecordedSpin } from '@shared/api'
import type { Grid, Reels } from '@shared/game'
import type { Db } from '../connection'
import { serializeGrid, serializeReels } from '../reelsCodec'
import { getGameBalance } from './games'

/** Saves the spin and updates the player's stats in one transaction */
export function recordSpin(
  db: Db,
  gameId: number,
  reels: Reels,
  bet: number,
  payout: number,
  grid: Grid | null = null
): RecordedSpin {
  return db.transaction((): RecordedSpin => {
    const game = db.prepare('SELECT end_time FROM games WHERE game_id = ?').get(gameId) as
      | { end_time: string | null }
      | undefined
    if (!game) throw new Error(`Game ${gameId} not found`)
    if (game.end_time !== null) throw new Error(`Game ${gameId} has already ended`)

    const result = db
      .prepare(
        `INSERT INTO spins (game_id, symbols, bet_amount, win_amount, grid)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(gameId, serializeReels(reels), bet, payout, grid && serializeGrid(grid))

    db.prepare(
      `UPDATE players
       SET total_spins = total_spins + 1,
           highest_balance = MAX(highest_balance, ?)
       WHERE player_id = (SELECT player_id FROM games WHERE game_id = ?)`
    ).run(getGameBalance(db, gameId), gameId)

    return { spinId: Number(result.lastInsertRowid) }
  })()
}
