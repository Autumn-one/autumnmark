import { noteBody } from '@shared/flashcards/trailer'
import { watch, type Ref } from 'vue'
import { LARGE_FILE_PAGE_BYTES } from '@shared/largeFile'
import { diskImageReferences } from '@shared/diskImage'
import type { FileWordCount, IFileState } from '@shared/types/files'
import { smallTextLimit, wordCounterBuilt } from '@shared/wordCount'
import { documentVideos } from '@/util/videoAttachments'

// A split inside a private attachment marker would expose its ID to the counter.
function chunkEnd(text: string, start: number) {
  const end = start + smallTextLimit
  if (end >= text.length) return text.length
  const from = end - 256
  const edge = text.slice(from, end + 256)
  for (const pattern of [diskImageReferences(), /\uE200[\uE300-\uE3FF]{16}\uE201/g]) {
    for (const match of edge.matchAll(pattern)) {
      if (match.index < 256 && match.index + match[0].length > 256) return from + match.index
    }
  }
  const last = text.charCodeAt(end - 1)
  return last >= 0xd800 && last <= 0xdbff ? end - 1 : end
}

export async function countMemory(
  id: string, text: string, signal: AbortSignal, progress?: (percent: number) => void
): Promise<FileWordCount | null> {
  text = noteBody(text)
  const videos = documentVideos(id)
  if (text.length <= smallTextLimit) return videos.wordCount(text)
  if (!wordCounterBuilt || signal.aborted) return null
  const worker = new Worker(new URL('./wordCount.worker.ts', import.meta.url), { type: 'module' })
  let timer: ReturnType<typeof setTimeout> | undefined
  let abort: (() => void) | undefined
  try {
    return await new Promise<FileWordCount | null>(resolve => {
      let offset = 0
      abort = () => resolve(null)
      signal.addEventListener('abort', abort, { once: true })
      worker.onerror = worker.onmessageerror = abort
      const send = () => {
        clearTimeout(timer)
        timer = setTimeout(() => resolve(null), 30_000)
        const end = chunkEnd(text, offset)
        worker.postMessage({ text: videos.countText(text.slice(offset, end)), last: end === text.length })
        offset = end
      }
      worker.onmessage = ({ data }: MessageEvent<FileWordCount | null>) => {
        if (signal.aborted) return
        if (data) resolve(data)
        else {
          try {
            progress?.(Math.floor(offset * 100 / text.length))
            send()
          } catch {
            resolve(null)
          }
        }
      }
      send()
    })
  } finally {
    clearTimeout(timer)
    if (abort) signal.removeEventListener('abort', abort)
    worker.terminate()
  }
}

let selection: AbortController | undefined
export function cancelSelectionCount() {
  selection?.abort()
  selection = undefined
}

export function countSelection(id: string, text: string, publish: (value: FileWordCount | null) => void) {
  cancelSelectionCount()
  text = noteBody(text)
  if (text.length <= smallTextLimit) {
    try {
      publish(documentVideos(id).wordCount(text))
    } catch {
      publish(null)
    }
    return
  }
  publish(null)
  const task = new AbortController()
  selection = task
  void countMemory(id, text, task.signal).then(result => {
    if (task === selection) publish(result)
  }).catch(() => {
    if (task === selection) publish(null)
  })
}

async function countDisk(file: IFileState, signal: AbortSignal, progress: (percent: number) => void) {
  const { id, largeFileVersion, largeFileEdits } = file
  if (!largeFileVersion || largeFileEdits === undefined) return null
  const ipc = window.electron.ipcRenderer
  const request = crypto.randomUUID()
  const stop = ipc.on('mt::large-file::word-count-progress', (_event, key, percent) => {
    if (key === request && !signal.aborted) progress(percent)
  })
  const abort = () => {
    void ipc.invoke('mt::large-file::cancel-word-count', id, request).catch(() => {})
  }
  signal.addEventListener('abort', abort, { once: true })
  try {
    return await ipc.invoke('mt::large-file::word-count', id, largeFileVersion, largeFileEdits, request)
  } finally {
    signal.removeEventListener('abort', abort)
    stop()
  }
}

