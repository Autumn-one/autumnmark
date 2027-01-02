import { expect, it, vi } from 'vitest'
import { createFontList } from 'main_renderer/ipc/fonts'

vi.mock('electron', () => ({ ipcMain: {} }))
vi.mock('electron-log', () => ({ default: { error: vi.fn() } }))

it('coalesces across windows, expires, supports refresh and retries failures and empty lists', async() => {
  vi.useFakeTimers()
  try {
    const read = vi.fn().mockRejectedValueOnce(new Error('unavailable')).mockResolvedValueOnce([])
      .mockResolvedValueOnce(['A']).mockResolvedValueOnce(['B']).mockResolvedValue(['C'])
    const list = createFontList(read)
    const first = list()
    expect(list()).toBe(first)
    expect(await first).toEqual([])
    expect(await list()).toEqual([])
    expect(await list()).toEqual(['A'])
    expect(await list()).toEqual(['A'])
    expect(await list(true)).toEqual(['B'])
    vi.advanceTimersByTime(60_001)
    expect(await list()).toEqual(['C'])
    expect(read).toHaveBeenCalledTimes(5)
  } finally { vi.useRealTimers() }
})
