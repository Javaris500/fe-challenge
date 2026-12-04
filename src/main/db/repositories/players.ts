import type { LeaderboardEntry, Player } from '@shared/api'
import type { Db } from '../connection'

/** Return the player with this name, creating them first if the name is new */
export function getOrCreatePlayer(db: Db, name: string): Player {
  // The unique index on name makes the insert a no-op for an existing player
  db.prepare('INSERT INTO players (name) VALUES (?) ON CONFLICT (name) DO NOTHING').run(name)
  return db.prepare('SELECT * FROM players WHERE name = ?').get(name) as Player
}

/** Top 10 players by highest balance reached */
export function getLeaderboard(db: Db): LeaderboardEntry[] {
  return db
    .prepare(
      `SELECT name, highest_balance, total_spins
       FROM players
       ORDER BY highest_balance DESC
       LIMIT 10`
    )
    .all() as LeaderboardEntry[]
}
