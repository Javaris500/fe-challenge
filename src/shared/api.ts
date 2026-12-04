/**
 * The contract between the renderer and the main process.
 *
 * Main implements these calls as IPC handlers, preload exposes them on
 * `window.api`, and the renderer calls them. Keeping one definition here means
 * all three sides are type-checked against the same shapes.
 */

/** IPC channel names, used by both preload (invoke) and main (handle) */
export const IPC_CHANNELS = {
  getOrCreatePlayer: 'get-or-create-player',
  startGame: 'start-game',
  endGame: 'end-game',
  recordSpin: 'record-spin',
  getLeaderboard: 'get-leaderboard'
} as const satisfies Record<keyof SlotApi, string>

export interface Player {
  player_id: number
  name: string
  created_at: string
  highest_balance: number
  total_spins: number
}

export interface LeaderboardEntry {
  name: string
  highest_balance: number
  total_spins: number
}

export interface StartedGame {
  gameId: number
}

export interface RecordedSpin {
  spinId: number
}

export interface SlotApi {
  getOrCreatePlayer: (playerName: string) => Promise<Player>
  startGame: (playerId: number, startingBalance: number) => Promise<StartedGame>
  endGame: (gameId: number, endingBalance: number) => Promise<void>
  recordSpin: (
    gameId: number,
    symbols: string,
    betAmount: number,
    winAmount: number
  ) => Promise<RecordedSpin>
  getLeaderboard: () => Promise<LeaderboardEntry[]>
}
