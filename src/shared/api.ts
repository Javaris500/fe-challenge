/**
 * The contract between the renderer and the main process.
 *
 * Main implements these calls as IPC handlers, preload exposes them on
 * `window.api`, and the renderer calls them. Keeping one definition here means
 * all three sides are type-checked against the same shapes.
 */
import type { Reels } from './game'

/** IPC channel names, used by both preload (invoke) and main (handle) */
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

/** A player's totals across every game they have played */
export interface PlayerStats {
  gamesPlayed: number
  totalSpins: number
  /** Spins that came out ahead (payout > bet) */
  wins: number
  /** Largest single payout */
  bestWin: number
  highestBalance: number
}

export interface StartedGame {
  gameId: number
}

export interface EndedGame {
  gameId: number
  /** Worked out from the saved spins, not taken from the caller */
  endingBalance: number
}

/** A spin as saved, enough to replay it */
export interface SavedSpin {
  reels: Reels
  bet: number
  payout: number
}

/** A game that was never closed because the app crashed mid-session */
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
  /** Every player, most recently played first */
  listPlayers: () => Promise<Player[]>
  getPlayerStats: (playerId: number) => Promise<PlayerStats>
  /** Starts a game and closes any game the player still had open */
  startGame: (playerId: number, startingBalance: number) => Promise<StartedGame>
  /** Closes the game; safe to call twice */
  endGame: (gameId: number) => Promise<EndedGame>
  /** The player's unfinished game (left by a crash), for Resume, or null */
  getOpenGame: (playerId: number) => Promise<OpenGame | null>
  recordSpin: (gameId: number, reels: Reels, bet: number, payout: number) => Promise<RecordedSpin>
  getLeaderboard: () => Promise<LeaderboardEntry[]>
}
