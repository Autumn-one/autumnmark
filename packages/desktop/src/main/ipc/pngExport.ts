import path from 'node:path'
import { BrowserWindow, dialog, type WebContents } from 'electron'
import log from 'electron-log'
import type { PngPreparation, PngRequest, PngResult } from '@shared/types/pngExport'
import { writeFile } from '../filesystem'
import { assertExportDestination, sanitizeFilename } from '../filesystem/exportDestination'
import { PngSizeError, renderExportPng } from '../filesystem/pngExport'
import { getPath } from '../utils'
import { beginImageCopy, cancelImageCopy, writeClipboardImage } from './clipboardImage'

interface PendingPng {
  id: number
  request: PngRequest
  destination?: string
  ticket?: number | null
}

// Only the main process keeps the chosen path. A renderer can finish its own request once.
const pending = new WeakMap<WebContents, Map<number, PendingPng>>()
let nextId = 0

async function chooseDestination(sender: WebContents, job: PendingPng): Promise<void> {
  const { request } = job
  const win = BrowserWindow.fromWebContents(sender)
  if (!win || request.target === 'code') return
  const { pathname, title } = request
  const folder = pathname ? path.dirname(pathname) : getPath('documents')
  const name = request.target === 'window' ? 'AutumnMark' : sanitizeFilename(pathname ? path.parse(pathname).name : title)
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    defaultPath: path.join(folder, name + '.png'),
    filters: [{ name: 'PNG', extensions: ['png'] }]
  })
  if (canceled || !filePath || sender.isDestroyed()) return
  job.destination = /\.png$/i.test(filePath) ? filePath : filePath + '.png'
  await assertExportDestination(pathname, job.destination)
  if (request.action === 'saveAndCopy') {
    // Copying a path in the save dialog must not invalidate the later image copy.
    job.ticket = await beginImageCopy(sender.id).catch(() => null)
  }
}

function releaseTicket(owner: number, job: PendingPng): void {
  if (job.ticket != null) cancelImageCopy(owner, job.ticket)
}

export async function beginPngExport(sender: WebContents, request: PngRequest): Promise<PngPreparation> {
  if (!request || !['document', 'window', 'code'].includes(request.target) ||
    !['copy', 'save', 'saveAndCopy'].includes(request.action) ||
    (request.target === 'code' && request.action !== 'copy')) return 'failed'
  const owner = sender.id
  const jobs = pending.get(sender) ?? new Map<number, PendingPng>()
  pending.set(sender, jobs)
  const job: PendingPng = { id: ++nextId, request }
  try {
    if (request.action === 'copy') {
      job.ticket = await beginImageCopy(owner)
    } else if (request.target === 'document') {
      await chooseDestination(sender, job)
    }
    if (sender.isDestroyed()) {
      releaseTicket(owner, job)
      return 'canceled'
    }
    if (request.action === 'copy' && !job.ticket) return 'copyFailed'
    if (request.target === 'document' && request.action !== 'copy' && !job.destination) return 'canceled'
    jobs.set(job.id, job)
    return { id: job.id }
  } catch (error) {
    releaseTicket(owner, job)
    log.error('Could not prepare PNG export', error)
    return 'failed'
  }
}

async function captureWindow(sender: WebContents): Promise<Buffer> {
  // The operating system normally paints the backdrop behind transparent title bars.
  const key = await sender.insertCSS(`
    html { background: var(--editorBgColor, white) !important; }
    .mt-notification { visibility: hidden !important; }
  `, { cssOrigin: 'user' })
  try {
    await sender.executeJavaScript(`Promise.race([
      new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      new Promise(resolve => setTimeout(resolve, 500))
    ])`)
    const image = await sender.capturePage()
    return image.toPNG()
  } finally {
    if (!sender.isDestroyed()) await sender.removeInsertedCSS(key)
  }
}

export async function finishPngExport(sender: WebContents, id: number, html: string | null): Promise<PngResult> {
  const jobs = pending.get(sender)
  const job = jobs?.get(id)
  if (!jobs || !job) return 'canceled'
  jobs.delete(id)
  const owner = sender.id
  const { request } = job
  let saved = false
  try {
    if (html === null) return 'canceled'
    if (typeof html !== 'string' || (request.target !== 'window' && !html)) return 'failed'
    const png = request.target === 'window' ? await captureWindow(sender) : await renderExportPng(html)
    if (!png.length) throw new Error('Empty PNG')
    if (sender.isDestroyed()) return 'canceled'
    if (request.action !== 'copy') {
      if (request.target === 'window') await chooseDestination(sender, job)
      if (!job.destination) return 'canceled'
      await assertExportDestination(request.pathname, job.destination)
      await writeFile(job.destination, png)
      saved = true
      if (request.action === 'save') return 'saved'
    }
    if (!job.ticket || sender.isDestroyed()) return saved ? 'savedCopyFailed' : 'copyFailed'
    const copied = await writeClipboardImage(owner, png, { ticket: job.ticket })
    if (!copied) return saved ? 'savedCopyFailed' : 'copyFailed'
    return saved ? 'savedAndCopied' : 'copied'
  } catch (error) {
    log.error('PNG export failed', error)
    if (saved) return 'savedCopyFailed'
    return error instanceof PngSizeError ? 'tooLarge' : 'failed'
  } finally {
    releaseTicket(owner, job)
  }
}
