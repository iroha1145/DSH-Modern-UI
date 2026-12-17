// The OpenUI block with the real @openuidev/react-lang Renderer and the vendored component library in jsdom:
// streaming lifecycle, what a @ToAssistant click proposes, state across the fence closing, partial and
// oversized programs, and the data components whose numbers must stay exact.
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { createRequire, Module } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from './helpers/client-build.mjs'
import { officialModalLayerPlugin } from './helpers/official-modal-layer.mjs'
import { JSDOM } from 'jsdom'
import { eachCounterPlugin } from '../../scripts/openui-each-counter.mjs'

const repo = fileURLToPath(new URL('../../', import.meta.url))
const require = createRequire(import.meta.url)
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
for (const key of [
  'window',
  'document',
  'navigator',
  'Node',
  'Element',
  'HTMLElement',
  'HTMLInputElement',
  'HTMLSelectElement',
  'SVGElement',
  'MutationObserver',
  'Event',
  'getComputedStyle',
])
  Object.defineProperty(globalThis, key, {
    configurable: true,
    value: key === 'getComputedStyle' ? dom.window.getComputedStyle.bind(dom.window) : dom.window[key],
  })
globalThis.IS_REACT_ACT_ENVIRONMENT = true
globalThis.requestAnimationFrame = callback => setTimeout(callback, 0)
globalThis.cancelAnimationFrame = id => clearTimeout(id)
globalThis.ResizeObserver = class {
  constructor(callback) {
    this.callback = callback
  }
  observe() {
    this.callback([])
  }
  disconnect() {}
}
// Charts measure their container; jsdom lays nothing out.
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', {
  configurable: true,
  get() {
    return 600
  },
})
let fetches = []
globalThis.fetch = async url => {
  fetches.push(String(url))
  return { ok: true, status: 200, json: async () => ({}) }
}

const React = require('react')
const { createRoot } = require('react-dom/client')
const { act } = React

const source = path.join(repo, 'packages/modern-ui/src')
const result = await build({
  absWorkingDir: repo,
  tsconfigRaw: {},
  stdin: {
    contents:
      "export { OpenUIBlock } from './vendor/intelligent/client/OpenUIBlock.tsx'; export { numberText } from './vendor/openui/components/table.tsx'; export { evaluate } from '@openuidev/lang-core'; export { Renderer } from '@openuidev/react-lang'; export { library } from './vendor/openui/library.ts'; export { budgeted, ExpansionBudget, STEP_LIMIT } from './vendor/intelligent/client/openui-budget.ts'; export { createParser } from '@openuidev/react-lang'; export { expansionEstimate } from './vendor/intelligent/client/openui-source.ts'",
    resolveDir: source,
    loader: 'tsx',
  },
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    officialModalLayerPlugin(),
    // The OpenUI runtime is bundled with the same @Each patch as the plugin build.
    eachCounterPlugin(),
    {
      name: 'test-resources',
      setup(builder) {
        builder.onResolve({ filter: /@iroha1145\/dsh-modern-ui\/primitives$/ }, () => ({ path: 'primitives', namespace: 'stub' }))
        builder.onResolve({ filter: /\.css$/ }, args => ({ path: args.path, namespace: 'style' }))
        builder.onResolve({ filter: /^[^./]/ }, args =>
          args.path.startsWith('@openuidev/') || args.path === '@deepseek-ai/dsh-client-ui-primitives' ? undefined : { path: args.path, external: true },
        )
        builder.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents:
            "const React = require('react'); export const CodeBlock = ({code}) => React.createElement('pre', {'data-source': true}, code); export const TextShimmer = ({children}) => React.createElement('span', null, children)",
          loader: 'js',
        }))
        builder.onLoad({ filter: /.*/, namespace: 'style' }, args => ({
          contents: args.path.endsWith('.module.css') ? 'export default new Proxy({}, { get: (_, key) => key })' : '',
          loader: 'js',
        }))
      },
    },
  ],
})
const loaded = new Module(path.join(source, 'openui-block.test.cjs'))
loaded.paths = Module._nodeModulePaths(repo)
loaded._compile(result.outputFiles[0].text, loaded.id)
const { OpenUIBlock, numberText, evaluate, Renderer, library, budgeted, ExpansionBudget, STEP_LIMIT, createParser, expansionEstimate } = loaded.exports

/** Mount one block with a recording composer; `update` re-renders it with new stream state. */
async function mount(code, { streaming = false, closed = true, composer = '' } = {}) {
  const calls = { setDraft: [], submit: 0, insertText: [] }
  const input = { phase: 'plain', draft: composer, attachmentIds: [] }
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  const props = state => ({
    code: state.code,
    lang: 'openui-lang',
    streaming: state.streaming,
    closed: state.closed,
    settled: !state.streaming,
    labels: {},
    matched: {},
    t: key => key,
    useTheme: select => select({ active: { colorScheme: 'light' } }),
    useInput: select => select(input),
    useSession: select => select({ removed: false, subagent: null }),
    useAccess: () => true,
    inputActions: {
      setDraft: text => calls.setDraft.push(text),
      submit: () => {
        calls.submit += 1
      },
      insertText: text => {
        calls.insertText.push(text)
        return true
      },
      captureInsertion: () => ({}),
    },
  })
  const update = async next => {
    await act(async () => {
      root.render(React.createElement(OpenUIBlock, props(next)))
    })
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
    })
  }
  await update({ code, streaming, closed })
  const block = () => host.querySelector('[data-openui-block]')
  return { host, calls, update, block, unmount: () => act(() => root.unmount()) }
}

const click = async element =>
  act(async () => {
    element.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  })
const button = (host, label) => [...host.querySelectorAll('button')].find(node => node.textContent.trim() === label)

