import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { applySchema, SCHEMA_VERSION } from './schema'

function indexNames(db: Database.Database): string[] {
  return (
    db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_%'")
      .all() as {
      name: string
    }[]
  )
    .map((r) => r.name)
    .sort()
}

describe('applySchema', () => {
  it('brings a new database to the latest version', () => {
    const db = new Database(':memory:')
    applySchema(db)
    expect(db.pragma('user_version', { simple: true })).toBe(SCHEMA_VERSION)
    expect(indexNames(db)).toEqual(['idx_games_player_open', 'idx_players_name', 'idx_spins_game'])
  })

  it('upgrades a database made by the original starter without losing data', () => {
    const db = new Database(':memory:')
    // The starter's schema, with no user_version set
    db.exec(`
      CREATE TABLE players (player_id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, highest_balance INTEGER DEFAULT 0,
        total_spins INTEGER DEFAULT 0);
      INSERT INTO players (name) VALUES ('Old Player');
    `)
    applySchema(db)
    expect(db.pragma('user_version', { simple: true })).toBe(SCHEMA_VERSION)
    expect(db.prepare('SELECT name FROM players').all()).toEqual([{ name: 'Old Player' }])
  })

  it('is safe to run again', () => {
    const db = new Database(':memory:')
    applySchema(db)
    applySchema(db)
    expect(db.prepare('SELECT COUNT(*) AS n FROM players').get()).toEqual({ n: 1 })
  })
})
