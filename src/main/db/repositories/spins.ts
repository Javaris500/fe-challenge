import type { RecordedSpin } from '@shared/api'
import type { Db } from '../connection'

/**
 * Save a spin and update the player's stats in one transaction, so a failure
 * can never leave a spin saved without its stats, or the reverse.
 */
export function recordSpin(
  db: Db,
  gameId: number,
  symbols: string,
  betAmount: number,
  winAmount: number
): RecordedSpin {
  const record = db.transaction((): RecordedSpin => {
    const result = db
      .prepare(
        `INSERT INTO spins (game_id, symbols, bet_amount, win_amount)
         VALUES (?, ?, ?, ?)`
      )
      .run(gameId, symbols, betAmount, winAmount)

    // The game's balance after this spin: starting balance plus every spin's net
    const { balance } = db
      .prepare(
        `SELECT g.starting_balance + COALESCE(SUM(s.win_amount - s.bet_amount), 0) AS balance
         FROM games g LEFT JOIN spins s ON s.game_id = g.game_id
         WHERE g.game_id = ?`
      )
      .get(gameId) as { balance: number }

    db.prepare(
      `UPDATE players
       SET total_spins = total_spins + 1,
           highest_balance = MAX(highest_balance, ?)
       WHERE player_id = (SELECT player_id FROM games WHERE game_id = ?)`
    ).run(balance, gameId)

    return { spinId: Number(result.lastInsertRowid) }
  })

  return record()
}
