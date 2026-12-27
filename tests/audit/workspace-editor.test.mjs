import { createRequire, Module } from 'node:module'
import path from 'node:path'
import { JSDOM } from 'jsdom'
import { afterEach, expect, test } from 'vitest'
import { build } from './helpers/client-build.mjs'

const root = path.resolve(import.meta.dirname, '../..')
const require = createRequire(import.meta.url)
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
for (const key of ['window', 'document', 'navigator', 'Node', 'Element', 'HTMLElement', 'HTMLInputElement', 'Event', 'KeyboardEvent'])
  Object.defineProperty(globalThis, key, { configurable: true, value: dom.window[key] })
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const React = require('react')
const { createRoot } = require('react-dom/client')
const { createSnapshotStore } = require('@deepseek-ai/dsh-client-store')
const { act } = React

const result = await build({
  absWorkingDir: root,
  entryPoints: ['packages/modern-ui/src/workspace-editor.tsx'],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  packages: 'external',
  outfile: 'workspace-editor.test.cjs',
  plugins: [
    {
      name: 'editor-surroundings',
      setup(builder) {
        builder.onResolve({ filter: /^@iroha1145\/dsh-modern-ui\/primitives$/ }, () => ({ path: 'primitives', namespace: 'primitives' }))
        builder.onLoad({ filter: /.*/, namespace: 'primitives' }, () => ({
          contents: `
            export const Button = ({ variant, size, className, ...props }) => <button {...props} />
            export const Modal = ({ children, footer }) => <div role="dialog">{children}<footer>{footer}</footer></div>
            export const IconCloseOutlineRegular = () => null, IconFolderCloseRegular = () => null,
              IconPlusOutlineRegular = () => null, IconWarningTriangleOutlineRegular = () => null`,
          resolveDir: root,
          loader: 'jsx',
        }))
        // The composition guard itself is covered with the rename dialogs (workspace-async-regressions.test.mjs).
        builder.onResolve({ filter: /keyboard-composition\.ts$/ }, () => ({ path: 'composition', namespace: 'composition' }))
        builder.onLoad({ filter: /.*/, namespace: 'composition' }, () => ({
          contents: 'export const observeComposition = () => ({ guards: () => false, dispose() {} })',
        }))
        builder.onResolve({ filter: /\.css$/ }, args => ({ path: args.path, namespace: 'css' }))
        builder.onLoad({ filter: /.*/, namespace: 'css' }, () => ({ contents: 'export default {}' }))
      },
    },
  ],
})
const loaded = new Module(path.join(root, 'workspace-editor.test.cjs'))
loaded.paths = Module._nodeModulePaths(root)
loaded._compile(result.outputFiles[0].text, loaded.id)
const { installWorkspaceEditor } = loaded.exports

const dir = folder => ({ kind: 'dir', path: folder })
const observe = store => select => select(React.useSyncExternalStore(store.subscribe, store.getSnapshot))
const cleanups = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup()
})

/** The editor registered against a 0.4.0 Workspace controller, rendered the way the overlay slot renders it. */
async function editor({ folders = ['/home/me/app'], access = () => true, picker = true, update = async () => {} } = {}) {
  const calls = []
  const workspaces = {
    list: createSnapshotStore({ items: [{ workspaceId: 'w', title: 'App', path: folders[0], defaultEnvironmentId: 'e', sessionIds: [] }] }),
    environments: createSnapshotStore([{ environmentId: 'e', resources: folders.map(dir) }]),
    unavailableDirectories: createSnapshotStore(new Set()),
    rename: async (...args) => calls.push(['rename', ...args]),
    updateEnvironment: async (id, resources) => {
      calls.push(['folders', id, resources.map(folder => folder.path)])
      await update()
    },
    checkResources: async resources => {
      calls.push(['check', resources.map(folder => folder.path)])
      return true
    },
  }
  const owner = { editorRequest: createSnapshotStore(null), realignBlank: id => calls.push(['realign', id]) }
  let entry
  const flow = { current: undefined }
  installWorkspaceEditor(
    {
      effect() {},
      slots: {
        entries: () => (picker ? [{}] : []),
        subscribe: () => () => {},
        inject: (_name, register) => register(),
        register: (options, component) => {
          entry = { options, component }
        },
      },
    },
    workspaces,
    owner,
    createSnapshotStore({ home: '/home/me' }),
  )
  const { hooks, ...injected } = entry.options.inject()
  const props = {
    ...injected,
    ...Object.fromEntries(Object.entries(hooks).map(([name, store]) => [`use${name[0].toUpperCase()}${name.slice(1)}`, observe(store)])),
    useWorkspaces: observe(workspaces.list),
    useRemoteAccess: access,
    renderSlot: (name, value) => {
      expect(entry.options.children[name]).toEqual({ kind: 'single', scope: 'root' })
      flow.current = value
      return null
    },
    t: (key, values) => (values === undefined ? key : `${key}:${values.name}`),
  }
  const container = document.body.appendChild(document.createElement('div'))
  const view = createRoot(container)
  await act(async () => view.render(React.createElement(entry.component, props)))
  cleanups.push(async () => {
    await act(async () => view.unmount())
    container.remove()
  })
  await act(async () => owner.editorRequest.set('w'))
  const button = label => [...container.querySelectorAll('button')].find(node => (node.getAttribute('aria-label') ?? node.textContent) === label)
  return {
    calls,
    container,
    flow,
    owner,
    workspaces,
    button,
    rows: () => [...container.querySelectorAll('[data-workspace-folder]')].map(row => row.querySelector('[title]').title),
    press: label => act(async () => button(label).click()),
    type: value =>
      act(async () => {
        const input = container.querySelector('input')
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }),
  }
}
const writes = view => view.calls.filter(([name]) => name !== 'check')

