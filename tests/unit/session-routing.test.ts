import { describe, expect, test, vi } from 'vitest'
import { modelRoute } from '../../packages/modern-ui/src/vendor/model/client/service.ts'
import { UiWorkspaceService } from '../../packages/modern-ui/src/vendor/workspace/client/navigation.ts'

const selection = { provider: 'fixture', model: 'fast', reasoningEffort: 'high' }

function setup(version: string, mode?: string) {
  const selectModel = vi.fn()
  const selectModelByUser = vi.fn()
  const ctx = {
    get: (key: string) => (key === 'modules' ? { manifest: { release: { version } } } : key === 'remote.subagents' ? { selectModelByUser } : undefined),
    sessions: { subagentAddress: () => (mode ? { mode } : undefined) },
    remote: { session: { selectModel } },
  }
  return { route: modelRoute(ctx as never, 'id' as never), selectModel, selectModelByUser }
}

describe('session routing', () => {
  test.each(['0.2.1-rc.4', '0.3.0-rc.2'])('ordinary %s session uses the session endpoint', async version => {
    const h = setup(version)
    await h.route?.select(selection as never)
    expect(h.selectModel).toHaveBeenCalledWith({ sessionId: 'id', ...selection })
    expect(h.selectModelByUser).not.toHaveBeenCalled()
  })

  test('only a supported continuable child uses the child endpoint', async () => {
    const h = setup('0.3.0-rc.2', 'continuable')
    await h.route?.select(selection as never)
    expect(h.selectModelByUser).toHaveBeenCalledWith({ childSessionId: 'id', ...selection })
    expect(h.selectModel).not.toHaveBeenCalled()
    expect(setup('0.2.1-rc.4', 'continuable').route).toBeUndefined()
    expect(setup('0.3.0-rc.2', 'one-shot').route).toBeUndefined()
  })

  test('workspace forks preserve the requested transcript boundary and omit absent options', async () => {
    const fork = vi.fn()
    const workspace = Object.assign(Object.create(UiWorkspaceService.prototype), { sessions: { fork } })
    await workspace.forkSession('source', undefined, { atSeq: 5, allowMigration: false })
    await workspace.forkSession('source')
    expect(fork.mock.calls).toEqual([
      [{ sessionId: 'source', increaseTitle: true, atSeq: 5, allowMigration: false }],
      [{ sessionId: 'source', increaseTitle: true }],
    ])
  })
})
