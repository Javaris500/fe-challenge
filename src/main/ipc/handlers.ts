import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/api'
import { getDatabase } from '../db/connection'
import { endGame, startGame } from '../db/repositories/games'
import { getLeaderboard, getOrCreatePlayer } from '../db/repositories/players'
import { recordSpin } from '../db/repositories/spins'

/**
 * Wire each IPC channel to its repository call. Handlers stay thin: all SQL
 * lives in db/repositories.
 */
export function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.getOrCreatePlayer, (_, name: string) =>
    getOrCreatePlayer(getDatabase(), name)
  )

  ipcMain.handle(IPC_CHANNELS.startGame, (_, playerId: number, startingBalance: number) =>
    startGame(getDatabase(), playerId, startingBalance)
  )

  ipcMain.handle(IPC_CHANNELS.endGame, (_, gameId: number, endingBalance: number) =>
    endGame(getDatabase(), gameId, endingBalance)
  )

  ipcMain.handle(
    IPC_CHANNELS.recordSpin,
    (_, gameId: number, symbols: string, betAmount: number, winAmount: number) =>
      recordSpin(getDatabase(), gameId, symbols, betAmount, winAmount)
  )

  ipcMain.handle(IPC_CHANNELS.getLeaderboard, () => getLeaderboard(getDatabase()))
}
