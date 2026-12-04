import Database from 'better-sqlite3'
import { applySchema } from './schema'

export type Db = Database.Database

let db: Db | null = null

/**
 * Open the database file and bring its schema up to date. The path is passed
 * in, so this module never touches Electron and runs in tests as-is.
 */
export function openDatabase(path: string): Db {
  db = new Database(path)

  // WAL keeps writes fast; foreign keys stop spins pointing at missing games
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  applySchema(db)
  return db
}

export function getDatabase(): Db {
  if (!db) throw new Error('Database is not open')
  return db
}

/** Close the connection; SQLite checkpoints the WAL into the main file on close */
export function closeDatabase(): void {
  if (db) {
    db.close()
    db = null
  }
}
