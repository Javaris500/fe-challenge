/**
 * Copies the app's database to database/slotmachine.db (yarn db:export).
 * Uses SQLite's backup API, so it's safe to run while the app is open.
 * Runs on Electron's Node because that's what better-sqlite3 is built for.
 */
import Database from 'better-sqlite3'
import { existsSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const APP_NAME = 'webai-challenge' // Electron names the userData folder after package.json "name"

function userDataDir() {
  switch (process.platform) {
    case 'win32':
      return join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), APP_NAME)
    case 'darwin':
      return join(homedir(), 'Library', 'Application Support', APP_NAME)
    default:
      return join(process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), APP_NAME)
  }
}

const source = process.argv[2] ?? join(userDataDir(), 'slotmachine.db')
const target = resolve(process.argv[3] ?? 'database/slotmachine.db')

if (!existsSync(source)) {
  console.error(`No database at ${source}. Run the app once (yarn dev) to create it.`)
  process.exit(1)
}

mkdirSync(dirname(target), { recursive: true })
const db = new Database(source, { readonly: true, fileMustExist: true })
await db.backup(target)
db.close()

// One file, no -wal sidecar
const copy = new Database(target)
copy.pragma('journal_mode = DELETE')
const counts = copy
  .prepare(
    `SELECT (SELECT COUNT(*) FROM players) AS players,
            (SELECT COUNT(*) FROM games) AS games,
            (SELECT COUNT(*) FROM spins) AS spins`
  )
  .get()
copy.close()

console.log(`Exported ${source}\n      → ${target}`)
console.log(`${counts.players} players, ${counts.games} games, ${counts.spins} spins`)
