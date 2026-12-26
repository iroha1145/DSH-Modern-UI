import { createRequire, Module } from 'node:module'
import path from 'node:path'
import { expect, test, vi } from 'vitest'
import { build } from './helpers/client-build.mjs'

const require = createRequire(import.meta.url)
const { createElement: h } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const root = path.resolve(import.meta.dirname, '../..')
const source = path.join(root, 'packages/modern-ui/src/vendor')
const bundle = await build({
  stdin: {
    resolveDir: source,
    contents: `export * from './chat/client/chat/MessageCode.tsx';
      export { MarkdownScope } from '../markdown-scope.tsx';
      export { MarkdownDelegateProvider } from './primitives/markdown/MarkdownDelegate.tsx';
      export { MarkdownText } from './primitives/markdown/MarkdownText.tsx'`,
  },
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  external: ['react', 'react-dom', 'react/jsx-runtime', 'shiki', 'katex', '@deepseek-ai/dsh-client-ui-primitives'],
  plugins: [
    {
      name: 'markdown-test-css',
      setup(builder) {
        builder.onResolve({ filter: /^@iroha1145\/dsh-modern-ui\/primitives$/ }, () => ({ path: 'markdown', namespace: 'fixture' }))
        builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
          resolveDir: source,
          contents: `export { CodeBlock } from './primitives/markdown/CodeBlock.tsx';
            export { MarkdownDelegateProvider } from './primitives/markdown/MarkdownDelegate.tsx'`,
        }))
        builder.onLoad({ filter: /\.css$/ }, () => ({ contents: 'export default {}', loader: 'js' }))
      },
    },
  ],
})
const loaded = new Module(path.join(root, 'markdown-fence-slot.test.cjs'))
loaded.paths = Module._nodeModulePaths(root)
loaded.require = name =>
  name === '@deepseek-ai/dsh-client-ui-primitives'
    ? {
        FenceCodeBlock: ({ lang, code, diff }) => h('pre', { 'data-diff': diff && lang }, code),
        FenceMathBlock: ({ code }) => h('math', null, code),
      }
    : require(name)
loaded._compile(bundle.outputFiles[0].text, loaded.id)
const { MarkdownScope, MarkdownDelegateProvider, MarkdownText, registerMarkdownFences, markdownFenceRenderer } = loaded.exports
const name = 'conversation.chat.markdown.fence'
const labels = { code: { copyLabel: 'Copy', copiedLabel: 'Copied' }, footnotes: 'Footnotes' }

function fixture(version = '0.3.0-rc.2') {
  const layers = new Map()
  const enabled = registerMarkdownFences({
    get: () => ({ manifest: { release: { version } } }),
    slots: {
      inject(key, mount) {
        expect(key).toBe(name)
        mount()
      },
      register(options, layer) {
        expect(options.name).toBe(name)
        layers.set(options.key, layer)
      },
    },
  })
  const renderSlot = vi.fn((key, owner, { entryKey, children }) => {
    expect(key).toBe(name)
    expect(entryKey).toBe(owner.lang)
    const layer = layers.get(entryKey)
    return layer ? h(layer, { ...owner, t: k => k }, children) : children
  })
  const renderCode = enabled ? markdownFenceRenderer(renderSlot) : undefined
  const render = (text, props = {}, assistant = false) => {
    const markdown = h(MarkdownText, { text, labels, ...props })
    const content = assistant ? h(MarkdownScope, { t: key => key, openFile: vi.fn(), openExternalLink: vi.fn() }, markdown) : markdown
    return renderToStaticMarkup(h(MarkdownDelegateProvider, { renderCode }, content))
  }
  return { layers, renderSlot, render }
}

test('assistant navigation scope preserves chat fence handling instead of exposing action-card data', () => {
  const { layers, render, renderSlot } = fixture()
  layers.set('action-card', () => null)
  const html = render('```action-card\nRAW_CARD\n```\n\n```text\nordinary\n```', {}, true)
  expect(html).not.toContain('RAW_CARD')
  expect(html).toContain('ordinary')
  expect(renderSlot).toHaveBeenCalledTimes(2)
})

test('chat keyed fence layers can hide action JSON or wrap the existing OpenUI chain once', () => {
  const { layers, render, renderSlot } = fixture()
  layers.set('action-card', () => null)
  layers.set('openui-lang', ({ children }) => h('section', null, children))
  const codeRenderer = vi.fn(({ closed, code }) => h('output', null, closed && code))
  const html = render('```AcTion-Card opt=1\nSECRET_BODY\n```\n\n```openui-lang\nCHART\n```', { codeRenderer })
  expect(html).not.toContain('SECRET_BODY')
  expect(html.match(/CHART/g)).toHaveLength(1)
  expect(html).toContain('<section><output>CHART</output></section>')
  expect(renderSlot.mock.calls[0][1]).toStrictEqual({ lang: 'action-card', meta: 'opt=1', code: 'SECRET_BODY', streaming: false })
  expect(renderSlot).toHaveBeenCalledTimes(2)
})

test('all chat Markdown delegates use the host math and diff layers, with plain code while math streams', () => {
  const { layers, render, renderSlot } = fixture()
  expect([...layers.keys()].sort()).toEqual(['diff', 'math', 'patch'])
  expect(render('```Math\nx\n```')).toContain('<math>x</math>')
  expect(render('```math\nx', { streaming: true })).toContain('<code>x</code>')
  for (const lang of ['diff', 'patch']) expect(render(`~~~${lang}\n+abc\n~~~`)).toContain(`<pre data-diff="${lang}">+abc</pre>`)
  expect(render('```c++ sample\nbody\n```')).toContain('<code>body</code>')
  expect(renderSlot.mock.calls.at(-1)[1].lang).toBe('c')
  render('```\nuntagged\n```\n\n```action-card\n```')
  expect(renderSlot).toHaveBeenCalledTimes(5)
})

test('older renderers register and dispatch no HOC, and retain the existing fence presenter', () => {
  const { layers, render, renderSlot } = fixture('0.2.1-rc.4')
  expect(layers.size).toBe(0)
  expect(render('```openui-lang\nchart\n```', { codeRenderer: () => h('output', null, 'legacy') })).toContain('<output>legacy</output>')
  expect(renderSlot).not.toHaveBeenCalled()
})
