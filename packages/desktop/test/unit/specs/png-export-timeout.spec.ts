import type * as FileSystem from 'node:fs/promises'
import { expect, it, vi } from 'vitest'
import { withExportPage } from 'main_renderer/filesystem/pdfExport'

const mocks = vi.hoisted(() => ({
  destroy: vi.fn(),
  remove: vi.fn(),
  load: vi.fn()
}))

vi.mock('main_renderer/config', () => ({ editorWinOptions: {} }))
vi.mock('node:fs/promises', async importOriginal => ({
  ...await importOriginal<typeof FileSystem>(),
  mkdtemp: async() => 'temporary-export',
  writeFile: async() => {},
  rm: mocks.remove
}))
vi.mock('electron', () => ({
  BrowserWindow: class {
    webContents = { setWindowOpenHandler: vi.fn(), on: vi.fn() }
    loadFile = mocks.load
    isDestroyed = () => false
    destroy = mocks.destroy
  }
}))

it('cleans up a timed-out export even when destroying the window rejects the outstanding load', async() => {
  vi.useFakeTimers()
  try {
    mocks.load.mockImplementation(() => new Promise<void>((_, reject) => {
      mocks.destroy.mockImplementation(() => reject(new Error('Window destroyed')))
    }))
    const render = vi.fn()
    const result = withExportPage('<html></html>', render, { offscreen: true })
    const expired = expect(result).rejects.toThrow('PNG rendering timed out')
    await vi.advanceTimersByTimeAsync(45000)
    await expired
    expect(mocks.destroy).toHaveBeenCalledOnce()
    expect(mocks.remove).toHaveBeenCalledWith('temporary-export', { recursive: true, force: true })
    expect(render).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    vi.useRealTimers()
  }
})
