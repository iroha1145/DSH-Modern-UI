import { Module } from 'node:module'
import path from 'node:path'
import { expect, test } from 'vitest'
import { en } from '../../packages/modern-ui/src/vendor/workspace/client/locales.ts'
import { build } from './helpers/client-build.mjs'

const root = path.resolve(import.meta.dirname, '../..')
const result = await build({
  absWorkingDir: root,
  entryPoints: ['packages/modern-ui/src/vendor/workspace/client/index.ts'],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  packages: 'external',
  outfile: 'workspace-toast.test.cjs',
  plugins: [
    {
      name: 'workspace-fixture',
      setup(builder) {
        builder.onResolve(
          {
            filter:
              /^(@iroha1145\/dsh-modern-ui\/primitives|@deepseek-ai\/dsh-client-ui-primitives|\.\/(navigation\.ts|rows\/WorkspaceBrowser\.tsx|WorkspacePicker\.tsx))$/,
          },
          args => ({
            path: args.path,
            namespace: 'stub',
          }),
        )
        builder.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents: `module.exports = { UiWorkspaceService: class { async unarchiveSession(id) { this.undone = id } }, Toast: () => null, IconWarningOutlineRegular: () => null, writeClipboard: async () => true }`,
        }))
      },
    },
  ],
})
const loaded = new Module(path.join(root, 'workspace-toast.test.cjs'))
loaded.paths = Module._nodeModulePaths(root)
loaded._compile(result.outputFiles[0].text, loaded.id)
const { apply } = loaded.exports

function workspace(version = '0.3.0-rc.2') {
  const entries = new Map()
  const factories = new Map()
  const slots = {
    provideRoot() {},
    inject(_name, callback) {
      const result = callback()
      if (result?.[Symbol.iterator]) Array.from(result)
    },
    register(options, component) {
      entries.set(`${options.name}/${options.key ?? options.id}`, { options, component })
    },
    registerFactory(options, component) {
      factories.set(options.name, component)
    },
  }
  apply({
    slots,
    get: key => (key === 'modules' ? { manifest: { release: { version } } } : { list: {} }),
    remote: {},
    shortcuts: {},
    effect() {},
    locale: { bind: () => key => en[key] },
  })
  const { options, component } = entries.get('shell.overlay/workspace.row-toast')
  const { hooks, ...injected } = options.inject()
  const copy = entries.get('sidebar.workspaces.session.menu.item/session-id').options.inject().copySessionId
  const render = (notice = hooks.toast.getSnapshot(), archivedFilter = 'default') =>
    component({
      ...injected,
      useToast: select => select(notice),
      renderSlot(name, owner, { entryKey }) {
        expect(options.children[name]).toEqual({ kind: 'keyed', scope: 'root' })
        const entry = entries.get(`${name}/${entryKey}`)
        return entry.component({
          ...owner,
          ...entry.options.inject(),
          useStore: select => select({ archivedFilter }),
          t: (key, args) => en[key].replace('{n}', args?.n).replace('{message}', args?.message),
          renderFactorySlot: (factory, props) => factories.get(factory)(props),
        })
      },
    })
  return { render, copy, entries, factories, children: options.children }
}

test.each([
  ['0.2.1-rc.4', 'modern.workspace.toast'],
  ['0.3.0-rc.2', 'workspace.toast'],
])('workspace on %s owns a single keyed dispatch path, with a fresh display identity per copy', async (version, name) => {
  const { render, copy, children, factories } = workspace(version)
  expect(children).toEqual({ [name]: { kind: 'keyed', scope: 'root' } })
  expect(factories.has(`${name}.content`)).toBe(true)
  expect(render()).toBeNull()
  await copy('s1')
  const first = render()
  expect(first.props).toMatchObject({ text: en['toast.sessionIdCopied'], tone: 'success' })
  await copy('s1')
  const second = render()
  expect(second.key).not.toBe(first.key)
  first.props.onDone()
  expect(render().key).toBe(second.key)
  second.props.onDone()
  expect(render()).toBeNull()
})

test('a replacement receives the complete notice and can dismiss it without using the default presentation', async () => {
  const { copy, entries, render } = workspace()
  entries.set('workspace.toast/sessionIdCopied', { options: { inject: () => ({}) }, component: props => props })
  await copy('s1')
  const replacement = render()
  expect(replacement).toMatchObject({ kind: 'sessionIdCopied', seq: 1 })
  replacement.dismissToast()
  expect(render()).toBeNull()
})

test('archive overrides keep undo for one session only and hide the filter when archived rows are visible', () => {
  const { render } = workspace()
  const archived = { kind: 'stoppedAndArchived', seq: 3, sessionId: 's1', message: 'Partial archive', tone: 'warning' }
  const { props } = render(archived)
  expect(props).toMatchObject({ text: archived.message, holdMs: 6000 })
  expect(props.icon).toBeDefined()
  expect(props.actions.map(action => action.label)).toEqual([en['toast.archivedUndo'], en['toast.archivedFilter']])
  expect(render(archived, 'show').props.actions).toHaveLength(1)
  const batch = render({ kind: 'workspaceSessionsArchived', seq: 4, count: 2 })
  expect(batch.props.text).toBe('Archived 2 sessions')
  expect(batch.props.actions.map(action => action.label)).toEqual([en['toast.archivedFilter']])
})

test('RC2 failures carry localized warning content and arguments through the factory', () => {
  const { render } = workspace()
  for (const kind of ['readingFailed', 'workspaceSessionsArchiveFailed']) {
    const { props } = render({ kind, seq: 1 })
    expect(props.text).toBe(en[`toast.${kind}`])
    expect(props.icon).toBeDefined()
  }
  expect(render({ kind: 'workspaceSessionsActive', seq: 2, count: 1 }).props.text).toContain('1 session is still running')
  expect(render({ kind: 'workspaceSessionsActive', seq: 3, count: 5 }).props.text).toContain('5 sessions are still running')
  expect(render({ kind: 'createFailed', seq: 4, message: 'host failure' }).props.text).toContain('host failure')
})
