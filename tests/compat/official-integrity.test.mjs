import { onTestFinished, test } from 'vitest'
import assert from 'node:assert/strict'
import { appendFile, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { snapshot, verifySnapshot } from '../../scripts/distribution/integrity.mjs'

/** An installed official package with one native helper directory. */
async function installed(name) {
  const base = await mkdtemp(join(tmpdir(), 'compat-integrity-'))
  onTestFinished(() => rm(base, { recursive: true, force: true }))
  const root = join(base, 'node_modules', '@deepseek-ai', name)
  const helper = join(root, 'native', 'bin', 'win-x64')
  await mkdir(helper, { recursive: true })
  await writeFile(join(root, 'package.json'), JSON.stringify({ name: `@deepseek-ai/${name}` }))
  await writeFile(join(helper, 'dsh-cua-windows.exe'), 'published helper')
  return { root, helper, baseline: await snapshot(root) }
}

test('the log the Windows computer-use helper writes beside itself does not block launch or upgrade', async () => {
  const { root, helper, baseline } = await installed('dsh-cua-windows')
  const log = join(helper, 'dsh-cua-windows.log')
  await writeFile(log, 'Startup PID=1\n')
  await verifySnapshot(root, baseline)
  await appendFile(log, 'Startup PID=2\n')
  await verifySnapshot(root, baseline)
  // A package that already ran before Modern UI was installed gets the same baseline as a fresh one.
  assert.deepEqual(await snapshot(root), baseline)
})

test('every other change under the same package is still refused', async () => {
  const { root, helper, baseline } = await installed('dsh-cua-windows')
  await writeFile(join(helper, 'dsh-cua-windows.exe'), 'replaced helper')
  await assert.rejects(verifySnapshot(root, baseline), /Official files changed: native\/bin\/win-x64\/dsh-cua-windows\.exe/)
  await writeFile(join(helper, 'dsh-cua-windows.exe'), 'published helper')
  for (const extra of ['other.log', 'dsh-cua-windows.log.dll']) {
    await writeFile(join(helper, extra), '')
    await assert.rejects(verifySnapshot(root, baseline), error => error.message.endsWith(`win-x64/${extra}`))
    await rm(join(helper, extra))
  }
  await writeFile(join(root, 'dsh-cua-windows.log'), '')
  await assert.rejects(verifySnapshot(root, baseline), /Official files changed: dsh-cua-windows\.log/)
})

test('the same file name in another official package is still refused', async () => {
  const { root, helper, baseline } = await installed('dsh-cua')
  await writeFile(join(helper, 'dsh-cua-windows.log'), '')
  await assert.rejects(verifySnapshot(root, baseline), /Official files changed: native\/bin\/win-x64\/dsh-cua-windows\.log/)
})

test.skipIf(process.platform === 'win32')('a link in place of the log is still refused', async () => {
  const { root, helper, baseline } = await installed('dsh-cua-windows')
  await symlink(join(root, 'package.json'), join(helper, 'dsh-cua-windows.log'))
  await assert.rejects(verifySnapshot(root, baseline), /symlink-free/)
})
