import { projectedNote } from '../flashcards/projection'
import { createHash } from 'node:crypto'
import type { BigIntStats } from 'node:fs'
import { lstat, open, realpath, stat } from 'node:fs/promises'
import { LARGE_FILE_PREPARE_SAVE_BYTES } from '@shared/largeFile'
import { prepareCompactTextSave, type CompactTextSave } from './compactTextSave'
import { stageFileChunks, writeChunk } from './index'
import {
  bufferedDraftSnapshot, compactTextChunks, compactTextSize, type LargeFileSource, type PreparedCompactWrite
} from './largeFile'

function sameFile(a: BigIntStats, b: BigIntStats) {
  return b.isFile() && b.nlink === 1n && a.dev === b.dev && a.ino === b.ino && a.size === b.size &&
    a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs && a.mode === b.mode && a.uid === b.uid && a.gid === b.gid
}

export async function stageCompactText(plan: CompactTextSave, signal: AbortSignal): Promise<PreparedCompactWrite | undefined> {
  const { pathname } = plan.source
  const original = await stat(pathname, { bigint: true })
  if (!original.ino || original.nlink !== 1n || plan.patches.length > 128) return
  signal.throwIfAborted()
  const size = compactTextSize(plan)
  const digest = createHash('sha256')
  const withheld = new Set(plan.patches.map(patch => patch.encoded))
  const staged = await stageFileChunks(pathname, compactTextChunks(plan, signal), undefined, {
    digest, withheld, minimumBytes: size, reserveBytes: 64 * 1024 ** 2
  })
  try {
    signal.throwIfAborted()
    const initial = await lstat(staged.temporary, { bigint: true })
    if (!initial.ino || !initial.isFile() || initial.size !== BigInt(size)) throw new Error('Incomplete temporary document')
    const sha256 = digest.digest('hex')
    const check = (expected: BigIntStats, current: BigIntStats) => {
      if (!sameFile(expected, current)) throw new Error('The temporary document changed during save.')
    }
    return {
      discard: staged.discard,
      async publish(verify) {
        const verifyTarget = async() => {
          await verify()
          const target = await realpath(pathname)
          const current = await stat(target, { bigint: true })
          if (target !== staged.target || !sameFile(original, current)) throw new Error('The file changed on disk during save.')
        }
        await verifyTarget()
        check(initial, await lstat(staged.temporary, { bigint: true }))
        const file = await open(staged.temporary, 'r+')
        try {
          check(initial, await file.stat({ bigint: true }))
          let delta = 0
          for (const { startByte, endByte, encoded } of plan.patches) {
            await writeChunk(file, encoded, startByte + delta)
            delta += encoded.length - (endByte - startByte)
          }
          await file.sync()
        } finally {
          await file.close()
        }
        const filled = await lstat(staged.temporary, { bigint: true })
        if (filled.dev !== initial.dev || filled.ino !== initial.ino || filled.size !== initial.size)
          throw new Error('The temporary document changed during save.')
        await staged.replace(async() => {
          await verifyTarget()
          check(filled, await lstat(staged.temporary, { bigint: true }))
        })
        return sha256
      }
    }
  } catch (error) {
    await staged.discard()
    throw error
  }
}

interface Preparation {
  windowId: string
  documentId: string
  source: LargeFileSource
  draft: string
  timer: ReturnType<typeof setTimeout>
  controller: AbortController
  work?: Promise<PreparedCompactWrite | undefined>
}

function matches(pending: Preparation, source: LargeFileSource, draft: string) {
  return pending.source.pathname === source.pathname && pending.source.media === source.media &&
    pending.source.baseline.fileVersion === source.baseline.fileVersion && pending.draft === draft
}

/** At most one speculative copy per app. Never reserve the document's write lock while the user is typing. */
export class CompactSavePreparation {
  private _pending?: Preparation
  private _retryAfter = 0

  schedule(windowId: string, documentId: string, source: LargeFileSource, draft: string) {
    if (!source.media?.compactOnly || source.encoding !== 'utf16le' || !source.bom ||
      source.baseline.sizeBytes < LARGE_FILE_PREPARE_SAVE_BYTES || !draft) {
      void this.cancel(windowId, documentId)
      return
    }
    if (this._pending?.documentId === documentId && this._pending.windowId === windowId && matches(this._pending, source, draft)) return
    void this.cancel()
    const delay = Math.max(450, this._retryAfter - Date.now())
    const controller = new AbortController()
    const timer = setTimeout(() => this._start(pending), delay)
    const pending: Preparation = { windowId, documentId, source, draft, timer, controller }
    this._pending = pending
  }

  private _start(pending: Preparation) {
    if (pending.work || pending !== this._pending) return
    clearTimeout(pending.timer)
    pending.timer = setTimeout(() => {
      if (this._pending === pending) void this.cancel()
    }, 120_000)
    pending.work = this._prepare(pending.source, pending.draft, pending.controller.signal).catch(() => undefined)
  }

  async prepareNow(windowId: string, documentId: string) {
    const pending = this._pending
    if (pending?.windowId !== windowId || pending.documentId !== documentId) return
    this._start(pending)
    await pending.work
  }

  private async _prepare(source: LargeFileSource, draft: string, signal: AbortSignal) {
    if (bufferedDraftSnapshot(draft)) return
    const plan = await prepareCompactTextSave(await projectedNote(source), draft)
    if (plan) return stageCompactText(plan, signal)
  }

  async cancel(windowId?: string, documentId?: string) {
    const pending = this._pending
    if (!pending || (windowId && pending.windowId !== windowId) || (documentId && pending.documentId !== documentId)) return
    this._pending = undefined
    clearTimeout(pending.timer)
    if (!pending.work) return
    // A pause between keystrokes must not trigger a gigabyte write on every checkpoint.
    this._retryAfter = Date.now() + 10_000
    pending.controller.abort()
    const prepared = await pending.work
    await prepared?.discard().catch(() => {})
  }

  async take(documentId: string, plan: CompactTextSave) {
    const pending = this._pending
    if (!pending || pending.documentId !== documentId) return
    const { source, projection } = plan
    if (!matches(pending, source, projection.savedDraft)) {
      await this.cancel(undefined, documentId)
      return
    }
    this._pending = undefined
    clearTimeout(pending.timer)
    return pending.work
  }
}
