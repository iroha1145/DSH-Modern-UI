import { describe, expect, test } from 'vitest'
import { ModelCatalogDirectory, pickerGroups, refreshOnModelsUpdated } from '../../packages/modern-ui/src/vendor/model/client/catalog.ts'

type Listener = (provider: string) => void
type Deferred = { resolve: (names: string[]) => void }

const catalogOf = (names: string[]) => ({ ok: true, value: { groups: [{ id: 'p', models: names.map(id => ({ id, reasoning: undefined })) }] } })

/** A stand-in for `ctx.remote` whose `modelCatalog` answers are released by the test. */
function harness() {
  const listeners = new Set<Listener>()
  const tasks = new Set<() => void>()
  const pending: Deferred[] = []
  let calls = 0
  const ctx = {
    get: () => undefined,
    remote: {
      $on(event: string, listener: Listener & (() => void)) {
        expect(['llm/models-updated', 'auxiliary-model/changed']).toContain(event)
        const target: Set<Listener & (() => void)> = event === 'llm/models-updated' ? listeners : tasks
        target.add(listener)
        return () => {
          target.delete(listener)
        }
      },
      session: {
        modelCatalog: () => {
          calls += 1
          return new Promise(resolve => {
            pending.push({ resolve: names => resolve(catalogOf(names)) })
          })
        },
      },
    },
  }
  const catalog = new ModelCatalogDirectory(ctx as never)
  const release = (index: number, listing: string[]) => {
    pending[index]?.resolve(listing)
  }
  return {
    catalog,
    ctx,
    release,
    listeners,
    tasks,
    calls: () => calls,
    emit: () => {
      for (const l of [...listeners]) l('p')
    },
  }
}
const names = (c: ModelCatalogDirectory) => c.store.getSnapshot().value?.groups[0]?.models.map(m => m.id)
const tick = () => new Promise(resolve => setTimeout(resolve, 0))

describe('model catalog follows llm/models-updated', () => {
  test('uses the models namespace instead of the removed session method on rc.2', async () => {
    const ctx = { get: (key: string) => (key === 'remote.models' ? { catalog: async () => catalogOf(['rc2']) } : undefined) }
    const catalog = new ModelCatalogDirectory(ctx as never)
    await catalog.load()
    expect(names(catalog)).toEqual(['rc2'])
  })

  test('the event alone makes the next read return the new listing', async () => {
    const h = harness()
    refreshOnModelsUpdated(h.ctx as never, h.catalog)
    const first = h.catalog.load()
    h.release(0, ['a'])
    await first
    expect(names(h.catalog)).toEqual(['a'])
    expect(await h.catalog.load()).toBeDefined()
    expect(h.calls()).toBe(1)
    h.emit()
    expect(h.calls()).toBe(2)
    h.release(1, ['a', 'b'])
    await tick()
    expect(names(h.catalog)).toEqual(['a', 'b'])
    expect(h.calls()).toBe(2)
  })

  test('after the subscription is disposed an event starts no request', async () => {
    const h = harness()
    const dispose = refreshOnModelsUpdated(h.ctx as never, h.catalog)
    dispose()
    h.emit()
    await tick()
    expect(h.calls()).toBe(0)
    expect(h.listeners.size + h.tasks.size).toBe(0)
  })

  test('a changed auxiliary model reloads the listing, which names the tasks that use it on 0.4.0', async () => {
    const h = harness()
    refreshOnModelsUpdated(h.ctx as never, h.catalog)
    for (const changed of h.tasks) changed()
    expect(h.calls()).toBe(1)
  })

  test('an update racing a running load keeps the newer result', async () => {
    const h = harness()
    refreshOnModelsUpdated(h.ctx as never, h.catalog)
    const stale = h.catalog.load()
    h.emit()
    expect(h.calls()).toBe(2)
    h.release(1, ['new'])
    await tick()
    h.release(0, ['old'])
    await stale
    await tick()
    expect(names(h.catalog)).toEqual(['new'])
    expect(h.catalog.store.getSnapshot().status).toBe('ready')
  })
})

// The official Models page of 0.4.0 reads the shared catalog through these (docs/compatibility.md).
describe('catalog reads for the official settings pages', () => {
  test('a read waits for the running request and starts none once the catalog is there', async () => {
    const h = harness()
    const first = h.catalog.read()
    const second = h.catalog.read()
    expect(h.calls()).toBe(1)
    h.release(0, ['a'])
    expect((await first).status).toBe('ready')
    expect((await second).value?.groups).toHaveLength(1)
    await h.catalog.read()
    expect(h.calls()).toBe(1)
  })

  test('a read follows the request that replaces the one it waited for', async () => {
    const h = harness()
    const read = h.catalog.read()
    const refreshed = h.catalog.refresh()
    h.release(0, ['old'])
    await tick()
    h.release(1, ['new'])
    expect((await read).value?.groups[0]?.models.map(m => m.id)).toEqual(['new'])
    await refreshed
    expect(h.calls()).toBe(2)
  })

  test('a failed catalog settles the read with its error and is not asked again', async () => {
    let calls = 0
    const ctx = { get: () => undefined, remote: { session: { modelCatalog: async () => ({ ok: false, error: { code: 'x', message: `down ${++calls}` } }) } } }
    const catalog = new ModelCatalogDirectory(ctx as never)
    expect((await catalog.read()).status).toBe('error')
    expect((await catalog.read()).status).toBe('error')
    expect(calls).toBe(1)
  })

  test('a subscriber may read the catalog as soon as loading is announced', async () => {
    const h = harness()
    let read: Promise<unknown> | undefined
    h.catalog.store.subscribe(() => {
      read ??= h.catalog.read()
    })
    void h.catalog.load()
    expect(h.calls()).toBe(1)
    h.release(0, ['a'])
    expect(await read).toMatchObject({ status: 'ready' })
  })

  test('the account group comes first under its localized name', () => {
    const groups = [
      { id: 'other', name: 'Other' },
      { id: 'deepseek-official', name: 'API' },
      { id: 'deepseek-account', name: 'deepseek-account' },
    ]
    expect(pickerGroups(groups, 'My account').map(group => group.name)).toEqual(['My account', 'API', 'Other'])
    expect(groups[0]?.id).toBe('other')
  })
})