/** Type into a controlled input the way React observes it. */
async function type(element, value) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value').set
  await act(async () => {
    setter.call(element, value)
    element.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
}

test('a complete program that arrives with the closing fence renders instead of falling back to source', async () => {
  const view = await mount('root =', { streaming: true, closed: false })
  assert.equal(view.block().dataset.state, 'streaming')
  await view.update({ code: 'root = Col([Text("FINAL VALID")])', streaming: true, closed: true })
  assert.equal(view.block().dataset.state, 'complete')
  assert.match(view.host.textContent, /FINAL VALID/)
  assert.equal(view.host.querySelector('[data-source]'), null)
  await view.unmount()
})

test('a Form button proposes the shown defaults of its fields without sending', async () => {
  const view = await mount(
    'root = Form([Input("Alice", "Name"), Select("Postgres", ["Postgres", "SQLite"], "DB"), Button("Submit", @ToAssistant("Build plan"))])',
  )
  await click(button(view.host, 'Submit'))
  assert.deepEqual(view.calls.setDraft, ['Build plan\n\n- Name: Alice\n- DB: Postgres'])
  assert.equal(view.calls.submit, 0)
  await view.unmount()
})

test('literal and bound fields of one Form both reach the proposal after an edit', async () => {
  const code = '$db = "Postgres"\nroot = Form([Input("Alpha", "Project"), Select($db, ["Postgres", "SQLite"], "DB"), Button("Go", @ToAssistant("Plan it"))])'
  const view = await mount(code)
  await click(button(view.host, 'Go'))
  await type(view.host.querySelector('input'), 'Beta')
  await click(button(view.host, 'Go'))
  assert.deepEqual(view.calls.setDraft, ['Plan it\n\n- Project: Alpha\n- DB: Postgres', 'Plan it\n\n- Project: Beta\n- DB: Postgres'])
  await view.unmount()
})

test('a @ToAssistant after @Set in the same Action proposes the value just set', async () => {
  const code = '$n = 1\nroot = Form([Input($n, "N", "number"), Button("Set and propose", Action([@Set($n, 10), @ToAssistant("Use these values")]))])'
  const view = await mount(code)
  await click(button(view.host, 'Set and propose'))
  assert.equal(view.host.querySelector('input').value, '10')
  assert.deepEqual(view.calls.setDraft, ['Use these values\n\n- N: 10'])
  await view.unmount()
})

test('a @Reset after @ToAssistant leaves the proposal with the values from before the reset', async () => {
  const code =
    '$n = 1\nroot = Form([Input("Alpha", "Project"), Input($n, "N", "number"), Button("Go", Action([@Set($n, 10), @ToAssistant("Use these values"), @Reset($n)]))])'
  const view = await mount(code)
  await click(button(view.host, 'Go'))
  assert.deepEqual(view.calls.setDraft, ['Use these values\n\n- Project: Alpha\n- N: 10'])
  assert.equal(view.host.querySelectorAll('input')[1].value, '1')
  await view.unmount()
})

test('a slider whose bound shrinks below its value moves the value itself, so formulas and the proposal agree', async () => {
  const code =
    'root = Form([Input($limit, "Limit", "number"), Slider($n, 0, $limit, 1, "N"), Text("Computed N: " + $n), Button("Go", @ToAssistant("Use these values"))])\n$n = 80\n$limit = 100'
  // While "$limit = 100" is still arriving the bound reads 1; the value must not be clamped to it.
  const view = await mount(code.slice(0, -2), { streaming: true, closed: false })
  assert.equal(view.host.querySelector('input[type="range"]').max, '1')
  await view.update({ code, streaming: true, closed: true })
  assert.match(view.host.textContent, /Computed N: 80/)
  await type(view.host.querySelector('input:not([type="range"])'), '50')
  assert.equal(view.host.querySelector('input[type="range"]').value, '50')
  assert.equal(view.host.querySelector('output').textContent, '50')
  assert.match(view.host.textContent, /Computed N: 50/)
  await click(button(view.host, 'Go'))
  assert.deepEqual(view.calls.setDraft, ['Use these values\n\n- Limit: 50\n- N: 50'])
  await view.unmount()
})

test('a slider keeps the value the reader chose while a bound is typed digit by digit', async () => {
  const code =
    '$n = 80\n$limit = 100\nroot = Form([Input($limit, "Limit", "number"), Slider($n, 0, $limit, 1, "N"), Text("Computed N: " + $n), Button("Go", @ToAssistant("Use these values"))])'
  const view = await mount(code)
  const limit = view.host.querySelector('input:not([type="range"])')
  const range = () => view.host.querySelector('input[type="range"]')
  const shows = n => {
    assert.equal(range().value, String(n))
    assert.equal(view.host.querySelector('output').textContent, String(n))
    assert.match(view.host.textContent, new RegExp(`Computed N: ${n}(?!\\d)`))
  }
  // Each keystroke updates $limit: 100 → empty → 5 → 50.
  for (const keys of ['', '5', '50']) await type(limit, keys)
  shows(50)
  await click(button(view.host, 'Go'))
  assert.deepEqual(view.calls.setDraft, ['Use these values\n\n- Limit: 50\n- N: 50'])
  for (const keys of ['5', '100']) await type(limit, keys)
  shows(80)
  // A drag while the bound is narrow is the new choice.
  await type(limit, '50')
  await type(range(), '30')
  await type(limit, '100')
  shows(30)
  await view.unmount()
})

test('a slider whose step is bound to state snaps its value to the step, and returns when the step does', async () => {
  const code =
    '$n = 2\n$step = 1\nroot = Form([Input($step, "Step", "number"), Slider($n, 0, 100, $step, "N"), Text("Computed N: " + $n), Button("Go", @ToAssistant("Use values"))])'
  const view = await mount(code)
  const step = view.host.querySelector('input:not([type="range"])')
  const shows = n => {
    assert.equal(view.host.querySelector('input[type="range"]').value, String(n))
    assert.equal(view.host.querySelector('output').textContent, String(n))
    assert.match(view.host.textContent, new RegExp(`Computed N: ${n}(?!\\d)`))
  }
  await type(step, '5')
  shows(0)
  await click(button(view.host, 'Go'))
  assert.deepEqual(view.calls.setDraft, ['Use values\n\n- Step: 5\n- N: 0'])
  await type(step, '1')
  shows(2)
  await view.unmount()
})

test('a @ToAssistant after an @Set that narrows a slider bound proposes the value the slider shows', async () => {
  const code =
    '$n = 80\n$limit = 100\nroot = Form([Input($limit, "Limit", "number"), Slider($n, 0, $limit, 1, "N"), Text("Computed N: " + $n), Button("Narrow and propose", Action([@Set($limit, 50), @ToAssistant("Use values")]))])'
  const view = await mount(code)
  await click(button(view.host, 'Narrow and propose'))
  assert.equal(view.host.querySelector('input[type="range"]').value, '50')
  assert.match(view.host.textContent, /Computed N: 50/)
  assert.deepEqual(view.calls.setDraft, ['Use values\n\n- Limit: 50\n- N: 50'])
  await view.unmount()
})

test('a Select or RadioGroup whose options lose its value is cleared everywhere instead of showing another option', async () => {
  const code =
    '$opts = ["A", "B"]\n$v = "B"\n$w = "B"\nroot = Form([Select($v, $opts, "Choice"), Text("Selected: [" + $v + "]"), RadioGroup($w, $opts, "Pick"), Text("Picked: [" + $w + "]"), Button("Only A", @Set($opts, ["A"])), Button("Go", @ToAssistant("Use values"))])'
  const view = await mount(code)
  await click(button(view.host, 'Only A'))
  assert.equal(view.host.querySelector('[role=combobox]').value, '')
  assert.match(view.host.textContent, /Selected: \[\]/)
  assert.equal(view.host.querySelector('input[type="radio"]:checked'), null)
  assert.match(view.host.textContent, /Picked: \[\]/)
  await click(button(view.host, 'Go'))
  assert.deepEqual(view.calls.setDraft, ['Use values'])
  await view.unmount()
})

test('a slider with no value (null, or cleared by a number input on the same $variable) stores the minimum it shows', async () => {
  const code =
    '$a = null\n$c = 5\nroot = Form([Slider($a, 0, 10, 1, "A"), Text("a=[" + $a + "]"), Input($c, "C", "number"), Slider($c, 2, 10, 1, "CS"), Text("c=[" + $c + "]"), Button("Go", @ToAssistant("Go"))])'
  const view = await mount(code)
  assert.match(view.host.textContent, /a=\[0\]/)
  await type(view.host.querySelector('input:not([type="range"])'), '')
  assert.deepEqual(
    [...view.host.querySelectorAll('input[type="range"]')].map(input => input.value),
    ['0', '2'],
  )
  assert.match(view.host.textContent, /c=\[2\]/)
  await click(button(view.host, 'Go'))
  assert.deepEqual(view.calls.setDraft, ['Go\n\n- A: 0\n- C: 2\n- CS: 2'])
  await view.unmount()
})

test('a slider whose bound another slider moves in the same commit follows the second change too', async () => {
  const code =
    '$tier = 1\n$qty = 100\nroot = Form([Slider($qty, 0, $tier * 10, 1, "Qty"), Slider($tier, 2, 5, 1, "Tier"), Text("qty=" + $qty + " tier=" + $tier), Button("Go", @ToAssistant("Go"))])'
  const view = await mount(code)
  assert.match(view.host.textContent, /qty=20 tier=2/)
  assert.equal(view.host.querySelector('input[type="range"]').value, '20')
  await click(button(view.host, 'Go'))
  assert.deepEqual(view.calls.setDraft, ['Go\n\n- Qty: 20\n- Tier: 2'])
  await view.unmount()
})

test('controls an earlier @Set mounts are normalised before the @ToAssistant in the same Action reads them', async () => {
  const code =
    '$mode = "basic"\n$limit = 80\n$plan = "invalid"\nroot = Form([Button("Pro", Action([@Set($mode, "pro"), @ToAssistant("Apply")])), $mode == "pro" ? Col([Slider($limit, 0, 50, 1, "ProLimit"), Select($plan, ["basic", "pro"], "Plan")]) : Text("basic")])'
  const view = await mount(code)
  await click(button(view.host, 'Pro'))
  assert.equal(view.host.querySelector('input[type="range"]').value, '50')
  assert.equal(view.host.querySelector('[role=combobox]').value, '')
  assert.deepEqual(view.calls.setDraft, ['Apply\n\n- ProLimit: 50'])
  await view.unmount()
})

test('a number field with a literal default stays empty once cleared, and a lone comma is not 0', async () => {
  const view = await mount('root = Form([Input(10, "Count", "number"), Input(7, "Other", "number"), Button("Go", @ToAssistant("Go"))])')
  const [count, other] = view.host.querySelectorAll('input')
  await type(count, '')
  await act(async () => {
    count.dispatchEvent(new dom.window.FocusEvent('focusout', { bubbles: true }))
  })
  assert.equal(count.value, '')
  await type(other, ',')
  await click(button(view.host, 'Go'))
  assert.deepEqual(view.calls.setDraft, ['Go'])
  await view.unmount()
})

test('inputs that share a label keep their own values, while inputs bound to one $variable stay in step', async () => {
  const code =
    '$shared = "x"\nroot = Col([main, other])\nmain = Form([Row([Text("Min"), Input(1, "Value")]), Row([Text("Max"), Input(10, "Value")]), Input($shared, "A"), Input($shared, "B"), Button("Go", @ToAssistant("Use values"))])\nother = Form([Input(5, "Value"), Button("Other", @ToAssistant("Other values"))])'
  // Edited while the fence streams: the values must also survive the fence closing.
  const view = await mount(code, { streaming: true, closed: false })
  const inputs = () => [...view.host.querySelectorAll('input')]
  await type(inputs()[1], '20')
  await type(inputs()[2], 'y')
  await view.update({ code, streaming: true, closed: true })
  assert.deepEqual(
    inputs().map(input => input.value),
    ['1', '20', 'y', 'y', '5'],
  )
  await click(button(view.host, 'Go'))
  await click(button(view.host, 'Other'))
  assert.deepEqual(view.calls.setDraft, ['Use values\n\n- Value: 1\n- Value: 20\n- A: y\n- B: y', 'Other values\n\n- Value: 5'])
  await view.unmount()
})

test('a slider readout keeps the precision of its step', async () => {
  const view = await mount('root = Col([Slider(0.001, 0, 1, 0.001, "Rate")])')
  assert.equal(view.host.querySelector('output').textContent, '0.001')
  assert.equal(view.host.querySelector('input[type="range"]').getAttribute('aria-valuetext'), '0.001')
  await view.unmount()
})

test('a value the reader set while the fence streamed survives the fence closing', async () => {
  const code = '$n = 5\nroot = Col([Slider($n, 0, 100, 1, "N"), Text("value " + $n)])'
  const view = await mount(code, { streaming: true, closed: false })
  await type(view.host.querySelector('input[type="range"]'), '100')
  assert.match(view.host.textContent, /value 100/)
  await view.update({ code, streaming: true, closed: true })
  assert.match(view.host.textContent, /value 100/)
  assert.equal(view.host.querySelector('input[type="range"]').value, '100')
  await view.unmount()
})

test('an unresolved reference or an unterminated string marks a finished block as partial', async () => {
  const missing = await mount('root = Col([Text("Visible"), missing])')
  assert.equal(missing.block().dataset.state, 'partial')
  assert.match(missing.host.textContent, /Visible/)
  await missing.unmount()
  const unterminated = await mount('root = Col([Text("Visible"), Text("cut)])')
  assert.equal(unterminated.block().dataset.state, 'partial')
  await unterminated.unmount()
})

test('a fence the answer never closed keeps its source once the answer ends', async () => {
  const view = await mount('<div>never closed', { streaming: false, closed: false })
  assert.equal(view.block().dataset.state, 'incomplete')
  assert.ok(view.host.querySelector('[data-source]'))
  await view.unmount()
})

test('nested loops past the expansion budget are never evaluated', async () => {
  const view = await mount('root = Col([grid])\ngrid = Col(@Each(@Range(0, 1000), "i", row))\nrow = Row(@Each(@Range(0, 1000), "j", Text("x")))')
  assert.equal(view.block().dataset.state, 'tooLarge')
  assert.equal(view.host.querySelector('.iui-root'), null)
  await view.unmount()
})

// Loops whose lengths the source does not fix pass the estimate; the runtime budget stops them while they expand.
const zeros = count => Array(count).fill(0).join(', ')
const texts = view => view.host.querySelectorAll('.iui-text').length

test('loops sized by arithmetic stop expanding at the budget instead of drawing 250,000 nodes', async () => {
  const view = await mount('root = Col(@Each(@Range(0, 500 + 0), "i", @Each(@Range(0, 500 + 0), "j", Text("x"))))')
  assert.equal(view.block().dataset.state, 'tooLarge')
  assert.equal(view.host.querySelector('.iui-root'), null)
  await view.unmount()
})

test('loops sized by a $variable stop at the budget', async () => {
  const view = await mount('$x = 500\nroot = Col(@Each(@Range(0, $x), "i", @Each(@Range(0, $x), "j", Text("x"))))')
  assert.equal(view.block().dataset.state, 'tooLarge')
  assert.equal(texts(view), 0)
  await view.unmount()
})

test('a slider that lengthens nested loops re-renders within the budget and stops past it', async () => {
  const view = await mount('$n = 3\nroot = Col([Slider($n, 1, 500, 1, "N"), Col(@Each(@Range(0, $n), "i", Row(@Each(@Range(0, $n), "j", Text("c")))))])')
  for (const n of [12, 40, 12, 40]) {
    await type(view.host.querySelector('input[type="range"]'), String(n))
    assert.equal(view.block().dataset.state, 'complete')
    assert.equal(texts(view), n * n)
  }
  await type(view.host.querySelector('input[type="range"]'), '500')
  assert.equal(view.block().dataset.state, 'tooLarge')
  assert.equal(texts(view), 0)
  await view.unmount()
})

test('components looped over lists the estimate cannot measure stop at the budget', async () => {
  const view = await mount(`$a = [${zeros(200)}]\nroot = Col(@Each(true ? $a : [], "i", @Each(true ? $a : [], "j", Text("x"))))`)
  assert.equal(view.block().dataset.state, 'tooLarge')
  assert.equal(texts(view), 0)
  await view.unmount()
})

test('a declared list, or one a click copies into a $variable, is measured at its real length', async () => {
  const declared = await mount(`$a = [${zeros(200)}]\nroot = Col(@Each($a, "i", @Each($a, "j", "x")))`)
  assert.equal(declared.block().dataset.state, 'tooLarge')
  await declared.unmount()
  const copied = await mount(`$a = [${zeros(200)}]\n$b = []\nroot = Col([Button("Fill", @Set($b, $a)), Col(@Each($b, "i", @Each($b, "j", "x")))])`)
  assert.equal(copied.block().dataset.state, 'complete')
  await click(button(copied.host, 'Fill'))
  assert.equal(copied.block().dataset.state, 'tooLarge')
  assert.ok(copied.host.textContent.length < 2000)
  await copied.unmount()
})

test('text looped over a loop variable stops at the budget', { timeout: 10_000 }, async () => {
  // Neither the source nor a function fixes the inner list, and the body never calls plugin code: only the
  // runtime's own @Each can count it.
  const view = await mount(`$a = [${zeros(200)}]\nxs = @Each(@Range(0, 150), "k", $a)\nroot = Col(@Each(xs, "r", @Each(r, "c", "x")))`)
  assert.equal(view.block().dataset.state, 'tooLarge')
  assert.ok(view.host.textContent.length < 2000)
  await view.unmount()
})

test('an @Each no block claims still stops within one synchronous run', () => {
  const each = count => ({
    k: 'Comp',
    name: 'Each',
    args: [
      { k: 'Arr', els: Array(count).fill({ k: 'Num', v: 0 }) },
      { k: 'Str', v: 'i' },
      { k: 'Str', v: 'x' },
    ],
  })
  const context = { getState: () => undefined, resolveRef: () => undefined }
  assert.equal(evaluate(each(100), context).length, 100)
  assert.deepEqual(evaluate(each(30_000), context), [])
})

// A pass that returns a list multiplies its width by the loop; the evaluator charges what each pass produces.
const strings = count => Array(count).fill('"x"').join(', ')

test('a loop whose passes return wider lists is charged in proportion to their width', async () => {
  const steps = async width => {
    const budget = new ExpansionBudget()
    let total = 0
    const step = budget.step.bind(budget)
    budget.step = (count = 1) => {
      total += count
      return step(count)
    }
    const root = createRoot(document.createElement('div'))
    const response = `root = Col(@Each(@Range(0, 150), "i", [${strings(width)}]))`
    await act(async () => {
      root.render(React.createElement(Renderer, { library: budgeted(library, budget), response, isStreaming: false }))
    })
    await act(async () => root.unmount())
    return total
  }
  const [one, twenty, forty] = [await steps(1), await steps(20), await steps(40)]
  assert.ok(twenty - one >= 19 * 150 * 5 && forty - twenty >= 20 * 150 * 5, `steps ${one}, ${twenty}, ${forty}`)
  const view = await mount(`root = Col(@Each(@Range(0, 150), "i", [${strings(150)}]))`)
  assert.equal(view.block().dataset.state, 'tooLarge')
  assert.ok(view.host.textContent.length < 2000)
  await view.unmount()
})

test('a list a pass returns by reference, raw or inside a component, is charged by its width', async () => {
  const rows = Array(150).fill('["a", "b", "c"]').join(', ')
  for (const code of [
    `$a = [${strings(150)}]\nroot = Col(@Each(@Range(0, 150), "i", $a))`,
    `$a = [${strings(150)}]\nroot = Col(@Each(@Range(0, 150), "i", Col($a)))`,
    `$rows = [${rows}]\nroot = Col(@Each(@Range(0, 150), "i", Table(["A", "B", "C"], $rows)))`,
  ]) {
    const view = await mount(code)
    assert.equal(view.block().dataset.state, 'tooLarge', code.slice(-60))
    await view.unmount()
  }
})

test('lists a loop builds but never draws are still charged', async () => {
  const view = await mount(`root = Col(@Each(@Range(0, 1000), "i", Text(@Count([${strings(150)}]))))`)
  assert.equal(view.block().dataset.state, 'tooLarge')
  await view.unmount()
})

test('an @Set that runs past the budget in a click shows the source without an unhandled rejection', async () => {
  const rejections = []
  const record = reason => rejections.push(reason)
  process.on('unhandledRejection', record)
  try {
    const view = await mount(
      `$a = [${zeros(200)}]\n$b = []\nroot = Col([Button("Fill", Action([@Set($b, @Each(true ? $a : [], "i", @Each(true ? $a : [], "j", 1)))])), Text("rows " + @Count($b))])`,
    )
    assert.equal(view.block().dataset.state, 'complete')
    await click(button(view.host, 'Fill'))
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    assert.equal(view.block().dataset.state, 'tooLarge')
    await view.unmount()
  } finally {
    process.off('unhandledRejection', record)
  }
  assert.deepEqual(rejections, [])
})

// Loops and data the earlier counters missed (Gemini audit of v0.1.1, items 1.1 to 1.3).
const tableRows = Array(150).fill('["a", "b", "c"]').join(', ')
const repeat = (count, item) => Array(count).fill(item).join(', ')

test('a loop inside a ternary, &&, an index or a function argument is charged by the data its passes draw', async () => {
  for (const loop of [
    'true ? @Each(@Range(0, 150), "i", Table(["A", "B", "C"], $rows)) : []',
    'true && @Each(@Range(0, 150), "i", Table(["A", "B", "C"], $rows))',
    '[@Each(@Range(0, 150), "i", Table(["A", "B", "C"], $rows))][0]',
    '@Reverse(@Each(@Range(0, 150), "i", Table(["A", "B", "C"], $rows)))',
  ]) {
    const view = await mount(`$rows = [${tableRows}]\nroot = Col(${loop})`)
    assert.equal(view.block().dataset.state, 'tooLarge', loop)
    assert.equal(view.host.querySelectorAll('tr').length, 0, loop)
    await view.unmount()
  }
})

test('data rows with a k field are counted like any other data', async () => {
  const points = count => repeat(count, '{k: "Q1", a: 10, b: 20, c: 30, d: 40}')
  const one = await mount(`$pts = [${points(150)}]\nroot = Col([Chart("bar", $pts, "k", ["a", "b", "c", "d"])])`)
  assert.equal(one.block().dataset.state, 'complete')
  await one.unmount()
  const looped = await mount(`$pts = [${points(150)}]\nroot = Col(@Each(@Range(0, 150), "i", Chart("bar", $pts, "k", ["a", "b", "c", "d"])))`)
  assert.equal(looped.block().dataset.state, 'tooLarge')
  await looped.unmount()
  const parser = createParser(library.toJSONSchema(), library.root)
  const parsed = parser.parse(`$d = {k: "any", items: [${zeros(200)}]}\nroot = Col(@Each($d.items, "i", @Each($d.items, "j", "x")))`)
  assert.equal(expansionEstimate(parsed.root, parsed.stateDeclarations), 200 * 201)
})

test('statements a program repeats by reference are charged by what they draw, and a parse stops at its node limit', async () => {
  const ten = item => repeat(10, item)
  const dag = levels => {
    const names = 'abcdefg'.slice(0, levels)
    return [`a = [${ten('"x"')}]`, ...[...names.slice(1)].map((name, i) => `${name} = [${ten(names[i])}]`)]
  }
  const raw = await mount(`${dag(5).join('\n')}\nroot = Col(e)`)
  assert.equal(raw.block().dataset.state, 'tooLarge')
  assert.ok(raw.host.textContent.length < 2000)
  await raw.unmount()
  const tables = await mount(`$rows = [${tableRows}]\nt = Table(["A", "B", "C"], $rows)\nr1 = [${ten('t')}]\nr2 = [${repeat(15, 'r1')}]\nroot = Col(r2)`)
  assert.equal(tables.block().dataset.state, 'tooLarge')
  await tables.unmount()
  // A million nodes after inlining, though only their count is drawn.
  const counted = await mount(`${dag(6).join('\n')}\nroot = Col([Text("" + @Count(f))])`)
  assert.equal(counted.block().dataset.state, 'tooLarge')
  await counted.unmount()
  const parser = createParser(library.toJSONSchema(), library.root)
  assert.throws(() => parser.parse(`${dag(7).join('\n')}\nroot = Col(g)`), /expand past/)
})

test('text a program doubles is charged by its length', async () => {
  const doubled = Array.from({ length: 12 }, (_, i) => `s${i + 1} = s${i} + s${i}`).join('\n')
  const joined = await mount(`s0 = "${'x'.repeat(1000)}"\n${doubled}\nroot = Col([Text(s12)])`)
  assert.equal(joined.block().dataset.state, 'tooLarge')
  assert.ok(joined.host.textContent.length < 5000)
  await joined.unmount()
  const replaced = Array.from({ length: 8 }, (_, i) => `s${i + 1} = @Replace(s${i}, "x", "xx")`).join('\n')
  const grown = await mount(`s0 = "${'x'.repeat(40_000)}"\n${replaced}\nroot = Col([Text(s8)])`)
  assert.equal(grown.block().dataset.state, 'tooLarge')
  assert.ok(grown.host.textContent.length < 50_000)
  await grown.unmount()
})

test('a block over budget while it streams gets a fresh attempt when its fence closes', async () => {
  const view = await mount('root = Col(@Each(@Range(0, 200 + 0), "i", @Each(@Range(0, 200 + 0), "j", Text("x"))))', { streaming: true, closed: false })
  assert.equal(view.block().dataset.state, 'tooLarge')
  await view.update({ code: 'root = Col(@Each(@Range(0, 2 + 0), "i", Text("small")))', streaming: true, closed: true })
  assert.equal(view.block().dataset.state, 'complete')
  assert.equal(texts(view), 2)
  await view.unmount()
})

test('a reset budget starts its fresh attempt from zero, before the count that tripped it is cleared', () => {
  const budget = new ExpansionBudget()
  assert.equal(budget.step(STEP_LIMIT + 1), false)
  // The re-render a reset notifies runs in the same task as the steps that tripped the limit.
  budget.reset()
  assert.equal(budget.exceeded(), false)
  assert.equal(budget.step(1), true)
  assert.equal(budget.exceeded(), false)
})

test('an Image whose address fails shows a placeholder and never searches with its alt text', async () => {
  fetches = []
  const view = await mount('root = Col([Image("https://example.invalid/private.png", "INTERNAL_TEST_caption")])')
  await act(async () => {
    view.host.querySelector('img').dispatchEvent(new dom.window.Event('error'))
  })
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 700))
  })
  assert.deepEqual(fetches, [])
  await view.unmount()
  const search = await mount('root = Col([SearchImage("Golden Gate Bridge")])')
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 700))
  })
  assert.ok(fetches.length > 0 && fetches.every(url => /^https:\/\/(\w+\.wikipedia\.org|commons\.wikimedia\.org)\//.test(url)))
  await search.unmount()
})