export function retryWordCount(file: IFileState) {
  file.wordCountRetry = (file.wordCountRetry ?? 0) + 1
}

// A three-page document may fit in the middle window but not at either end.
// Keep the same disk request across scrolling, independent of the visible slice.
function diskCount(file: IFileState) {
  return file.largeFileEdits !== undefined && ((file.largeFileSizeBytes ?? 0) > 2 * LARGE_FILE_PAGE_BYTES ||
    !file.bufferedDocumentComplete || file.markdown.length > smallTextLimit)
}

// Viewports come and go independently of the tab. These keys borrow the tab's
// strings without concatenating another copy of a draft or in-memory document.
const completed = new WeakMap<IFileState, { version?: string; edits?: string; text?: string }>()
const slowVersions = new WeakMap<IFileState, string>()
const running = new WeakMap<IFileState, AbortController>()

export function needsBackgroundCount(file: IFileState) {
  return diskCount(file) || file.markdown?.length > smallTextLimit
}

export function useDocumentWordCount(pane: Ref<IFileState | null>, active: Ref<boolean>) {
  watch([
    () => pane.value, () => active.value, () => pane.value?.largeFileVersion, () => pane.value?.largeFileSaving,
    () => pane.value?.largeFileEdits, () => pane.value?.wordCountRetry,
    () => pane.value && !diskCount(pane.value) ? noteBody(pane.value.markdown) : undefined
  ] as const, ([file, enabled, version, saving, edits, retry, text], previous, onCleanup) => {
    if (!file) return
    const manual = file === previous[0] && retry !== previous[5]
    const last = completed.get(file)
    if (!manual && last && file.wordCountState === 'ready' &&
        last.version === version && last.edits === edits && last.text === text) return
    completed.delete(file)
    const publish = (count: FileWordCount) => {
      completed.set(file, { version, edits, text })
      file.wordCount = count
      file.wordCountState = 'ready'
      file.wordCountProgress = undefined
    }
    if (text !== undefined && text.length <= smallTextLimit) {
      try {
        publish(documentVideos(file.id).wordCount(text))
      } catch {
        file.wordCountState = 'failed'
      }
      return
    }
    if (!enabled && running.has(file)) return
    file.wordCountProgress = undefined
    if (!enabled || saving) {
      file.wordCountState = undefined
      return
    }
    if (!wordCounterBuilt) {
      file.wordCountState = 'missing'
      return
    }
    const disk = text === undefined
    if (disk && !version) {
      file.wordCountState = 'failed'
      return
    }
    if (disk && version === slowVersions.get(file) && edits && !manual) {
      file.wordCountState = 'deferred'
      return
    }
    file.wordCountState = 'pending'
    const task = new AbortController()
    running.set(file, task)
    const current = () => running.get(file) === task
    const progress = (percent: number) => {
      if (current()) file.wordCountProgress = percent
    }
    let started: number | undefined
    const slow = () => started !== undefined && performance.now() - started > 3000
    const run = async() => {
      started = performance.now()
      try {
        const response = disk ? await countDisk(file, task.signal, progress) : undefined
        const count = disk ? response?.result : await countMemory(file.id, text, task.signal, progress)
        if (!current()) return
        if (disk && version && !response?.cached && slow()) slowVersions.set(file, version)
        else slowVersions.delete(file)
        if (count) publish(count)
        else file.wordCountState = 'failed'
      } catch {
        if (current()) file.wordCountState = 'failed'
      } finally {
        if (current()) running.delete(file)
      }
    }
    const delay = edits || !file.isSaved ? 600 : 75
    const timer = setTimeout(() => { void run() }, manual ? 0 : delay)
    onCleanup(() => {
      clearTimeout(timer)
      task.abort()
      if (!current()) return
      running.delete(file)
      if (disk && version && slow() && file.largeFileEdits !== edits) slowVersions.set(file, version)
      if (file.wordCountState === 'pending') {
        file.wordCountState = undefined
        file.wordCountProgress = undefined
      }
    })
  }, { immediate: true })
}
