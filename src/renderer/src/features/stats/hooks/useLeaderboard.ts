import { useCallback, useEffect, useState } from 'react'
import type { LeaderboardEntry } from '@shared/api'
import type { LoadStatus } from '../../../shared/lib/loadStatus'

export interface LeaderboardData {
  status: LoadStatus
  entries: LeaderboardEntry[]
  reload: () => void
}

/** Top 10 by best balance, read from the database. */
export function useLeaderboard(): LeaderboardData {
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [entries, setEntries] = useState<LeaderboardEntry[]>([])

  const reload = useCallback((): void => {
    setStatus('loading')
    window.api
      .getLeaderboard()
      .then((rows) => {
        setEntries(rows)
        setStatus('ready')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => reload(), [reload])

  return { status, entries, reload }
}
