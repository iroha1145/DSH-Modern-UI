// Derived from deepseek-ai/deepseek-harness (MIT); checked against official rc.4 lib/client.js.
/** One catalog and one directory per existing Session binding, shared by the composer and /model. */
import type {} from '@deepseek-ai/dsh-client-product-analytics/client'
import { Service } from '@deepseek-ai/cordis'
import type { Context } from '@deepseek-ai/cordis'
import type { SessionBinding } from '@deepseek-ai/dsh-api-session-controller/client'
import type { ModelSelection } from '@deepseek-ai/dsh-api-session-controller/types'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import { hostReleaseVersion, isV030Host } from '../../../host-contract.ts'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { WeakMapWithValues } from '@deepseek-ai/dsh-util-values'
import { ModelCatalogDirectory, refreshOnModelsUpdated } from './catalog.ts'
import { ModelDirectory } from './directory.ts'

interface LiveState {
  readonly directories: WeakMapWithValues<SessionBinding, ModelDirectory>
}

/** Subagent RPC proxies exist on older hosts too; the selection method does not. */
export function modelRoute(ctx: Context, sessionId: SessionId) {
  const address = ctx.sessions.subagentAddress(sessionId)
  if (address === undefined) return {
    kind: 'session' as const,
    select: (selection: ModelSelection) => ctx.remote.session.selectModel({ sessionId, ...selection }),
  }
  if (address.mode !== 'continuable' || !isV030Host(hostReleaseVersion(ctx))) return undefined
  const children = ctx.get('remote.subagents') as {
    selectModelByUser(request: ModelSelection & { childSessionId: SessionId }): Promise<RemoteResult<unknown>>
  } | undefined
  if (children === undefined) return undefined
  return {
    kind: 'child' as const,
    select: (selection: ModelSelection) => children.selectModelByUser({ childSessionId: sessionId, ...selection }),
  }
}

/** The explicitly selected model owner's `modelDirectories` service. */
export class ModelDirectoryResolver extends Service {
  static inject = ['sessions', 'remote', 'remote.session']

  private readonly live: LiveState = { directories: new WeakMapWithValues() }
  /** The one Host-generation catalog; the model picker settings read it too instead of loading a second copy. */
  readonly catalog: ModelCatalogDirectory

  constructor(ctx: Context) {
    super(ctx, 'modelDirectories')
    this.catalog = new ModelCatalogDirectory(ctx)
    void this.catalog.load().catch(() => { /* selectors expose the shared error */ })
    ctx.on('connection/reset', () => {
      this.catalog.resetGeneration()
      for (const directory of this.live.directories.values) directory.resetConnected()
    })
    ctx.remote.$on('llm/adapters-updated', () => { this.catalog.refresh() })
    refreshOnModelsUpdated(ctx, this.catalog)
    ctx.remote.$on('settings/document-updated', () => { this.catalog.refresh() })
    ctx.remote.$on('credentials/record-updated', () => { this.catalog.refresh() })
    ctx.remote.$on('credentials/reference-updated', () => { this.catalog.refresh() })
  }

  directoryFor(sessionId: SessionId): ModelDirectory {
    const { live } = this
    const sessions = this.ctx.sessions
    const actx = sessions.scope(sessionId)
    if (actx === undefined) throw new Error(`ui-model-selection: session "${String(sessionId)}" resolved no scope`)
    const binding = sessions.binding(sessionId)
    if (binding === undefined) throw new Error(`ui-model-selection: session "${String(sessionId)}" resolved no binding`)
    const existing = live.directories.get(binding)
    if (existing !== undefined) return existing
    const directory = new ModelDirectory(
      () => modelRoute(this.ctx, sessionId),
      sessionId,
      this.catalog,
      binding.session.projections.faceOf('modelSelection'),
      () => binding.session.getSnapshot().blank,
      (name, attributes) => this.ctx.get('productAnalytics')?.track(name, attributes),
    )
    live.directories.set(binding, directory)
    actx.effect(() => () => {
      directory.dispose()
      live.directories.delete(binding)
    }, 'ui-model-selection: session directory')
    return directory
  }
}
