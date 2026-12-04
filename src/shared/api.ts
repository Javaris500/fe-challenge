/**
 * The IPC contract. Main, preload and the renderer all import these types,
 * so a change here is type-checked on every side.
 */
import type { Grid, Reels } from './game'

export const IPC_CHANNELS = {
  getOrCreatePlayer: 'get-or-create-player',
  startGame: 'start-game',
  endGame: 'end-game',
  getOpenGame: 'get-open-game',
  listPlayers: 'list-players',
  getPlayerStats: 'get-player-stats',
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

export interface PlayerStats {
  gamesPlayed: number
  totalSpins: number
  /** payout > bet */
  wins: number
  bestWin: number
  highestBalance: number
}

export interface StartedGame {
  gameId: number
}

export interface EndedGame {
  gameId: number
  /** Computed from the saved spins */
  endingBalance: number
}

export interface SavedSpin {
  reels: Reels
  /** LINE_PRICES for the lines played */
  bet: number
  payout: number
  /** Null for spins saved before lines existed */
  grid: Grid | null
}

/** A game left open by a crash */
export interface OpenGame {
  gameId: number
  startingBalance: number
  /** ISO 8601, UTC */
  startedAt: string
  /** Oldest first */
  spins: SavedSpin[]
}

export interface RecordedSpin {
  spinId: number
}

export interface SlotApi {
  getOrCreatePlayer: (playerName: string) => Promise<Player>
  /** Most recently played first */
  listPlayers: () => Promise<Player[]>
  getPlayerStats: (playerId: number) => Promise<PlayerStats>
  /** Also closes any game the player left open */
  startGame: (playerId: number, startingBalance: number) => Promise<StartedGame>
  /** Safe to call twice */
  endGame: (gameId: number) => Promise<EndedGame>
  /** The game a crash left open, if any */
  getOpenGame: (playerId: number) => Promise<OpenGame | null>
  recordSpin: (
    gameId: number,
    reels: Reels,
    bet: number,
    payout: number,
    grid: Grid | null
  ) => Promise<RecordedSpin>
  getLeaderboard: () => Promise<LeaderboardEntry[]>
}
