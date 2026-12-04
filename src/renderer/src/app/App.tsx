import type { ReactElement } from 'react'
import { useAutoSpin } from '../features/auto-spin/hooks/useAutoSpin'
import { usePlayerGate, usePlayers } from '../features/player'
import { useSlotGame } from '../features/slot-machine/hooks/useSlotGame'
import { useLeaderboard, usePlayerStats } from '../features/stats'
import { useReducedMotion } from '../shared/lib/useReducedMotion'
import { GameView } from './GameView/GameView'

/** Wires the game hooks and the database reads to the screen. No game logic lives here. */
export function App(): ReactElement {
  const game = useSlotGame()
  const autoSpin = useAutoSpin(game)
  const gate = usePlayerGate(game)
  const players = usePlayers(game.state.phase === 'setup')
  const leaderboard = useLeaderboard()
  // Re-read all-time totals when a session starts or ends
  const playerStats = usePlayerStats(
    game.player?.player_id ?? null,
    `${game.state.startedAt}:${game.state.phase === 'gameOver'}`
  )
  const reducedMotion = useReducedMotion()

  return (
    <GameView
      game={game}
      autoSpin={autoSpin}
      gate={gate}
      players={players}
      leaderboard={leaderboard}
      playerStats={playerStats}
      reducedMotion={reducedMotion}
    />
  )
}

export default App
