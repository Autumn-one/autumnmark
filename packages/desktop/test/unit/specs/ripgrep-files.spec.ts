// @vitest-environment node
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { expect, it, vi } from 'vitest'
import { registerRipgrepHandlers } from 'main_renderer/ipc/ripgrep'

const { handle, on, spawn } = vi.hoisted(() => ({ handle: vi.fn(), on: vi.fn(), spawn: vi.fn() }))
vi.mock('electron', () => ({ ipcMain: { handle, on } }))
vi.mock('child_process', () => ({ spawn }))
vi.mock('main_renderer/ipc/ripgrepTextSearch', () => ({ searchFilterArgs: () => [] }))

it('decodes split paths, flushes the last record and releases each sender once', () => {
  registerRipgrepHandlers()
  const start = handle.mock.calls[0][1]
  const cancel = on.mock.calls[0][1]
  const sender = Object.assign(new EventEmitter(), { isDestroyed: () => false, send: vi.fn() })
  const child = () => Object.assign(new EventEmitter(), { stdout: new PassThrough(), stderr: new PassThrough(), kill: vi.fn() })
  for (let i = 0; i < 12; i++) {
    const proc = child()
    spawn.mockReturnValueOnce(proc)
    start({ sender }, { mode: 'files', directories: ['dir'], searchId: String(i) })
    const data = Buffer.from('中文.md\r\n🍁.md')
    proc.stdout.write(data.subarray(0, 2))
    proc.stdout.end(data.subarray(2))
    if (i === 11) cancel({}, String(i))
    proc.emit('close', 0)
  }
  expect(sender.listenerCount('destroyed')).toBe(1)
  const paths = sender.send.mock.calls.filter(([event]) => event === 'mt::rg::match').map(([, item]) => item.payload)
  expect(paths).toHaveLength(23)
  expect(paths.slice(0, 2)).toEqual(['中文.md', '🍁.md'])
  expect(paths.at(-1)).toBe('中文.md')
  sender.emit('destroyed')
  expect(sender.listenerCount('destroyed')).toBe(0)
})