test('tables keep small numbers visible', () => {
  assert.deepEqual([0.001, 0.0004, 1.234567, 12000, -0.000012345].map(numberText), ['0.001', '0.0004', '1.2346', '12,000', '-1.23e-5'])
})

test('bare Chinese chart keys survive both saved replies and a closing streamed fence', async () => {
  const code = 'root = Col([Chart("bar", [{类别:"动态", 优化前:475.57, 优化后:67.18}], "类别", ["优化前","优化后"])])'
  for (const streaming of [false, true]) {
    const view = await mount(streaming ? code.split('后:')[0] : code, { streaming, closed: !streaming })
    try {
      if (streaming) await view.update({ code, streaming: false, closed: true })
      assert.equal(view.host.querySelector('.iui-chart-category')?.textContent, '动态')
      assert.equal(view.host.querySelectorAll('.iui-chart-plot path[fill]').length, 2)
      assert.deepEqual(
        [...view.host.querySelectorAll('tbody td')].map(el => el.textContent),
        ['475.57', '67.18'],
      )
    } finally {
      await view.unmount()
    }
  }
})

test('Chinese data keys also work for line and pie charts', async () => {
  const view = await mount(
    'root = Col([Chart("line", [{组:"甲", 秒:22.741},{组:"乙", 秒:185.244}], "组", ["秒"]), Chart("pie", [{组:"甲", 秒:22.741},{组:"乙", 秒:185.244}], "组", ["秒"])])',
  )
  try {
    assert.equal(view.host.querySelectorAll('.iui-chart-plot circle').length, 2)
    assert.equal(view.host.querySelectorAll('.iui-pie path').length, 2)
  } finally {
    await view.unmount()
  }
})

