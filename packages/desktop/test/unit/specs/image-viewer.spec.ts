// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Menu, MenuItem } from 'electron'
import {
  imageBaseline,
  imageFileInfo,
  imageResponse,
  listSiblingImages,
  readImageFileBytes,
  resolveSiblingImagePath
} from 'main_renderer/filesystem/imageReader'
import { shouldCancelViewerRequest, type ViewerRequestCheck } from 'main_renderer/ipc/viewerRequestGuard'
import { applyReadingMenu } from 'main_renderer/menu/readingMode'
import { DocumentRegistry } from 'main_renderer/applicationState/documentRegistry'
import { createFileLocation } from 'main_renderer/applicationState/identity'
import { dirtyRecord } from '../fixtures/startupState'
import {
  compareImageNames,
  formatImageFileSize,
  imageFormatLabel,
  imageViewerMime,
  isImageViewerPath,
  isTransparentImagePath
} from '@shared/imageViewer'
import { isCodePath, usesSourceView } from '@shared/sourceView'

const SAMPLE_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8cf000002050102a729995a0000000049454e44ae426082',
  'hex'
)

function fakeMenu(ids: string[]): { menu: Menu; items: Map<string, MenuItem> } {
  const items = new Map<string, MenuItem>()
  const make = (id: string, submenu?: MenuItem[]): MenuItem => {
    const item = {
      id,
      type: 'normal',
      enabled: true,
      checked: false,
      submenu: submenu ? { items: submenu } : undefined
    } as unknown as MenuItem
    items.set(id, item)
    return item
  }
  const exportChildren = ['file.export-file-png', 'file.export-file-pdf', 'file.export-file-window-png'].map(id => make(id))
  make('fileExportMenuItem', exportChildren)
  for (const id of ids) {
    if (!items.has(id)) make(id)
  }
  const menu = {
    getMenuItemById: (id: string) => items.get(id) ?? null
  } as unknown as Menu
  return { menu, items }
}

