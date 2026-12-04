import { app, BrowserWindow } from 'electron'
import { join } from 'path'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { closeDatabase, getDatabase, openDatabase } from './db/connection'
import { closeOpenGames, closeStaleGames } from './db/repositories/games'
import { registerIpcHandlers } from './ipc/handlers'
import { createMainWindow } from './window'

app.whenReady().then(() => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.electron')

  // F12 opens DevTools in development; Ctrl/Cmd+R reload is ignored in production
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  const dbPath = join(app.getPath('userData'), 'slotmachine.db')
  console.log(`Database path: ${dbPath}`)
  const db = openDatabase(dbPath)

  // Close games a crash left open; each player's latest stays resumable
  const closed = closeStaleGames(db)
  if (closed > 0) console.log(`Closed ${closed} stale game(s)`)

  registerIpcHandlers()

  createMainWindow()

  // macOS: re-create a window when the dock icon is clicked and none are open
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

// Quit when all windows are closed, except on macOS, where apps stay active until Cmd+Q
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// On every quit path (including Cmd+Q on macOS): end any game in progress with
// the balance its saved spins add up to, then close the database so SQLite
// checkpoints the WAL file back into slotmachine.db.
app.on('will-quit', () => {
  try {
    closeOpenGames(getDatabase())
  } catch (error) {
    console.error('Could not close open games on quit', error)
  }
  closeDatabase()
})