test('missing chart values show a status, not an empty plot; zero and partial data are valid', async () => {
  const view = await mount('root = Col([Chart("bar", [{k:"A",v:5}], "k", ["missing"]), Chart("bar", []), Chart("bar", [{k:"A",v:0}], "k", ["v","missing"])])')
  try {
    const charts = view.host.querySelectorAll('.iui-chart')
    for (const el of [charts[0], charts[1]]) {
      assert.equal(el.querySelector('[role="status"]')?.textContent, 'chartNoData')
      assert.equal(el.querySelector('svg'), null)
    }
    assert.ok(charts[2].querySelector('svg'))
    assert.equal(charts[2].querySelector('[role="status"]'), null)
  } finally {
    await view.unmount()
  }
})

test('a stacked chart draws negative values below zero instead of flattening them', async () => {
  const view = await mount('root = Col([Chart("bar", [{k: "Q1", gain: 100, loss: -40}], "k", ["gain", "loss"], "number", null, true)])')
  // The outer segment is a path with rounded corners; its height is the span of the y coordinates it visits.
  const extent = shape => {
    if (shape.tagName === 'rect') return Number(shape.getAttribute('height'))
    const ys = [...shape.getAttribute('d').matchAll(/M[-\d.]+,([-\d.]+)|V([-\d.]+)|A(?:[-\d.]+[ ,]){6}([-\d.]+)/g)].map(match =>
      Number(match[1] ?? match[2] ?? match[3]),
    )
    return Math.max(...ys) - Math.min(...ys)
  }
  const heights = [...view.host.querySelectorAll('rect[fill], path[fill]')]
    .filter(shape => shape.getAttribute('fill').startsWith('var(--iui-chart'))
    .map(extent)
  assert.equal(heights.length, 2)
  assert.ok(
    heights.every(height => height > 0),
    `segment heights ${heights}`,
  )
  assert.ok(Math.abs(heights[0] / heights[1] - 2.5) < 0.05, `gain/loss ratio ${heights}`)
  await view.unmount()
})

