import { useEffect, useState } from 'react'
import type { Player } from '@shared/api'
import type { LoadStatus } from '../../../shared/lib/loadStatus'

export interface PlayersData {
  status: LoadStatus
  /** Most recently played first. */
  players: Player[]
}

/** Saved players for the gate. Re-reads each time `active` turns true (the gate is shown). */
export function usePlayers(active: boolean): PlayersData {
  const [data, setData] = useState<PlayersData>({ status: 'loading', players: [] })

  useEffect(() => {
    if (!active) return
    let current = true
    window.api
      .listPlayers()
      .then((players) => {
        if (current) setData({ status: 'ready', players })
      })
      .catch(() => {
        if (current) setData({ status: 'error', players: [] })
      })
    return (): void => {
      current = false
    }
  }, [active])

  return data
}
