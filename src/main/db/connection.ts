import Database from 'better-sqlite3'
import { applySchema } from './schema'

export type Db = Database.Database

let db: Db | null = null

/** Opens the database and runs migrations. Takes a path so tests don't need Electron. */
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

/** Closing also folds the WAL back into the main file */
export function closeDatabase(): void {
  if (db) {
    db.close()
    db = null
  }
}