test('a stacked area keeps a zero layer at zero thickness, while a single line stays smooth', async () => {
  const view = await mount(
    'root = Col([Chart("area", [{x:"A", a:0, b:0}, {x:"B", a:10, b:0}, {x:"C", a:20, b:20}], "x", ["a","b"], "number", null, true), Chart("line", [{x:"A", v:1}, {x:"B", v:3}, {x:"C", v:2}], "x", ["v"])])',
  )
  const [stacked, single] = view.host.querySelectorAll('.iui-chart-plot svg')
  const fills = [...stacked.querySelectorAll('path[fill^="url("]')].map(path => path.getAttribute('d'))
  assert.equal(fills.length, 2)
  assert.ok(
    fills.every(d => !d.includes('C')),
    'stacked layers use straight edges',
  )
  // Layer b is 0 at A and B: its upper edge and its lower edge (layer a's top) visit the same points there.
  const points = d => [...d.matchAll(/[ML]([-\d.]+),([-\d.]+)/g)].map(match => [Number(match[1]), Number(match[2])])
  const b = points(fills[1])
  const [upper, lower] = [b.slice(0, 3), b.slice(3).reverse()]
  assert.deepEqual(upper.slice(0, 2), lower.slice(0, 2))
  assert.ok(single.querySelector('path[fill="none"]').getAttribute('d').includes('C'), 'a single line is still a curve')
  await view.unmount()
})

