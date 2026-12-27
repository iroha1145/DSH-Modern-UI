import { afterAll, test } from 'vitest'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { hasV030Contracts } from './host-lines.mjs'
import { readSelectorContract, runOfficialControlsChecks } from './official-controls.mjs'

assert.ok(process.env.COMPAT_BACKEND_PACKAGE, 'Set COMPAT_BACKEND_PACKAGE to the installed official DSH package.json')
const stylesheet = readFileSync(path.resolve(import.meta.dirname, '../../packages/modern-ui/src/official-controls.css'), 'utf8')
const scratch = mkdtempSync(path.join(tmpdir(), 'modern-official-controls-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))
let report
const check = () => (report ??= runOfficialControlsChecks(process.env.COMPAT_BACKEND_PACKAGE))
/** Run the release check against an edited copy of the stylesheet and return its failure. */
async function failure(css) {
  const cssPath = path.join(scratch, 'official-controls.css')
  writeFileSync(cssPath, css)
  return runOfficialControlsChecks(process.env.COMPAT_BACKEND_PACKAGE, { cssPath }).then(
    () => assert.fail('The edited stylesheet must not pass'),
    error => error.message,
  )
}

test('all applicable controls exist in published CSS and runtime mappings, including the replacement plugin page', async () => {
  const { classes, version, structures } = await check()
  const legacy = ['pbvGtq_heading', 'pbvGtq_presetSettingsTitle']
  if (hasV030Contracts(version)) {
    assert.equal(classes.length, 47)
    assert.ok(legacy.every(name => !classes.includes(name)))
    assert.ok(classes.includes('X_2TxG_pageTitle') && classes.includes('X_2TxG_detailTitle'))
    assert.ok(structures.pageTitles && structures.detailTitles && structures.settingsViews >= 2)
  } else {
    assert.equal(classes.length, 49)
    assert.ok(legacy.every(name => classes.includes(name)))
  }
})

test('every renamed module resolves to the one build this release publishes', async () => {
  const { classes, modules } = await check()
  assert.equal(modules.length, 10)
  for (const module of modules) {
    assert.ok(module.builds.includes(module.published), JSON.stringify(module))
    const other = module.builds.filter(build => build !== module.published)
    assert.ok(
      classes.every(name => other.every(build => !name.includes(`_${build}_`) && !name.startsWith(`${build}_`))),
      'Only the published build is reported',
    )
  }
})

test('a release that publishes no build of a module fails and names every class it lacks', async () => {
  const css = stylesheet
    .replaceAll('_1rv3m_', '_zzzz1_')
    .replaceAll('_1ulci_', '_zzzz2_')
    .replaceAll('D8qCfW_', 'zzzzz3_')
    .replaceAll('yHnPSG_avatar', 'yHnPSG_portrait')
  const lacking = [...new Set(css.match(/_\w+_zzzz[12]_\d+|zzzzz3_\w+|yHnPSG_portrait/g))]
  assert.equal(lacking.length, 22)
  const message = await failure(css)
  for (const name of lacking) assert.ok(message.includes(name), `${name} is named in: ${message}`)
  assert.ok(!message.includes('yHnPSG_signedOutMenu') && !message.includes('_card_'), 'Published classes are not reported')
})

test('the stylesheet must give every rule of a renamed module a name for each build', () => {
  assert.equal(readSelectorContract(stylesheet).targets.length, 49)
  const bare = 'body[data-modern-official-controls] ._button_1rv3m_2 { color: red; }'
  assert.throws(() => readSelectorContract(stylesheet + bare), /_button_1rv3m_2 is written with different alternatives/)
  // The first rule of a module and a later one: neither may fall back to a single build's name.
  for (const [old, next, client] of [
    ['_button_1rv3m_2', '_button_1ulci_2', 'D8qCfW_button'],
    ['_sm_1rv3m_28', '_sm_1ulci_28', 'D8qCfW_sm'],
  ]) {
    const alternatives = `:is(.${old}, .${next}, .${client})`
    const single = stylesheet.replaceAll(alternatives, `.${old}`)
    assert.notEqual(single, stylesheet)
    assert.throws(() => readSelectorContract(single), new RegExp(`${old} has no name for module build 1ulci`))
    const webOnly = stylesheet.replaceAll(alternatives, `:is(.${old}, .${next})`)
    assert.throws(() => readSelectorContract(webOnly), /has no name for module build D8qCfW/)
  }
  const renamed = stylesheet.replaceAll('._ghost_1ulci_46', '._plain_1ulci_46')
  assert.throws(() => readSelectorContract(renamed), /Alternatives must name the same official class: _ghost_1rv3m_45, _plain_1ulci_46/)
  const nested = stylesheet.replaceAll('.aml69W_field)', '.aml69W_field:not(a))')
  assert.throws(() => readSelectorContract(nested), /:is\(\) may only list alternative class names/)
})

test('published switch and menu retain the structures used by exact selectors', async () => {
  const { structures } = await check()
  assert.ok(structures.switches > 0 && structures.accountMenus > 0)
})
