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
import React, { useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { apply } from './packages/modern-ui/src/vendor/sidebar/client/index.ts'
import { en } from './packages/modern-ui/src/vendor/sidebar/client/locales.ts'
const root = createRoot(document.getElementById('app'))
const noop = () => {}
window.mount = (version, collapsed = false) => {
  const entries = {}, factories = {}, declarations = []
  const register = registry => (options, component) => {
    registry[options.name] = { options, component }
    declarations.push(...Object.keys(options.children ?? {}))
    return noop
  }
  let actions = true
  const slots = {
    register: register(entries), registerFactory: register(factories), subscribe: noop,
    inject(name, callback) { const result = callback(); if (result?.[Symbol.iterator]) Array.from(result) },
    entriesOfSlot(name) {
      if (name === 'sidebar.panellist.actions') return actions ? [{}] : []
      return ['plugins', 'sample'].map(id => ({ options: { id, label: id } }))
    },
  }
  apply({ slots, effect: fn => fn(), locale: { register: noop, subscribe: noop }, shortcuts: {},
    modernLayout: {}, get: key => key === 'modules' ? { manifest: { release: { version } } } : undefined })
  const { component: Sidebar, options } = entries.sidebar
  const { hooks, ...injected } = options.inject()
  const renderFactorySlot = (name, props) => {
    const Component = factories[name].component
    return <Component {...props} renderSlot={renderSlot} />
  }
  const renderSlot = (name, props, options) => {
    if (name === 'sidebar.panellist') return <i data-icon={options.only} />
    if (name === 'sidebar.panellist.trailing') return props.active && options.only === 'sample' ? '3' : null
    if (name === 'sidebar.panellist.actions') return props.entries.filter(row => !row.pinned).map(row =>
      <button role="menuitem" key={row.id} onClick={() => { props.onDismiss(); props.onPinnedChange(row.id, true) }}>
        {renderFactorySlot('sidebar.panel.icon', { id: row.id, size: 16, active: row.active })}Pin {row.label}
      </button>)
    return options?.children ?? options?.fallback ?? null
  }
  window.opened = 0
  window.show = enabled => {
    actions = enabled
    root.render(<Sidebar key={version + collapsed} {...injected} collapsed={collapsed} width={300}
      selectPanel={() => window.opened++} useModernViewport={f => f({ mobile: false })} useRemoteAccess={() => true}
      usePanels={f => f(hooks.panels.getSnapshot())} useEntryActions={f => f(hooks.entryActions.getSnapshot())}
      useEntryPins={f => f(useSyncExternalStore(hooks.entryPins.subscribe, hooks.entryPins.getSnapshot))}
      useShortcuts={f => f([])} usePanelInfo={f => f({ activePanelId: 'sample' })}
      t={(key, args) => en[key].replace('{name}', args?.name)} renderSlot={renderSlot} renderFactorySlot={renderFactorySlot} />)
  }
  window.show(true)
  return { factories: Object.keys(factories), declarations: declarations.filter(k => k.startsWith('sidebar.panellist')) }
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

test('sidebar panel ownership, keyboard unpin, More recovery and legacy icon rendering', async () => {
  const browser = await chromium.launch(
    process.env.MODERN_UI_BROWSER ? { executablePath: process.env.MODERN_UI_BROWSER } : existsSync(chromium.executablePath()) ? {} : { channel: 'msedge' },
  )
  try {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    page.setDefaultTimeout(15000)
    await page.setContent('<style>#app{width:300px;height:700px}</style><div id="app" data-layout-frame></div>')
    for (const file of fixture.outputFiles) {
      if (file.path.endsWith('.css')) await page.addStyleTag({ content: file.text })
      else await page.addScriptTag({ content: file.text })
    }
    const mount = (version, collapsed = false) => page.evaluate(([v, rail]) => window.mount(v, rail), [version, collapsed])
    const entry = page.getByRole('button', { name: 'sample', exact: true })
    const more = page.getByRole('button', { name: 'More', exact: true })
    const unpin = page.getByRole('button', { name: 'Unpin sample from sidebar' })
    assert.deepEqual(await mount('0.2.1-rc.4'), { factories: [], declarations: ['sidebar.panellist', 'sidebar.panellist.actions'] })
    await entry.locator('[data-icon=sample]').waitFor({ state: 'attached' })
    assert.equal(await unpin.count(), 0, 'legacy More cannot restore unpinned panels')
    assert.deepEqual(await mount('0.3.0-rc.2'), {
      factories: ['sidebar.panel.icon', 'sidebar.panel.trailing'],
      declarations: ['sidebar.panellist', 'sidebar.panellist.trailing', 'sidebar.panellist.actions'],
    })
    await unpin.waitFor()
    assert.equal(await page.getByRole('button', { name: /Unpin/ }).count(), 1)
    assert.equal(await entry.evaluate(el => document.getElementById(el.getAttribute('aria-describedby')).textContent), '3')
    await entry.hover()
    assert.equal(await unpin.evaluate(el => getComputedStyle(el).opacity), '1')
    await page.mouse.move(600, 400)
    assert.equal(await unpin.evaluate(el => getComputedStyle(el).opacity), '0')
    await entry.focus()
    await page.keyboard.press('Tab')
    assert.ok(await unpin.evaluate(el => el === document.activeElement && getComputedStyle(el).opacity === '1'))
    await page.keyboard.press('Enter')
    await entry.waitFor({ state: 'detached' })
    assert.ok(await more.evaluate(el => el === document.activeElement))
    assert.equal(await page.evaluate(() => window.opened), 0)
    await page.evaluate(() => window.show(false))
    await entry.waitFor()
    assert.equal(await unpin.count(), 0)
    await page.evaluate(() => window.show(true))
    await more.click()
    const pin = page.getByRole('menuitem', { name: 'Pin sample' })
    await pin.locator('[data-icon=sample]').waitFor({ state: 'attached' })
    await pin.click()
    await entry.waitFor()
    await mount('0.3.0-rc.2', true)
    await unpin.waitFor({ state: 'detached' })
    await entry.locator('[data-icon=sample]').waitFor({ state: 'attached' })
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})
