import type { Db } from './connection'

/** Create the tables if they don't exist yet, and seed a default player */
export function applySchema(db: Db): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS players (
      player_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      highest_balance INTEGER DEFAULT 0,
      total_spins INTEGER DEFAULT 0
    )
  `)

  // One row per player name, so get-or-create can never make duplicates
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_players_name ON players (name)')

  db.exec(`
    CREATE TABLE IF NOT EXISTS games (
      game_id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_id INTEGER NOT NULL,
      start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      end_time TIMESTAMP,
      starting_balance INTEGER NOT NULL,
      ending_balance INTEGER,
      FOREIGN KEY (player_id) REFERENCES players (player_id)
    )
  `)

  db.exec(`
    CREATE TABLE IF NOT EXISTS spins (
      spin_id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id INTEGER NOT NULL,
      timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      symbols TEXT NOT NULL,
      bet_amount INTEGER NOT NULL,
      win_amount INTEGER NOT NULL,
      FOREIGN KEY (game_id) REFERENCES games (game_id)
    )
  `)

  const { count } = db.prepare('SELECT COUNT(*) AS count FROM players').get() as { count: number }
  if (count === 0) {
    db.prepare('INSERT INTO players (name) VALUES (?)').run('Player 1')
  }
}
