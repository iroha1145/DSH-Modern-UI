/** Browser acceptance of an already installed, independent official consumer. */
import assert from 'node:assert/strict'
import { spawn, execFile } from 'node:child_process'
import { copyFile, mkdir, readFile, writeFile, access } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import { crc32, deflateSync } from 'node:zlib'
import { providerId, firstAnswer, laterAnswer } from './fixtures/scenario.mjs'
import { hasQuestionDeadline, hasV030Contracts } from './host-lines.mjs'
import { checkSessionPanel } from './session-panel.mjs'
import { packFixture } from './pack-fixture.mjs'

const execute = promisify(execFile)
const here = path.dirname(fileURLToPath(import.meta.url))
const tooling = createRequire(
  process.env.COMPAT_TEST_DRIVER ? path.join(path.resolve(process.env.COMPAT_TEST_DRIVER), 'package.json') : path.resolve(here, '../../package.json'),
)
export const browserFixtureName = 'modern-compat-browser-fixture'

/** Verify actual content, the session binding and dismissal, not just four registered names. */
export async function checkConversationExtensions(page) {
  const { sessionId } = JSON.parse(await page.locator('[data-compat-session-report]').textContent())
  await page.locator('[data-compat-home="false"]').waitFor({ state: 'attached' })
  const prompt = page.locator('[data-compat-prompt]')
  await prompt.waitFor()
  assert.equal(await prompt.getAttribute('data-compat-prompt'), sessionId)
  await page.getByRole('textbox', { name: 'Compatibility prompt' }).waitFor()
  const fence = page.locator('[data-compat-code="text"][data-streaming="false"]').first()
  assert.equal(await fence.getAttribute('data-meta'), 'test=probe')
  assert.equal(await fence.textContent(), 'first line  \nsecond line')
  const row = page.locator(`[data-row-key="session:${sessionId}"]`)
  await row.hover()
  await row.getByRole('button', { name: /^会话.+的操作$|^Session actions for / }).click()
  // Exercise the real menu and keyed notice without writing to the developer's clipboard.
  await page.evaluate(() => {
    const clipboard = navigator.clipboard
    const original = Object.getOwnPropertyDescriptor(clipboard, 'writeText')
    Object.defineProperty(clipboard, 'writeText', { configurable: true, value: async () => {} })
    window.restoreCompatClipboard = () => {
      if (original) Object.defineProperty(clipboard, 'writeText', original)
      else Reflect.deleteProperty(clipboard, 'writeText')
      Reflect.deleteProperty(window, 'restoreCompatClipboard')
    }
  })
  try {
    await page.getByRole('menuitem', { name: /^(复制|Copy) Session ID$/ }).click()
    const toast = page.getByText(/^Compatibility notice: sessionIdCopied #\d+/)
    await toast.waitFor()
    await page.getByRole('button', { name: 'Dismiss compatibility notice' }).click()
    await toast.waitFor({ state: 'detached' })
  } finally {
    await page.evaluate(() => window.restoreCompatClipboard())
  }
}

/** Exercise the public seats with an independent plugin, without requiring a particular rewind provider. */
export async function checkUserAndPanelExtensions(page) {
  const { sessionId } = JSON.parse(await page.locator('[data-compat-session-report]').textContent())
  const action = page.locator('[data-compat-user-action]').first()
  assert.equal(await action.getAttribute('data-compat-user-action'), sessionId)
  await page.locator('[data-compat-user-before]').first().waitFor({ state: 'attached' })
  const trailing = page.locator('nav [data-compat-panel-trailing]')
  await trailing.waitFor({ state: 'attached' })
  const nav = page.locator('nav')
  const more = nav.getByRole('button', { name: /^(更多|More)$/ })
  const unpin = nav.getByRole('button', { name: /取消固定.*自动化任务|Unpin Automation tasks/i })
  await unpin.press('Enter')
  await trailing.waitFor({ state: 'detached' })
  assert.ok(await more.evaluate(element => element === document.activeElement))
  await more.click()
  await page
    .getByRole('menuitem', { name: /^(自动化任务|Automation tasks)$/ })
    .locator('svg')
    .first()
    .waitFor()
  const pin = page.getByRole('menuitem', { name: /将.*自动化任务.*固定|^Pin Automation tasks to sidebar$/i })
  await pin.click()
  await trailing.waitFor({ state: 'attached' })
  await unpin.waitFor()
}

/** Answer text can precede turn/end; wait for the disclosure belonging to this prompt. */
export async function completedTurnProcess(page, prompt) {
  await page.waitForFunction(
    prompt => {
      const report = document.querySelector('[data-compat-session-report]')?.textContent
      return report !== undefined && JSON.parse(report).navigation.some(row => row.prompt === prompt)
    },
    prompt,
    { timeout: 30000 },
  )
  const session = JSON.parse(await page.locator('[data-compat-session-report]').textContent())
  const turn = session.navigation.find(row => row.prompt === prompt)?.turn
  assert.notEqual(turn, undefined, `Navigation contains the ${prompt} turn`)
  const process = page.locator(`[data-turn-process=${JSON.stringify(String(turn))}][data-process-outcome="completed"]`)
  await process.waitFor({ state: 'visible', timeout: 30000 })
  return process
}

const pngChunk = (name, bytes) => {
  const payload = Buffer.concat([Buffer.from(name), bytes])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(bytes.length)
  const checksum = Buffer.alloc(4)
  checksum.writeUInt32BE(crc32(payload))
  return Buffer.concat([length, payload, checksum])
}
const header = Buffer.alloc(13)
header.writeUInt32BE(16, 0)
header.writeUInt32BE(16, 4)
header[8] = 8
header[9] = 6
const pixels = Buffer.alloc(16 * (1 + 16 * 4), 0)
for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) pixels.set([40, 110, 190, 255], y * 65 + 1 + x * 4)
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  pngChunk('IHDR', header),
  pngChunk('IDAT', deflateSync(pixels)),
  pngChunk('IEND', Buffer.alloc(0)),
])

