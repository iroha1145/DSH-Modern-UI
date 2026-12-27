/** Session history search over both Host contracts: one bounded answer up to 0.3.0, a stream of batches from 0.4.0. */
import type { ISessions } from '@deepseek-ai/dsh-api-session-controller/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'

/** One Session whose history matched, with the excerpt shown under its title. */
export interface SessionSearchHit {
  readonly sessionId: SessionId
  readonly snippet: string
}

/** What a running search has found so far; each page replaces the one before it. */
export interface SessionSearchPage {
  readonly items: readonly SessionSearchHit[]
  /** More Sessions matched than the Host returns for one search. */
  readonly hasMore: boolean
  /** False while more hits may still arrive. */
  readonly settled: boolean
}

type SearchFrame =
  | { readonly type: 'matches'; readonly items: readonly SessionSearchHit[] }
  | { readonly type: 'done'; readonly hasMore: boolean; readonly complete: boolean; readonly progress?: { readonly state: string } }

/** The search members a Host may publish; no release publishes both, and the build SDK declares only the first. */
interface SearchContracts {
  search?: ISessions['search']
  searchStream?: (request: { query: string; archived: 'include'; continuation?: boolean }, signal: AbortSignal) => AsyncIterable<SearchFrame>
}

/** Pauses before asking again while the Host still builds its index: the official defaults, doubling from the first to the last. */
const FIRST_PAUSE_MS = 2_000
const LAST_PAUSE_MS = 30_000

/** Wait, unless `signal` has aborted or aborts meanwhile. */
function pause(ms: number, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted()
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop)
      resolve()
    }, ms)
    signal.addEventListener('abort', stop, { once: true })
  })
}

/**
 * Search the messages of every Session, archived ones included; the browser applies its own archived filter.
 * @param sessions - the Host's Session controller.
 * @param query - trimmed search text.
 * @param signal - cancellation for a superseded search.
 * @yields the hits so far, then again after each change until the Host has covered every stored Session.
 * @throws when the Host refuses the search, the connection ends or `signal` aborts.
 */
export async function* searchSessionHistory(sessions: object, query: string, signal: AbortSignal): AsyncGenerator<SessionSearchPage> {
  const host = sessions as SearchContracts
  if (host.searchStream === undefined) {
    if (host.search === undefined) throw new Error('this DSH release publishes no Session search')
    const result = await host.search(query, signal)
    if (!result.ok) throw new Error(result.error.message)
    yield { ...result.value, settled: true }
    return
  }
  let shown: readonly SessionSearchHit[] = []
  let wait = FIRST_PAUSE_MS
  for (let again = false; ; again = true) {
    if (again) {
      await pause(wait, signal)
      wait = Math.min(wait * 2, LAST_PAUSE_MS)
    }
    const found = new Map<SessionId, SessionSearchHit>()
    let indexing: boolean | undefined
    for await (const frame of host.searchStream({ query, archived: 'include', ...(again ? { continuation: true } : {}) }, signal)) {
      signal.throwIfAborted()
      if (frame.type === 'matches') {
        for (const item of frame.items) found.set(item.sessionId, item)
        // A repeated search replaces the shown hits once, so the list does not shrink and refill on every round.
        if (!again) yield { items: [...found.values()], hasMore: false, settled: false }
        continue
      }
      // Hits already on screen keep their place; new ones follow them.
      const kept = shown.filter(item => found.has(item.sessionId)).map(item => found.get(item.sessionId) as SessionSearchHit)
      const known = new Set(kept.map(item => item.sessionId))
      shown = [...kept, ...[...found.values()].filter(item => !known.has(item.sessionId))]
      indexing = !frame.complete && (frame.progress === undefined || frame.progress.state === 'indexing')
      yield { items: shown, hasMore: frame.hasMore, settled: !indexing || shown.length > 0 }
    }
    if (indexing === undefined) throw new Error('the Session search ended without a result')
    if (!indexing) return
  }
}
