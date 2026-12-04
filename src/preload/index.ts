import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import { IPC_CHANNELS, type SlotApi } from '@shared/api'

const api: SlotApi = {
  getOrCreatePlayer: (playerName: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.getOrCreatePlayer, playerName),
  startGame: (playerId: number, startingBalance: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.startGame, playerId, startingBalance),
  endGame: (gameId: number, endingBalance: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.endGame, gameId, endingBalance),
  recordSpin: (gameId: number, symbols: string, betAmount: number, winAmount: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.recordSpin, gameId, symbols, betAmount, winAmount),
  getLeaderboard: () => ipcRenderer.invoke(IPC_CHANNELS.getLeaderboard)
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