/**
 * `application`, when given, replaces both the CLI Host and the launched browser: an app that embeds the Web
 * Client (the official Desktop) and starts its own Host. `start({ environment, overlay })` launches it with the
 * fixture environment and patch overlay and resolves a CDP endpoint; `stop()` quits it. A Host restart is then an
 * application restart. `state.cliEnvironment` is merged into official `plugin` commands for CLIs that need it.
 */
/**
 * Keep a Desktop window producing frames until the returned stop is called. Desktop paints no frame while nothing on
 * screen changes, and a capture or a media-query change event waits for one; an invisible mark changes every frame.
 */
export async function keepPainting(page) {
  await page.evaluate(() => {
    const mark = document.createElement('div')
    mark.dataset.compatRepaint = ''
    mark.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;background:#808080;pointer-events:none'
    document.body.append(mark)
    const tick = () => {
      if (!mark.isConnected) return
      mark.style.opacity = mark.style.opacity === '0.01' ? '0.02' : '0.01'
      requestAnimationFrame(tick)
    }
    tick()
  })
  return () => page.evaluate(() => document.querySelector('[data-compat-repaint]')?.remove()).catch(() => {})
}

/**
 * Capture a Desktop window as it is shown. Playwright's capture resizes the Electron view for a full page and can
 * stall for good there; the protocol's own capture of the visible window does not, once frames keep coming.
 */
export async function captureWindow(page, filename) {
  const session = await page.context().newCDPSession(page)
  const stop = await keepPainting(page)
  try {
    const { data } = await session.send('Page.captureScreenshot', { format: 'png' })
    await writeFile(filename, Buffer.from(data, 'base64'))
  } finally {
    await stop()
    await session.detach().catch(() => {})
  }
}

