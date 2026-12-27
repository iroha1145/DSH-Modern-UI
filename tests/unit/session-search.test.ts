import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { searchSessionHistory, type SessionSearchPage } from '../../packages/modern-ui/src/session-search.ts'

const hit = (sessionId: string) => ({ sessionId, snippet: `…${sessionId}…` })
const ids = (page: SessionSearchPage | undefined) => page?.items.map(item => item.sessionId)

/** Read every page until the search ends, letting the pauses between rounds pass. */
async function pagesOf(sessions: object, signal = new AbortController().signal): Promise<SessionSearchPage[]> {
  const pages: SessionSearchPage[] = []
  const reading = (async () => {
    for await (const page of searchSessionHistory(sessions, 'needle', signal)) pages.push(page)
  })()
  reading.catch(() => {})
  await vi.runAllTimersAsync()
  await reading
  return pages
}

/** A 0.4.0 controller that answers each request with the next prepared round. */
function streaming(rounds: object[][]) {
  const requests: object[] = []
  return {
    requests,
    searchStream: async function* (request: object) {
      requests.push(request)
      yield* rounds[requests.length - 1] ?? []
    },
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('Session history search', () => {
  test('a Host up to 0.3.0 answers once', async () => {
    const search = vi.fn(async () => ({ ok: true, value: { items: [hit('a')], hasMore: true } }))
    expect(await pagesOf({ search })).toEqual([{ items: [hit('a')], hasMore: true, settled: true }])
    await expect(pagesOf({ search: async () => ({ ok: false, error: { message: 'refused' } }) })).rejects.toThrow('refused')
  })

  test('0.4.0 batches appear as they arrive, archived Sessions included', async () => {
    const host = streaming([
      [
        { type: 'matches', items: [hit('a')] },
        { type: 'matches', items: [hit('b')] },
        { type: 'done', hasMore: true, available: true, complete: true },
      ],
    ])
    const pages = await pagesOf(host)
    expect(host.requests).toEqual([{ query: 'needle', archived: 'include' }])
    expect(pages.map(page => [ids(page), page.settled])).toEqual([
      [['a'], false],
      [['a', 'b'], false],
      [['a', 'b'], true],
    ])
    expect(pages.at(-1)?.hasMore).toBe(true)
  })

  test('while the Host still builds its index the search repeats and shown hits keep their place', async () => {
    const indexing = { type: 'done', hasMore: false, available: true, complete: false, progress: { state: 'indexing' } }
    const host = streaming([
      [indexing],
      [{ type: 'matches', items: [hit('b')] }, indexing],
      [
        { type: 'matches', items: [hit('a'), hit('b')] },
        { type: 'done', hasMore: false, available: true, complete: true },
      ],
    ])
    const pages = await pagesOf(host)
    expect(host.requests.slice(1)).toEqual([
      { query: 'needle', archived: 'include', continuation: true },
      { query: 'needle', archived: 'include', continuation: true },
    ])
    // Nothing found yet is not "no matches" while the index is incomplete.
    expect(pages.map(page => [ids(page), page.settled])).toEqual([
      [[], false],
      [['b'], true],
      [['b', 'a'], true],
    ])
  })

  test('an index that stopped short is not asked again', async () => {
    const host = streaming([[{ type: 'done', hasMore: false, available: true, complete: false, progress: { state: 'failed' } }]])
    expect((await pagesOf(host)).at(-1)?.settled).toBe(true)
    expect(host.requests).toHaveLength(1)
  })

  test('a superseded search stops waiting, and a stream without a result is an error', async () => {
    const indexing = { type: 'done', hasMore: false, available: true, complete: false }
    const controller = new AbortController()
    const host = streaming([[indexing], [indexing]])
    const pages = searchSessionHistory(host, 'needle', controller.signal)
    await pages.next()
    const next = pages.next()
    controller.abort(new Error('superseded'))
    await expect(next).rejects.toThrow('superseded')
    expect(host.requests).toHaveLength(1)
    await expect(pagesOf(streaming([[]]))).rejects.toThrow('without a result')
  })
})
