import type { Db } from './connection'

/**
 * Schema changes, applied in order. SQLite's user_version records how many
 * have run, so each one runs exactly once per database file, including files
 * created by older builds. Add new changes to the end; never edit old ones.
 */
const MIGRATIONS: ReadonlyArray<(db: Db) => void> = [
  // 1: the starter's tables. IF NOT EXISTS keeps databases made before
  //    versioning working.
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

  // 2: one row per player name, and indexes for the queries the game runs
  //    on every spin and at startup
  (db): void => {
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_players_name ON players (name)')
    db.exec('CREATE INDEX IF NOT EXISTS idx_games_player_open ON games (player_id, end_time)')
    db.exec('CREATE INDEX IF NOT EXISTS idx_spins_game ON spins (game_id)')
  }
]

export const SCHEMA_VERSION = MIGRATIONS.length

/** Run any migrations this database hasn't had yet, then seed a default player */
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
