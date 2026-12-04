import type { StartedGame } from '@shared/api'
import type { Db } from '../connection'

export function startGame(db: Db, playerId: number, startingBalance: number): StartedGame {
  const result = db
    .prepare('INSERT INTO games (player_id, starting_balance) VALUES (?, ?)')
    .run(playerId, startingBalance)
  return { gameId: Number(result.lastInsertRowid) }
}

export function endGame(db: Db, gameId: number, endingBalance: number): void {
  db.prepare(
    `UPDATE games
     SET end_time = CURRENT_TIMESTAMP, ending_balance = ?
     WHERE game_id = ?`
  ).run(endingBalance, gameId)
}