describe('read-only image viewer files', () => {
  let folder: string
  let imagePath: string
  let version: string

  beforeEach(async() => {
    folder = await mkdtemp(join(tmpdir(), 'am-image-reader-'))
    imagePath = join(folder, '湖畔 风景 #1 %20.PNG')
    await writeFile(imagePath, SAMPLE_PNG)
    version = (await imageFileInfo(imagePath)).fileVersion
  })

  afterEach(async() => {
    await rm(folder, { recursive: true, force: true })
  })

  function read(method = 'GET', signal = new AbortController().signal) {
    const request = new Request('am-photo://reader/photo.png', { method })
    return imageResponse(request, imagePath, version, 'image/png', signal)
  }

  it('distinguishes viewable images from code, markdown, PDF and undecodable formats', () => {
    for (const ext of ['jpg', 'jpeg', 'png', 'apng', 'gif', 'webp', 'avif', 'bmp', 'ico', 'svg', 'JPG', 'PNG']) {
      const sample = `/tmp/photo.${ext}`
      expect(isImageViewerPath(sample)).toBe(true)
      expect(imageViewerMime(sample)).not.toBe('')
      expect(imageFormatLabel(sample)).toBe(ext.toUpperCase())
      expect(isCodePath(sample)).toBe(false)
      expect(usesSourceView({ pathname: sample, readOnly: true }, true)).toBe(false)
    }
    for (const sample of ['note.png.md', 'doc.pdf', 'photo.heic', 'photo.heif', 'scan.tiff', 'scan.tif', 'README', '']) {
      expect(isImageViewerPath(sample)).toBe(false)
      expect(imageViewerMime(sample)).toBe('')
    }
    expect(isTransparentImagePath('a.png')).toBe(true)
    expect(isTransparentImagePath('a.webp')).toBe(true)
    expect(isTransparentImagePath('a.svg')).toBe(true)
    expect(isTransparentImagePath('a.jpg')).toBe(false)
    expect(isTransparentImagePath('a.jpeg')).toBe(false)
    expect(isTransparentImagePath('a.bmp')).toBe(false)
  })

  it('sorts image names naturally and deterministically, and formats file sizes', () => {
    const names = ['img10.png', 'img2.png', 'img1.png', 'IMG1.png', 'img20.png']
    expect([...names].sort(compareImageNames)).toEqual(['IMG1.png', 'img1.png', 'img2.png', 'img10.png', 'img20.png'])
    expect(compareImageNames('img2.png', 'img10.png')).toBeLessThan(0)
    expect(compareImageNames('IMG1.png', 'img1.png')).toBeLessThan(0)
    expect(formatImageFileSize(512)).toBe('512 B')
    expect(formatImageFileSize(900426)).toBe('879 KB')
    expect(formatImageFileSize(2_621_440)).toBe('2.50 MB')
  })

  it('serves images with strict sandbox headers and stops serving after modification or abort', async() => {
    const response = await read()
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/png')
    expect(response.headers.get('content-security-policy')).toBe("default-src 'none'")
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('referrer-policy')).toBe('no-referrer')
    expect(response.headers.get('content-length')).toBe(String(SAMPLE_PNG.length))
    expect(Buffer.from(await response.arrayBuffer())).toEqual(SAMPLE_PNG)

    const head = await read('HEAD')
    expect(head.status).toBe(200)
    expect(head.body).toBeNull()

    const post = await read('POST')
    expect(post.status).toBe(405)

    const canceled = await read('GET', AbortSignal.abort())
    expect(canceled.status).toBe(410)

    await writeFile(imagePath, Buffer.concat([SAMPLE_PNG, Buffer.from([0])]))
    const stale = await read()
    expect(stale.status).toBe(410)
  })

  it('rejects empty files and directories and reads verified bytes for copy', async() => {
    const emptyPath = join(folder, 'empty.png')
    await writeFile(emptyPath, Buffer.alloc(0))
    await expect(imageFileInfo(emptyPath)).rejects.toThrow()
    await expect(imageFileInfo(folder)).rejects.toThrow()

    const bytes = await readImageFileBytes(imagePath)
    expect(bytes.mime).toBe('image/png')
    expect(Buffer.from(bytes.data)).toEqual(SAMPLE_PNG)
  })

  it('lists sibling images in natural order and blocks path traversal or cross-directory symlinks', async() => {
    await writeFile(join(folder, 'a10.jpg'), SAMPLE_PNG)
    await writeFile(join(folder, 'a2.webp'), SAMPLE_PNG)
    await writeFile(join(folder, 'notes.md'), '# hello')
    await writeFile(join(folder, 'unsupported.heic'), 'x')
    await mkdir(join(folder, 'nested.png'))

    const siblings = await listSiblingImages(join(folder, 'a2.webp'))
    const expected = ['a2.webp', 'a10.jpg', '湖畔 风景 #1 %20.PNG'].sort(compareImageNames)
    expect(siblings.files).toEqual(expected)
    expect(siblings.index).toBe(expected.indexOf('a2.webp'))

    await expect(resolveSiblingImagePath(imagePath, 'a2.webp')).resolves.toBe(join(folder, 'a2.webp'))
    await expect(resolveSiblingImagePath(imagePath, '../escape.png')).resolves.toBeNull()
    await expect(resolveSiblingImagePath(imagePath, 'sub/a2.webp')).resolves.toBeNull()
    await expect(resolveSiblingImagePath(imagePath, 'notes.md')).resolves.toBeNull()

    const outsideDir = await mkdtemp(join(tmpdir(), 'am-image-outside-'))
    try {
      const outsideImg = join(outsideDir, 'secret.png')
      await writeFile(outsideImg, SAMPLE_PNG)
      const escapeLinkPath = join(folder, 'escape-link.png')
      const nonImageLinkPath = join(folder, 'non-image-link.png')
      const validLinkPath = join(folder, 'alias-link.png')
      let linked = false
      try {
        await symlink(outsideImg, escapeLinkPath)
        await symlink(join(folder, 'notes.md'), nonImageLinkPath)
        await symlink(join(folder, 'a2.webp'), validLinkPath)
        linked = true
      } catch {
        // Windows without Developer Mode may disallow creating file symlinks.
      }
      if (linked) {
        const withLinks = await listSiblingImages(join(folder, 'a2.webp'))
        expect(withLinks.files).not.toContain('escape-link.png')
        expect(withLinks.files).not.toContain('non-image-link.png')
        expect(withLinks.files).toContain('alias-link.png')
        await expect(resolveSiblingImagePath(imagePath, 'escape-link.png')).resolves.toBeNull()
        await expect(resolveSiblingImagePath(imagePath, 'non-image-link.png')).resolves.toBeNull()
        await expect(resolveSiblingImagePath(imagePath, 'alias-link.png')).resolves.toBe(validLinkPath)
      }
    } finally {
      await rm(outsideDir, { recursive: true, force: true })
    }
  })

  it('enforces am-pdf and am-photo owner guards simultaneously without overwriting either scheme', () => {
    const guards = new Map<string, ViewerRequestCheck>([
      ['am-pdf:', details => details.webContentsId === 10 && details.resourceType !== 'mainFrame'],
      ['am-photo:', details => details.webContentsId === 20 && details.resourceType === 'image']
    ])

    expect(shouldCancelViewerRequest(guards, { url: 'am-pdf://id/doc.pdf', webContentsId: 10, resourceType: 'subFrame' })).toBe(false)
    expect(shouldCancelViewerRequest(guards, { url: 'am-pdf://id/doc.pdf', webContentsId: 20, resourceType: 'subFrame' })).toBe(true)
    expect(shouldCancelViewerRequest(guards, { url: 'am-pdf://id/doc.pdf', webContentsId: 10, resourceType: 'mainFrame' })).toBe(true)

    expect(shouldCancelViewerRequest(guards, { url: 'am-photo://id/a.png', webContentsId: 20, resourceType: 'image' })).toBe(false)
    expect(shouldCancelViewerRequest(guards, { url: 'am-photo://id/a.png', webContentsId: 10, resourceType: 'image' })).toBe(true)
    for (const resourceType of ['mainFrame', 'subFrame', 'xhr', 'script', 'stylesheet', 'other'] as const) {
      expect(shouldCancelViewerRequest(guards, { url: 'am-photo://id/a.png', webContentsId: 20, resourceType })).toBe(true)
    }
  })

  it('keeps image checkpoint metadata read-only, rejects dirty updates, and replaces baselines on A→B navigation', async() => {
    const registry = new DocumentRegistry()
    const { document, ownerWindowId } = dirtyRecord()
    const baselineA = await imageBaseline(imagePath)
    const imageDoc = {
      ...document,
      title: '湖畔 风景 #1 %20.PNG',
      readOnly: true,
      resource: { kind: 'file' as const, location: createFileLocation(imagePath), pendingCreation: false },
      content: { kind: 'disk' as const, baseline: baselineA }
    }
    registry.register(ownerWindowId, imageDoc, '')
    const metadata = {
      id: imageDoc.id,
      content: imageDoc.content,
      saveFormat: imageDoc.saveFormat,
      readOnly: true,
      view: null
    }
    expect(registry.prepare(ownerWindowId, metadata).entry.snapshot.content).toEqual(imageDoc.content)
    expect(() => registry.prepare(ownerWindowId, { ...metadata, readOnly: false })).toThrow()
    expect(() => registry.prepare(ownerWindowId, metadata, { documentId: imageDoc.id, contentRevision: 1, markdown: 'x' })).toThrow()

    const pathB = join(folder, 'second-larger.png')
    await writeFile(pathB, Buffer.concat([SAMPLE_PNG, Buffer.alloc(1024, 7)]))
    const baselineB = await imageBaseline(pathB)
    expect(baselineB.sizeBytes).not.toBe(baselineA.sizeBytes)
    expect(baselineB.fileVersion).not.toBe(baselineA.fileVersion)

    const locationB = createFileLocation(pathB)
    registry.relocate(imageDoc.id, locationB, 'second-larger.png', undefined, baselineB)

    const current = registry.get(imageDoc.id)
    const saved = registry.savedDocuments().get(imageDoc.id)
    const storedBaseline = registry.baseline(imageDoc.id)
    const pending = registry.pendingRecords(Date.now())

    expect(current.title).toBe('second-larger.png')
    expect(current.resource).toEqual({ kind: 'file', location: locationB, pendingCreation: false })
    expect(current.content).toEqual({ kind: 'disk', baseline: baselineB })
    expect(saved?.resource).toEqual({ kind: 'file', location: locationB, pendingCreation: false })
    expect(saved?.content).toEqual({ kind: 'disk', baseline: baselineB })
    expect(storedBaseline).toEqual(baselineB)
    expect(pending).toHaveLength(1)
    expect(pending[0]).toMatchObject({
      documentId: imageDoc.id,
      document: {
        title: 'second-larger.png',
        resource: { kind: 'file', location: locationB },
        content: { kind: 'disk', baseline: baselineB }
      }
    })
  })

  it('disables editing, export, print and find menus for images while keeping PDF find enabled', () => {
    const { menu, items } = fakeMenu([
      'readOnlyModeMenuItem',
      'fileSaveMenuItem',
      'fileSaveAsMenuItem',
      'fileConvertWithPandocMenuItem',
      'filePrintMenuItem',
      'paragraphMenuEntry',
      'formatMenuItem',
      'findMenuItem'
    ])

    applyReadingMenu(menu, true, true, 'image')
    expect(items.get('readOnlyModeMenuItem')?.enabled).toBe(false)
    expect(items.get('fileSaveMenuItem')?.enabled).toBe(false)
    expect(items.get('fileSaveAsMenuItem')?.enabled).toBe(false)
    expect(items.get('filePrintMenuItem')?.enabled).toBe(false)
    expect(items.get('file.export-file-pdf')?.enabled).toBe(false)
    expect(items.get('file.export-file-window-png')?.enabled).toBe(true)
    expect(items.get('paragraphMenuEntry')?.enabled).toBe(false)
    expect(items.get('formatMenuItem')?.enabled).toBe(false)
    expect(items.get('findMenuItem')?.enabled).toBe(false)

    applyReadingMenu(menu, false)
    applyReadingMenu(menu, true, true, 'pdf')
    expect(items.get('findMenuItem')?.enabled).toBe(true)
    expect(items.get('fileSaveMenuItem')?.enabled).toBe(false)
  })
})
