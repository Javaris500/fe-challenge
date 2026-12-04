/**
 * Copies the app's SQLite database into the repo for the submission.
 *
 *   yarn db:export            # → database/slotmachine.db
 *
 * Runs on Electron's Node (better-sqlite3 is built for Electron). It uses
 * SQLite's online backup, which gives a consistent copy, including writes
 * still in the WAL file, even while the app is running.
 */
import Database from 'better-sqlite3'
import { existsSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const APP_NAME = 'webai-challenge' // package.json "name": Electron's userData folder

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

// The copy should be one self-contained file, not a WAL-mode pair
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
