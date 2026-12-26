import { test } from 'vitest'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'
import { build } from './helpers/client-build.mjs'

const root = path.resolve(import.meta.dirname, '../..')
const fixture = await build({
  stdin: {
    resolveDir: root,
    loader: 'tsx',
    contents: `
import React from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { createEditor } from 'lexical'
import { registerPlainText } from '@lexical/plain-text'
import { ConversationContent } from './packages/modern-ui/src/vendor/conversation/client/skeleton/ConversationContent.tsx'
import { InputBar } from './packages/modern-ui/src/vendor/conversation/client/skeleton/InputBar.tsx'
import css from './packages/modern-ui/src/vendor/conversation/client/skeleton/ConversationRoot.module.css'
const root = createRoot(document.getElementById('app'))
const editor = createEditor({ namespace: 'hero', onError(error) { throw error } })
registerPlainText(editor)
const keyboard = { editor, bindFilePicker: () => () => {} }
const store = value => select => select(value)
const t = key => key
const empty = () => null
window.show = ({ hero = false, embedded = false, legacy = false, decline = false, blocked = false,
  queue = false, draft = '', sessionId = 'test', busy = false } = {}) => {
  const phase = hero ? 'hero' : 'active'
  const calls = []
  const input = { draft, attachmentIds: [], queue: queue ? [{}] : [], phase: busy ? 'submitting' : 'plain' }
  const shared = { sessionId, useSession: store({ running: queue }), useInput: store(input), t }
  const chain = (name, owner, options) => {
    if (name === 'conversation.composer') return options.fallback
    calls.push([name, owner, options.fallback])
    return decline ? options.fallback : <span>Guidance for {owner.sessionId}</span>
  }
  const renderSlot = (name, owner, options) => {
    if (name === 'conversation.hero.frame') return <div data-frame={String(owner.hero)} style={{display:'contents'}}>
      {owner.hero && <i data-artwork style={{position:'absolute',inset:0,zIndex:-1}} />}
      {options.children}
    </div>
    if (name === 'conversation.composer.bar') return <InputBar {...owner} {...shared} keyboard={keyboard}
      inputActions={{}} useFileUploads={store({})} useLexicon={store(undefined)} useNotices={store(undefined)}
      useBusyEnter={store('queue')} useStopShortcut={store([])} useMenuLauncher={store(undefined)} useAccess={() => true}
      useProjection={(_name, select) => select?.(undefined)} inputPlaceholder={!legacy} renderSlotChain={chain} renderSlot={empty} />
    return options?.fallback ?? null
  }
  flushSync(() => root.render(<div data-phase={phase} className={css.root}>
    <ConversationContent {...shared} hero={hero} phase={phase} variant={embedded ? 'embedded' : 'main'} heroFrame={!legacy}
      useFactorySlot={() => empty} useSessions={store({byId:{}})} useSessionStatus={store(new Map())}
      useWorkspaces={store({phase:'ready',items:[{workspaceId:'work',title:'Example',sessionIds:['test']}]})}
      useComposerBlock={store(blocked ? { reason: 'Choose a model' } : undefined)}
      renderSlot={renderSlot} renderSlotChain={chain} />
  </div>))
  return calls
}`,
  },
  alias: { '@iroha1145/dsh-modern-ui/primitives': path.join(root, 'packages/modern-ui/src/vendor/primitives/index.ts') },
  outdir: 'out',
  write: false,
  bundle: true,
  jsx: 'automatic',
  loader: { '.woff': 'empty', '.woff2': 'empty', '.ttf': 'empty' },
  define: { 'process.env.NODE_ENV': '"production"' },
})

test('home frame preserves the editor; only editable empty sessions elect accessible placeholder guidance', async () => {
  const browser = await chromium.launch(
    process.env.MODERN_UI_BROWSER ? { executablePath: process.env.MODERN_UI_BROWSER } : existsSync(chromium.executablePath()) ? {} : { channel: 'msedge' },
  )
  try {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await page.setContent('<style>#app{height:720px;--page:white}</style><div id="app"></div>')
    for (const file of fixture.outputFiles) {
      if (file.path.endsWith('.css')) await page.addStyleTag({ content: file.text })
      else await page.addScriptTag({ content: file.text })
    }
    const show = options => page.evaluate(state => window.show(state), options)
    const placeholder = page.locator('[data-composer-placeholder]')
    const textbox = page.getByRole('textbox')
    // Measuring the body can re-render the factory. Each pass must use the same owner and expose one prompt.
    const checkGuidance = async (options, fallback) => {
      const calls = await show(options)
      assert.ok(calls.length > 0)
      for (const call of calls) assert.deepEqual(call, ['conversation.input.placeholder', { sessionId: 'test' }, fallback])
      assert.equal(await placeholder.count(), 1)
    }
    await checkGuidance({ hero: true }, 'placeholder.hero')
    assert.equal(await page.locator('[data-frame=true] [data-artwork]').count(), 1)
    assert.equal(await page.locator('[data-phase=hero]').evaluate(el => getComputedStyle(el).isolation), 'isolate')
    assert.equal(await page.locator('h1').count(), 1)
    assert.equal(await page.getByRole('textbox', { name: 'Guidance for test' }).count(), 1)
    const editor = await textbox.elementHandle()
    await checkGuidance({ decline: true }, 'placeholder.default')
    assert.equal(await placeholder.textContent(), 'placeholder.default')
    assert.equal(await page.locator('[data-frame=false] [data-conversation-scroll]').count(), 1)
    assert.equal(await editor.evaluate(el => el === document.querySelector('[data-composer-input]')), true)
    await show({ hero: true, embedded: true })
    assert.equal(await page.locator('[data-frame=false]').count(), 1)
    assert.equal(await page.locator('[data-artwork]').count(), 0)
    for (const [options, expected] of [
      [{ blocked: true }, 'Choose a model'],
      [{ hero: true, sessionId: 'orphan', blocked: true }, 'placeholder.workspace'],
      [{ queue: true }, 'placeholder.steerQueue'],
      [{ busy: true }, 'placeholder.default'],
      [{ draft: 'text' }, null],
      [{ hero: true, legacy: true }, 'placeholder.hero'],
    ]) {
      assert.deepEqual(await show(options), [])
      assert.equal(await textbox.getAttribute('aria-labelledby'), null)
      if (expected === null) assert.equal(await placeholder.count(), 0)
      else assert.equal(await placeholder.textContent(), expected)
    }
    assert.equal(await page.locator('[data-frame]').count(), 0)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
