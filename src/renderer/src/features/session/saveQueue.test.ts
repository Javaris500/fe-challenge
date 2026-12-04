import { describe, expect, it } from 'vitest'
import type { SaveStatus } from '@shared/game'
import { createSaveQueue } from './saveQueue'

const noWait = (): Promise<void> => Promise.resolve()

/** A task that resolves when you call release() */
function deferred(log: string[], name: string): { task: () => Promise<void>; release: () => void } {
  let release!: () => void
  const done = new Promise<void>((r) => (release = r))
  return {
    task: async (): Promise<void> => {
      log.push(`start ${name}`)
      await done
      log.push(`end ${name}`)
    },
    release: () => release()
  }
}

describe('createSaveQueue', () => {
  it('runs writes one at a time, in order', async () => {
    const log: string[] = []
    const queue = createSaveQueue({ wait: noWait, onError: () => {} })
    const a = deferred(log, 'a')
    const b = deferred(log, 'b')
    queue.enqueue(a.task)
    queue.enqueue(b.task)
    await Promise.resolve()
    expect(log).toEqual(['start a'])
    a.release()
    b.release()
    expect(await queue.drain()).toBe(true)
    expect(log).toEqual(['start a', 'end a', 'start b', 'end b'])
  })

  it('reports saving, then saved', async () => {
    const statuses: SaveStatus[] = []
    const queue = createSaveQueue({
      wait: noWait,
      onError: () => {},
      onStatus: (s) => statuses.push(s)
    })
    queue.enqueue(async () => {})
    await queue.drain()
    expect(statuses).toEqual(['saving', 'saved'])
  })

  it('retries a failing write in place before moving on', async () => {
    const log: string[] = []
    let failures = 2
    const queue = createSaveQueue({ wait: noWait, onError: () => {}, retryDelays: [1, 1, 1] })
    queue.enqueue(async () => {
      log.push('a')
      if (failures-- > 0) throw new Error('busy')
    })
    queue.enqueue(async () => {
      log.push('b')
    })
    expect(await queue.drain()).toBe(true)
    expect(log).toEqual(['a', 'a', 'a', 'b'])
  })

  it('holds everything behind a write that keeps failing, then resumes on retry', async () => {
    const log: string[] = []
    let healthy = false
    const statuses: SaveStatus[] = []
    const queue = createSaveQueue({
      wait: noWait,
      onError: () => {},
      retryDelays: [1],
      onStatus: (s) => statuses.push(s)
    })
    queue.enqueue(async () => {
      if (!healthy) throw new Error('disk full')
      log.push('a')
    })
    queue.enqueue(async () => {
      log.push('b')
    })

    expect(await queue.drain()).toBe(false)
    expect(queue.status()).toBe('error')
    expect(log).toEqual([])

    healthy = true
    queue.retry()
    expect(await queue.drain()).toBe(true)
    expect(log).toEqual(['a', 'b'])
    expect(statuses).toEqual(['saving', 'error', 'saving', 'saved'])
  })

  it('drains immediately when there is nothing to save', async () => {
    expect(await createSaveQueue().drain()).toBe(true)
  })
})
