import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/api'
import { getDatabase } from '../db/connection'
import { endGame, getOpenGame, startGame } from '../db/repositories/games'
import {
  getLeaderboard,
  getOrCreatePlayer,
  getPlayerStats,
  listPlayers
} from '../db/repositories/players'
import { recordSpin } from '../db/repositories/spins'
import * as valid from './validate'

/** Each handler checks its args, then calls a repository (all the SQL lives there). */
export function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.getOrCreatePlayer, (_, name: unknown) =>
    getOrCreatePlayer(getDatabase(), valid.playerName(name))
  )

  ipcMain.handle(IPC_CHANNELS.listPlayers, () => listPlayers(getDatabase()))

  ipcMain.handle(IPC_CHANNELS.getPlayerStats, (_, playerId: unknown) =>
    getPlayerStats(getDatabase(), valid.id(playerId, 'Player id'))
  )

  ipcMain.handle(IPC_CHANNELS.startGame, (_, playerId: unknown, startingBalance: unknown) =>
    startGame(
      getDatabase(),
      valid.id(playerId, 'Player id'),
      valid.credits(startingBalance, 'Starting balance')
    )
  )

  ipcMain.handle(IPC_CHANNELS.endGame, (_, gameId: unknown) =>
    endGame(getDatabase(), valid.id(gameId, 'Game id'))
  )

  ipcMain.handle(IPC_CHANNELS.getOpenGame, (_, playerId: unknown) =>
    getOpenGame(getDatabase(), valid.id(playerId, 'Player id'))
  )

  ipcMain.handle(
    IPC_CHANNELS.recordSpin,
    (_, gameId: unknown, reels: unknown, bet: unknown, payout: unknown, grid: unknown) => {
      const middle = valid.reels(reels)
      return recordSpin(
        getDatabase(),
        valid.id(gameId, 'Game id'),
        middle,
        valid.bet(bet),
        valid.credits(payout, 'Payout'),
        valid.grid(grid, middle)
      )
    }
  )

  ipcMain.handle(IPC_CHANNELS.getLeaderboard, () => getLeaderboard(getDatabase()))
}
