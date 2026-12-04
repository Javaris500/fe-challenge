import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/api'
import type { Reels } from '@shared/game'
import { getDatabase } from '../db/connection'
import { endGame, getOpenGame, startGame } from '../db/repositories/games'
import {
  getLeaderboard,
  getOrCreatePlayer,
  getPlayerStats,
  listPlayers
} from '../db/repositories/players'
import { recordSpin } from '../db/repositories/spins'

/**
 * Wire each IPC channel to its repository call. Handlers stay thin: all SQL
 * lives in db/repositories.
 */
export function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.getOrCreatePlayer, (_, name: string) =>
    getOrCreatePlayer(getDatabase(), name)
  )

  ipcMain.handle(IPC_CHANNELS.listPlayers, () => listPlayers(getDatabase()))

  ipcMain.handle(IPC_CHANNELS.getPlayerStats, (_, playerId: number) =>
    getPlayerStats(getDatabase(), playerId)
  )

  ipcMain.handle(IPC_CHANNELS.startGame, (_, playerId: number, startingBalance: number) =>
    startGame(getDatabase(), playerId, startingBalance)
  )

  ipcMain.handle(IPC_CHANNELS.endGame, (_, gameId: number) => endGame(getDatabase(), gameId))

  ipcMain.handle(IPC_CHANNELS.getOpenGame, (_, playerId: number) =>
    getOpenGame(getDatabase(), playerId)
  )

  ipcMain.handle(
    IPC_CHANNELS.recordSpin,
    (_, gameId: number, reels: Reels, bet: number, payout: number) =>
      recordSpin(getDatabase(), gameId, reels, bet, payout)
  )

  ipcMain.handle(IPC_CHANNELS.getLeaderboard, () => getLeaderboard(getDatabase()))
}
