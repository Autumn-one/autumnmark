import type { WebContents } from 'electron'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pngScale, PngSizeError } from 'main_renderer/filesystem/pngExport'
import { beginPngExport, finishPngExport } from 'main_renderer/ipc/pngExport'

const mocks = vi.hoisted(() => ({
  dialog: vi.fn(), save: vi.fn(), copy: vi.fn(), begin: vi.fn(), cancel: vi.fn(), render: vi.fn()
}))

vi.mock('electron', () => ({
  BrowserWindow: { fromWebContents: () => ({}) },
  dialog: { showSaveDialog: mocks.dialog }
}))
vi.mock('electron-log', () => ({ default: { error: vi.fn() } }))
vi.mock('main_renderer/i18n', () => ({ t: (key: string) => key }))
vi.mock('main_renderer/utils', () => ({ getPath: () => '/tmp' }))
vi.mock('main_renderer/filesystem', () => ({ writeFile: mocks.save }))
vi.mock('main_renderer/filesystem/pdfExport', () => ({ withExportPage: mocks.render }))
vi.mock('main_renderer/ipc/clipboardImage', () => ({
  beginImageCopy: mocks.begin, cancelImageCopy: mocks.cancel, writeClipboardImage: mocks.copy
}))

const bytes = Buffer.from('rendered PNG')
const capturePage = vi.fn(async() => ({ toPNG: () => bytes }))
const removeInsertedCSS = vi.fn()
const sender = {
  id: 7, isDestroyed: () => false, capturePage, removeInsertedCSS,
  insertCSS: vi.fn(async() => 'temporary-style'), executeJavaScript: vi.fn()
} as unknown as WebContents
const request = { target: 'document', action: 'saveAndCopy' } as const

beforeEach(() => {
  vi.clearAllMocks()
  mocks.dialog.mockResolvedValue({ canceled: false, filePath: '/tmp/image' })
  mocks.copy.mockResolvedValue(true)
  mocks.begin.mockResolvedValue(42)
  mocks.render.mockResolvedValue(bytes)
})

describe('PNG export', () => {
  it('reduces resolution before rejecting excessive dimensions and pixel counts', () => {
    expect(pngScale(1080, 3500)).toBe(2)
    expect(pngScale(1080, 18000)).toBe(1)
    expect(() => pngScale(1080, 32000)).toThrow(PngSizeError)
    expect(() => pngScale(400, 32768)).toThrow(PngSizeError)
    expect(() => pngScale(8193, 40)).toThrow(PngSizeError)
    for (const height of [0, -1, NaN, Infinity]) {
      expect(() => pngScale(1080, height)).toThrow('Invalid PNG dimensions')
    }
  })

  it('cancels before rendering the document or touching the clipboard', async() => {
    mocks.dialog.mockResolvedValueOnce({ canceled: true })
    expect(await beginPngExport(sender, request)).toBe('canceled')
    expect(mocks.render).not.toHaveBeenCalled()
    expect(mocks.begin).not.toHaveBeenCalled()
  })

  it('captures the window before opening the save dialog and leaves a canceled clipboard alone', async() => {
    mocks.dialog.mockResolvedValueOnce({ canceled: true })
    const job = await beginPngExport(sender, { ...request, target: 'window' })
    if (typeof job === 'string') throw new Error(job)
    expect(await finishPngExport(sender, job.id, '')).toBe('canceled')
    expect(capturePage).toHaveBeenCalledBefore(removeInsertedCSS)
    expect(removeInsertedCSS).toHaveBeenCalledWith('temporary-style')
    expect(removeInsertedCSS).toHaveBeenCalledBefore(mocks.dialog)
    expect(mocks.begin).not.toHaveBeenCalled()
    expect(mocks.save).not.toHaveBeenCalled()
  })

  it('restores the window even if capture fails', async() => {
    capturePage.mockRejectedValueOnce(new Error('Capture failed'))
    const job = await beginPngExport(sender, { target: 'window', action: 'copy' })
    if (typeof job === 'string') throw new Error(job)
    expect(await finishPngExport(sender, job.id, '')).toBe('failed')
    expect(removeInsertedCSS).toHaveBeenCalledWith('temporary-style')
    expect(mocks.cancel).toHaveBeenCalledWith(sender.id, 42)
  })

  it('renders once and reports partial success if copying fails after a save', async() => {
    mocks.copy.mockRejectedValueOnce(new Error('Clipboard unavailable'))
    const job = await beginPngExport(sender, request)
    if (typeof job === 'string') throw new Error(job)
    expect(mocks.dialog).toHaveBeenCalledBefore(mocks.begin)
    expect(await finishPngExport(sender, job.id, 'html')).toBe('savedCopyFailed')
    expect(mocks.render).toHaveBeenCalledOnce()
    expect(mocks.save).toHaveBeenCalledWith('/tmp/image.png', bytes)
    expect(mocks.save).toHaveBeenCalledBefore(mocks.copy)
    expect(mocks.copy).toHaveBeenCalledWith(sender.id, bytes, { ticket: 42 })
  })

  it('refuses the source path and never copies if writing the file fails', async() => {
    expect(await beginPngExport(sender, { ...request, pathname: '/tmp/image.png' })).toBe('failed')
    mocks.save.mockRejectedValueOnce(new Error('Write failed'))
    const job = await beginPngExport(sender, request)
    if (typeof job === 'string') throw new Error(job)
    expect(await finishPngExport(sender, job.id, 'html')).toBe('failed')
    expect(mocks.copy).not.toHaveBeenCalled()
    expect(mocks.cancel).toHaveBeenCalledWith(sender.id, 42)
  })

  it('keeps the destination private and only accepts one response from the requesting window', async() => {
    const job = await beginPngExport(sender, { target: 'code', action: 'copy' })
    if (typeof job === 'string') throw new Error(job)
    const other = { id: 8 } as WebContents
    expect(await finishPngExport(other, job.id, 'html')).toBe('canceled')
    expect(await finishPngExport(sender, job.id, 'html')).toBe('copied')
    expect(await finishPngExport(sender, job.id, 'html')).toBe('canceled')
    expect(mocks.dialog).not.toHaveBeenCalled()
    expect(mocks.copy).toHaveBeenCalledOnce()
  })
})