export async function runBrowserChecks({ state, output, executablePath, checkHost, application }) {
  assert.ok(state?.cli && state?.node && state?.home && state?.profile, 'Pass an actually installed state')
  const v030 = hasV030Contracts(state.officialSource?.version)
  // The optional import plugin is bundled with the official CLI since 0.2.2-rc.3.
  // The isolated Windows rc.5 desktop also ships it. The ordinary npm path leaves it off.
  const checkImport = application
    ? process.platform === 'win32' && state.officialSource?.version === '0.2.2-rc.5'
    : v030 || ['0.2.2-rc.3', '0.2.2-rc.4', '0.2.2-rc.5'].includes(state.officialSource?.version)
  const hostShipsDatedModelLabel = (() => {
    try {
      createRequire(state.cli).resolve('@deepseek-ai/dsh-client-ui-deepseek-model-label-1017/package.json')
      return true
    } catch {
      return false
    }
  })()
  assert.ok(!(application && checkHost), 'Host callbacks need the CLI Host origin')
  output = path.resolve(output)
  await mkdir(output, { recursive: true })
  executablePath ??=
    process.env.MODERN_UI_BROWSER ?? (process.platform === 'win32' ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' : undefined)
  const report = {
    host: state.officialSource?.version,
    platform: `${process.platform}-${process.arch}`,
    node: state.node,
    cli: state.cli,
    profile: state.profile,
    plugin: state.plugin?.path,
    checks: [],
    errors: [],
    console: [],
    failedRequests: [],
    requests: [],
    promptResponses: [],
    screenshots: [],
  }
  if (
    !application &&
    (!executablePath ||
      !(await access(executablePath).then(
        () => true,
        () => false,
      )))
  ) {
    report.passed = false
    report.checks.push({ name: 'real-browser', state: 'unverified', reason: 'No browser executable is available' })
    await writeFile(path.join(output, 'result.json'), JSON.stringify(report, null, 2))
    return report
  }
  const workspace = path.join(output, 'workspace')
  const fixtures = path.join(output, 'fixture', 'package')
  const events = path.join(output, 'model-events.jsonl')
  const bin = path.join(output, 'bin')
  await Promise.all([mkdir(workspace, { recursive: true }), mkdir(fixtures, { recursive: true }), mkdir(bin, { recursive: true })])
  await execute('git', ['-c', 'init.defaultBranch=fixture', 'init', '--quiet', output], { windowsHide: true })
  await writeFile(events, '')
  await writeFile(path.join(workspace, 'compat-note.txt'), 'First compatibility line\nSecond compatibility line\n')
  await writeFile(
    path.join(workspace, 'compat-guide.md'),
    '# Compatibility guide\n\nOriginal Sidebar file.\n\n```typescript\n' +
      Array.from({ length: 28 }, (_, i) => `const line${i} = ${i};`).join('\n') +
      '\n```\n',
  )
  await writeFile(path.join(workspace, 'compat-image.png'), png)
  await Promise.all(['model-provider.mjs', 'scenario.mjs'].map(name => copyFile(path.join(here, 'fixtures', name), path.join(fixtures, name))))
  await copyFile(path.join(here, 'fixtures/browser-probe.js'), path.join(fixtures, 'client.js'))
  await writeFile(
    path.join(fixtures, 'package.json'),
    JSON.stringify(
      {
        name: browserFixtureName,
        version: '1.0.0',
        type: 'module',
        exports: { '.': './model-provider.mjs', './client': './client.js', './package.json': './package.json' },
        dsh: {
          manifestVersion: 1,
          bundle: { patch: './cordis.patch.yml' },
          client: {
            platform: 'web',
            inject: ['@deepseek-ai/dsh-client-ui-renderer', '@deepseek-ai/dsh-client-locale', '@deepseek-ai/dsh-api-session-controller'],
          },
        },
      },
      null,
      2,
    ),
  )
  await writeFile(path.join(fixtures, 'cordis.patch.yml'), JSON.stringify([{ insert: [{ id: browserFixtureName, name: browserFixtureName }] }]))
  const tarball = path.join(output, 'fixture.tgz')
  await packFixture(fixtures, tarball)
  const environment = {
    ...process.env,
    DSH_HOME: state.home,
    DSH_TELEMETRY_DISABLED: '1',
    COMPAT_OFFICIAL_CLI: state.cli,
    COMPAT_BROWSER_WORKSPACE: workspace,
    COMPAT_BROWSER_REPORT: events,
    PATH: [bin, path.dirname(state.node), process.env.PATH ?? ''].join(path.delimiter),
    npm_config_update_notifier: 'false',
  }
  for (const key of Object.keys(environment)) if (/API_KEY|ACCESS_TOKEN|AUTH_TOKEN|NODE_PATH|NODE_OPTIONS/i.test(key)) delete environment[key]
  if (state.pnpm) {
    if (process.platform === 'win32') await writeFile(path.join(bin, 'pnpm.cmd'), `@echo off\r\n"${state.node}" "${state.pnpm}" %*\r\n`)
    else {
      const q = value => `'${value.replaceAll("'", "'\\''")}'`
      await writeFile(path.join(bin, 'pnpm'), `#!/bin/sh\nexec ${q(state.node)} ${q(state.pnpm)} "$@"\n`, { mode: 0o755 })
    }
  }
  let identicalInstalledFixture = false
  try {
    const installed = path.dirname(
      createRequire(path.join(state.home, 'profiles', state.profile, 'package.json')).resolve(browserFixtureName + '/package.json'),
    )
    identicalInstalledFixture = (
      await Promise.all(
        ['package.json', 'model-provider.mjs', 'scenario.mjs', 'client.js', 'cordis.patch.yml'].map(async name =>
          (await readFile(path.join(installed, name))).equals(await readFile(path.join(fixtures, name))),
        ),
      )
    ).every(Boolean)
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND' && error.code !== 'ENOENT') throw error
  }
  if (identicalInstalledFixture)
    await writeFile(path.join(output, 'fixture-install.log'), 'Reused byte-identical fixture previously installed through the official plugin CLI.\n')
  else {
    try {
      const install = await execute(state.node, [state.cli, 'plugin', '--profile', state.profile, 'add', '--save-exact', '--ignore-scripts', tarball], {
        cwd: output,
        env: { ...environment, ...state.cliEnvironment },
        windowsHide: true,
        timeout: 180_000,
        maxBuffer: 8 * 1024 * 1024,
      })
      await writeFile(path.join(output, 'fixture-install.log'), install.stdout + install.stderr)
    } catch (error) {
      await writeFile(path.join(output, 'fixture-install.log'), (error.stdout ?? '') + (error.stderr ?? '') + '\n' + error.stack)
      report.passed = false
      report.checks.push({ name: 'official-fixture-install', state: 'failed', reason: error.stack })
      await writeFile(path.join(output, 'result.json'), JSON.stringify(report, null, 2) + '\n')
      return report
    }
  }
  const overlay = path.join(output, 'fixture.patch.yml')
  await writeFile(
    overlay,
    JSON.stringify([
      { id: 'agent-default-model', config: { provider: providerId, model: 'compat-balanced' } },
      { id: 'workspace-controller', config: { documentsDirectory: path.join(output, 'documents') } },
      ...(checkImport ? [{ insert: [{ id: 'deepseek-chat-import', name: '@deepseek-ai/dsh-deepseek-chat-import' }] }] : []),
      // Desktop defaults work details to "standard" like the official Chat; the flow check expands them inline.
      { id: 'modern-ui', config: { foldedReplies: 'final', transcriptView: 'detailed' } },
    ]),
  )
  let child,
    browser,
    context,
    page,
    origin,
    childOutput = '',
    hostRestarted = false,
    restartInProgress = false
  const retiredOrigins = new Set()
  // An application keeps its origin across restarts; what retires is the page of the quit instance.
  const retiredPages = new Set()
  const responseReads = []
  const sockets = []
  const stopHost = async () => {
    if (application) return application.stop()
    if (!child || child.exitCode !== null || child.signalCode !== null) return
    child.kill('SIGTERM')
    await Promise.race([new Promise(resolve => child.once('exit', resolve)), delay(5000)])
    if (child.exitCode === null && child.signalCode === null) {
      const exited = new Promise(resolve => child.once('exit', resolve))
      child.kill('SIGKILL')
      await exited
    }
  }
  const startHost = async () => {
    if (application) return application.start({ environment, overlay })
    child = spawn(state.node, [state.cli, '--profile', state.profile, '--patch', overlay, '--host', '127.0.0.1', '--port', '0', '--no-open'], {
      cwd: output,
      env: environment,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return new Promise((resolve, reject) => {
      let started = ''
      const timer = setTimeout(() => reject(new Error('Installed Host startup timed out')), 60_000)
      child.once('error', reject)
      child.once('exit', code => {
        clearTimeout(timer)
        reject(new Error(`Installed Host exited ${code}: ${started.slice(-5000)}`))
      })
      const collect = bytes => {
        childOutput += bytes
        started += bytes
        const match = /dsh web: (http:\/\/127\.0\.0\.1:\d+\/[^\s]*)/.exec(started)
        if (match) {
          clearTimeout(timer)
          resolve(match[1])
        }
      }
      child.stdout.on('data', collect)
      child.stderr.on('data', collect)
    })
  }
  const screen = async name => {
    const filename = path.join(output, `${name}.png`)
    if (!application) await page.screenshot({ path: filename, fullPage: true })
    else {
      await page.bringToFront()
      if ((await page.evaluate(() => document.visibilityState)) === 'hidden') throw new Error('The Desktop window is minimized; screenshots need it restored')
      await captureWindow(page, filename)
    }
    report.screenshots.push(filename)
  }
  const check = async (name, action) => {
    try {
      const detail = await action()
      report.checks.push({ name, state: 'passed', ...(detail === undefined ? {} : { detail }) })
      console.log(`${report.host}: passed ${name}`)
      return true
    } catch (error) {
      report.checks.push({ name, state: 'failed', reason: error.stack })
      await screen(`failure-${report.checks.length}`).catch(() => {})
      await writeFile(
        path.join(output, `failure-${report.checks.length}.txt`),
        await page
          .locator('body')
          .innerText()
          .catch(() => ''),
      )
      await page.keyboard.press('Escape').catch(() => {})
      await page.keyboard.press('Escape').catch(() => {})
      console.error(`${report.host}: failed ${name}: ${error.message}`)
      return false
    }
  }
  const evidence = async () =>
    page.evaluate(async () => {
      const response = await fetch('/api/compat-browser/evidence')
      if (!response.ok) throw new Error(`evidence ${response.status}`)
      return response.json()
    })
  const sessionReport = async () => JSON.parse(await page.locator('[data-compat-session-report]').textContent())
  const input = () => page.locator('[data-composer-input="true"]')
  const send = async text => {
    await input().fill(text)
    await input().press('Enter')
  }
  // A fresh home shows the preview notice once, at some point after the first paint; a reused home never does.
  const acceptWelcome = async () => {
    const button = page.getByRole('button', { name: /^(继续|Continue)$/ })
    const shown = await button.waitFor({ timeout: 10_000 }).then(
      () => true,
      () => false,
    )
    if (shown) await button.click({ timeout: 15000 })
  }
  const settings = async () => {
    // Desktop's window menu owns the keyboard shortcuts; open settings the way its users do.
    if (application || process.platform === 'linux') {
      await page.locator('[data-modern-settings-seat]').getByRole('button').press('Enter')
      await page.getByRole('menuitem', { name: /^(设置|Settings)$/ }).press('Enter')
    } else await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Alt+Comma' : 'Control+Alt+Comma')
    await page
      .getByRole('dialog')
      .filter({ has: page.getByRole('button', { name: /^(通用设置|General)$/ }) })
      .waitFor()
  }
  const attach = view => {
    view.setDefaultTimeout(15000)
    view.on('pageerror', error => report.errors.push(error.message))
    view.on('console', message => {
      if (['warning', 'error'].includes(message.type()))
        report.console.push({
          type: message.type(),
          text: message.text(),
          location: message.location(),
          duringRestart: restartInProgress,
          ...(retiredPages.has(view) && { retired: true }),
        })
    })
    view.on('request', request => {
      const url = new URL(request.url())
      if (url.pathname.includes('/sidebar/') || url.pathname.includes('/session/'))
        report.requests.push({ path: url.pathname, method: request.method(), body: request.postData() })
    })
    view.on('requestfailed', request => {
      const target = new URL(request.url())
      const failure = request.failure()
      const restart = retiredOrigins.has(target.origin) || retiredPages.has(view)
      const unusedResource =
        failure?.errorText === 'net::ERR_ABORTED' &&
        // dsh-context holds `watch` open until the page goes away.
        ['/sidebar/bundle/editor.js', '/sidebar/api/changes.ops', '/api/dsh-context/facts', '/api/dsh-context/watch'].includes(target.pathname)
      // dsh-context shows a promotional logo from this public CDN, which refuses some networks (GitHub runners among them).
      const communityLogo = request.url() === 'https://cdn.simpleicons.org/deepseek'
      report.failedRequests.push({
        url: request.url(),
        failure,
        expected: restart || unusedResource || communityLogo,
        reason: restart
          ? 'The browser was connected to the deliberately stopped Host'
          : unusedResource
            ? 'The browser cancelled an unused community resource after navigation'
            : communityLogo
              ? 'A public CDN refused the logo that dsh-context loads from it'
              : 'Unexpected request failure',
      })
    })
    view.on('response', response => {
      const target = new URL(response.url())
      if (response.status() >= 400 && retiredPages.has(view) && restartInProgress && [502, 503].includes(response.status())) {
        // Desktop's own protocol answers the retired window while its Host is stopped.
        report.failedRequests.push({
          url: response.url(),
          status: response.status(),
          expected: true,
          reason: 'The retired Desktop window reached the deliberately stopped Host',
        })
      } else if (response.status() >= 400) {
        const item = { url: response.url(), status: response.status(), expected: false }
        report.failedRequests.push(item)
        responseReads.push(
          response
            .text()
            .then(body => {
              item.body = body
              // Official deliverables summaries live only as long as the Host Session. Its public
              // ChangesSummaryStore renders "missing" after restart; other 4xx are not accepted.
              item.expected = hostRestarted && target.pathname === '/api/changes.summary' && response.status() === 404 && body === 'Change summary unavailable.'
              item.reason = item.expected
                ? 'The restarted official Host released its in-memory change summary; the official client handles the missing state'
                : 'Unexpected HTTP response'
            })
            .catch(error => {
              item.bodyReadError = error.message
            }),
        )
      }
      if (target.pathname === '/api/session/prompt')
        responseReads.push(
          response
            .text()
            .then(body => report.promptResponses.push({ status: response.status(), body }))
            .catch(() => {}),
        )
    })
    view.on('websocket', socket => {
      const item = { path: new URL(socket.url()).pathname, sent: 0, received: 0 }
      sockets.push(item)
      socket.on('framesent', () => item.sent++)
      socket.on('framereceived', () => item.received++)
    })
  }
  const { chromium } = tooling('playwright-core')
  // The application may hold other windows (a sign-in prompt); the Web Client is the page with the fixture's report.
  const applicationPage = async () => {
    for (let at = 0; at < 120; at++) {
      for (const candidate of browser.contexts().flatMap(row => row.pages()))
        if (
          await candidate
            .locator('[data-compat-client-report]')
            .count()
            .catch(() => 0)
        )
          return candidate
      await delay(500)
    }
    throw new Error('No application window rendered the Web Client')
  }
  const open = async target => {
    if (application) {
      browser = await chromium.connectOverCDP(target)
      context = browser.contexts()[0]
      await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
      page = await applicationPage()
      // A relaunched window may open behind others; screenshots need it composited.
      await page.bringToFront()
      attach(page)
      // The application loaded the page before the listeners existed; reload so they observe a whole startup.
      await page.reload()
      return
    }
    if (!page) {
      browser = await chromium.launch({ executablePath, headless: true })
      context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN', permissions: ['clipboard-read', 'clipboard-write'] })
      page = await context.newPage()
      attach(page)
    }
    await page.goto(target)
  }
  try {
    const url = await startHost()
    if (!application) origin = new URL(url).origin
    await open(url)
    await page.waitForTimeout(1200)
    await acceptWelcome()
    await page.locator('[data-compat-client-report]').waitFor({ state: 'attached' })
    await page.getByRole('button', { name: /compat-balanced/ }).waitFor()
    if (checkHost) {
      const cookie = (await context.cookies(origin)).map(row => `${row.name}=${row.value}`).join('; ')
      await check('host-callback', () => checkHost({ baseUrl: origin, cookie }))
    }
    await check('installed-loader-shared-instances', async () => {
      const runtime = JSON.parse(await page.locator('[data-compat-client-report]').textContent())
      const host = await evidence()
      assert.ok(
        Object.values(runtime.shared).every(row => row.sameExports),
        JSON.stringify(runtime.shared),
      )
      assert.deepEqual(runtime.entries.failures, [])
      for (const name of [state.plugin.name, 'dsh-context', 'dsh-better-sidebar', browserFixtureName]) {
        assert.ok(
          host.plugins.some(row => row.moduleName === name && row.enabled && row.fiberPhase === 'active'),
          `${name} actually active: ${JSON.stringify(host.plugins)}`,
        )
      }
      assert.ok(runtime.modules.some(row => row.id === state.plugin.name))
      report.shared = runtime
      report.hostEvidence = host
      return { shared: runtime.shared, active: host.plugins.map(row => ({ name: row.moduleName, enabled: row.enabled, fiberPhase: row.fiberPhase })) }
    })
    await page.locator('button').filter({ hasText: '新会话' }).first().click()
    const defaultWorkspace = page.getByRole('button', { name: /^(默认工作区|Default workspace)$/ }).last()
    if (await defaultWorkspace.count()) {
      await defaultWorkspace.click()
      await page.getByRole('menuitem', { name: /workspace/ }).click()
    }
    await check('add-workspace-entry', async () => {
      // The official directory picker fills every directory-flow hole it knows in one step and waits while any of
      // them is undeclared (0.2.2-rc.3 added a third). An unfilled hole hides "Add workspace" without any error.
      await page
        .getByRole('button', { name: /^(添加工作区|Add workspace)$/ })
        .first()
        .waitFor({ state: 'visible', timeout: 10_000 })
    })
    if (checkImport) {
      await check('official-import-session-action', async () => {
        // 0.3.0-rc.2 moved the official entry from beside "New session" to General settings > Data.
        const inSettings = v030
        const sidebarTrigger = page.getByRole('button', { name: /^(导入 DeepSeek 会话|Import DeepSeek chats)$/ })
        if (inSettings) {
          assert.equal(await sidebarTrigger.count(), 0)
          await settings()
          await page.getByRole('button', { name: /^(通用设置|General)$/ }).click()
        }
        const trigger = inSettings ? page.getByRole('dialog').getByRole('button', { name: /^(导入|Import)$/ }) : sidebarTrigger
        await trigger.press('Enter')
        // The settings row mentions ZIP too, so there the dialog is told apart by its title.
        const dialog = inSettings
          ? page.getByRole('dialog', { name: /^(导入 DeepSeek 会话|Import DeepSeek chats)$/ })
          : page.getByRole('dialog').filter({ hasText: 'ZIP' })
        await dialog.waitFor()
        await page.keyboard.press('Escape')
        await dialog.waitFor({ state: 'hidden' })
        assert.ok(await trigger.evaluate(element => element === document.activeElement), 'Import trigger must regain focus')
        if (inSettings) {
          await page.keyboard.press('Escape')
          await page.getByRole('dialog').waitFor({ state: 'hidden' })
        }
      })
    }
    await check('model-selection-reasoning-and-public-label', async () => {
      const picker = page.getByRole('button', { name: /compat-balanced/ })
      await picker.click()
      await page.getByRole('option', { name: /compat-fast/ }).click()
      // The button names the new model as soon as the session reports it, but the menu closes itself only after the
      // selection request succeeds. A click in between would close the menu instead of reopening it.
      await page.getByRole('button', { name: /compat-fast/, expanded: false }).click()
      await page.getByRole('radio', { name: /^(高|High)$/ }).click()
      await page.getByRole('radio', { name: /^(高|High)$/, checked: true }).waitFor()
      await page.keyboard.press('Escape')
      await page.locator('[data-compat-toggle-label]').click()
      await page.locator('[data-compat-model-label]').waitFor()
      assert.match(await page.locator('[data-compat-model-label]').textContent(), /compat-fast/)
      await page.locator('[data-compat-toggle-label]').click()
      await page.locator('[data-compat-model-label]').waitFor({ state: 'detached' })
      const runtime = JSON.parse(await page.locator('[data-compat-client-report]').textContent())
      // The dated official DeepSeek label ships through 0.2.1; 0.2.2 removed the package, so only check it where it exists.
      if (hostShipsDatedModelLabel) {
        assert.ok(
          runtime.slots['conversation.input.model.label'].some(row => row.locale === 'deepseek-model-label-1017'),
          JSON.stringify(runtime.slots['conversation.input.model.label']),
        )
      }
      return { datedOfficialLabel: hostShipsDatedModelLabel, entries: runtime.slots['conversation.input.model.label'] }
    })
    await check('official-plan-action', async () => {
      if (v030) await page.locator('[data-compat-home="true"]').waitFor({ state: 'attached' })
      await send('/plan on')
      const chip = page.getByRole('button', { name: /计划模式已开启|Plan mode on/ })
      await chip.waitFor()
      await chip.click()
      await chip.waitFor({ state: 'hidden' })
    })
    const flowPassed = await check('real-send-stream-tools-and-answer-region', async () => {
      await send('COMPAT_FLOW')
      await page.getByText('COMPAT_LATER_ANSWER', { exact: true }).waitFor({ timeout: 30000 })
      const process = await completedTurnProcess(page, 'COMPAT_FLOW')
      if (v030) await checkUserAndPanelExtensions(page)
      await page.waitForTimeout(800)
      // A just-closed Turn can still settle (more slowly inside Desktop) and fold again; expand until it stays open.
      for (let at = 0; at < 10 && (await process.getAttribute('aria-expanded')) !== 'true'; at++) {
        if ((await process.getAttribute('aria-expanded')) === 'false') await process.click()
        await page.waitForTimeout(500)
      }
      assert.equal(await process.getAttribute('aria-expanded'), 'true')
      await page.waitForTimeout(300)
      // Expanding one row re-renders the list, so a locator taken before the click can point past its end; click the
      // first folded row left until none is (as readme-screenshots.mjs does).
      const folded = page.locator('[data-process-activity][aria-expanded="false"]:visible')
      for (let at = 0; at < 10 && (await folded.count()); at++) {
        await folded.first().click()
        await page.waitForTimeout(200)
      }
      await page.locator('[data-compat-specific-tool="result"]').waitFor()
      await page.getByText('COMPAT_TOOL_PROGRESS', { exact: true }).waitFor({ state: 'visible' })
      assert.equal(await page.locator('[data-compat-specific-tool="result"]').innerText(), 'Actual tool result')
      assert.match(await page.locator('body').innerText(), /COMPAT_DETERMINISTIC_TOOL_ERROR/)
      if ((await process.getAttribute('aria-expanded')) === 'true') await process.click()
      await page.getByText('COMPAT_FIRST_ANSWER', { exact: true }).waitFor({ state: 'visible' })
      await page.getByText('COMPAT_LATER_ANSWER', { exact: true }).waitFor({ state: 'visible' })
      if (v030) await checkConversationExtensions(page)
      await page.locator('[data-compat-specific-tool="result"]').waitFor({ state: 'hidden' })
      await page.getByText('COMPAT_TOOL_PROGRESS', { exact: true }).waitFor({ state: 'hidden' })
      assert.equal(await page.locator('[data-compat-specific-tool="result"]').isVisible(), false)
      assert.equal(await page.getByText('COMPAT_TOOL_PROGRESS', { exact: true }).isVisible(), false)
      const host = await evidence()
      assert.deepEqual(
        host.events
          .filter(row => row.kind === 'tool-executed')
          .map(row => row.name)
          .sort(),
        ['compat_echo', 'compat_failure'],
      )
      assert.ok(host.events.some(row => row.kind === 'request' && row.model === 'compat-fast' && row.reasoningEffort === 'high'))
      assert.ok(sockets.some(row => row.sent > 0 && row.received > 0))
      report.flow = { session: await sessionReport(), modelEvents: host.events, sockets }
      return report.flow
    })
    if (flowPassed) {
      await check('raw-whitespace-copy-and-answer-navigation', async () => {
        await page
          .locator('[data-turn-tail]')
          .last()
          .getByRole('button', { name: /^(复制|Copy)$/ })
          .click()
        // Windows' native clipboard translates LF to CRLF; preserve every other byte, including spaces.
        assert.equal((await page.evaluate(() => navigator.clipboard.readText())).replaceAll('\r\n', '\n'), firstAnswer + '\n\n' + laterAnswer)
        const session = await sessionReport()
        const answerTurn = session.navigation.find(row => row.prompt === 'COMPAT_FLOW')
        assert.ok(answerTurn)
        const navigation = page.getByRole('button', { name: new RegExp(`跳转到第 ${answerTurn.turn} 轮|Jump to turn ${answerTurn.turn}`) })
        await navigation.hover()
        await page.waitForTimeout(300)
        assert.match(await page.locator('body').innerText(), /COMPAT_FIRST_ANSWER/)
        await navigation.click()
        assert.ok(
          session.navigation.some(row => JSON.stringify(row).includes('COMPAT_FIRST_ANSWER')),
          JSON.stringify(session.navigation),
        )
      })
      await check('official-feedback-action', async () => {
        await page
          .getByRole('button', { name: /^(好的回答|Good response)$/ })
          .first()
          .click()
        const dialog = page.getByRole('dialog', { name: /提交反馈|Submit feedback/ })
        await dialog.locator('textarea').fill('Compatibility local fixture feedback')
        await dialog.getByRole('button', { name: /^(提交|Submit)$/ }).click()
        await dialog.waitFor({ state: 'hidden' })
        for (let at = 0; at < 30; at++) {
          const host = await evidence()
          if (host.events.some(row => row.kind === 'session-event' && row.event.type === 'feedback/message-put')) return { recorded: true }
          await delay(100)
        }
        throw new Error('Feedback did not reach the real session journal')
      })
      await check('sidebar-read-edit-save-and-markdown-fold', async () => {
        await page.getByRole('button', { name: 'Open compatibility file', exact: true }).click()
        const community = page.locator(':is([data-dsh-native-tab-host], [data-dsh-better-sidebar]):visible').last()
        await community.getByText('Second compatibility line', { exact: false }).waitFor()
        assert.ok(
          report.requests.some(
            row =>
              row.path === '/sidebar/api/fs.read' &&
              JSON.parse(row.body).path.replaceAll('\\', '/') === path.join(workspace, 'compat-note.txt').replaceAll('\\', '/'),
          ),
        )
        const edit = community.getByRole('button', { name: /^(编辑|Edit)$/ })
        if (await edit.count()) await edit.click()
        const editor = community.locator('.cm-editor [contenteditable="true"]')
        await editor.fill('COMPAT_SIDEBAR_SAVED\n')
        await community.getByRole('button', { name: /^(保存|Save)$/ }).click()
        await page.waitForTimeout(700)
        assert.equal(await readFile(path.join(workspace, 'compat-note.txt'), 'utf8'), 'COMPAT_SIDEBAR_SAVED\n')
        await page.getByRole('button', { name: /^(收起右侧边栏|Collapse right sidebar)$/ }).click()
        await page.getByRole('button', { name: 'Open compatibility guide', exact: true }).click()
        const markdown = page.locator('[class*="_editorMd"]:visible')
        await markdown.getByRole('heading', { name: 'Compatibility guide' }).waitFor()
        const fold = markdown.locator('[data-modern-community-fold]').first()
        await fold.click()
        assert.equal(await fold.getAttribute('aria-expanded'), 'false')
        await fold.click()
        assert.equal(await fold.getAttribute('aria-expanded'), 'true')
        await screen('sidebar')
        await page.getByRole('button', { name: /^(收起右侧边栏|Collapse right sidebar)$/ }).click()
      })
      const closeSidebar = page.getByRole('button', { name: /^(收起右侧边栏|Collapse right sidebar)$/ })
      if (await closeSidebar.count()) await closeSidebar.click()
      await check('distinct-agent-and-fleet-view-labels', async () => {
        const label = view => page.locator(`[role="tab"][id$="%22${view}%22%5D-tab"]`).innerText()
        const agents = await label('agents')
        const fleet = await label('fleet')
        assert.ok(agents && fleet && agents !== fleet, 'The Modern agents view and dsh-context fleet need distinct labels')
        return { agents, fleet }
      })
      await check('context-real-statistics', async () => {
        await page.getByRole('tab', { name: /^(上下文|Context)$/ }).click()
        await page
          .getByText(/当前上下文|Current context/)
          .first()
          .waitFor()
        const body = await page.locator('body').innerText()
        assert.match(body, /Token|tokens/)
        assert.doesNotMatch(body, /上下文数据读取失败|请更新 DeepSeek Harness/)
        assert.match(body, /COMPAT_FLOW|用户消息|User messages/)
        await screen('context')
        await page.getByRole('tab', { name: /^(对话|Chat)$/ }).click()
        return { text: body }
      })
    } else
      for (const name of [
        'raw-whitespace-copy-and-answer-navigation',
        'official-feedback-action',
        'sidebar-read-edit-save-and-markdown-fold',
        'distinct-agent-and-fleet-view-labels',
        'context-real-statistics',
      ])
        report.checks.push({ name, state: 'unverified', reason: 'The real flow prerequisite failed' })
    await check('file-and-image-attachments', async () => {
      await input().click()
      await page
        .locator('input[type="file"]')
        .first()
        .setInputFiles([path.join(workspace, 'compat-note.txt'), path.join(workspace, 'compat-image.png')])
      await page.waitForTimeout(700)
      await send('COMPAT_ATTACHMENT')
      await page.getByText('COMPAT_ATTACHMENTS_ACCEPTED', { exact: true }).waitFor({ timeout: 30000 })
      const host = await evidence()
      const request = host.events.filter(row => row.kind === 'request').at(-1)
      assert.match(JSON.stringify(request.user), /compat-note\.txt/)
      assert.ok(
        request.user.some(row => row.content.some(block => block.type === 'image')),
        JSON.stringify(request.user),
      )
      return request
    })
    await check('historical-image-after-reload', async () => {
      // A reload drops the submission preview, so the transcript image must come back through
      // Session.readAttachment, whose argument changed between 0.2.1 and 0.2.2.
      const before = page.url()
      await page.reload()
      await page.getByText('COMPAT_ATTACHMENTS_ACCEPTED', { exact: true }).waitFor({ timeout: 30000 })
      const image = page.locator('img[src^="blob:"], img[src^="data:image/"]').last()
      await image.waitFor({ timeout: 30000 })
      await image.scrollIntoViewIfNeeded()
      await page.waitForFunction(element => element.complete && element.naturalWidth > 0, await image.elementHandle(), {
        timeout: 30000,
      })
      const decoded = await image.evaluate(element => ({ width: element.naturalWidth, height: element.naturalHeight }))
      assert.equal(page.url(), before)
      // The image must come from the Modern image layer. When that scope fails to start (its dictionaries or
      // its service colliding with another owner) nothing is thrown and the official renderer takes over.
      const plugin = path.dirname(
        createRequire(path.join(state.home, 'profiles', state.profile, 'package.json')).resolve('@iroha1145/dsh-modern-ui/package.json'),
      )
      const galleries = new Set(
        [...(await readFile(path.join(plugin, 'lib/client.js'), 'utf8')).matchAll(/["'`]([\w-]+_gallery)["'`]/g)].map(match => match[1]),
      )
      const owner = await image.evaluate(element => ({
        gallery: element.closest('[data-align]')?.className ?? '',
        draggable: element.getAttribute('draggable'),
      }))
      assert.ok(galleries.size > 0, 'The installed client bundle names no image gallery class')
      assert.ok(
        owner.gallery.split(/\s+/).some(name => galleries.has(name)),
        `The transcript image is not rendered by the Modern image layer: ${JSON.stringify(owner)}`,
      )
      assert.equal(owner.draggable, 'true', JSON.stringify(owner))
      return { ...decoded, ...owner }
    })
    if (v030) {
      await check('host-session-panel', async () => {
        await send('COMPAT_PANEL')
        await checkSessionPanel(page, () => writeFile(events + '.finish', ''), screen)
      })
    }
    await check('question-card-ownership-and-host-deadline', async () => {
      // A resting pointer counts as attention once a card appears under it, so park it away from the composer.
      await page.mouse.move(2, 2)
      await send('COMPAT_QUESTION')
      // Another plugin's card for its own question must not be covered by the Modern card.
      await page.locator('[data-compat-owned-question]').press('Enter')
      const card = text => page.locator('[data-question-key]').filter({ hasText: text })
      if (hasQuestionDeadline(state.officialSource?.version)) {
        const countdown = /\d+ 秒后超时拒绝|Rejecting in \d+s/
        const unattended = card('COMPAT_UNATTENDED_QUESTION')
        await unattended.getByText(countdown).waitFor()
        await screen('question-deadline')
        const attended = card('COMPAT_ATTENDED_QUESTION')
        await attended.getByText(countdown).waitFor()
        await attended.hover()
        await attended.getByText(countdown).waitFor({ state: 'hidden' })
        // Well past the original deadline the question still waits for its answer.
        await delay(6500)
        await attended.getByText('Discard', { exact: true }).click()
        await attended.getByRole('button', { name: /^(提交|Submit)$/ }).click()
      }
      await page.getByText('COMPAT_QUESTIONS_SETTLED', { exact: true }).waitFor({ timeout: 30000 })
      const { outcomes } = (await evidence()).events.find(row => row.kind === 'question-outcomes')
      assert.deepEqual(outcomes, {
        owned: { selected: ['Keep'] },
        ...(hasQuestionDeadline(state.officialSource?.version) && { expired: { code: 'ASK_TIMED_OUT' }, held: { selected: ['Discard'] } }),
      })
      return outcomes
    })
    await check('real-stream-stop-cancellation', async () => {
      await send('COMPAT_STOP')
      await page
        .getByText(/COMPAT_STOP_STREAMING/)
        .first()
        .waitFor()
      await page.getByRole('button', { name: /^(停止生成|Stop generating)$/ }).click()
      for (let at = 0; at < 40; at++) {
        const host = await evidence()
        if (host.events.some(row => row.kind === 'model-cancelled' && row.aborted)) return { cancelled: true }
        await delay(100)
      }
      throw new Error('Stop did not abort the actual model stream')
    })
    await check('settings-and-history-survive-host-restart', async () => {
      const previous = await sessionReport()
      await settings()
      const dialog = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: /^(通用设置|General)$/ }) })
      await dialog.getByRole('button', { name: /^(通用设置|General)$/ }).click()
      await dialog.getByRole('button', { name: /^(深色|Dark)$/ }).click()
      await page.waitForFunction(() => document.body.hasAttribute('data-ds-dark-theme'))
      await page.keyboard.press('Escape')
      await page.waitForTimeout(500)
      restartInProgress = true
      if (application) retiredPages.add(page)
      else retiredOrigins.add(new URL(page.url()).origin)
      await stopHost()
      hostRestarted = true
      await open(await startHost())
      await page.locator('[data-compat-client-report]').waitFor({ state: 'attached' })
      restartInProgress = false
      await page.locator(`[data-row-key="session:${previous.sessionId}"]`).click()
      await page.locator('[data-compat-session-report]').waitFor({ state: 'attached' })
      await page
        .getByText(/COMPAT_STOP_STREAMING/)
        .first()
        .waitFor()
      assert.equal((await sessionReport()).sessionId, previous.sessionId)
      assert.equal(await page.locator('body').evaluate(element => element.hasAttribute('data-ds-dark-theme')), true)
      // Desktop reopens the side panel it had; dsh-context's graph there names the model too, on a node that expands nothing.
      await page.getByRole('button', { name: /compat-fast/, expanded: false }).waitFor()
      return { sessionId: previous.sessionId, restarted: true, dark: true }
    })
    await screen('final')
    await check('browser-runtime-and-request-outcomes', async () => {
      // Electron can leave a body read pending when it aborts a plugin script.
      // Report the request failure instead of holding the test process forever.
      const timeout = delay(30_000, undefined, { ref: false })
      const drained = await Promise.race([Promise.allSettled(responseReads), timeout])
      assert.deepEqual(report.errors, [])
      assert.deepEqual(
        report.failedRequests.filter(row => !row.expected),
        [],
      )
      assert.ok(drained, 'Timed out reading browser response bodies')
      const unexpectedConsole = report.console.filter(row => {
        if (row.type !== 'error' || row.retired) return false
        if (row.text.startsWith('Failed to load resource:') && report.failedRequests.some(request => request.expected)) return false
        const socket = /^WebSocket connection to '(ws:\/\/[^/]+)\//.exec(row.text)
        if (socket && retiredOrigins.has(socket[1].replace(/^ws:/, 'http:'))) return false
        return !(row.duringRestart && row.text.startsWith('[dsh-better-sidebar] agent-opens connection failed; stopping reconnect loop '))
      })
      assert.deepEqual(unexpectedConsole, [], 'Unexpected console errors must not be hidden by an error boundary')
      assert.ok(
        report.promptResponses.every(row => row.status === 200 && JSON.parse(row.body).result?.ok === true),
        JSON.stringify(report.promptResponses),
      )
      return { pageErrors: report.errors, expectedRequestOutcomes: report.failedRequests, promptResponses: report.promptResponses }
    })
  } catch (error) {
    console.error(error.stack)
    report.checks.push({ name: 'browser-startup-or-prerequisite', state: 'failed', reason: error.stack })
    if (page) {
      await screen('startup-failure').catch(() => {})
      await writeFile(
        path.join(output, 'startup-failure.txt'),
        await page
          .locator('body')
          .innerText()
          .catch(() => ''),
      )
      report.buttons = await page
        .locator('button')
        .evaluateAll(rows => rows.map(row => ({ label: row.getAttribute('aria-label'), text: row.innerText })))
        .catch(() => [])
    }
  } finally {
    await browser?.close()
    await stopHost()
    if (!application) await writeFile(path.join(output, 'host.log'), childOutput.replace(/\?token=[^\s]+/g, '?token=[redacted]'))
    report.passed = report.checks.every(row => row.state === 'passed')
    await writeFile(path.join(output, 'result.json'), JSON.stringify(report, null, 2) + '\n')
  }
  return report
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(
    process.argv.slice(2).reduce((rows, value, at, all) => {
      if (at % 2 === 0) rows.push([value.replace(/^--/, ''), all[at + 1]])
      return rows
    }, []),
  )
  const result = await runBrowserChecks({ state: JSON.parse(await readFile(args.state, 'utf8')), output: args.output, executablePath: args.browser })
  console.log(
    JSON.stringify({ host: result.host, passed: result.passed, checks: result.checks.map(({ name, state }) => ({ name, state })), output: args.output }),
  )
  if (!result.passed) process.exitCode = 1
}
