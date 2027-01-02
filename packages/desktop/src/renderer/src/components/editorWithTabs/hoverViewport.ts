import type { IDocumentContext, IIdleDocumentPrewarm, Muya, parseMarkdownWithSourceOffsets } from '@muyajs/core'
import type { IFileState } from '@shared/types/files'
import { HOVER_BUILD_LIMIT_MS, HOVER_SLICE_MS, type TabHover } from '@/services/tabHover'
import { prefetchViewportLanguages } from '@/services/tabPrewarm'
import { hoverBlocks, MAX_HOVER_BLOCKS } from '@/services/hoverBlocks'
import { recordTabHover } from '@/services/tabSwitchPerf'
import { selectMarkdownViewport, type MarkdownViewportRange, type viewportFolds } from './largeFileText'

type Parsed = ReturnType<typeof parseMarkdownWithSourceOffsets>
type WindowSlice = { markdown: string }

interface HoverOptions {
  file: IFileState
  hover: TabHover
  editor: Muya
  view: Muya
  source: boolean
  context: IDocumentContext
  window: WindowSlice
  prepared: Parsed
  folds?: ReturnType<typeof viewportFolds>
  target: number
  layoutKey?: () => object
  syntheticTable?: boolean
  wanted: () => boolean
  outside: (range: MarkdownViewportRange) => { before: Parsed['state']; after: Parsed['state'] }
  canPreview: (range: MarkdownViewportRange) => boolean
}

export interface HoverViewport {
  id: string
  window: WindowSlice
  range: MarkdownViewportRange
  matches: (window: WindowSlice, range: MarkdownViewportRange, offset: number, file: IFileState) => boolean
  stop: () => void
  cancel: () => void
}

const MAX_CHARS = 16_384

export function prepareHoverViewport(options: HoverOptions): HoverViewport | undefined {
  const { hover, editor, view, source, context, window, prepared, folds, target, file, layoutKey, wanted } = options
  const { id, pathname, readOnly } = file
  const container = view.domNode
  const body = source ? editor.domNode.closest('.document-body') : container
  const width = container.clientWidth
  const height = body?.clientHeight
  if (!width || !height || !prepared.state.length || view.isEditingLocked || view.editor.isComposing) return
  const scale = globalThis.devicePixelRatio
  const layout = layoutKey?.()
  const validLayout = () => layout === layoutKey?.() && scale === globalThis.devicePixelRatio &&
    width === container.clientWidth && height === body?.clientHeight
  const font = Math.max(12, Number(editor.options.fontSize) || 16)
  const range = selectMarkdownViewport(
    prepared.state, prepared.offsets, window.markdown.length, target,
    source ? Math.max(240, height * 2.25) : Math.max(200, height), font * 1.6,
    source ? 60 : Math.max(30, Math.floor(width * 0.65 / (font * 0.55))),
    source ? { mode: 'source' } : { options: editor.options, folds }
  )
  const { first, end, startOffset, endOffset } = range
  const markdown = window.markdown.slice(startOffset, endOffset)
  void prefetchViewportLanguages(markdown, hover.resourceSignal)
  if (end - first > MAX_HOVER_BLOCKS || markdown.length > MAX_CHARS || (source && !options.canPreview(range))) return
  const state = prepared.state.slice(first, end)
  const selected = hoverBlocks(state, !range.table && !options.syntheticTable)
  if (!selected.size) return
  const outside = options.outside(range)
  if (outside.before.length + outside.after.length > MAX_HOVER_BLOCKS) return
  const references = [...outside.before, ...outside.after]
  if (references.reduce((chars, block) => chars + (block.name === 'paragraph' ? block.text.length : 0), 0) > MAX_CHARS) return
  let frame = 0
  let elapsed = 0
  let task: IIdleDocumentPrewarm | null = null
  let cancelled = false
  const stop = () => cancelAnimationFrame(frame)
  const cancel = () => {
    if (cancelled) return
    cancelled = true
    stop()
    task?.cancel()
    task = null
  }
  const advance = () => {
    if (cancelled || !wanted() || !validLayout() || view.editor.isComposing || view.isEditingLocked) {
      cancel()
      return
    }
    const start = performance.now()
    try {
      task ??= view.createIdleDocumentPrewarm({
        id, context, markdown, readOnly: source || !!readOnly,
        viewport: { key: range, state, ...outside },
        selectBlocks: () => selected,
        onDiscard: () => recordTabHover('disposed', id)
      })
      if (!task) {
        cancel()
        return
      }
      const done = task.advance(() => HOVER_SLICE_MS - (performance.now() - start))
      const spent = performance.now() - start
      elapsed += spent
      recordTabHover('buildMs', id, spent)
      if (done && !task.ready) {
        cancel()
      } else if (done) {
        hover.ready = true
        recordTabHover('built', id)
      } else if (elapsed >= HOVER_BUILD_LIMIT_MS) {
        // No more speculative CPU time. A click can still adopt the finished prefix before pointerleave.
        recordTabHover('paused', id)
      } else {
        frame = requestAnimationFrame(advance)
      }
    } catch {
      cancel()
    }
  }
  hover.ready = false
  frame = requestAnimationFrame(advance)
  return {
    id, window, range, stop, cancel,
    matches: (actual, slice, offset, next) => !cancelled && window === actual && target === offset &&
      id === next.id && pathname === next.pathname && readOnly === next.readOnly &&
      first === slice.first && end === slice.end && startOffset === slice.startOffset && endOffset === slice.endOffset &&
      validLayout()
  }
}
