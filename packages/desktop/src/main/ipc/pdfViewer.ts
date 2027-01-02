import { app, ipcMain, protocol, type WebContents, type WebFrameMain } from 'electron'
import { randomUUID } from 'node:crypto'
import { realpath } from 'node:fs/promises'
import path from 'node:path'
import { isPdfPath, type PdfSource } from '@shared/pdf'
import type { FileLocation } from '@shared/types/applicationState'
import { pdfResponse, pdfVersion } from '../filesystem/pdfReader'
import { registerViewerRequestGuard } from './viewerRequestGuard'

interface PdfAccess {
  id: string
  owner: WebContents
  url: string
  path: string
  version: string
  controller: AbortController
}

const scheme = 'am-pdf:'
const viewer = 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/'

function insidePdf(frame: WebFrameMain | null | undefined): boolean {
  while (frame && !frame.detached) {
    if (frame.url.startsWith(scheme) || frame.url.startsWith(viewer)) return true
    frame = frame.parent
  }
  return false
}

export class PdfViewer {
  private readonly access = new Map<string, PdfAccess>()
  private readonly pending = new Map<string, symbol>()
  private readonly searches = new WeakMap<WebContents, { id: string; request: number }>()

  revoke(id: string) {
    this.pending.delete(id)
    const entry = this.access.get(id)
    if (!entry) return
    this.access.delete(id)
    entry.controller.abort()
    if (this.searches.get(entry.owner)?.id === id) this.stopSearch(entry.owner)
  }

  private stopSearch(owner: WebContents) {
    this.searches.delete(owner)
    if (!owner.isDestroyed()) owner.stopFindInPage('clearSelection')
  }

  private lookup(raw: string) {
    const url = raw.split('#', 1)[0]
    for (const entry of this.access.values()) {
      if (entry.url === url) return entry
    }
  }

  register(location: (owner: WebContents, id: string) => FileLocation | undefined) {
    app.on('web-contents-created', (_, contents) => {
      contents.once('destroyed', () => {
        for (const [id, entry] of this.access) {
          if (entry.owner === contents) this.revoke(id)
        }
      })
      contents.on('will-frame-navigate', event => {
        if (event.url.startsWith(scheme)) {
          if (event.isMainFrame || this.lookup(event.url)?.owner !== contents || event.initiator !== contents.mainFrame)
            event.preventDefault()
        } else if (!event.url.startsWith(viewer) && (insidePdf(event.frame) || insidePdf(event.initiator))) {
          event.preventDefault()
        }
      })
      contents.on('found-in-page', (_, result) => {
        const search = this.searches.get(contents)
        if (search?.request === result.requestId && result.finalUpdate)
          contents.send('mt::pdf::matches', search.id, result.activeMatchOrdinal, result.matches)
      })
    })

    // protocol.handle has no sender information. Check the owner before Chromium dispatches the request.
    registerViewerRequestGuard(scheme, details => {
      const entry = this.lookup(details.url)
      return !!entry && entry.owner.id === details.webContentsId && details.resourceType !== 'mainFrame'
    })

    void app.whenReady().then(() => {
      protocol.handle('am-pdf', async request => {
        const entry = this.lookup(request.url)
        if (!entry) return new Response(null, { status: 404 })
        const response = await pdfResponse(request, entry.path, entry.version, entry.controller.signal)
          .catch(() => new Response(null, { status: 410 }))
        if (response.status === 410 && this.access.get(entry.id) === entry && !entry.owner.isDestroyed()) {
          this.revoke(entry.id)
          entry.owner.send('mt::pdf::changed', entry.id)
        }
        return response
      })
    })

    ipcMain.handle('mt::pdf::open', async(event, id: string): Promise<PdfSource> => {
      const owner = event.sender
      const file = location(owner, id)
      if (event.senderFrame !== owner.mainFrame || !file || !isPdfPath(file.path) || !isPdfPath(file.canonicalPath))
        throw new Error('PDF unavailable')
      this.revoke(id)
      const request = Symbol()
      this.pending.set(id, request)
      try {
        const target = await realpath(file.path)
        if (path.relative(file.canonicalPath, target)) return { error: 'invalid' }
        const version = await pdfVersion(target)
        if (owner.isDestroyed() || this.pending.get(id) !== request || location(owner, id)?.canonicalPath !== file.canonicalPath)
          return { error: 'missing' }
        const url = `am-pdf://${randomUUID()}/${encodeURIComponent(path.basename(file.path))}`
        this.access.set(id, { id, owner, path: target, version, url, controller: new AbortController() })
        return { url }
      } catch (error) {
        return { error: (error as NodeJS.ErrnoException).code === 'ENOENT' ? 'missing' : 'invalid' }
      } finally {
        if (this.pending.get(id) === request) this.pending.delete(id)
      }
    })
    ipcMain.handle('mt::pdf::find', (event, id: string, text: string, forward: boolean, next: boolean) => {
      const owner = event.sender
      if (event.senderFrame !== owner.mainFrame || this.access.get(id)?.owner !== owner ||
        typeof text !== 'string' || text.length > 1024) return
      if (!text) {
        if (this.searches.get(owner)?.id === id) this.stopSearch(owner)
        return
      }
      const request = owner.findInPage(text, { forward, findNext: !next })
      this.searches.set(owner, { id, request })
    })
  }
}
