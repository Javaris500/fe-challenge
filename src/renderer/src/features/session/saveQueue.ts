import type { SaveStatus } from '@shared/game'

export type SaveTask = () => Promise<unknown>

export interface SaveQueueOptions {
  /** Wait before each retry, in ms. Its length is the number of retries. */
  retryDelays?: number[]
  onStatus?: (status: SaveStatus) => void
  /** Called on every failed attempt; logs a warning by default */
  onError?: (error: unknown) => void
  /** Injected for tests */
  wait?: (ms: number) => Promise<void>
}

export interface SaveQueue {
  /** Add a write; writes run one at a time, in the order they were added */
  enqueue(task: SaveTask): void
  /** Resolves true once every write has finished, false if one is stuck failing */
  drain(): Promise<boolean>
  /** Try a stuck write again */
  retry(): void
  status(): SaveStatus
}

const defaultWait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

/**
 * Saves database writes in the background without ever reordering them.
 *
 * The game never waits for the database: a spin settles on screen at once
 * and its save joins this queue. Order matters (a game must exist before its
 * spins, and spins must be saved before the game is closed), so a write that
 * fails is retried in place and everything behind it waits. After the last
 * retry the queue reports 'error' and holds its writes until retry() or the
 * next enqueue().
 */
export function createSaveQueue(options: SaveQueueOptions = {}): SaveQueue {
  const {
    retryDelays = [500, 2_000, 5_000],
    onStatus,
    onError = (error): void => console.warn('Save failed', error),
    wait = defaultWait
  } = options
  const tasks: SaveTask[] = []
  let running = false
  let current: SaveStatus = 'saved'
  let waiters: Array<(ok: boolean) => void> = []

  function setStatus(next: SaveStatus): void {
    if (next !== current) {
      current = next
      onStatus?.(next)
    }
  }

  function settleWaiters(ok: boolean): void {
    const pending = waiters
    waiters = []
    for (const resolve of pending) resolve(ok)
  }

  async function run(): Promise<void> {
    if (running) return
    running = true
    setStatus('saving')

    while (tasks.length > 0) {
      let saved = false
      for (let attempt = 0; attempt <= retryDelays.length && !saved; attempt++) {
        if (attempt > 0) await wait(retryDelays[attempt - 1])
        try {
          await tasks[0]()
          saved = true
        } catch (error) {
          onError(error)
        }
      }

      if (!saved) {
        running = false
        setStatus('error')
        settleWaiters(false)
        return
      }
      tasks.shift()
    }

    running = false
    setStatus('saved')
    settleWaiters(true)
  }

  return {
    enqueue(task): void {
      tasks.push(task)
      void run()
    },
    drain(): Promise<boolean> {
      if (tasks.length === 0) return Promise.resolve(true)
      if (!running) return Promise.resolve(false)
      return new Promise((resolve) => waiters.push(resolve))
    },
    retry(): void {
      void run()
    },
    status: () => current
  }
}
