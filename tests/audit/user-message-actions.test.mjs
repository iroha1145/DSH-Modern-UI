import { createRequire, Module } from 'node:module'
import path from 'node:path'
import { expect, test, vi } from 'vitest'
import { build } from './helpers/client-build.mjs'

const require = createRequire(import.meta.url)
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const root = path.resolve(import.meta.dirname, '../..')
const result = await build({
  absWorkingDir: root,
  stdin: {
    resolveDir: path.join(root, 'packages/modern-ui/src/vendor/chat/client/chat'),
    contents: `export * from './MessageItem.tsx'; export { registerChatNodeRenderers } from './register-node-renderers.ts'`,
  },
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  packages: 'external',
  outfile: 'user-message-actions.test.cjs',
  plugins: [
    {
      name: 'message-primitives',
      setup(builder) {
        builder.onResolve({ filter: /^(@iroha1145\/dsh-modern-ui\/primitives|@deepseek-ai\/dsh-client-ui-primitives)$/ }, () => ({
          path: 'primitives',
          namespace: 'stub',
        }))
        builder.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents: `module.exports = { IconCopyOutlineRegular: () => null, IconApiOutlineRegular: () => null, Tooltip: ({ children }) => children, useClipboardCopy: () => ({ copied: false }) }`,
        }))
      },
    },
  ],
})
const loaded = new Module(path.join(root, 'user-message-actions.test.cjs'))
loaded.paths = Module._nodeModulePaths(root)
loaded._compile(result.outputFiles[0].text, loaded.id)
const { registerChatNodeRenderers, PendingSteeringBubble, PendingSubmissionBubble } = loaded.exports

const entries = new Map()
registerChatNodeRenderers({
  locale: { bind: () => key => key },
  effect() {},
  slots: {
    inject: (name, register) => {
      if (name === 'conversation.chat.node') register()
    },
    register: (options, component) => entries.set(options.key, { options, component }),
  },
})

const source = { kind: 'user', origin: 'external' }
const content = [{ type: 'text', text: 'hello' }]

function row(kind, messageId) {
  return {
    node: { kind, data: { kind, source, content, seq: 9, messageId } },
    renderFactorySlot: (_, { content }) => React.createElement('p', null, content.text),
    renderSlotChain: vi.fn(() => React.createElement('small', null, 'source')),
    renderSlot: vi.fn(() => React.createElement('button', null, 'rewind')),
    t: key => key,
  }
}

test('a durable user message renders its source before the text and its actions after copy', () => {
  const props = row('user', 'message-42')
  const { component, options } = entries.get('user')
  const html = renderToStaticMarkup(React.createElement(component, props))
  expect(html).toMatch(/<small>source<\/small><p>hello<\/p>.*aria-label="copy".*<button>rewind<\/button>/)
  expect(props.renderSlotChain).toHaveBeenCalledWith('conversation.chat.user.before', { source, kind: 'user' }, { fallback: null })
  expect(props.renderSlot).toHaveBeenCalledWith('conversation.chat.user-actions', { messageId: 'message-42' })
  expect(options.children).toMatchObject({
    'conversation.chat.user.before': { kind: 'chain', scope: 'session' },
    'conversation.chat.user-actions': { kind: 'list', scope: 'session' },
  })
})

test('an admitted steering row keeps its own extensible action row and batch boundary without user slots', () => {
  const props = row('steering', 'steer-1')
  const { component: render, options } = entries.get('steering')
  // A row decorator can extend the same actions callback that builds the native copy button.
  function DecoratedSteering() {
    const bubble = render({ ...props, useSteeringBatches: select => select(new Set(['steer-1'])) })
    const { actions } = bubble.props
    return React.cloneElement(bubble, {
      actions: text => React.cloneElement(actions(text), { extraActions: React.createElement('button', null, `undo ${text}`) }),
    })
  }
  const html = renderToStaticMarkup(React.createElement(DecoratedSteering))
  expect(html).toContain('data-chat-steering-batch="start"')
  expect(html).toMatch(/aria-label="copy".*<button>undo hello<\/button>/)
  expect(options.children?.['conversation.chat.user-actions']).toBeUndefined()
  expect(options.children?.['conversation.chat.user.before']).toBeUndefined()
  expect(props.renderSlot).not.toHaveBeenCalled()
  expect(props.renderSlotChain).not.toHaveBeenCalled()
})

test('a synthetic user projection has no durable actions, and unoccupied seats preserve copy', () => {
  const { component } = entries.get('user')
  const props = row('user')
  props.renderSlotChain.mockReturnValue(null)
  const html = renderToStaticMarkup(React.createElement(component, props))
  expect(props.renderSlot).not.toHaveBeenCalled()
  expect(html).toContain('aria-label="copy"')
  const durable = row('user', 'message-1')
  durable.renderSlotChain.mockReturnValue(null)
  durable.renderSlot.mockReturnValue(null)
  expect(renderToStaticMarkup(React.createElement(component, durable))).toBe(html)
})

test('pending steering and local echoes preserve their markers without invoking durable seats', () => {
  const props = row('user', 'not-durable')
  const pending = renderToStaticMarkup(React.createElement(PendingSteeringBubble, { ...props, content }))
  const submission = { text: 'hello', attachments: [], placement: 'transcript' }
  const echo = renderToStaticMarkup(React.createElement(PendingSubmissionBubble, { ...props, submission }))
  expect(pending).toContain('data-pending-steering="true"')
  expect(echo).toContain('data-submission-echo="true"')
  for (const html of [pending, echo]) expect(html).toMatch(/<p>hello<\/p>.*aria-label="copy"/)
  expect(props.renderSlot).not.toHaveBeenCalled()
  expect(props.renderSlotChain).not.toHaveBeenCalled()
})
