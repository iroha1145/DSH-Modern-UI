import { describe, expect, it } from 'vitest'
import {
  isSettledPersistentShellCall,
  isStatuslessShellCall,
  terminalCardModel,
} from '../../packages/modern-ui/src/vendor/tool/client/tool/models/terminal-card-model.ts'

type Block = Parameters<typeof terminalCardModel>[0]

const settled = (name: string, args: Record<string, unknown>, text: string, over: Record<string, unknown> = {}) =>
  ({
    kind: 'tool-result',
    callId: 'call',
    call: { name, argsRaw: JSON.stringify(args) },
    isError: false,
    content: [{ type: 'text', text }],
    ...over,
  }) as unknown as Block

const promoted = 'partial\n[still running after 120000ms; moved to background job bash-7]'

describe.each([
  ['bash', '/work'],
  ['pwsh', 'C:\\work'],
])('%s results', (name, cwd) => {
  // The model may omit `description` (Bash from 0.3.0-rc.4, PowerShell from rc.5); before that only persistent shells did.
  it('treats a call without a description as one-shot once its result records a cwd', () => {
    const block = settled(name, { command: 'exit 3' }, 'failed\n[exit code: 3]', { meta: { cwd } })
    expect(terminalCardModel(block)?.card).toMatchObject({ cwd, output: 'failed', exitCode: 3 })
    expect(isSettledPersistentShellCall(block)).toBe(false)
  })

  it('keeps a persistent shell result generic', () => {
    const block = settled(name, { command: 'pwd' }, 'output')
    expect(terminalCardModel(block)).toBeNull()
    expect(isSettledPersistentShellCall(block)).toBe(true)
  })

  it('shows a background launch without a description as an acknowledgement', () => {
    const block = settled(name, { command: 'pwd', run_in_background: true }, `started background job ${name}-1`, { meta: { cwd } })
    expect(terminalCardModel(block)?.card).toEqual({ cwd, running: false, background: true })
  })

  it('rejects a malformed description', () => {
    for (const description of [null, ' ', 7])
      expect(terminalCardModel(settled(name, { command: 'pwd', description }, 'output\n[exit code: 0]', { meta: { cwd } }))).toBeNull()
  })

  it('infers no exit status for a command that moved to a background job', () => {
    for (const args of [{ command: 'npm test', description: 'Run tests' }, { command: 'npm test' }]) {
      const block = settled(name, args, promoted, { meta: { cwd } })
      expect(isStatuslessShellCall(block)).toBe(true)
      expect(terminalCardModel(block)).toBeNull()
    }
    // The same text earlier in ordinary output is the command's own.
    const printed = settled(name, { command: 'cat log', description: 'Show log' }, `${promoted}\nordinary output`, { meta: { cwd } })
    expect(isStatuslessShellCall(printed)).toBe(false)
    expect(terminalCardModel(printed)?.card.exitCode).toBe(0)
  })
})