test('scatter x ticks show small decimals instead of zeros', async () => {
  const view = await mount('root = Col([Chart("scatter", [{name:"A", x:0.0001, y:1}, {name:"B", x:0.0002, y:2}], "x", ["y"], "number")])')
  const ticks = [...view.host.querySelectorAll('.iui-chart-tick')].map(tick => tick.textContent)
  const xTicks = ticks.slice(-Math.floor(ticks.length / 2))
  assert.ok(
    xTicks.some(text => /^0\.000\d/.test(text)),
    `x ticks ${xTicks}`,
  )
  assert.ok(xTicks.filter(text => text === '0').length <= 1, `x ticks ${xTicks}`)
  await view.unmount()
})

test('charts survive coincident ticks, tiny values and a scatter without a number series', async () => {
  const view = await mount(
    'root = Col([Chart("scatter", [{x:100, y:1}, {x:100.00000000000002, y:2}], "x", ["y"]), Chart("line", [{p:"a", v:0}, {p:"b", v:1e-25}], "p", ["v"]), Chart("scatter", [{x:10, y:"20"}], "x"), Chart("scatter", [{x:10, y:"20"}], "x", ["y"])])',
  )
  assert.equal(view.block().dataset.state, 'complete')
  assert.equal(view.host.querySelectorAll('.iui-chart')[2].querySelector('[role="status"]').textContent, 'chartNoData')
  assert.equal(view.host.querySelectorAll('.iui-chart')[3].querySelectorAll('circle').length, 1)
  assert.equal(view.host.querySelectorAll('.iui-chart-plot svg').length, 3)
  assert.ok(!view.host.innerHTML.includes('NaN'), 'no NaN coordinates')
  assert.ok(!view.host.innerHTML.includes('Infinity'), 'no infinite coordinates')
  await view.unmount()
})

test('a stacked bar rounds the outer segment of its upward and of its downward stack', async () => {
  const view = await mount('root = Col([Chart("bar", [{q: "Q1", gain: 100, loss: -40, flat: 0}], "q", ["gain", "loss", "flat"], "number", null, true)])')
  const rounded = [...view.host.querySelectorAll('path[fill^="var(--iui-chart"]')].map(path => path.getAttribute('fill'))
  assert.deepEqual(rounded, ['var(--iui-chart-1)', 'var(--iui-chart-2)'])
  await view.unmount()
})

test('a popover with a component trigger nests no button and stays open while its own content scrolls', async () => {
  const view = await mount('root = Col([Popover(Button("Open"), [Text("detail")]), Popover([Badge("info")], [Text("more")])])')
  assert.equal(view.host.querySelector('button button'), null)
  const trigger = view.host.querySelectorAll('.iui-popover-trigger')[1]
  assert.equal(trigger.getAttribute('role'), 'button')
  await click(trigger)
  const panel = () => document.querySelector('.iui-popover')
  assert.ok(panel(), 'opens')
  await act(async () => {
    panel().dispatchEvent(new dom.window.Event('scroll'))
  })
  assert.ok(panel(), 'scrolling inside the panel keeps it open')
  await act(async () => {
    document.dispatchEvent(new dom.window.Event('scroll'))
  })
  assert.equal(panel(), null, 'scrolling the page closes it')
  await view.unmount()
})

