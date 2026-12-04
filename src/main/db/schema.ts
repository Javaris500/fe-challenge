import type { Db } from './connection'

/**
 * Migrations, in order. user_version tracks how many have run on a file.
 * Append new ones; don't edit old ones.
 */
const MIGRATIONS: ReadonlyArray<(db: Db) => void> = [
  // 1: the starter's tables (IF NOT EXISTS for databases made before this)
  (db): void => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS players (
        player_id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        highest_balance INTEGER DEFAULT 0,
        total_spins INTEGER DEFAULT 0
      )
    `)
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
  },

  // 2: unique player names, plus indexes for the hot queries
  (db): void => {
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_players_name ON players (name)')
    db.exec('CREATE INDEX IF NOT EXISTS idx_games_player_open ON games (player_id, end_time)')
    db.exec('CREATE INDEX IF NOT EXISTS idx_spins_game ON spins (game_id)')
  },

  // 3: the full grid for multi-line spins. Older spins keep NULL: they were 1 line.
  (db): void => {
    db.exec('ALTER TABLE spins ADD COLUMN grid TEXT')
  }
]

export const SCHEMA_VERSION = MIGRATIONS.length

/** Runs pending migrations, then seeds a default player */
export function applySchema(db: Db): void {
  const current = db.pragma('user_version', { simple: true }) as number

  for (let version = current; version < MIGRATIONS.length; version++) {
    // Each migration and its version bump commit together
    db.transaction(() => {
      MIGRATIONS[version](db)
      db.pragma(`user_version = ${version + 1}`)
    })()
  }

  const { count } = db.prepare('SELECT COUNT(*) AS count FROM players').get() as { count: number }
  if (count === 0) {
    db.prepare('INSERT INTO players (name) VALUES (?)').run('Player 1')
  }
}
