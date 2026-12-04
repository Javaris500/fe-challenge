import type { LeaderboardEntry, Player, PlayerStats } from '@shared/api'
import type { Db } from '../connection'

/** Return the player with this name, creating them first if the name is new */
export function getOrCreatePlayer(db: Db, name: string): Player {
  const find = (): Player | undefined =>
    db.prepare('SELECT * FROM players WHERE name = ?').get(name) as Player | undefined
  // Look up first: with AUTOINCREMENT, an insert that hits the unique name
  // still uses up an id, which would leave gaps in player_id.
  return db.transaction((): Player => {
    const existing = find()
    if (existing) return existing
    db.prepare('INSERT INTO players (name) VALUES (?)').run(name)
    return find() as Player
  })()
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

/** Every player, most recently played first, then newest */
export function listPlayers(db: Db): Player[] {
  return db
    .prepare(
      `SELECT p.*
       FROM players p LEFT JOIN games g ON g.player_id = p.player_id
       GROUP BY p.player_id
       ORDER BY MAX(g.game_id) IS NULL, MAX(g.game_id) DESC, p.player_id DESC`
    )
    .all() as Player[]
}

/** A player's totals, computed from their games and spins */
export function getPlayerStats(db: Db, playerId: number): PlayerStats {
  const player = db
    .prepare('SELECT highest_balance FROM players WHERE player_id = ?')
    .get(playerId) as { highest_balance: number } | undefined
  if (!player) throw new Error(`Player ${playerId} not found`)

  const totals = db
    .prepare(
      `SELECT COUNT(DISTINCT g.game_id) AS gamesPlayed,
              COUNT(s.spin_id) AS totalSpins,
              COALESCE(SUM(s.win_amount > s.bet_amount), 0) AS wins,
              COALESCE(MAX(s.win_amount), 0) AS bestWin
       FROM games g LEFT JOIN spins s ON s.game_id = g.game_id
       WHERE g.player_id = ?`
    )
    .get(playerId) as Omit<PlayerStats, 'highestBalance'>

  return { ...totals, highestBalance: player.highest_balance }
}
