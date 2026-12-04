import type { RecordedSpin } from '@shared/api'
import type { Reels } from '@shared/game'
import type { Db } from '../connection'
import { serializeReels } from '../reelsCodec'
import { getGameBalance } from './games'

/**
 * Save a spin and update the player's stats in one transaction, so a failure
 * can never leave a spin saved without its stats, or the reverse.
 */
export function recordSpin(
  db: Db,
  gameId: number,
  reels: Reels,
  bet: number,
  payout: number
): RecordedSpin {
  return db.transaction((): RecordedSpin => {
    const game = db.prepare('SELECT end_time FROM games WHERE game_id = ?').get(gameId) as
      | { end_time: string | null }
      | undefined
    if (!game) throw new Error(`Game ${gameId} not found`)
    if (game.end_time !== null) throw new Error(`Game ${gameId} has already ended`)

    const result = db
      .prepare(
        `INSERT INTO spins (game_id, symbols, bet_amount, win_amount)
         VALUES (?, ?, ?, ?)`
      )
      .run(gameId, serializeReels(reels), bet, payout)

    db.prepare(
      `UPDATE players
       SET total_spins = total_spins + 1,
           highest_balance = MAX(highest_balance, ?)
       WHERE player_id = (SELECT player_id FROM games WHERE game_id = ?)`
    ).run(getGameBalance(db, gameId), gameId)

    return { spinId: Number(result.lastInsertRowid) }
  })()
}
