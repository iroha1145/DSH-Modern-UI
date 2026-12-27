/** One Host-generation model catalog shared by every Session selector. */

import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { ModelCatalog, ModelSelection, ModelProviderGroup } from '@deepseek-ai/dsh-api-remotes/client'
import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-store'
import { orderModelProviders } from './provider-order.ts'

/** Observable lifecycle of the shared model catalog. */
export interface ModelCatalogState {
  value: ModelCatalog | null
  status: 'idle' | 'loading' | 'ready' | 'error'
  error: string | null
}

/**
 * Hosts from 0.2.2 forward emit `llm/models-updated(provider)` when an adapter's advertised catalog
 * changes. The rc.4 typings do not list the key, and older Hosts never emit it, so the subscription
 * is a local listener that stays silent there. This is the one place the key is declared.
 */
interface ModelsUpdatedRemote {
  $on(event: 'llm/models-updated', listener: (provider: string) => void): () => void
  /** 0.4.0 lists the tasks that use an auxiliary model in the catalog, and reports a changed choice here. */
  $on(event: 'auxiliary-model/changed', listener: () => void): () => void
}

/**
 * Reload the catalog whenever the Host reports a changed model listing.
 * @param ctx - context whose `remote` forwards Host events; the listener is owned by its fiber.
 * @param catalog - catalog invalidated and reloaded on each event.
 * @returns disposer for these subscriptions.
 */
export function refreshOnModelsUpdated(ctx: ClientContext, catalog: Pick<ModelCatalogDirectory, 'refresh'>): () => void {
  const remote = ctx.remote as unknown as ModelsUpdatedRemote
  const disposers = [
    remote.$on('llm/models-updated', () => { void catalog.refresh() }),
    remote.$on('auxiliary-model/changed', () => { void catalog.refresh() }),
  ]
  return () => { for (const dispose of disposers) dispose() }
}

/** Loads at most one model catalog for the current Host generation. */
export class ModelCatalogDirectory {
  /** Current shared catalog value and load lifecycle. */
  readonly store: SnapshotStore<ModelCatalogState> = createSnapshotStore({
    value: null,
    status: 'idle',
    error: null,
  })

  private readonly reasoning = new Map<string, ModelProviderGroup['models'][number]['reasoning']>()

  /**
   * Read the last advertised reasoning metadata, including unavailable models.
   * @param selection - provider and model whose effort is displayed.
   * @returns reasoning metadata observed during this Host generation.
   */
  reasoningFor(selection: ModelSelection): ModelProviderGroup['models'][number]['reasoning'] {
    return this.reasoning.get(JSON.stringify([selection.provider, selection.model]))
  }

  private generation = 0
  private inflight: Promise<ModelCatalog> | undefined

  /**
   * @param ctx - the providing plugin's context for this Host generation.
   */
  constructor(private readonly ctx: ClientContext) {}

  /**
   * Return the current generation's catalog, sharing its one in-flight load.
   * @returns the loaded global catalog.
   */
  load(): Promise<ModelCatalog> {
    const state = this.store.getSnapshot()
    if (state.status === 'ready' && state.value !== null) return Promise.resolve(state.value)
    if (this.inflight !== undefined) return this.inflight
    const generation = this.generation
    // Since 0.2.3-alpha.3 the settings controller owns the catalog. The build
    // still targets the oldest supported controller types.
    const models = this.ctx.get('remote.models') as { catalog: ClientContext['remote']['session']['modelCatalog'] } | undefined
    const request = models ? models.catalog() : this.ctx.remote.session.modelCatalog()
    const operation = request.then((response) => {
      if (!response.ok) {
        throw new Error(`${response.error.code}: ${response.error.message}`)
      }
      if (generation === this.generation) {
        for (const group of response.value.groups) {
          for (const model of group.models) {
            this.reasoning.set(JSON.stringify([group.id, model.id]), model.reasoning)
          }
        }
        this.store.set({ value: response.value, status: 'ready', error: null })
      }
      return response.value
    }).catch((error: unknown) => {
      if (generation === this.generation) {
        this.store.update((draft) => {
          draft.status = 'error'
          draft.error = error instanceof Error ? error.message : String(error)
        })
      }
      throw error
    }).finally(() => {
      if (generation === this.generation && this.inflight === operation) this.inflight = undefined
    })
    // Published after the request is recorded: a subscriber may ask for the catalog as soon as loading starts.
    this.inflight = operation
    this.store.update((draft) => {
      draft.status = 'loading'
      draft.error = null
    })
    return operation
  }

  /**
   * Join the current read without retrying a failed catalog or invalidating a ready one.
   * @returns the settled snapshot of the newest request, including any discovery error.
   */
  async read(): Promise<ModelCatalogState> {
    if (this.store.getSnapshot().status === 'idle') {
      void this.load().catch(() => { /* the selector exposes the shared error */ })
    }
    // An invalidation replaces the request while a reader waits; the reader follows its replacement.
    while (this.inflight !== undefined) await this.inflight.catch(() => { /* recorded in the snapshot */ })
    return this.store.getSnapshot()
  }

  /**
   * Invalidate the loaded catalog; the next explicit menu read reloads it.
   * @param clear - whether values from the previous Host generation must be hidden.
   */
  private invalidate(clear = false): void {
    this.generation += 1
    this.inflight = undefined
    const value = clear ? null : this.store.getSnapshot().value
    this.store.set({ value, status: 'idle', error: null })
  }

  /**
   * Invalidate and reload the catalog after a Host-side model input changes.
   * @returns settlement once the newest request published its catalog or error.
   */
  async refresh(): Promise<void> {
    this.invalidate()
    await this.read()
  }

  /** Clear Host-specific values and load the replacement Host generation. */
  resetGeneration(): void {
    this.reasoning.clear()
    this.invalidate(true)
    void this.read()
  }
}

/**
 * Order the providers for a picker and name the account group in the current language.
 * @param groups - Provider groups in catalog order.
 * @param accountName - Localized label of the signed-in account's group.
 * @returns a sorted copy; models and their reasoning levels are unchanged.
 */
export function pickerGroups<T extends { readonly id: string; readonly name: string }>(groups: readonly T[], accountName: string): T[] {
  return orderModelProviders(groups).map(group => (group.id === 'deepseek-account' ? { ...group, name: accountName } : group))
}
