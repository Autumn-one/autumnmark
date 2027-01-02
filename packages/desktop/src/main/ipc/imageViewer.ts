import { app, ipcMain, protocol, type WebContents } from 'electron'
import { randomUUID } from 'node:crypto'
import { realpath } from 'node:fs/promises'
import path from 'node:path'
import {
  isImageViewerPath,
  type ImageBytesResult,
  type ImageNavigateResult,
  type ImageOpenResult,
  type ImageSiblingsResult
} from '@shared/imageViewer'
import type { FileLocation } from '@shared/types/applicationState'
import {
  imageFileInfo,
  imageResponse,
  listSiblingImages,
  readImageFileBytes
} from '../filesystem/imageReader'
import { registerViewerRequestGuard } from './viewerRequestGuard'

interface ImageAccess {
  id: string
  owner: WebContents
  url: string
  path: string
  version: string
  mime: string
  controller: AbortController
}

const scheme = 'am-photo:'

export class ImageViewer {
  private readonly access = new Map<string, ImageAccess>()
  private readonly pending = new Map<string, symbol>()

  revoke(id: string): void {
    this.pending.delete(id)
    const entry = this.access.get(id)
    if (!entry) return
    this.access.delete(id)
    entry.controller.abort()
  }

  private lookup(raw: string): ImageAccess | undefined {
    const url = raw.split('#', 1)[0]
    for (const entry of this.access.values()) {
      if (entry.url === url) return entry
    }
    return undefined
  }

  register(
    location: (owner: WebContents, id: string) => FileLocation | undefined,
    navigate: (owner: WebContents, id: string, targetName: string) => Promise<ImageNavigateResult>
  ): void {
    app.on('web-contents-created', (_, contents) => {
      contents.once('destroyed', () => {
        for (const [id, entry] of this.access) {
          if (entry.owner === contents) this.revoke(id)
        }
      })
      contents.on('will-frame-navigate', event => {
        if (event.url.startsWith(scheme)) event.preventDefault()
      })
    })

    registerViewerRequestGuard(scheme, details => {
      const entry = this.lookup(details.url)
      return !!entry &&
        entry.owner.id === details.webContentsId &&
        details.resourceType === 'image'
    })

    void app.whenReady().then(() => {
      protocol.handle('am-photo', async request => {
        const entry = this.lookup(request.url)
        if (!entry) return new Response(null, { status: 404 })
        const response = await imageResponse(request, entry.path, entry.version, entry.mime, entry.controller.signal)
          .catch(() => new Response(null, { status: 410 }))
        if (response.status === 410 && this.access.get(entry.id) === entry && !entry.owner.isDestroyed()) {
          this.revoke(entry.id)
          entry.owner.send('mt::image::changed', entry.id)
        }
        return response
      })
    })

    ipcMain.handle('mt::image::open', async(event, id: string): Promise<ImageOpenResult> => {
      const owner = event.sender
      const file = location(owner, id)
      if (
        event.senderFrame !== owner.mainFrame ||
        !file ||
        !isImageViewerPath(file.path) ||
        !isImageViewerPath(file.canonicalPath)
      ) {
        throw new Error('Image unavailable')
      }
      this.revoke(id)
      const request = Symbol()
      this.pending.set(id, request)
      try {
        const target = await realpath(file.path)
        if (path.relative(file.canonicalPath, target)) return { error: 'invalid' }
        const info = await imageFileInfo(target)
        if (
          owner.isDestroyed() ||
          this.pending.get(id) !== request ||
          location(owner, id)?.canonicalPath !== file.canonicalPath
        ) {
          return { error: 'missing' }
        }
        const url = `am-photo://${randomUUID()}/${encodeURIComponent(path.basename(file.path))}`
        this.access.set(id, {
          id,
          owner,
          path: target,
          version: info.fileVersion,
          mime: info.mime,
          url,
          controller: new AbortController()
        })
        return { url, sizeBytes: info.sizeBytes, mime: info.mime, format: info.format }
      } catch (error) {
        return { error: (error as NodeJS.ErrnoException).code === 'ENOENT' ? 'missing' : 'invalid' }
      } finally {
        if (this.pending.get(id) === request) this.pending.delete(id)
      }
    })

    ipcMain.handle('mt::image::siblings', async(event, id: string): Promise<ImageSiblingsResult> => {
      const owner = event.sender
      const file = location(owner, id)
      if (
        event.senderFrame !== owner.mainFrame ||
        !file ||
        !isImageViewerPath(file.path) ||
        !isImageViewerPath(file.canonicalPath)
      ) {
        throw new Error('Image unavailable')
      }
      try {
        return await listSiblingImages(file.path)
      } catch {
        return { files: [], index: -1 }
      }
    })

    ipcMain.handle('mt::image::navigate', async(event, id: string, targetName: string): Promise<ImageNavigateResult> => {
      const owner = event.sender
      if (event.senderFrame !== owner.mainFrame || typeof id !== 'string' || typeof targetName !== 'string') {
        throw new Error('Image unavailable')
      }
      return navigate(owner, id, targetName)
    })

    ipcMain.handle('mt::image::read-bytes', async(event, id: string): Promise<ImageBytesResult> => {
      const owner = event.sender
      const file = location(owner, id)
      if (
        event.senderFrame !== owner.mainFrame ||
        !file ||
        !isImageViewerPath(file.path) ||
        !isImageViewerPath(file.canonicalPath)
      ) {
        return { ok: false, error: 'Image unavailable' }
      }
      try {
        const target = await realpath(file.path)
        if (path.relative(file.canonicalPath, target)) return { ok: false, error: 'Image unavailable' }
        const { mime, data } = await readImageFileBytes(target)
        return { ok: true, mime, data }
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      }
    })
  }
}
