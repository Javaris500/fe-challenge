import { useEffect, useState } from 'react'
import type { PlayerStats } from '@shared/api'
import type { LoadStatus } from '../../../shared/lib/loadStatus'

export interface PlayerStatsData {
  status: LoadStatus
  stats: PlayerStats | null
}

/**
 * A player's all-time totals. Re-reads when the player changes or `refreshKey`
 * changes (pass something that moves when a session starts or ends).
 */
export function usePlayerStats(playerId: number | null, refreshKey: unknown): PlayerStatsData {
  const [data, setData] = useState<PlayerStatsData>({ status: 'loading', stats: null })

  useEffect(() => {
    if (playerId === null) {
      setData({ status: 'loading', stats: null })
      return
    }
    let current = true
    window.api
      .getPlayerStats(playerId)
      .then((stats) => {
        if (current) setData({ status: 'ready', stats })
      })
      .catch(() => {
        if (current) setData({ status: 'error', stats: null })
      })
    return (): void => {
      current = false
    }
  }, [playerId, refreshKey])

  return data
}
