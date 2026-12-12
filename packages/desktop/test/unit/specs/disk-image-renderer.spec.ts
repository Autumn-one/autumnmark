import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { diskImageThreshold } from '@shared/diskImage'
import { LARGE_FILE_RECOVERY_CHARS } from '@shared/largeFile'
import { embedImage, embedTransferredImage, isEmbeddedImageUrl } from '@/util/embedImage'
import { copyImageSource, diskImageFile, diskImagePath, diskImageUrl, resolveDiskImagePreview } from '@/util/diskImage'
import { VideoAttachments } from '@/util/videoAttachments'

const digest = 'a'.repeat(64)
const marker = `data:image/png;am-size=${diskImageThreshold};base64,~ami-${digest}~`

function host() {
  const invoke = vi.fn()
  const readFile = vi.fn()
  const writeText = vi.fn()
  const getPathForFile = vi.fn().mockReturnValue('')
  vi.stubGlobal('window', {
    path: path.win32,
    fileUtils: { stat: async() => ({ size: diskImageThreshold }), readFile },
    electron: {
      paths: { userData: 'C:/data #/settings' }, ipcRenderer: { invoke },
      webUtils: { getPathForFile }, clipboard: { writeText }
    }
  })
  return { invoke, readFile, writeText, getPathForFile }
}

afterEach(() => vi.unstubAllGlobals())

describe('large image attachments', () => {
  it('does not trust a full-length attachment before the main process verifies the checksum at EOF', async() => {
    const { invoke, readFile } = host()
    const bad = marker.replace(String(diskImageThreshold), '4')
    invoke.mockResolvedValueOnce({ id: 'reader', bytes: new Uint8Array([1, 2, 3, 4]) })
      .mockRejectedValueOnce(new Error('Embedded image checksum mismatch'))
      .mockResolvedValueOnce(null)
    await expect(diskImageFile(bad)).rejects.toThrow('checksum mismatch')
    expect(invoke).toHaveBeenNthCalledWith(2, 'mt::media::read-image', { op: 'next', id: 'reader' })
    expect(readFile).not.toHaveBeenCalled()
    invoke.mockResolvedValueOnce({ id: 'reader', bytes: new Uint8Array([1, 2]) })
      .mockResolvedValueOnce({ id: 'reader', bytes: new Uint8Array([3, 4]) })
      .mockResolvedValueOnce(null)
    const file = await diskImageFile(bad)
    expect(file).toMatchObject({ size: 4, type: 'image/png' })
  })

  it('passes file paths and remote URLs to the importer without copying their bytes through renderer IPC', async() => {
    const { invoke, readFile, getPathForFile } = host()
    const file = new File([], 'large.png', { type: 'image/png' })
    Object.defineProperty(file, 'size', { value: diskImageThreshold })
    const pathname = path.win32.resolve('C:/folder/large.png')
    getPathForFile.mockReturnValue(pathname)
    invoke.mockResolvedValue(marker)
    expect(await embedImage(pathname)).toBe(marker)
    expect(await embedImage(file)).toBe(marker)
    expect(await embedImage('https://example.org/large.png')).toBe(marker)
    expect(await embedImage(marker)).toBe(marker)
    expect(invoke.mock.calls).toEqual([
      ['mt::media::import-image', pathname],
      ['mt::media::import-image', pathname],
      ['mt::media::import-image', 'https://example.org/large.png']
    ])
    expect(isEmbeddedImageUrl(marker)).toBe(true)
    expect(readFile).not.toHaveBeenCalled()
  })

  it('accounts for earlier unsaved edits when deciding whether a dropped image fits in a page draft', async() => {
    const { invoke, getPathForFile } = host()
    const pathname = 'C:/images/shot.png'
    getPathForFile.mockReturnValue(pathname)
    invoke.mockResolvedValue(marker)
    const image = new File([new Uint8Array(1024 * 1024)], 'shot.png', { type: 'image/png' })
    const tab = { pathname: 'C:/note.md', largeFileEdits: 'x'.repeat(LARGE_FILE_RECOVERY_CHARS - image.size) }
    expect(await embedTransferredImage(image, tab)).toBe(marker)
    expect(invoke).toHaveBeenCalledWith('mt::media::import-image', pathname)
    expect(await embedTransferredImage(image, { pathname: tab.pathname })).toMatch(/^data:image\/png;base64,A/)
  })

  it.each([false, true])('stages a browser blob in bounded chunks and cleans up on failure (%s)', async fail => {
    const { invoke } = host()
    const file = new File([], 'pasted.png', { type: 'image/png' })
    Object.defineProperty(file, 'size', { value: diskImageThreshold + 3 })
    vi.spyOn(file, 'slice').mockImplementation((start = 0, end = file.size) =>
      Object.assign(new Blob(), { arrayBuffer: async() => new ArrayBuffer(Math.min(end, file.size) - start) }))
    const ops: string[] = []
    let received = 0
    invoke.mockImplementation(async(channel: string, request: { op: string; bytes: Uint8Array; id: string }) => {
      expect(channel).toBe('mt::media::stage-image')
      ops.push(request.op)
      if (request.op !== 'begin') expect(request.id).toBe('session')
      if (request.op === 'append') {
        if (fail) throw new Error('interrupted')
        expect(request.bytes.length).toBeLessThanOrEqual(1024 * 1024)
        received += request.bytes.length
      }
      return request.op === 'finish' ? marker : 'session'
    })
    if (fail) {
      await expect(embedImage(file)).rejects.toThrow('interrupted')
      expect(ops).toEqual(['begin', 'append', 'cancel'])
    } else {
      expect(await embedImage(file)).toBe(marker)
      expect(ops.at(-1)).toBe('finish')
      expect(received).toBe(file.size)
    }
  })

  it('resolves local previews, keeps the save reference and copies actual Base64 on demand', async() => {
    const { invoke, writeText } = host()
    const url = 'file:///C:/data%20%23/settings/image-attachments/' + digest + '.png'
    expect(diskImagePath(marker)).toBe(path.win32.join('C:/data #/settings/image-attachments', digest + '.png'))
    expect(diskImageUrl(marker)).toBe(url)
    expect(await resolveDiskImagePreview(marker)?.load()).toBe(url)
    const content = `![photo](${marker})`
    const attachments = new VideoAttachments()
    expect(attachments.externalText(content)).toBe(`![photo](${url})`)
    expect(attachments.expand(content)).toBe(content)
    expect(attachments.wordCount(marker).all).toBe('data:image/png;base64,'.length)
    invoke.mockResolvedValue(true)
    expect(await copyImageSource(marker)).toBe(true)
    expect(invoke).toHaveBeenCalledWith('mt::media::copy-image-base64', marker)
    expect(writeText).not.toHaveBeenCalled()
    await copyImageSource('data:image/png;base64,YQ==')
    expect(writeText).toHaveBeenCalledWith('data:image/png;base64,YQ==')
  })
})