test('a Host whose Workspaces have one fixed directory gets no editor', () => {
  installWorkspaceEditor(new Proxy({}, { get: (_target, name) => expect.fail(`used ${String(name)}`) }), { list: {} }, {}, {})
})

test('folders are added, reordered and removed, then written as one list with the main folder first', async () => {
  const view = await editor()
  expect(view.rows()).toEqual(['/home/me/app'])
  // A Workspace keeps at least one folder, and one folder needs no "main" choice.
  expect(view.button('remove:app')).toBeUndefined()
  expect(view.button('makeMain')).toBeUndefined()
  for (const folder of ['/srv/docs', '/srv/tools']) {
    await view.press('add')
    expect(view.flow.current.open).toBe(true)
    await act(async () => view.flow.current.onPicked(folder))
    expect(view.flow.current.open).toBe(false)
  }
  await view.press('add')
  await act(async () => view.flow.current.onPicked('/srv/docs'))
  expect(view.rows()).toEqual(['/home/me/app', '/srv/docs', '/srv/tools'])
  await view.press('makeMain')
  await view.press('remove:tools')
  await view.press('save')
  expect(writes(view)).toEqual([
    ['folders', 'e', ['/srv/docs', '/home/me/app']],
    ['realign', 'w'],
  ])
  expect(view.owner.editorRequest.getSnapshot()).toBeNull()
  expect(view.container.textContent).toBe('')
})

test('only what changed is written', async () => {
  const untouched = await editor()
  await untouched.press('save')
  expect(writes(untouched)).toEqual([])
  expect(untouched.owner.editorRequest.getSnapshot()).toBeNull()
  const renamed = await editor()
  await renamed.type('  Site  ')
  await renamed.press('save')
  expect(writes(renamed)).toEqual([['rename', 'w', 'Site']])
  const empty = await editor()
  await empty.type('   ')
  expect(empty.button('save').disabled).toBe(true)
})

test('a refused list keeps the draft, names the reason and marks the missing folder', async () => {
  const refusal = Object.assign(new Error('x'), { rpcError: { code: 'workspace/environment-resources-invalid' } })
  const view = await editor({ update: () => Promise.reject(refusal) })
  await view.press('add')
  await act(async () => view.flow.current.onPicked('/srv/gone'))
  await view.press('save')
  expect(view.container.querySelector('[role="alert"]').textContent).toBe('error.invalid')
  expect(view.calls.at(-1)).toEqual(['check', ['/home/me/app', '/srv/gone']])
  await act(async () => view.workspaces.unavailableDirectories.set(new Set(['/srv/gone'])))
  expect(view.container.querySelector('[role="alert"]').textContent).toBe('error.missing')
  expect(view.container.querySelectorAll('[data-missing]')).toHaveLength(1)
  expect(view.button('makeMain').disabled).toBe(true)
  expect(view.owner.editorRequest.getSnapshot()).toBe('w')
})

test('a reader without folder access sees the list and may still rename; without a picker nothing offers to add', async () => {
  const reader = await editor({ folders: ['/a', '/b'], access: () => false })
  expect(reader.rows()).toEqual(['/a', '/b'])
  expect([...reader.container.querySelectorAll('button')].map(node => node.textContent)).toEqual(['cancel', 'save'])
  expect(reader.calls).toEqual([])
  const bare = await editor({ picker: false })
  expect(bare.button('add')).toBeUndefined()
})

test('a Workspace that disappears closes its editor', async () => {
  const view = await editor()
  await act(async () => view.workspaces.list.set({ items: [] }))
  expect(view.container.textContent).toBe('')
})