test('an open popover follows its trigger theme without replacing the panel or losing focus', async () => {
  const view = await mount('root = Col([Popover("Details", [Text("detail")])])')
  const trigger = view.host.querySelector('.iui-popover-trigger')
  await click(trigger)
  const panel = document.querySelector('.iui-popover')
  const scope = panel.closest('.iui-portal')
  assert.equal(scope.getAttribute('data-theme'), 'light')
  assert.equal(document.activeElement, panel)
  const root = view.host.querySelector('.iui-root')
  for (const [scheme, target] of [
    ['dark', document.body],
    ['light', root],
    ['dark', root],
  ]) {
    await act(async () => {
      // This harness omits CSS, so set the same used color-scheme a theme stylesheet supplies.
      trigger.style.colorScheme = scheme
      if (target === document.body) root.removeAttribute('data-theme')
      target.setAttribute('data-theme', scheme)
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    assert.equal(scope.getAttribute('data-theme'), scheme)
    assert.equal(document.querySelector('.iui-popover'), panel)
    assert.equal(document.activeElement, panel)
    assert.equal(trigger.getAttribute('aria-expanded'), 'true')
  }
  await view.unmount()
  document.body.removeAttribute('data-theme')
})

test('a Button trigger opens its popover instead of proposing its label, and Escape closes only the popover', async () => {
  const view = await mount('root = Col([Popover(Button("Details"), [Text("detail")])])')
  const control = button(view.host, 'Details')
  // The Button is the one focus stop: no role="button" wrapper around it.
  assert.equal(view.host.querySelector('[role="button"].iui-popover-trigger'), null)
  assert.equal(control.getAttribute('aria-expanded'), 'false')
  await click(control)
  const panel = () => document.querySelector('.iui-popover')
  assert.ok(panel(), 'opens')
  assert.deepEqual(view.calls.setDraft, [], 'the label is not proposed to the composer')
  assert.equal(control.getAttribute('aria-expanded'), 'true')
  let outside = 0
  const listener = () => {
    outside += 1
  }
  document.addEventListener('keydown', listener)
  await act(async () => {
    control.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })
  document.removeEventListener('keydown', listener)
  assert.equal(panel(), null, 'Escape closes it')
  assert.equal(outside, 0, 'the Escape does not reach other listeners')
  await click(control)
  assert.ok(panel(), 'reopens')
  await click(control)
  assert.equal(panel(), null, 'a second click closes it')
  assert.deepEqual(view.calls.setDraft, [])
  await view.unmount()
})

test('a Pressable trigger opens its popover from the keyboard without running its own action', async () => {
  const view = await mount('root = Col([Popover(Pressable([Text("Details")], @ToAssistant("UNEXPECTED")), [Text("detail")])])')
  const control = view.host.querySelector('.iui-pressable')
  const panel = () => document.querySelector('.iui-popover')
  // The Pressable is the one focus stop, and it carries the popover state.
  assert.equal(view.host.querySelector('[role="button"].iui-popover-trigger'), null)
  assert.equal(control.getAttribute('aria-expanded'), 'false')
  const press = async key => {
    await act(async () => {
      control.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    })
  }
  await press('Enter')
  assert.ok(panel(), 'Enter opens it')
  assert.equal(control.getAttribute('aria-expanded'), 'true')
  await press(' ')
  assert.equal(panel(), null, 'Space closes it')
  await click(control)
  assert.ok(panel(), 'a click opens it')
  assert.deepEqual(view.calls.setDraft, [], 'the action is not proposed to the composer')
  assert.deepEqual(view.calls.insertText, [])
  await view.unmount()
})

test('an HtmlView posts the current theme when its frame loads, so a switch made before then reaches the page', async () => {
  const view = await mount('root = Col([HtmlView("<p>x</p>")])')
  const frame = view.host.querySelector('iframe')
  const posted = []
  frame.contentWindow.postMessage = message => posted.push(message)
  await act(async () => {
    frame.dispatchEvent(new dom.window.Event('load'))
  })
  assert.equal(posted.length, 1)
  assert.equal(posted[0].type, 'dsh:openui-html-view:v1')
  assert.equal(typeof posted[0].palette?.fg, 'string')
  await view.unmount()
})

test('an HtmlView stops growing with viewport-sized content, keeps its page across a theme switch, and resets on new HTML', async () => {
  const view = await mount('root = Col([HtmlView("<div style=\'min-height:100vh\'>x</div>")])')
  const frame = () => view.host.querySelector('iframe')
  const box = () => view.host.querySelector('.iui-html-view')
  const token = JSON.parse(/token=("[0-9a-f]{32}")/.exec(frame().getAttribute('srcdoc'))[1])
  const report = async height => {
    await act(async () => {
      dom.window.dispatchEvent(
        new dom.window.MessageEvent('message', { data: { type: 'dsh:openui-html-view:v1', token, height }, source: frame().contentWindow }),
      )
    })
  }
  for (const height of [376, 392, 408, 424, 440]) await report(height)
  assert.equal(box().style.height, '408px')
  const before = frame().getAttribute('srcdoc')
  const themedFrame = frame()
  const posted = []
  themedFrame.contentWindow.postMessage = message => posted.push(message)
  await act(async () => {
    box().style.colorScheme = 'dark'
    view.host.setAttribute('data-theme', 'dark')
    await new Promise(resolve => setTimeout(resolve, 0))
  })
  assert.equal(frame().getAttribute('srcdoc'), before, 'the page is not rebuilt for a theme switch')
  assert.equal(frame(), themedFrame, 'the sandbox keeps its running document')
  assert.equal(posted.at(-1)?.scheme, 'dark', 'the running sandbox receives the new theme')
  assert.equal(typeof posted.at(-1)?.palette?.bg, 'string')
  await act(async () => {
    dom.window.dispatchEvent(
      new dom.window.MessageEvent('message', { data: { type: 'dsh:openui-html-view:v1', token, state: 'failed' }, source: frame().contentWindow }),
    )
  })
  assert.equal(frame(), null)
  await view.update({ code: 'root = Col([HtmlView("<p>new</p>")])', streaming: false, closed: true })
  assert.ok(frame(), 'new HTML clears the stopped state')
  assert.equal(box().style.height, '360px')
  await view.unmount()
})
test('an HtmlView frame allows the data: images its inner policy promises', async () => {
  const view = await mount('root = Col([HtmlView("<img src=\'data:image/gif;base64,R0lGODlhAQABAAAAACw=\'>", 80)])')
  const outer = view.host.querySelector('iframe').getAttribute('srcdoc')
  const policy = /Content-Security-Policy" content="([^"]+)"/.exec(outer)[1]
  assert.match(policy, /img-src data: blob:/)
  assert.match(policy, /default-src 'none'/)
  assert.match(policy, /frame-src 'none'/)
  await view.unmount()
})

// Second audit of v0.1.4: chart numbers, stacked areas across zero, data that looks like a component, deep nesting,
// and text a function builds before it is charged.
test('chart ticks and tooltips tell close large values apart, and tiny values from 0', async () => {
  const view = await mount(
    'root = Col([Chart("scatter", [{name:"A", x:1000000, y:1}, {name:"B", x:1000001, y:2}], "x", ["y"], "number"), Chart("scatter", [{x:1000, y:1}, {x:1001, y:2}, {x:1002, y:3}], "x", ["y"]), Chart("scatter", [{x:2020, y:1}, {x:2022, y:2}, {x:2025, y:3}], "x", ["y"]), Chart("line", [{p:"a", v:0}, {p:"b", v:1e-25}], "p", ["v"])])',
  )
  const plots = [...view.host.querySelectorAll('.iui-chart-plot')]
  const xTicks = plot => [...plot.querySelectorAll('.iui-chart-tick[text-anchor="middle"]')].map(tick => tick.textContent)
  const yTicks = plot => [...plot.querySelectorAll('.iui-chart-tick[text-anchor="end"]')].map(tick => tick.textContent)
  for (const plot of plots.slice(0, 3)) {
    const ticks = xTicks(plot)
    assert.ok(ticks.length > 2 && new Set(ticks).size === ticks.length, `x ticks ${ticks}`)
  }
  const tiny = yTicks(plots[3])
  assert.ok(new Set(tiny).size === tiny.length && tiny.filter(text => text === '0').length === 1, `y ticks ${tiny}`)
  const tips = []
  for (const point of plots[0].querySelectorAll('circle')) {
    await act(async () => {
      point.dispatchEvent(new dom.window.MouseEvent('pointerover', { bubbles: true }))
    })
    tips.push(plots[0].querySelector('.iui-chart-tooltip')?.textContent)
  }
  assert.deepEqual(tips, ['Ax 1,000,000y 1', 'Bx 1,000,001y 2'])
  await view.unmount()
})

test('a stacked area series that turns negative splits at zero instead of crossing the layer below', async () => {
  const view = await mount('root = Col([Chart("area", [{x:"A", a:10, b:10}, {x:"B", a:10, b:-10}], "x", ["a","b"], "number", null, true)])')
  const [a, b] = [...view.host.querySelectorAll('path[fill^="url("]')].map(path => path.getAttribute('d'))
  const ys = d => [...d.matchAll(/[ML][-\d.]+,([-\d.]+)/g)].map(match => Number(match[1]))
  // Series a is the band between y(0) and y(10); every part of b lies above y(10) or below y(0), never across a.
  const [top, zero] = [Math.min(...ys(a)), Math.max(...ys(a))]
  const parts = b.split('Z').filter(Boolean)
  assert.equal(parts.length, 2, b)
  for (const part of parts) assert.ok(ys(part).every(y => y <= top) || ys(part).every(y => y >= zero), `b part ${part} crosses a (${top}-${zero})`)
  await view.unmount()
})

test('a data field named type with the value "element" is counted like any other data', async () => {
  const program = type => {
    const rows = repeat(100, `{type: "${type}", x: "A", a: 1, b: 2, c: 3, d: 4}`)
    return `$pts = [${rows}]\nroot = Col(@Each(@Range(0, 80), "i", Chart("bar", $pts, "x", ["a", "b", "c", "d"])))`
  }
  for (const type of ['row', 'element']) {
    const view = await mount(program(type))
    assert.equal(view.block().dataset.state, 'tooLarge', type)
    assert.equal(view.host.querySelectorAll('.iui-chart path').length, 0, type)
    await view.unmount()
  }
  // A label nothing draws changes nothing in what the block is charged.
  const steps = async type => {
    const budget = new ExpansionBudget()
    let total = 0
    const step = budget.step.bind(budget)
    budget.step = (count = 1) => {
      total += count
      return step(count)
    }
    const root = createRoot(document.createElement('div'))
    const rows = repeat(10, `{type: "${type}", x: "A", a: 1, b: 2}`)
    const response = `$pts = [${rows}]\nroot = Col([Chart("bar", $pts, "x", ["a", "b"]), Col(@Each(@Range(0, 3), "i", Chart("bar", $pts, "x", ["a", "b"])))])`
    await act(async () => {
      root.render(React.createElement(Renderer, { library: budgeted(library, budget), response, isStreaming: false }))
    })
    await act(async () => root.unmount())
    return total
  }
  assert.equal(await steps('element'), await steps('row'))
})

test('a deeply nested program shows its source instead of overflowing the stack out of the block', async () => {
  const errors = []
  const record = event => {
    errors.push(event.error)
    event.preventDefault()
  }
  dom.window.addEventListener('error', record)
  try {
    for (const code of [
      `root = Col([Text("" + @Count(${'['.repeat(4000)}1${']'.repeat(4000)}))])`,
      `root = ${'Col(['.repeat(1000)}Text("x")${'])'.repeat(1000)}`,
    ]) {
      const view = await mount(code)
      assert.ok(view.host.querySelector('[data-source]'), code.slice(0, 40))
      assert.equal(view.block().dataset.state, 'tooLarge', code.slice(0, 40))
      await view.unmount()
    }
    // Chains nested without brackets may fit the stack or not; either way the block draws what it can (an
    // evaluation that overflows marks it partial) or shows its source.
    for (const code of [`root = Col([Text("" + ${Array(3000).fill('1').join(' + ')})])`, `root = Col([Text("" + ${'!'.repeat(3000)}true)])`]) {
      const view = await mount(code)
      const state = view.block().dataset.state
      assert.ok(state === 'complete' || state === 'partial' || view.host.querySelector('[data-source]'), `${code.slice(0, 40)}: ${state}`)
      await view.unmount()
    }
    // A deep fragment while the fence streams does not stop the finished program from rendering.
    const view = await mount(`root = Col([Text("" + @Count(${'['.repeat(4000)}`, { streaming: true, closed: false })
    assert.equal(view.block().dataset.state, 'tooLarge')
    await view.update({ code: 'root = Col([Text("fine")])', streaming: true, closed: true })
    assert.equal(view.block().dataset.state, 'complete')
    await view.unmount()
  } finally {
    dom.window.removeEventListener('error', record)
  }
  assert.deepEqual(errors, [])
})

test('text a function would build past what a block can show is refused, and charged, before it is built', async () => {
  const doubled = `s0 = "${'x'.repeat(10_000)}"\ns1 = @Replace(s0, "x", "${'x'.repeat(64)}")`
  for (const code of [`${doubled}\nroot = Col([Text(@Replace(s1, "x", s1))])`, `${doubled}\nroot = Col([Text(@Join(@Range(0, 1000), s1))])`]) {
    const view = await mount(code)
    assert.equal(view.block().dataset.state, 'tooLarge', code.slice(-40))
    await view.unmount()
  }
  // Ordinary uses stay well inside the budget.
  const small = await mount(`${doubled}\nroot = Col([Text("" + @Count(@Split(@Replace(s0, "x", "x,"))))])`)
  assert.equal(small.block().dataset.state, 'complete')
  assert.match(small.host.textContent, /10000/)
  await small.unmount()
})

test('functions that write their items out as JSON are charged for everything inside the items', async () => {
  for (const call of ['@Count(@Unique($d))', '@Join($d, "")']) {
    const view = await mount(`$d = [[${zeros(2000)}]]\nroot = Col(@Each(@Range(0, 100), "i", Text("" + ${call})))`)
    assert.equal(view.block().dataset.state, 'tooLarge', call)
    await view.unmount()
  }
  const few = await mount(`$d = [[${zeros(20)}], [${zeros(20)}]]\nroot = Col([Text("" + @Count(@Unique($d)))])`)
  assert.equal(few.block().dataset.state, 'complete')
  assert.equal(few.host.textContent, '1')
  await few.unmount()
})

test('a date out of range is a bad argument, not a block over budget', async () => {
  const view = await mount('root = Col([Text("day " + @AddDays("2026-01-01", 1000000000000))])')
  assert.notEqual(view.block().dataset.state, 'tooLarge')
  assert.match(view.host.textContent, /day/)
  await view.unmount()
})

test('marker text is displayed literally and does not replace the renderer program or its state', async () => {
  const literal = 'literal\n]]>openui:content\nroot = Col([Text("injected")])\n]]>openui:scripts\n[]\n]]>openui:context\n{"x":1}'
  const code = `$n = 1\nroot = Col([Text(${JSON.stringify(literal)}), Text("N=" + $n), Button("Increment", @Set($n, $n + 1))])`
  const view = await mount(code, { streaming: true, closed: false })
  assert.equal(view.host.querySelector('.iui-text').textContent, literal)
  await view.update({ code, streaming: true, closed: true })
  await click(button(view.host, 'Increment'))
  assert.match(view.host.textContent, /N=2/)
  assert.equal(view.block().dataset.state, 'complete')
  await view.update({ code, streaming: false, closed: true })
  assert.match(view.host.textContent, /N=2/)
  await view.unmount()
})

test('single quoted marker text remains literal through partial chunks and the closing fence', async () => {
  const prefix = "root = Col([Text('literal\n"
  const marker = ']]>openui:content'
  const view = await mount(prefix, { streaming: true, closed: false })
  for (let n = 1; n <= marker.length; n++) {
    await view.update({ code: prefix + marker.slice(0, n), streaming: true, closed: false })
    assert.equal(view.host.querySelector('.iui-text').textContent, 'literal\n' + marker.slice(0, n))
  }
  await view.update({ code: `${prefix}${marker}\ntext')])`, streaming: false, closed: true })
  assert.equal(view.host.querySelector('.iui-text').textContent, `literal\n${marker}\ntext`)
  assert.equal(view.block().dataset.state, 'complete')
  await view.unmount()
})
