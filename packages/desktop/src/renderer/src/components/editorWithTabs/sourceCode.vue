<template>
  <TranslationButton
    v-if="preferencesStore.translationEnabled && preferencesStore.translationButton && isActivePane && !translation && sourceCode"
    :root="sourceCodeContainer"
    @translate="translateSelection()"
  />
  <SelectionTranslationPopover
    v-if="translation"
    :key="translationKey"
    :root="sourceCodeContainer"
    :target="translation"
    @close="translation = null"
  />
  <div
    ref="sourceCodeContainer"
    class="source-code"
    :class="{
      'source-virtual': virtualSource,
      'source-large-file': usesMarkdownViewport(currentTab) && currentTab?.bufferedViewportPartial !== false
    }"
    @scroll.passive="handleScroll"
    @click="handleCaretClick"
    @keydown.capture="handleSourceKeydown"
    @beforeinput.capture="emit('largeFileBeforeInput', $event)"
    @pointerdown.capture="emit('largeFilePointerDown', $event)"
    @wheel.capture.passive="handleSourceWheel"
    @compositionstart.capture="recordComposition"
    @compositionend.capture="recordComposition"
    @compositionend="sourceQuickInsert?.compositionEnd($event.data)"
    @contextmenu.capture="showContextMenu"
    @paste.capture="handleSourceClipboard"
    @drop.capture="dropEmbeddedImage"
    @copy.capture="handleSourceClipboard"
    @cut.capture="handleSourceClipboard"
    @dragstart="expandVideoDrag"
  />
  <details
    v-if="currentTab?.cardTrailer"
    class="cards-source"
  >
    <summary>autumnmark:cards v1</summary>
    <pre>{{ currentTab.cardTrailer }}</pre>
  </details>
</template>

<script setup lang="ts">
import { Transaction } from '@codemirror/state'
import { noteBody } from '@shared/flashcards/trailer'
import { selectionCards } from '@/contextMenu/study'
import TranslationButton from './translationButton.vue'
import SelectionTranslationPopover from './selectionTranslationPopover.vue'
import type { TranslationTarget } from './translationTarget'
import {
  registerSourceView,
  captureSourceHistory,
  restoreSourceHistory
} from '../../services/documentMode'
import { computed, ref, shallowRef, markRaw, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useEditorStore } from '@/store/editor'
import { usePreferencesStore } from '@/store/preferences'

import { registerSourceViewState, documentViewChanged } from '@/services/documentViewState'
import { markBufferedEditor, markTabSwitchEditor, markTabSwitchScroll, markTabSwitchToc } from '@/services/tabSwitchPerf'
import { MarkdownParserWorker } from '@/services/markdownParserWorker'
import { LARGE_TAB_MARKDOWN_CHARS } from '@/services/tabPrewarm'
import { scrollSourceEditorToLine } from '@/util/sourceModeToc'
import { applySourceHeadingAction, isSourceHeadingAction } from '@/util/sourceHeading'
import { sectionEdit, type BeginOutlineMove } from '@/util/outlineMove'
import { emojiTrigger, type EmojiRequest } from './emojiTrigger'
import type { HeadingLinkRequest } from '@/util/headingLinks'
import { findDocumentImages, findEmbeddedDrawings, getMarkdownOutline, headingLinkAt } from '@muyajs/core'
import { getMarkdownToStateOptions } from '@muyajs/core/state/markdownToState'
import { storeToRefs } from 'pinia'
import type * as CodeMirror from '@/codeMirror'
import { usesMarkdownViewport, viewportEditingLocked, type IFileState } from '@shared/types/files'
import type { LargeFileSourceAnchor, LargeFileSourceScroll, LargeFileSourceWindow } from './largeFileViewport'
import codeMirror, { setCursorAtFirstLine, setTextDirection } from '../../codeMirror'
import { embeddedImageDestination, findPastedImageSources, getClipboardImageFile, imageDocumentMarkdown, spreadsheetText, standaloneImageSource, imageToMarkdown } from '@muyajs/core'
import type { IEmbeddedImageEdit } from '@muyajs/core'
import { installEmbeddedImages } from '../../codeMirror/embeddedImages'
import { embedTransferredImage, readClipboardImage } from '@/util/embedImage'
import { readPasteText } from '@/services/documentWarning'
import { embedDocumentImages } from '@/services/pastedImages'
import { prepareCleanMarkdownForAi, restoreCleanMarkdownFromAi } from '@/services/cleanMarkdownClipboard'
import { videoFromTransfer } from '@muyajs/core'
import { pickVideo, videoMarkdown } from '@/util/video'
import { countSelection } from '@/services/wordCount'
import { documentVideos } from '@/util/videoAttachments'
import notice from '@/services/notification'
import { adjustCursor, isWindows } from '../../util'
import { getSourceExtraKeys } from '../../codeMirror/keybindings'
import bus from '../../bus'
import { t } from '@/i18n'
import { getDocumentLocationMenuItems } from '@/contextMenu/fileLocation'
import { isDocumentBackground, isNestedEditorControl } from '@/contextMenu/documentBackground'
import { drawingInsertionAt } from '@/util/drawingInsertion'
import { resolveDrawingPath } from '@/util/drawingPaths'
import type { EditMarkdown } from '@shared/markdownEdits'
import { popupContextMenu, type ContextMenuItem } from '@/contextMenu/popupMenu'
import { oneDarkThemes, railscastsThemes, themePaletteId } from 'common/theme'
import { isSourceCaretClick, type SourceScrollView } from './splitScroll'
import { createSourceFormatToolbar, scheduleToolbarRead } from './sourceFormatToolbar'
import { createSourceQuickInsert } from './sourceQuickInsert'
import { splitTaskChanges, type SplitTaskRequest } from './splitTasks'
import { SourceSearch } from './sourceSearch'
import { codeLanguageForPath, isCodeMode, usesSourceView } from '@shared/sourceView'
import type { ToolbarAction, ToolbarState } from './formatToolbarCommands'
import { getMuyaLocale } from '@/util/muyaLocale'

interface MuyaIndexCursorLike {
  anchor: CodeMirror.Position
  focus: CodeMirror.Position
}

const emit = defineEmits<{
  editEmbeddedImage: [image: IEmbeddedImageEdit, event?: MouseEvent]
  headingLink: [request: HeadingLinkRequest | null]
  largeFileScroll: [position: LargeFileSourceScroll]
  largeFileEdit: [revision: number, markdown: string]
  largeFileSelection: [revision: number, anchor: number, focus: number]
  largeFileKeydown: [event: KeyboardEvent]
  largeFileBeforeInput: [event: InputEvent]
  largeFileClipboard: [event: ClipboardEvent]
  largeFilePointerDown: [event: PointerEvent]
  largeFileSelectAll: []
  copyBufferedForAi: [selection: string]
  largeFileComposition: [composing: boolean, text?: string]
  largeFileWheel: [event: WheelEvent, pane: HTMLElement, previous: number]
  largeFileUndo: [redo: boolean]
}>()
const props = defineProps<{
  mindMapOpen?: boolean
  resolveImage: (image: string | File) => Promise<string> | undefined
  mediaMenuItems: ContextMenuItem[]
  paneId?: string
  file?: IFileState | null
  markdown?: string
  muyaIndexCursor?: unknown
  textDirection: string
  largeFileWindow?: LargeFileSourceWindow
  bufferedSelection?: () => { cut: boolean; local: boolean; paste(): Promise<void> } | undefined
  formatToolbarExpanded?: boolean
}>()

const editorStore = useEditorStore()
const preferencesStore = usePreferencesStore()

const sourceCodeContainer = ref<HTMLDivElement | null>(null)
const virtualSource = ref(false)
const VIRTUAL_SOURCE_LINES = 1500

const editor = shallowRef<CodeMirror.Editor | null>(null)
const sourceSearch = shallowRef<SourceSearch>()
const sourceComposing = ref(false)
const formatToolbarVersion = ref(0)
const sourceToolbar = createSourceFormatToolbar()
let sourceQuickInsert: ReturnType<typeof createSourceQuickInsert> | undefined
const viewDestroyed = ref(false)
const tabId = ref<string | null>(null)
const MAX_INACTIVE_DOCS = 8
const cmDocsByTab = new Map<string, CodeMirror.Doc>()
const bufferedDocs = new Map<string, { key: object; doc: CodeMirror.Doc }>()
const sourceViewByTab = new Map<string, {
  top: number
  markdown?: string
  selection?: NonNullable<CodeMirror.Doc['state']>['selection']
}>()
let resizeObserver: ResizeObserver | undefined
let releaseViewState: (() => void) | undefined
let releaseEmbeddedImages: (() => void) | undefined
let stopActiveBusListeners: (() => void) | null = null
let stopCursorActivity: (() => void) | null = null
let applyingDiskText = false
let loadedLargeFile: LargeFileSourceWindow | undefined
let followBufferedEnd = false
let pendingLargeFileScroll: { frame: number; view?: LargeFileSourceWindow } | undefined
let appliedLargeFileTop: number | undefined
let previousLargeFileTop = 0
let pendingCaretClick: string | undefined
let caretClickListener: { id: string; notify: () => void } | undefined

const {
  theme,
  sourceCodeLineNumbers,
  texMathDollars,
  texMathGfm,
  texMathSingleBackslash,
  texMathDoubleBackslash
} = storeToRefs(preferencesStore)
const paneId = computed(() => props.paneId ?? 'pane-1')
const translation = shallowRef<TranslationTarget | null>(null)
const translationKey = ref(0)
const isActivePane = computed(() => !editorStore.activePaneId || editorStore.activePaneId === paneId.value)
const currentTab = computed<IFileState | null>(() =>
  props.file !== undefined
    ? props.file
    : (typeof editorStore.getPaneActiveFile === 'function'
        ? editorStore.getPaneActiveFile(paneId.value)
        : editorStore.currentFile)
)
const codeLanguage = computed(() => codeLanguageForPath(currentTab.value?.pathname))
const codeFile = computed(() => codeLanguage.value !== null)
const paneSourceMode = computed(() =>
  typeof editorStore.isPaneSourceMode === 'function'
    ? editorStore.isPaneSourceMode(paneId.value)
    : preferencesStore.isSourceMode
)
const sourceView = computed(() => usesSourceView(currentTab.value, paneSourceMode.value))
const sourceCode = computed(() => sourceView.value && !codeFile.value)
const sourceIndentUnit = computed(() => preferencesStore.tabSize ?? 4)

const sourceToolbarOptions = computed(() => ({
  ...getMarkdownToStateOptions(preferencesStore),
  frontMatter: props.largeFileWindow?.startsDocument ?? true,
  preserveLeadingEmptyParagraphs: props.largeFileWindow?.startsDocument ?? true,
  preserveTrailingEmptyParagraphs: props.largeFileWindow?.endsDocument ?? true,
  frontmatterType: preferencesStore.frontmatterType,
  locale: getMuyaLocale(preferencesStore.language),
  cjkEmphasis: preferencesStore.cjkEmphasis,
  superSubScript: preferencesStore.superSubScript,
  highlightSyntax: preferencesStore.highlightSyntax,
  inlineDiff: preferencesStore.inlineDiff,
  bulletListMarker: preferencesStore.bulletListMarker,
  orderListDelimiter: preferencesStore.orderListDelimiter,
  listIndentation: preferencesStore.listIndentation,
  preferLooseListItem: preferencesStore.preferLooseListItem,
  disableHtml: !preferencesStore.isHtmlEnabled
}))

function recordComposition(event: CompositionEvent): void {
  if (isNestedEditorControl(event.target)) return
  const composing = event.type === 'compositionstart'
  sourceComposing.value = composing
  if (composing) sourceQuickInsert?.close()
  emit('largeFileComposition', composing, event.data)
}

function handleSourceKeydown(event: KeyboardEvent): void {
  if (isNestedEditorControl(event.target)) return
  sourceQuickInsert?.keydown(event)
  if (!event.defaultPrevented) emit('largeFileKeydown', event)
}

function formatToolbarTarget() {
  const cm = editor.value
  const tab = currentTab.value
  const bounds = formattingBounds()
  // Pure source windows skip syntax-context parsing, so mid-document slices cannot detect an unclosed opening block.
  if (!sourceCode.value || !cm || !tab || tab.id !== tabId.value || tab.modeChanging || viewDestroyed.value ||
      sourceComposing.value || sourceReadOnly() ||
      bounds && (bounds.syntax?.prefix || (!bounds.startsDocument && !bounds.syntax))) return
  return cm
}

function formattingBounds() {
  const tab = currentTab.value
  return usesMarkdownViewport(tab) && tab?.bufferedViewportPartial !== false ? props.largeFileWindow : undefined
}

const formatToolbarState = shallowRef<ToolbarState | null>(null)
watch(
  [() => props.formatToolbarExpanded, formatToolbarVersion, sourceToolbarOptions, formatToolbarTarget],
  ([expanded, , options, cm], _, onCleanup) => {
    // Keep the last selection until the first scheduled read after the IME commits.
    if (expanded && sourceComposing.value) return
    if (!expanded || !cm) {
      formatToolbarState.value = null
      return
    }
    const cancel = scheduleToolbarRead(() => {
      if (formatToolbarTarget() === cm) formatToolbarState.value = sourceToolbar.read(cm, options, formattingBounds())
    })
    onCleanup(cancel)
  },
  { flush: 'post' }
)

function emojiRequest(): EmojiRequest | undefined {
  const cm = formatToolbarTarget()
  if (!cm?.hasFocus() || cm.somethingSelected() || cm.listSelections().length !== 1) return
  const doc = cm.getDoc()
  const end = cm.getCursor()
  const text = cm.getLine(end.line)
  const trigger = emojiTrigger(text, end.ch)
  if (!trigger) return
  sourceQuickInsert?.close()
  return {
    rect: cm.cursorCoords(end, 'window'),
    finish(value) {
      if (formatToolbarTarget() !== cm || cm.getDoc() !== doc || cm.getLine(end.line) !== text) return
      if (value) {
        cm.setSelection({ line: end.line, ch: end.ch - trigger.length }, end)
        cm.replaceSelection(value, 'end', 'quick-insert')
      }
      cm.focus()
    }
  }
}

function runFormatToolbarAction(action: ToolbarAction): void {
  const cm = formatToolbarTarget()
  if (!cm) return
  if (action.kind === 'symbol') {
    const state = sourceToolbar.read(cm, sourceToolbarOptions.value, formattingBounds())
    if (!state?.symbols) return
    cm.replaceSelection(action.value, 'end', 'format-toolbar')
    cm.focus()
    return
  }
  if (action.kind === 'image') {
    const state = sourceToolbar.read(cm, sourceToolbarOptions.value, formattingBounds())
    if (state?.image) void pickImage()
    return
  }
  sourceToolbar.apply(cm, sourceToolbarOptions.value, formattingBounds(), action)
}

function transferredImage(data: DataTransfer | null, bitmap: File | null): File | string | null | undefined {
  if (!data) return
  return standaloneImageSource(data.getData('text/html'), data.getData('text/uri-list') || data.getData('text/plain')) ?? bitmap
}

async function insertMarkup(load: () => Promise<string>, position?: CodeMirror.Position, errorKey = 'embeddedImage.invalid') {
  const cm = editor.value
  const tab = currentTab.value
  if (!cm || !tab || tab.readOnly) return
  const from = cm.setBookmark(position ?? cm.getCursor('from'))
  const to = cm.setBookmark(position ?? cm.getCursor('to'))
  try {
    const markup = await load()
    if (!markup) return
    const start = from.find()
    const end = to.find()
    if (sourceCode.value && start && end && editor.value === cm && !viewDestroyed.value && tabId.value === tab.id && currentTab.value?.id === tab.id && !sourceReadOnly()) {
      cm.replaceRange(markup, start, end, 'embedded-media')
    }
  } catch {
    void notice.notify({ title: t(errorKey), type: 'error' })
  } finally {
    from.clear()
    to.clear()
  }
}

function insertEmbeddedImage(image: File | string, position?: CodeMirror.Position, fallbackBitmap?: File) {
  const tab = currentTab.value
  return insertMarkup(async() => {
    const src = await embedTransferredImage(image, tab, fallbackBitmap)
    const alt = typeof image === 'string' ? '' : image.name.replace(/[\\[\]]/g, '\\$&')
    return imageToMarkdown({ src, alt })
  }, position)
}

function resolvedTransferInput(file: File): File | string {
  const localPath = window.electron?.webUtils?.getPathForFile?.(file) || ''
  return localPath || file
}

function resolvedImageAlt(input: File | string, originalName?: string): string {
  if (typeof input === 'string' && /^data:/i.test(input)) return ''
  const rawName = typeof input === 'string'
    ? window.path.basename(input, window.path.extname(input))
    : (originalName ?? input.name).replace(/\.[^.]+$/, '')
  return (rawName.toLowerCase() === 'image' ? '' : rawName).replace(/[\\[\]]/g, '\\$&')
}

function insertResolvedImage(image: File | string, position?: CodeMirror.Position) {
  const input = typeof image === 'string' ? image : resolvedTransferInput(image)
  const alt = resolvedImageAlt(input, typeof image === 'string' ? undefined : image.name)
  return insertMarkup(async() => {
    const src = await props.resolveImage(input)
    return src ? imageToMarkdown({ src, alt }) : ''
  }, position)
}

function insertSidebarImage(src: unknown) {
  if (sourceCode.value && typeof src === 'string' && currentTab.value && !currentTab.value.readOnly)
    void insertMarkup(async() => imageToMarkdown({ src, alt: '' }))
}

function insertVideo(input: File | string | Promise<string>, position?: CodeMirror.Position) {
  const tab = currentTab.value
  return insertMarkup(async() => {
    const file = await input
    return file ? videoMarkdown(file, tab) : ''
  }, position, 'video.invalid')
}

function pickImage() {
  const tab = currentTab.value
  if (!tab || !formatToolbarTarget()) return
  return insertMarkup(async() => {
    const path = await editorStore.ASK_FOR_IMAGE_PATH()
    if (!path || tab.id !== currentTab.value?.id || !formatToolbarTarget()) return ''
    const src = await props.resolveImage(path)
    return src ? imageToMarkdown({ src, alt: '' }) : ''
  })
}

function handleMediaFormat(type: unknown) {
  if (!sourceCode.value) return
  if (type === 'image') void pickImage()
  if (type === 'video' && !currentTab.value?.readOnly) void insertVideo(pickVideo())
}

function handleParagraphAction(type: unknown) {
  if (!sourceCode.value || !isSourceHeadingAction(type)) return
  const cm = editor.value
  const tab = currentTab.value
  if (!cm || !tab || tab.id !== tabId.value || tab.modeChanging || viewDestroyed.value ||
      sourceComposing.value || sourceReadOnly()) return
  const bounds = formattingBounds()
  applySourceHeadingAction(cm, type, bounds ? {
    startsDocument: bounds.startsDocument,
    prefix: bounds.syntax?.prefix
  } : undefined)
}

function copyVideoSelection(event: ClipboardEvent) {
  const cm = editor.value
  if (!cm || !tabId.value || !event.clipboardData) return
  const selected = cm.somethingSelected()
  if (!selected && !cm.getOption('lineWiseCopyCut')) return
  const ranges = cm.listSelections().map(({ anchor, head }) => selected ? { anchor, head } : {
    anchor: { line: head.line, ch: 0 }, head: { line: head.line + 1, ch: 0 }
  })
  const text = selected ? cm.getSelection() : ranges.map(r => cm.getRange(r.anchor, r.head)).join('\n')
  const expanded = documentVideos(tabId.value).externalText(text)
  if (expanded === text) return
  event.preventDefault()
  event.stopPropagation()
  event.clipboardData.setData('text/plain', expanded)
  if (event.type === 'cut' && !cm.getOption('readOnly')) {
    cm.operation(() => {
      if (!selected) cm.setSelections(ranges)
      cm.replaceSelections(cm.listSelections().map(() => ''), 'start', 'cut')
    })
  }
}

function expandVideoDrag(event: DragEvent) {
  if (codeFile.value || !event.dataTransfer || !tabId.value) return
  const text = event.dataTransfer.getData('text/plain')
  const expanded = documentVideos(tabId.value).externalText(text)
  if (text !== expanded) event.dataTransfer.setData('text/plain', expanded)
}

async function pasteImageDocument(text: string) {
  const cm = editor.value
  const tab = currentTab.value
  if (!cm || !tab || tab.readOnly || cm.getOption('readOnly')) return
  const markdown = documentVideos(tab.id).compact(text.replace(/\r\n?/g, '\n'))
  cm.replaceSelection(markdown, 'end', 'paste')
  const ends = cm.listSelections().map(selection => cm.indexFromPos(selection.head))
  const pasted = cm.getValue()
  const images = findPastedImageSources(pasted).filter(image =>
    ends.some(end => image.start >= end - markdown.length && image.end <= end))
  if (!images.length) return
  const targets = images.map(image => ({
    image,
    marker: cm.markText(cm.posFromIndex(image.start), cm.posFromIndex(image.end))
  }))
  try {
    const converted = await embedDocumentImages(images.map(image => image.src), tab)
    if (viewDestroyed.value || editor.value !== cm || tabId.value !== tab.id || currentTab.value?.readOnly) return
    const live = cm.getValue()
    const destinations = live === pasted ? null : new Map(findPastedImageSources(live).map(item => [item.start, item]))
    cm.operation(() => {
      for (const { marker, image } of targets.reverse()) {
        const range = marker.find()
        const src = converted.get(image.src)
        if (!range || !src || cm.getRange(range.from, range.to) !== pasted.slice(image.start, image.end)) continue
        const destination = destinations ? destinations.get(cm.indexFromPos(range.from)) : image
        if (destination?.src !== image.src) continue
        cm.replaceRange(embeddedImageDestination(destination, src), range.from, range.to, 'embed-pasted-images')
      }
    })
    // Patches on earlier lines can leave the caret stationary, so cursorActivity may never publish them.
    saveContent(cm)
  } finally {
    for (const { marker } of targets) marker.clear()
  }
}

function pasteEmbeddedImage(event: ClipboardEvent) {
  const transfer = event.clipboardData
  const cells = transfer ? spreadsheetText(transfer) : undefined
  if (cells !== undefined) {
    // Let CodeMirror handle native paste, including multiple selections, whenever possible.
    if (!transfer?.getData('text/plain') && editor.value && !sourceReadOnly()) {
      event.preventDefault()
      event.stopPropagation()
      editor.value.replaceSelection(cells, 'end', 'paste')
    }
    return
  }
  const video = videoFromTransfer(transfer)
  if (video) {
    event.preventDefault()
    event.stopPropagation()
    void insertVideo(video)
    return
  }
  const bitmap = getClipboardImageFile(transfer)
  if (!preferencesStore.shouldEmbedImages) {
    const htmlImage = transfer ? standaloneImageSource(transfer.getData('text/html')) : null
    const nonEmbedImage = bitmap ?? (htmlImage && /^data:image\//i.test(htmlImage) ? htmlImage : null)
    if (nonEmbedImage) {
      event.preventDefault()
      event.stopPropagation()
      void insertResolvedImage(nonEmbedImage)
    } else if (transfer && !transfer.getData('text/plain') && !transfer.getData('text/html')) {
      event.preventDefault()
      event.stopPropagation()
      void insertMarkup(async() => {
        const clipped = await readClipboardImage().catch(() => undefined)
        if (!clipped) return ''
        const input = typeof clipped === 'string' ? clipped : resolvedTransferInput(clipped)
        const alt = resolvedImageAlt(input, typeof clipped === 'string' ? undefined : clipped.name)
        const src = await props.resolveImage(input)
        return src ? imageToMarkdown({ src, alt }) : ''
      })
    }
    return
  }
  const markdown = transfer && imageDocumentMarkdown(transfer.getData('text/plain'), transfer.getData('text/html'),
    bitmap, preferencesStore.bulletListMarker)
  if (markdown) {
    event.preventDefault()
    event.stopPropagation()
    void pasteImageDocument(markdown)
    return
  }
  const image = transferredImage(transfer, bitmap)
  if (!image) return
  event.preventDefault()
  event.stopPropagation()
  void insertEmbeddedImage(image, undefined, bitmap ?? undefined)
}

function dropEmbeddedImage(event: DragEvent) {
  if (codeFile.value || !editor.value) return
  const video = videoFromTransfer(event.dataTransfer)
  const bitmap = getClipboardImageFile(event.dataTransfer)
  const image = preferencesStore.shouldEmbedImages
    ? transferredImage(event.dataTransfer, bitmap)
    : bitmap
  if (!video && !image) return
  event.preventDefault()
  event.stopPropagation()
  const position = editor.value.coordsChar({ left: event.clientX, top: event.clientY }, 'window')
  if (video) void insertVideo(video, position)
  else if (image && preferencesStore.shouldEmbedImages) void insertEmbeddedImage(image, position, bitmap ?? undefined)
  else if (image) void insertResolvedImage(image, position)
}

const viewportRevision = () => loadedLargeFile?.viewportRevision

function readMarkdown(id: string, revision?: number): string | undefined {
  if (tabId.value === id && !sourceReadOnly() && revision === viewportRevision())
    return editor.value?.getValue()
}

const editMarkdown: EditMarkdown = (id, prepare, options) => {
  const cm = editor.value
  const markdown = readMarkdown(id, options?.viewportRevision)
  if (!cm || markdown === undefined) throw new Error(t('batchMedia.changed'))
  const edits = prepare(markdown)
  cm.operation(() => {
    for (const edit of edits.reverse()) {
      cm.replaceRange(edit.text, cm.posFromIndex(edit.start), cm.posFromIndex(edit.end), 'document-edit')
    }
  })
  saveContent(cm)
}

function togglePreviewTask(request: SplitTaskRequest): void {
  const cm = editor.value
  const tab = currentTab.value
  if (!cm || !tab || !sourceCode.value || viewDestroyed.value || !isActivePane.value ||
      preferencesStore.editorLayout !== 'split' || preferencesStore.splitPreviewTaskToggle === false ||
      request.paneId !== paneId.value || request.documentId !== tab.id || tab.id !== tabId.value ||
      editorStore.pendingTabSelections[paneId.value] || tab.modeChanging || viewportEditingLocked(tab) ||
      sourceComposing.value || cm.view.composing || sourceReadOnly() || cm.getOption('readOnly') ||
      request.revision !== loadedLargeFile?.revision) return
  const changes = splitTaskChanges(request, cm.getValue(), tab.trimTrailingNewline, preferencesStore.autoCheck)
  if (changes === 'partial') {
    void notice.notify({ type: 'info', message: t('preferences.editor.layout.partialTaskList') })
    return
  }
  if (changes?.length) cm.replaceRanges(changes, 'preview-task')
}

function drawingInsertion(id: string) {
  const cm = editor.value
  const markdown = readMarkdown(id, viewportRevision())
  if (cm && markdown !== undefined) return drawingInsertionAt(markdown, cm.indexFromPos(cm.getCursor()))
}

function findSourceDrawings(markdown: string) {
  const note = currentTab.value
  if (!note || !/excalidraw/i.test(markdown)) return []
  const { id, pathname } = note
  const current = () => !viewDestroyed.value && tabId.value === id && currentTab.value?.id === id
  const images = findDocumentImages(markdown)
  const embedded = findEmbeddedDrawings(markdown, images).map((drawing, index) => ({
    ...drawing.markup,
    label: t('drawing.embedded'),
    open() {
      if (!current()) return
      const { source } = drawing
      if (source !== undefined) bus.emit('drawing::open-embedded', { source, index })
    }
  }))
  const linked = images.flatMap(({ src, markup }) => {
    const path = markup && resolveDrawingPath(src, pathname)
    return path && markup ? [{
      ...markup,
      label: window.path.basename(path),
      open() {
        if (current()) bus.emit('drawing::open-linked', { path, noteId: id })
      }
    }] : []
  })
  return [...embedded, ...linked]
}

function getScrollView(id: string): SourceScrollView | undefined {
  const container = getSourceScroller()
  const cm = editor.value
  if (tabId.value !== id || !container || !cm) return
  return {
    container,
    editor: cm,
    virtual: virtualSource.value,
    reportPosition() {
      if (loadedLargeFile) handleCodeMirrorScroll()
    },
    subscribeToCaretClicks(notify) {
      const listener = { id, notify }
      caretClickListener = listener
      if (pendingCaretClick === id) {
        pendingCaretClick = undefined
        notify()
      }
      return () => {
        if (caretClickListener === listener) caretClickListener = undefined
      }
    }
  }
}

function handleCaretClick(event: MouseEvent) {
  const id = tabId.value
  if (!id || preferencesStore.editorLayout !== 'split' || !isSourceCaretClick(event)) return

  // Clicking a restored caret can leave the selection unchanged and fire no cursorActivity.
  if (caretClickListener?.id === id) caretClickListener.notify()
  else pendingCaretClick = id
}

function getSourceScroller() {
  return virtualSource.value ? editor.value?.getScrollerElement() : sourceCodeContainer.value
}

function getSourceSelection(revision: number) {
  const cm = editor.value
  if (!cm || loadedLargeFile?.revision !== revision || !cm.somethingSelected()) return
  const ranges = cm.listSelections()
  if (ranges.length !== 1) return
  return { anchor: cm.indexFromPos(ranges[0].anchor), focus: cm.indexFromPos(ranges[0].head), text: cm.getSelection() }
}

function setSourceViewport(enabled: boolean) {
  if (virtualSource.value === enabled) return
  virtualSource.value = enabled
  sourceCodeContainer.value?.classList.toggle('source-virtual', enabled)
}

function largeSplitSource(markdown: string): boolean {
  return preferencesStore.editorLayout === 'split' && markdown.length >= LARGE_TAB_MARKDOWN_CHARS
}

function swapSourceDoc(cm: CodeMirror.Editor, doc: CodeMirror.Doc, markdown: string) {
  const virtual = doc.lineCount() >= VIRTUAL_SOURCE_LINES || largeSplitSource(markdown)
  cm.operation(() => {
    setSourceViewport(virtual)
    cm.swapDoc(doc)
    syncSourceLanguage(cm)
  })
}

function restoreTabScroll(id: string) {
  const top = sourceViewByTab.get(id)?.top ?? 0
  const scroller = getSourceScroller()
  if (virtualSource.value) editor.value?.scrollTo(null, top)
  else if (scroller) scroller.scrollTop = top
}

function getBufferedPointerOffset(x: number, y: number): number | undefined {
  const cm = editor.value
  if (!cm) return
  return cm.indexFromPos(cm.coordsChar({ left: x, top: y }, 'window'))
}

function sourceAnchorAtTop(cm: CodeMirror.Editor, top: number): LargeFileSourceAnchor {
  const line = cm.lineAtHeight(top, 'window')
  return { offset: cm.indexFromPos({ line, ch: 0 }), inset: cm.heightAtLine(line, 'window') - top }
}

function getBufferedSourceAnchor(offset: number): LargeFileSourceAnchor | undefined {
  const cm = editor.value
  if (!cm || !loadedLargeFile || loadedLargeFile.documentId !== currentTab.value?.id) return
  const scroller = cm.getScrollerElement()
  const top = scroller.getBoundingClientRect().top + scroller.clientTop
  const coords = cm.charCoords(cm.posFromIndex(offset), 'window')
  if (coords.bottom > top && coords.top < top + cm.getScrollInfo().clientHeight) return sourceAnchorAtTop(cm, top)
}

function stopEndFollow(): void {
  followBufferedEnd = false
  // A new seek supersedes the destination but may still need the first
  // layout measurement for this CodeMirror document.
  if (pendingLargeFileScroll) pendingLargeFileScroll.view = undefined
}

defineExpose({
  mindMapDocument: () => {
    const cm = editor.value
    if (!cm || tabId.value !== currentTab.value?.id) return
    refreshOutline(cm, true)
    return { kind: 'source' as const, markdown: cm.getValue(), headings: editorStore.listToc }
  },
  revealListItem: (line: number) => {
    if (editor.value) scrollSourceEditorToLine(editor.value, line, getSourceScroller())
  },
  restoreMindMapFocus: () => editor.value?.focus(),
  sourceSearch,
  togglePreviewTask,
  drawingInsertion, editMarkdown, getScrollView, getSourceScroller, getSourceSelection, getBufferedPointerOffset, readMarkdown, viewportRevision, selectBufferedRange,
  getBufferedSourceAnchor, stopEndFollow, focusBufferedWindow, composing: sourceComposing,
  formatToolbarState, runFormatToolbarAction, emojiRequest
})

function translateSelection() {
  if (!preferencesStore.translationEnabled) return
  const cm = editor.value
  const tab = currentTab.value
  if (!cm || !tab || !sourceCode.value || tabId.value !== tab.id || viewDestroyed.value) return
  const buffered = props.bufferedSelection?.()
  const snapshot = editorStore.activeSelection
  if (buffered && (snapshot?.mode !== 'buffered' || snapshot.truncated || snapshot.documentId !== tab.id)) return
  const text = buffered ? snapshot?.markdown : cm.getSelection()
  if (!text?.trim()) return
  const { doc, selection } = cm.view.state
  const { from, to } = selection.main
  const rect = cm.view.coordsAtPos(to) ?? cm.getWrapperElement().getBoundingClientRect()
  const viewport = viewportRevision()
  const readOnly = sourceReadOnly()
  const active = () => isActivePane.value && sourceCode.value && currentTab.value?.id === tab.id &&
    tabId.value === tab.id && !tab.modeChanging && editor.value === cm && !viewDestroyed.value &&
    readOnly === sourceReadOnly()
  const valid = () => active() && cm.view.state.doc === doc && viewportRevision() === viewport
  const target: TranslationTarget = { text, rect, active, valid }
  if (!readOnly && !buffered && selection.ranges.length === 1) {
    target.write = (value, below) => {
      if (sourceComposing.value || doc.sliceString(from, to) !== text) throw new Error('stale')
      const end = doc.lineAt(to > from && doc.lineAt(to).from === to ? to - 1 : to).to
      const changes = below ? { from: end, insert: '\n' + value } : { from, to, insert: value }
      cm.view.dispatch({ changes, userEvent: 'input.paste', scrollIntoView: true })
      cm.focus()
    }
  }
  translationKey.value++
  translation.value = target
}

const showContextMenu = (event: MouseEvent): void => {
  const cm = editor.value
  const tab = currentTab.value
  const buffered = props.bufferedSelection?.()
  const background = isDocumentBackground(event)
  if (!cm || !tab || isNestedEditorControl(event.target) || (!buffered && !background && !(sourceCode.value && cm.somethingSelected()))) return
  event.preventDefault()
  event.stopPropagation()
  const hasSelection = !!buffered || cm.somethingSelected()
  const copySelection = (action: 'copy' | 'cut'): void => {
    if (currentTab.value?.id !== tab.id) return
    cm.focus()
    document.execCommand(action)
  }
  popupContextMenu([
    { id: 'cutMenuItem', label: t('contextMenu.cut'), enabled: buffered?.cut ?? (hasSelection && !tab.readOnly), click: () => copySelection('cut') },
    { id: 'copyMenuItem', label: t('contextMenu.copy'), enabled: hasSelection, click: () => copySelection('copy') },
    ...(hasSelection && !codeFile.value ? selectionCards(cm.getSelection()) : []),
    preferencesStore.translationEnabled && sourceCode.value && hasSelection ? { label: t('translation.title'), click: translateSelection } : null,
    ...(codeFile.value ? [] : [{ id: 'copyForAiMenuItem', label: t('contextMenu.copyForAi'), click: () => void handleCopyForAi() }]),
    {
      id: 'pasteMenuItem',
      label: t('contextMenu.paste'),
      enabled: !tab.readOnly && (!buffered || buffered.cut),
      click: async() => {
        if (buffered) {
          if (currentTab.value?.id === tab.id) await buffered.paste()
          return
        }
        const text = await readPasteText()
        if (text === null) return
        if (editor.value !== cm || tabId.value !== tab.id || viewDestroyed.value) return
        const cells = spreadsheetText(text)
        if (codeFile.value || cells !== undefined) {
          if (text && !sourceReadOnly()) cm.replaceSelection(text, 'end', 'paste')
          return
        }
        const restored = restoreCleanMarkdownFromAi(text, cm.getValue(), documentVideos(tab.id))
        if (restored.restoredCount > 0 && !sourceReadOnly()) {
          cm.replaceSelection(restored.text, 'end', 'paste')
          cm.focus()
          return
        }
        if (preferencesStore.shouldEmbedImages && /!\[|<img\b/i.test(text)) {
          await pasteImageDocument(text)
          return
        }
        const video = await readClipboardImage('video').catch(() => undefined)
        if (editor.value !== cm || tabId.value !== tab.id || viewDestroyed.value) return
        if (video) {
          await insertVideo(video)
          return
        }
        if (preferencesStore.shouldEmbedImages) {
          const image = await readClipboardImage().catch(() => undefined)
          if (editor.value !== cm || tabId.value !== tab.id || viewDestroyed.value) return
          if (image) {
            await insertEmbeddedImage(image)
            return
          }
        } else if (!text) {
          const image = await readClipboardImage().catch(() => undefined)
          if (editor.value !== cm || tabId.value !== tab.id || viewDestroyed.value) return
          if (image) {
            await insertResolvedImage(image)
            return
          }
        }
        if (text && editor.value === cm && tabId.value === tab.id && !viewDestroyed.value) {
          cm.replaceSelection(text, 'end', 'paste')
          cm.focus()
        }
      }
    },
    { type: 'separator' },
    ...(background ? [...getDocumentLocationMenuItems(tab), { type: 'separator' }, ...props.mediaMenuItems] : []),
    tab.readOnly || codeFile.value ? null : { id: 'newDrawing', label: t('drawing.insert'), click: () => bus.emit('drawing::insert', { id: tab.id, atCaret: false }) }
  ], { x: event.clientX, y: event.clientY })
}

const isValidMuyaIndexCursor = (cursor: unknown): cursor is MuyaIndexCursorLike => {
  const c = cursor as MuyaIndexCursorLike | null | undefined
  return !!(c && c.anchor && c.focus)
}

watch(
  () => props.textDirection,
  (value, oldValue) => {
    if (value !== oldValue && editor.value) {
      setTextDirection(editor.value, value)
    }
  }
)

watch(sourceCodeLineNumbers, (value) => {
  editor.value?.setOption('lineNumbers', value)
})

watch(sourceIndentUnit, value => {
  editor.value?.setOption('indentUnit', value)
})

// A fresh instance reads these at mount; the watch is for a preference changed
// while the source view is already open (#5446).
const sourceMode = () => codeLanguage.value ?? ({
  name: 'markdown-math' as const,
  texMathDollars: texMathDollars.value,
  texMathGfm: texMathGfm.value,
  texMathSingleBackslash: texMathSingleBackslash.value,
  texMathDoubleBackslash: texMathDoubleBackslash.value
})

function syncSourceLanguage(cm: CodeMirror.Editor) {
  const mode = cm.getDoc().mode
  if ((isCodeMode(mode) ? mode : null) !== codeLanguage.value) cm.setOption('mode', sourceMode())
}

watch(codeLanguage, () => {
  const cm = editor.value
  if (!cm || !sourceView.value || currentTab.value?.id !== tabId.value) return
  syncSourceLanguage(cm)
  sourceQuickInsert?.close()
  outlineDocument = null
  refreshOutline(cm)
})

watch([texMathDollars, texMathGfm, texMathSingleBackslash, texMathDoubleBackslash], () => {
  bufferedDocs.clear()
  const mode = sourceMode()
  editor.value?.setOption('mode', mode)
  for (const id of cmDocsByTab.keys()) {
    if (id !== tabId.value) cmDocsByTab.delete(id)
  }
})

watch(
  () => editorStore.getPaneTabs(paneId.value).map(tab => tab.id),
  (ids) => {
    const live = new Set(ids)
    for (const id of bufferedDocs.keys()) {
      if (!live.has(id)) bufferedDocs.delete(id)
    }
    for (const id of cmDocsByTab.keys()) {
      if (!live.has(id)) cmDocsByTab.delete(id)
    }
    for (const id of sourceViewByTab.keys()) {
      if (!live.has(id)) sourceViewByTab.delete(id)
    }
  }
)

function updateCardTrailer(payload: unknown) {
  const { id, trailer } = payload as { id: string; trailer: string }
  bufferedDocs.delete(id)
  cmDocsByTab.delete(id)
  const cm = editor.value
  if (!cm || tabId.value !== id || usesMarkdownViewport(currentTab.value)) return
  const text = cm.getValue()
  const body = noteBody(text)
  if (body + trailer === text) return
  applyingDiskText = true
  try {
    cm.view.dispatch({
      changes: { from: body.length, to: text.length, insert: trailer },
      annotations: Transaction.addToHistory.of(false)
    })
  } finally {
    applyingDiskText = false
  }
}

const evictSourceDoc = (reloadedId: unknown) => {
  if (typeof reloadedId === 'string' && reloadedId !== tabId.value) {
    bufferedDocs.delete(reloadedId)
    cmDocsByTab.delete(reloadedId)
    const view = sourceViewByTab.get(reloadedId)
    if (view) sourceViewByTab.set(reloadedId, { top: view.top })
  }
}

const getSourceCursor = (cm: CodeMirror.Editor) => {
  let focus = cm.getCursor('head')
  let anchor = cm.getCursor('anchor')

  const convertToMuyaCursor = (cursor: CodeMirror.Position) => {
    const line = cm.getLine(cursor.line)
    const preLine = cm.getLine(cursor.line - 1)
    const nextLine = cm.getLine(cursor.line + 1)
    return adjustCursor(
      cursor,
      preLine,
      line,
      nextLine,
      (lineNumber) => {
        return cm.getLine(lineNumber)
      },
      cm.lineCount()
    )
  }

  anchor = convertToMuyaCursor(anchor)
  focus = convertToMuyaCursor(focus)

  // Normalize cursor that `anchor` is always before `focus` because
  // this is the expected behavior in Muya.
  if (anchor && focus && anchor.line > focus.line) {
    const tmpCursor = focus
    focus = anchor
    anchor = tmpCursor
  }
  return { focus, anchor }
}

const getMarkdownAndCursor = (cm: CodeMirror.Editor) => ({ cursor: getSourceCursor(cm), markdown: cm.getValue() })

const prepareTabSwitch = () => {
  sourceQuickInsert?.close()
  pendingCaretClick = undefined
  if (tabId.value && editor.value) {
    const outgoing = editorStore.tabs.find(tab => tab.id === tabId.value)
    if (loadedLargeFile?.documentId === tabId.value || usesMarkdownViewport(outgoing)) {
      saveContent(editor.value)
      const doc = editor.value.getDoc()
      if (outgoing && editorStore.getPaneIdForTab(outgoing.id) === paneId.value &&
        loadedLargeFile?.cacheKey && loadedLargeFile.documentId === tabId.value &&
        !sourceComposing.value && !editor.value.view.composing && !doc.markers.size &&
        loadedLargeFile.markdown.length <= 256 * 1024 && doc.getValue() === loadedLargeFile.markdown) {
        bufferedDocs.set(tabId.value, { key: loadedLargeFile.cacheKey, doc })
        if (bufferedDocs.size > 3) {
          const oldest = bufferedDocs.keys().next().value
          if (oldest !== undefined) bufferedDocs.delete(oldest)
        }
      }
      loadedLargeFile = undefined
      appliedLargeFileTop = undefined
      tabId.value = null
      return
    }
    if (!outgoing) {
      tabId.value = null
      return
    }
    const doc = editor.value.getDoc()
    const top = getSourceScroller()?.scrollTop ?? 0
    cmDocsByTab.set(tabId.value, doc)
    if (cmDocsByTab.size > MAX_INACTIVE_DOCS) {
      const oldest = cmDocsByTab.keys().next().value
      if (oldest !== undefined) cmDocsByTab.delete(oldest)
    }
    const { cursor, markdown: newMarkdown } = getMarkdownAndCursor(editor.value)
    editorStore.LISTEN_FOR_CONTENT_CHANGE({
      id: tabId.value,
      markdown: newMarkdown,
      muyaIndexCursor: cursor
    })
    const canonical = outgoing.markdown
    sourceViewByTab.set(tabId.value, { top, markdown: canonical, selection: doc.state?.selection })
    captureSourceHistory(tabId.value, editor.value, canonical, newMarkdown)
    tabId.value = null
  }
}

interface FileChangePayloadLike {
  reason?: string
  id: string
  markdown?: string
  muyaIndexCursor?: unknown
}

const handleFileChange = (payload: unknown) => {
  const { paneId: targetPaneId, id, markdown: newMarkdown, muyaIndexCursor, reason } = payload as FileChangePayloadLike & { paneId?: string }
  if (targetPaneId ? targetPaneId !== paneId.value : !isActivePane.value) return
  if (reason === 'source-handoff' || !sourceView.value) return
  if (usesMarkdownViewport(editorStore.tabs.find(tab => tab.id === id))) return
  if (!editor.value) return
  sourceQuickInsert?.close()

  // On same-tab reload (external file change), preserve scroll across
  // setValue. Snapshot every plausible scroll element (the outer
  // .source-code div, CodeMirror's own scroller, and the nearest scrollable
  // ancestor) and restore each, since which one is actually active depends
  // on CodeMirror's height:auto + outer overflow:auto interplay. Re-apply
  // on nextTick and the next animation frame to outlast layout side-effects
  // from sibling handlers: muya editor.vue also listens for file-changed.
  // A cross-tab switch must instead commit the outgoing tab's state; the
  // fresh markdown from disk would otherwise overwrite uncommitted edits.
  const isSameTabReload = tabId.value && tabId.value === id
  const scrollTargets: Array<{ el: HTMLElement; top: number }> = []
  if (isSameTabReload) {
    const seen = new Set<HTMLElement>()
    const consider = (el: HTMLElement | null | undefined) => {
      if (el && !seen.has(el)) {
        seen.add(el)
        scrollTargets.push({ el, top: el.scrollTop })
      }
    }
    consider(sourceCodeContainer.value)
    consider(editor.value.getScrollerElement?.() as HTMLElement | null | undefined)
    let node: HTMLElement | null = sourceCodeContainer.value?.parentElement ?? null
    while (node && node !== document.body) {
      const overflowY = window.getComputedStyle(node).overflowY
      if (
        (overflowY === 'auto' || overflowY === 'scroll') &&
        node.scrollHeight > node.clientHeight
      ) {
        consider(node)
        break
      }
      node = node.parentElement
    }
  } else {
    const cachedDoc = cmDocsByTab.get(id)
    cmDocsByTab.delete(id)
    prepareTabSwitch()
    tabId.value = id

    const incomingText = typeof newMarkdown === 'string' ? newMarkdown : ''
    if (cachedDoc && cachedDoc.getValue() === incomingText) {
      swapSourceDoc(editor.value, cachedDoc, incomingText)
      markTabSwitchEditor({ hotHit: true })
      updateSelectionWordCount(editor.value)
      refreshOutline(editor.value)
      markTabSwitchToc()
      restoreTabScroll(id)
      markTabSwitchScroll()
      tryConsumePendingFocus()
      return
    }

    const nextDoc = markRaw(new codeMirror.Doc(incomingText, sourceMode()))
    swapSourceDoc(editor.value, nextDoc, incomingText)
    restoreSourceHistory(id, editor.value)
    markTabSwitchEditor({ hotHit: false })
    const saved = sourceViewByTab.get(id)
    const selection = saved?.markdown === incomingText ? saved.selection : undefined
    if (selection) {
      const cm = editor.value
      const ranges = selection.ranges.map(range => ({ anchor: cm.posFromIndex(range.anchor), head: cm.posFromIndex(range.head) }))
      cm.setSelections(ranges, selection.mainIndex, { scroll: false })
    } else if (isValidMuyaIndexCursor(muyaIndexCursor)) {
      const { anchor, focus } = muyaIndexCursor
      editor.value.setSelection(anchor, focus, { scroll: false })
    } else {
      setCursorAtFirstLine(editor.value)
    }
    updateSelectionWordCount(editor.value)
    refreshOutline(editor.value)
    markTabSwitchToc()
    restoreTabScroll(id)
    markTabSwitchScroll()
    tryConsumePendingFocus()
    return
  }

  if (typeof newMarkdown === 'string' && editor.value.getValue() !== newMarkdown) {
    applyingDiskText = true
    try {
      const cm = editor.value
      cm.operation(() => {
        if (largeSplitSource(newMarkdown)) setSourceViewport(true)
        cm.setValue(newMarkdown)
      })
    } finally {
      applyingDiskText = false
    }
  }

  const hasCursor = isValidMuyaIndexCursor(muyaIndexCursor)
  if (hasCursor) {
    const { anchor, focus } = muyaIndexCursor
    editor.value.setSelection(anchor, focus, { scroll: scrollTargets.length === 0 })
  }
  if (scrollTargets.length) {
    const restoreScroll = () => {
      for (const { el, top } of scrollTargets) el.scrollTop = top
    }
    restoreScroll()
    nextTick(restoreScroll)
    requestAnimationFrame(restoreScroll)
  } else if (!hasCursor) {
    setCursorAtFirstLine(editor.value)
  }
}

const handleSelectAll = () => {
  if (!sourceView.value) {
    return
  }

  if (editor.value && editor.value.hasFocus()) {
    if (loadedLargeFile && currentTab.value?.bufferedViewportPartial) emit('largeFileSelectAll')
    else editor.value.execCommand('selectAll')
  } else {
    const activeElement = document.activeElement as HTMLElement | null
    const nodeName = activeElement?.nodeName
    if (nodeName === 'INPUT' || nodeName === 'TEXTAREA') {
      const selectable = activeElement as HTMLInputElement | HTMLTextAreaElement | null
      if (selectable && typeof selectable.select === 'function') {
        selectable.select()
      }
    }
  }
}

function handleSourceClipboard(event: ClipboardEvent): void {
  if (isNestedEditorControl(event.target)) return
  if (event.type === 'paste') {
    emit('largeFileClipboard', event)
    if (!codeFile.value && !event.defaultPrevented && !sourceReadOnly() && editor.value) {
      const plain = event.clipboardData?.getData('text/plain') ?? ''
      const restored = restoreCleanMarkdownFromAi(plain, editor.value.getValue(), tabId.value ? documentVideos(tabId.value) : undefined)
      if (restored.restoredCount > 0) {
        event.preventDefault()
        event.stopPropagation()
        editor.value.replaceSelection(restored.text, 'end', 'paste')
        return
      }
    }
    if (!codeFile.value && !event.defaultPrevented) pasteEmbeddedImage(event)
  } else if (!codeFile.value) copyVideoSelection(event)
}

const handleCopyForAi = async(): Promise<void> => {
  if (!sourceView.value || codeFile.value || !editor.value) return
  const cm = editor.value
  const tab = currentTab.value
  if (!tab || tab.id !== tabId.value) return
  if (tab.bufferedViewportPartial) {
    emit('copyBufferedForAi', cm.getSelection())
    return
  }
  const raw = cm.getSelection() || cm.getValue()
  const cleaned = prepareCleanMarkdownForAi(documentVideos(tab.id).expand(raw))
  const copied = await window.electron.clipboard.writeText(cleaned.markdown).catch(() => false)
  if (!copied) return
  void notice.notify({
    title: t('copyForAi.copiedTitle'),
    message: cleaned.mediaCount
      ? t('copyForAi.copiedWithMedia', { count: cleaned.mediaCount })
      : t('copyForAi.copiedPlain'),
    type: 'primary'
  })
}

function selectBufferedRange(start: number, end: number): void {
  const cm = editor.value
  if (!cm) return
  cm.setSelection(cm.posFromIndex(start), cm.posFromIndex(end), { scroll: false })
}

const handleUndo = () => {
  if (!sourceView.value) {
    return
  }

  if (loadedLargeFile && currentTab.value?.id === loadedLargeFile.documentId) {
    emit('largeFileUndo', false)
  } else if (editor.value) {
    editor.value.execCommand('undo')
  }
}

const handleRedo = () => {
  if (!sourceView.value) {
    return
  }

  if (loadedLargeFile && currentTab.value?.id === loadedLargeFile.documentId) {
    emit('largeFileUndo', true)
  } else if (editor.value) {
    editor.value.execCommand('redo')
  }
}

interface ImageActionPayload {
  id: string
  result: string
  alt: string
}

const handleImageAction = (payload: unknown) => {
  if (!sourceCode.value) return
  const cm = editor.value
  if (!cm) return

  const { id, result, alt } = payload as ImageActionPayload
  const value: string = cm.getValue()
  const focus = cm.getCursor('focus')
  const anchor = cm.getCursor('anchor')
  const lines: string[] = value.split('\n')
  const index = lines.findIndex((line: string) => line.indexOf(id) > 0)

  if (index > -1) {
    const oldLine = lines[index]
    lines[index] = oldLine.replace(new RegExp(`!\\[${id}\\]\\(.*\\)`), `![${alt}](${result})`)
    const newValue = lines.join('\n')
    cm.setValue(newValue)
    const match = /(!\[.*\]\(.*\))/.exec(oldLine)
    if (!match) {
      return
    }
    const range = {
      start: match.index,
      end: match.index + match[1].length
    }
    const delta = alt.length + result.length + 5 - match[1].length

    const adjustPointer = (pointer: CodeMirror.Position) => {
      if (!pointer) {
        return
      }
      if (pointer.line !== index) {
        return
      }
      if (pointer.ch <= range.start) {
        // do nothing.
      } else if (pointer.ch > range.start && pointer.ch < range.end) {
        pointer.ch = range.start + alt.length + result.length + 5
      } else {
        pointer.ch += delta
      }
    }

    adjustPointer(focus)
    adjustPointer(anchor)
    if (focus && anchor) {
      cm.setSelection(anchor, focus, { scroll: true })
    } else {
      setCursorAtFirstLine(cm)
    }
  }
}

// `cursorActivity` fires per drag step, so key the dedup on the ranges rather
// than on `getSelection()`, which copies the whole selection.
let lastSelectionKey = ''

const selectionKey = (cm: CodeMirror.Editor): string =>
  cm
    .listSelections()
    .map(({ anchor, head }) => `${anchor.line}:${anchor.ch}-${head.line}:${head.ch}`)
    .join(',')

const updateSelectionWordCount = (cm: CodeMirror.Editor) => {
  const buffered = props.bufferedSelection?.()
  if (buffered?.local) return
  const key = selectionKey(cm)
  if (key === lastSelectionKey && editorStore.selectionWordCount != null && editorStore.activeSelection?.mode === 'source') return
  lastSelectionKey = key

  const selectedText = cm.getSelection()
  const hasSelection = selectedText.trim().length > 0
  if (!buffered && cm.hasFocus() && !applyingDiskText && !codeFile.value && tabId.value && currentTab.value?.id === tabId.value) {
    if (!hasSelection) editorStore.SET_ACTIVE_SELECTION(null)
    else {
      const from = cm.getCursor('from')
      const to = cm.getCursor('to')
      const single = cm.listSelections().length === 1
      const start = cm.indexFromPos(from)
      const partial = viewportRevision() !== undefined
      editorStore.SET_ACTIVE_SELECTION({
        documentId: tabId.value, mode: 'source', markdown: selectedText,
        viewportOffset: single && partial ? start : undefined,
        range: single && !partial ? {
          start, end: cm.indexFromPos(to), startLine: from.line + 1, endLine: to.line + (to.ch ? 1 : 0)
        } : undefined
      })
    }
  }
  if (!isActivePane.value) return
  if (hasSelection && tabId.value) countSelection(tabId.value, selectedText, editorStore.SET_SELECTION_WORD_COUNT)
  else editorStore.SET_SELECTION_WORD_COUNT(null)
}

const saveContent = (cm: CodeMirror.Editor) => {
  if (loadedLargeFile?.documentId === tabId.value) {
    if (!applyingDiskText && currentTab.value?.id === loadedLargeFile?.documentId && loadedLargeFile)
      emit('largeFileEdit', loadedLargeFile.revision, cm.getValue())
    return
  }
  if (usesMarkdownViewport(editorStore.tabs.find(tab => tab.id === tabId.value))) return
  const { cursor, markdown: newMarkdown } = getMarkdownAndCursor(cm)
  if (!viewDestroyed.value) {
    if (tabId.value) {
      editorStore.LISTEN_FOR_CONTENT_CHANGE({
        id: tabId.value,
        markdown: newMarkdown,
        muyaIndexCursor: cursor
      })
    } else {
      // This may occur during tab switching but should not occur otherwise.
      console.warn('LISTEN_FOR_CONTENT_CHANGE: Cannot commit changes because not tab id was set!')
    }
  }
}

let headingMarkdown: string | undefined
let outline: ReturnType<typeof getMarkdownOutline> | undefined
let scrollOutlineTimer: ReturnType<typeof setTimeout> | undefined
let outlineDocument: string | null = null
let outlinePartial: boolean | undefined
let pendingOutline: { markdown: string; partial: boolean } | undefined
const outlineParser = new MarkdownParserWorker()
const sourceHeadingSlug = (anchor: string) => `source-${anchor}`

function refreshOutline(cm: CodeMirror.Editor, immediate = false) {
  clearTimeout(scrollOutlineTimer)
  const id = tabId.value
  const partial = !!currentTab.value?.bufferedViewportPartial
  if (id !== outlineDocument) {
    outlineDocument = id
    outline = undefined
    headingMarkdown = undefined
    outlinePartial = undefined
    pendingOutline = undefined
    if (partial) editorStore.UPDATE_BUFFERED_LOCAL_TOC([], id ?? undefined)
    else if (codeFile.value) editorStore.UPDATE_TOC([], id ?? undefined)
  }
  if (codeFile.value) return
  const markdown = cm.getValue()
  const first = outline?.headings[0]
  if (markdown === headingMarkdown && outlinePartial === partial &&
      editorStore.listToc[0]?.slug === (first && sourceHeadingSlug(first.anchor))) return

  const apply = (result: ReturnType<typeof getMarkdownOutline>) => {
    headingMarkdown = markdown
    outlinePartial = partial
    outline = result

    // Anchors identify the sidebar entries as preceding paragraphs grow or shrink.
    const headings = result.headings.map(({ lvl, content, contentHtml, githubSlug, anchor }) => ({
      lvl, content, contentHtml, githubSlug, anchor, slug: sourceHeadingSlug(anchor)
    }))
    if (partial) {
      editorStore.UPDATE_BUFFERED_LOCAL_TOC(headings, id ?? undefined)
      return
    }
    editorStore.SYNC_TOC(headings, false, tabId.value ?? undefined)
    if (cm.hasFocus()) setActiveHeadingAtLine(cm.getCursor().line)
    else updateActiveHeadingFromScroll()
  }
  if (immediate || (!virtualSource.value && !largeSplitSource(markdown))) {
    pendingOutline = undefined
    apply(getMarkdownOutline(markdown, preferencesStore))
    return
  }
  if (pendingOutline?.markdown === markdown && pendingOutline.partial === partial) return
  const request = { markdown, partial }
  pendingOutline = request
  const options = {
    ...getMarkdownToStateOptions(preferencesStore),
    cjkEmphasis: preferencesStore.cjkEmphasis,
    superSubScript: preferencesStore.superSubScript,
    highlightSyntax: preferencesStore.highlightSyntax,
    inlineDiff: preferencesStore.inlineDiff
  }
  void outlineParser.parse(markdown, options, 'outline').then(parsed => {
    if (pendingOutline !== request || tabId.value !== id || viewDestroyed.value) return
    pendingOutline = undefined
    if (cm.getValue() !== markdown || !!currentTab.value?.bufferedViewportPartial !== partial) return
    apply(parsed?.outline ?? getMarkdownOutline(markdown, options))
  })
}

function beginOutlineMove(begin: unknown) {
  const cm = editor.value
  const id = tabId.value
  if (!cm || !id || currentTab.value?.readOnly || currentTab.value?.bufferedViewportPartial ||
      !sourceCode.value || typeof begin !== 'function') return
  refreshOutline(cm, true)
  if (!outline) return
  const markdown = cm.getValue()
  const send = begin as BeginOutlineMove
  send({ outline, apply(cuts) {
    if (tabId.value !== id || currentTab.value?.id !== id || currentTab.value.readOnly ||
        viewDestroyed.value || !sourceCode.value || cm.getValue() !== markdown) return
    const edit = sectionEdit(markdown, cuts)
    cm.replaceRange(edit.text, cm.posFromIndex(edit.from), cm.posFromIndex(edit.to), 'move-section')
  } })
}

function updateHeadingLink(cm: CodeMirror.Editor) {
  const id = tabId.value
  const pos = cm.getCursor()
  const text = cm.getLine(pos.line)
  const link = sourceCode.value && !currentTab.value?.readOnly && cm.hasFocus() && !cm.somethingSelected()
    ? headingLinkAt(text, pos.ch) : undefined
  if (!link || !cm.isMarkdownProse(pos)) {
    emit('headingLink', null)
    return
  }
  emit('headingLink', { file: link.file, query: link.query, rect: cm.cursorCoords(pos, 'window'),
    apply(href, title) {
      const live = cm.getCursor()
      if (viewDestroyed.value || currentTab.value?.id !== id || currentTab.value?.readOnly ||
          !sourceCode.value || live.line !== pos.line || live.ch !== pos.ch ||
          cm.somethingSelected() || cm.getLine(pos.line) !== text) return
      const edit = link.complete(href, title)
      cm.operation(() => {
        cm.replaceRange(edit.text, { line: pos.line, ch: edit.from }, { line: pos.line, ch: edit.to }, 'heading-link')
        cm.setCursor(pos.line, edit.from + edit.text.length)
      })
    }
  })
}

const setActiveHeadingAtLine = (line: number): void => {
  if (!editor.value || !outline || currentTab.value?.bufferedViewportPartial) return
  const lineEnd = editor.value.indexFromPos({ line, ch: Infinity })
  let first = 0
  let end = outline.headings.length
  while (first < end) {
    const middle = Math.floor((first + end) / 2)
    if (outline.headings[middle].offset <= lineEnd) first = middle + 1
    else end = middle
  }
  editorStore.SET_ACTIVE_HEADING(first ? sourceHeadingSlug(outline.headings[first - 1].anchor) : null, tabId.value ?? undefined)
}

const updateActiveHeadingFromScroll = (): void => {
  if (currentTab.value?.bufferedViewportPartial || !outline) return
  const container = getSourceScroller()
  if (!container || !editor.value) return
  const top = container.getBoundingClientRect().top + 80
  const line = editor.value.lineAtHeight(top, 'window')
  setActiveHeadingAtLine(line)
}

const handleScroll = (): void => {
  updateActiveHeadingFromScroll()
  documentViewChanged()
}

function handleSourceWheel(event: WheelEvent) {
  const pane = getSourceScroller()
  if (pane && loadedLargeFile) emit('largeFileWheel', event, pane, previousLargeFileTop)
}

const handleCodeMirrorScroll = (): void => {
  if (virtualSource.value) handleScroll()
  const cm = editor.value
  const view = loadedLargeFile
  if (!cm || !view || view.documentId !== currentTab.value?.id || applyingDiskText || pendingLargeFileScroll?.view) return
  const scroller = cm.getScrollerElement()
  const info = cm.getScrollInfo()
  if (appliedLargeFileTop !== undefined && Math.abs(info.top - appliedLargeFileTop) < 1) return
  appliedLargeFileTop = undefined
  if (info.top === previousLargeFileTop) return
  const distance = Math.abs(info.top - previousLargeFileTop)
  const direction = Math.sign(info.top - previousLargeFileTop)
  previousLargeFileTop = info.top
  const top = scroller.getBoundingClientRect().top + scroller.clientTop
  // A fast preview can traverse the usual margin in one tick before the source sees its next scroll.
  const margin = Math.max(info.clientHeight * 1.5, Math.min(info.clientHeight * 3.5, distance * 1.15))
  emit('largeFileScroll', {
    revision: view.revision,
    direction, distance,
    ...sourceAnchorAtTop(cm, top),
    atEnd: info.top + info.clientHeight >= info.height - 1,
    nearStart: direction < 0 && info.top < margin,
    nearEnd: direction > 0 && info.top + info.clientHeight + margin > info.height
  })
}

function sourceReadOnly(view = loadedLargeFile) {
  const tab = currentTab.value
  return !!tab?.readOnly || (!!tab && usesMarkdownViewport(tab) &&
    (view?.documentId !== tab.id || view.version !== tab.largeFileVersion || viewportEditingLocked(tab)))
}

function focusBufferedWindow(view: LargeFileSourceWindow): void {
  if (loadedLargeFile === view) editor.value?.focus()
}

function restoreLargeFileScroll(cm: CodeMirror.Editor, view: LargeFileSourceWindow, sameWindow: boolean): void {
  if (sameWindow && pendingLargeFileScroll) {
    pendingLargeFileScroll.view = view
    return
  }
  if (pendingLargeFileScroll) {
    cancelAnimationFrame(pendingLargeFileScroll.frame)
    pendingLargeFileScroll = undefined
  }
  if (view.scrolling) {
    cm.positionWindow(view.offset, view.inset)
    appliedLargeFileTop = cm.getScrollInfo().top
    previousLargeFileTop = appliedLargeFileTop
    const pane = cm.getScrollerElement()
    view.finishScroll?.(pane)
    if (Math.abs(pane.scrollTop - appliedLargeFileTop) > 1) {
      // The carried wheel motion can cross CodeMirror's rendered margin before its next scroll event.
      cm.refresh()
      cm.lineAtHeight(pane.scrollTop, 'local')
    }
    return
  }
  const reveal = (target: LargeFileSourceWindow) => {
    if (editor.value !== cm || loadedLargeFile !== target || target.documentId !== currentTab.value?.id) return
    const position = cm.posFromIndex(target.offset)
    const top = target.end ? cm.getScrollInfo().height :
      target.startsDocument && target.offset === 0 && target.inset === 0 ? 0 : cm.heightAtLine(position.line, 'local') - target.inset
    cm.scrollTo(null, top)
    appliedLargeFileTop = cm.getScrollInfo().top
    previousLargeFileTop = appliedLargeFileTop
  }
  if (sameWindow) {
    reveal(view)
    return
  }
  const frame = requestAnimationFrame(() => {
    const latest = pendingLargeFileScroll?.view
    pendingLargeFileScroll = undefined
    if (latest) reveal(latest)
  })
  pendingLargeFileScroll = { frame, view }
}

function applyLargeFileWindow(view: LargeFileSourceWindow | undefined, initial = false): void {
  const cm = editor.value
  if (!cm || !view || view.documentId !== currentTab.value?.id || view.version !== currentTab.value.largeFileVersion) return
  const switching = view.documentId !== tabId.value
  const cached = switching ? bufferedDocs.get(view.documentId) : undefined
  bufferedDocs.delete(view.documentId)
  const restored = cached && cached.key === view.cacheKey && cached.doc.getValue() === view.markdown &&
    JSON.stringify(cached.doc.mode) === JSON.stringify(sourceMode()) ? cached.doc : undefined
  if (switching) prepareTabSwitch()
  applyingDiskText = true
  try {
    tabId.value = view.documentId
    const sameText = initial || (loadedLargeFile?.documentId === view.documentId && cm.getValue() === view.markdown)
    const sameWindow = sameText && loadedLargeFile?.revision === view.revision && loadedLargeFile.version === view.version &&
      loadedLargeFile.markdown === view.markdown
    if (!sameText) sourceQuickInsert?.close()
    loadedLargeFile = view
    followBufferedEnd = view.end
    if (sameWindow && !view.scrolling && !view.focus && !view.selection) {
      restoreLargeFileScroll(cm, view, true)
      view.installed?.()
      return
    }
    cm.operation(() => {
      setSourceViewport(true)
      if (!sameText) cm.swapDoc(restored ?? markRaw(new codeMirror.Doc(view.markdown, sourceMode())))
      cm.setOption('readOnly', sourceReadOnly())
      if (view.selection) selectBufferedRange(view.selection.start, view.selection.end)
      else if (view.focus) {
        const position = cm.posFromIndex(view.offset)
        cm.setSelection(position, position, { scroll: false })
      }
    })
    const atTop = view.startsDocument && !view.end && view.offset === 0 && view.inset === 0
    // swapDoc restores EditorState, but wrapped line heights belong to the new view.
    if (restored && !atTop && !view.scrolling) {
      cm.positionWindow(view.end ? view.markdown.length : view.offset, view.end ? 0 : view.inset)
    }
    restoreLargeFileScroll(cm, view, !!restored && atTop)
    if (switching || initial) markBufferedEditor(paneId.value, view.documentId, restored ? 'source' : 'cold')
    view.installed?.()
  } finally {
    applyingDiskText = false
    tryConsumePendingFocus()
  }
  updateSelectionWordCount(cm)
  if (view.scrolling && currentTab.value?.bufferedViewportPartial) {
    clearTimeout(scrollOutlineTimer)
    pendingOutline = undefined
    scrollOutlineTimer = setTimeout(() => {
      if (loadedLargeFile === view && view.documentId === currentTab.value?.id && editor.value === cm) refreshOutline(cm)
    }, 120)
  } else refreshOutline(cm)
}

const tryConsumePendingFocus = (): void => {
  if (!sourceView.value || viewDestroyed.value || !isActivePane.value) return
  const pending = editorStore.pendingFocusRequest
  if (!pending || pending.paneId !== paneId.value) return
  const cm = editor.value
  const targetTab = currentTab.value
  if (!cm || !targetTab || targetTab.id !== pending.documentId || tabId.value !== pending.documentId) return
  if (usesMarkdownViewport(targetTab) && loadedLargeFile?.documentId !== pending.documentId) return
  cm.focus()
  editorStore.CONSUME_PENDING_EDITOR_FOCUS(pending.paneId, pending.documentId, pending.epoch)
}

const focusSourceEditor = (payload?: unknown): void => {
  if (!sourceView.value || viewDestroyed.value || !isActivePane.value) return
  const request = payload as { paneId?: string; documentId?: string; epoch?: number } | undefined
  if (request && typeof request === 'object' && typeof request.paneId === 'string') {
    tryConsumePendingFocus()
    return
  }
  editor.value?.focus()
}

watch(() => editorStore.pendingFocusRequest, () => {
  tryConsumePendingFocus()
}, { flush: 'post' })

watch(() => props.largeFileWindow, view => applyLargeFileWindow(view), { flush: 'post' })
watch(() => [
  currentTab.value?.id, currentTab.value?.readOnly, currentTab.value?.largeFileVersion, currentTab.value?.largeFileSaving,
  currentTab.value?.bufferedHistoryRebasing, currentTab.value?.bufferedViewportStatus
], () => {
  editor.value?.setOption('readOnly', sourceReadOnly())
}, { flush: 'sync' })
watch([formatToolbarTarget, () => preferencesStore.editorLayout], ([cm, layout]) => {
  if (!cm || layout !== 'split') sourceQuickInsert?.close()
})

const listenChange = (cm: CodeMirror.Editor) => {
  const rememberSelection = () => {
    const view = loadedLargeFile
    if (!view || applyingDiskText || currentTab.value?.id !== view.documentId || !cm.hasFocus()) return
    emit('largeFileSelection', view.revision, cm.indexFromPos(cm.getCursor('anchor')), cm.indexFromPos(cm.getCursor('head')))
  }
  cm.on('focus', () => {
    rememberSelection()
    updateSelectionWordCount(cm)
  })
  cm.on('blur', () => sourceQuickInsert?.blur())
  cm.on('cursorActivity', (instance: CodeMirror.Editor) => {
    sourceQuickInsert?.cursorActivity()
    formatToolbarVersion.value++
    rememberSelection()
    const tab = currentTab.value
    if (tab && !tab.readOnly && tab.id === tabId.value) tab.muyaIndexCursor = getSourceCursor(instance)
    updateSelectionWordCount(instance)
    setActiveHeadingAtLine(instance.getCursor().line)
    updateHeadingLink(instance)
  })
}

// #3580: in Source Code mode the WYSIWYG container is hidden, so the
// `scroll-to-header` bus event (emitted when a TOC entry is clicked) must scroll
// CodeMirror instead. Resolve the TOC entry to its heading line in the source.
const handleScrollToHeader = (slug: unknown) => {
  const cm = editor.value
  if (!cm || typeof slug !== 'string' || !slug.startsWith('source-')) return
  refreshOutline(cm, true)
  const heading = outline?.headings.find(item => sourceHeadingSlug(item.anchor) === slug)
  if (!heading) return
  const line = cm.posFromIndex(heading.offset).line
  scrollSourceEditorToLine(cm, line, getSourceScroller())
}

onMounted(() => {
  if (!currentTab.value) return
  const { id } = currentTab.value
  // Reset WYSIWYG scroll, block and cursor state; source mode uses different coordinates.
  currentTab.value.scrollTop = 0
  currentTab.value.blocks = undefined
  currentTab.value.cursor = undefined

  const { muyaIndexCursor, textDirection } = props
  const large = usesMarkdownViewport(currentTab.value)
  const markdown = large ? props.largeFileWindow?.markdown ?? '' : props.markdown
  const container = sourceCodeContainer.value
  if (!container) return
  const mode = sourceMode()
  const doc = markRaw(new codeMirror.Doc(markdown ?? '', mode))
  virtualSource.value = large || doc.lineCount() >= VIRTUAL_SOURCE_LINES || largeSplitSource(markdown ?? '')
  container.classList.toggle('source-virtual', virtualSource.value)
  const codeMirrorConfig: CodeMirror.EditorOptions = {
    value: doc,
    mode,
    lineNumbers: sourceCodeLineNumbers.value,
    indentUnit: sourceIndentUnit.value,
    readOnly: sourceReadOnly(props.largeFileWindow),
    autofocus: true,
    lineWrapping: true,
    styleActiveLine: true,
    extraKeys: getSourceExtraKeys(isWindows),
    direction: textDirection
  }

  const base = themePaletteId(theme.value, preferencesStore)
  if (railscastsThemes.includes(base)) {
    codeMirrorConfig.theme = 'railscasts'
  } else if (oneDarkThemes.includes(base)) {
    codeMirrorConfig.theme = 'one-dark'
  }

  const flushSourceEditor = (target?: unknown) => {
    const filter = (target ?? undefined) as { paneId?: string; documentId?: string } | undefined
    if (filter?.paneId && filter.paneId !== paneId.value) return
    if (filter?.documentId && filter.documentId !== tabId.value) return
    if (editor.value) saveContent(editor.value)
  }
  const activeBusBindings: Array<[string, (...args: unknown[]) => void]> = []
  const onActivePaneBus = (event: string, handler: (...args: unknown[]) => void): void => {
    const wrapped = (...args: unknown[]): void => {
      if (isActivePane.value && !props.mindMapOpen) handler(...args)
    }
    activeBusBindings.push([event, wrapped])
    bus.on(event, wrapped)
  }
  stopActiveBusListeners = () => {
    for (const [event, wrapped] of activeBusBindings) bus.off(event, wrapped)
    activeBusBindings.length = 0
    bus.off('flush-active-editor', flushSourceEditor)
  }

  bus.on('file-loaded', handleFileChange)
  bus.on('file-changed', handleFileChange)
  bus.on('study-tail-updated', updateCardTrailer)
  bus.on('background-file-reloaded', evictSourceDoc)
  bus.on('flush-active-editor', flushSourceEditor)
  onActivePaneBus('editor-focus', focusSourceEditor)
  onActivePaneBus('selectAll', handleSelectAll)
  onActivePaneBus('translateSelection', translateSelection)
  onActivePaneBus('copyForAi', handleCopyForAi)
  onActivePaneBus('undo', handleUndo)
  onActivePaneBus('redo', handleRedo)
  onActivePaneBus('format', handleMediaFormat)
  onActivePaneBus('paragraph', handleParagraphAction)
  onActivePaneBus('insert-image', insertSidebarImage)
  bus.on('image-action', handleImageAction)
  onActivePaneBus('scroll-to-header', handleScrollToHeader)
  onActivePaneBus('begin-outline-move', beginOutlineMove)

  // CodeMirror's line tree relies on object identity and must not be proxied by Vue.
  const codeMirrorInstance = markRaw(codeMirror(container, codeMirrorConfig))

  editor.value = codeMirrorInstance
  tabId.value = id
  sourceQuickInsert = createSourceQuickInsert(codeMirrorInstance, sourceToolbar, () => {
    if (preferencesStore.editorLayout !== 'split' || !formatToolbarTarget()) return
    return {
      options: sourceToolbarOptions.value,
      bounds: formattingBounds(),
      drawingDocumentId: currentTab.value?.largeFileEdits === undefined ? tabId.value ?? undefined : undefined
    }
  })
  releaseEmbeddedImages = installEmbeddedImages(codeMirrorInstance, (image, event) => emit('editEmbeddedImage', image, event),
    text => tabId.value ? documentVideos(tabId.value).compact(text) : text, findSourceDrawings)
  sourceSearch.value = markRaw(new SourceSearch(codeMirrorInstance))

  codeMirrorInstance.on('contextmenu', (_cm: CodeMirror.Editor, event: Event) => {
    event.preventDefault()
    event.stopPropagation()
  })

  if (!large) {
    if (isValidMuyaIndexCursor(muyaIndexCursor)) {
      const { anchor, focus } = muyaIndexCursor
      codeMirrorInstance.setSelection(anchor, focus, { scroll: true })
    } else {
      setCursorAtFirstLine(codeMirrorInstance)
    }
    restoreSourceHistory(id, codeMirrorInstance)
    updateSelectionWordCount(codeMirrorInstance)
    refreshOutline(codeMirrorInstance)
  }
  codeMirrorInstance.on('changes', (cm: CodeMirror.Editor, changes: CodeMirror.EditorChange[]) => {
    formatToolbarVersion.value++
    if (!virtualSource.value && (cm.lineCount() >= VIRTUAL_SOURCE_LINES || largeSplitSource(cm.getValue()))) {
      const top = container.scrollTop
      setSourceViewport(true)
      cm.scrollTo(null, top)
    }
    if (!applyingDiskText || !loadedLargeFile) refreshOutline(cm)
    if (!applyingDiskText) {
      saveContent(cm)
      sourceQuickInsert?.update(changes)
    }
  })

  // Pane resizing rewraps lines without triggering CodeMirror's window-resize listener.
  let measuredWidth = 0
  const wrapper = codeMirrorInstance.getWrapperElement()
  resizeObserver = new ResizeObserver(entries => {
    const width = entries.find(entry => entry.target === wrapper)?.contentRect.width
    const following = followBufferedEnd && loadedLargeFile?.documentId === currentTab.value?.id
    if (width && width !== measuredWidth) {
      measuredWidth = width
      codeMirrorInstance.refresh()
    } else if (!following) {
      return
    }
    if (following) {
      const { top, height, clientHeight } = codeMirrorInstance.getScrollInfo()
      if (height - top - clientHeight > 1) {
        codeMirrorInstance.scrollTo(null, height)
        const appliedTop = codeMirrorInstance.getScrollInfo().top
        appliedLargeFileTop = appliedTop
        previousLargeFileTop = appliedTop
      }
    }
    updateActiveHeadingFromScroll()
  })
  resizeObserver.observe(wrapper)
  const content = wrapper.querySelector('.CodeMirror-sizer')
  if (content) resizeObserver.observe(content)

  releaseViewState = registerSourceViewState(
    {
      documentId: () => tabId.value,
      view: { editor: codeMirrorInstance, get container() { return getSourceScroller() ?? container } }
    },
    paneId.value
  )
  codeMirrorInstance.on('scroll', handleCodeMirrorScroll)
  const notifyViewChanged = () => documentViewChanged(tabId.value ?? undefined)
  stopCursorActivity = () => codeMirrorInstance.off('cursorActivity', notifyViewChanged)
  codeMirrorInstance.on('cursorActivity', notifyViewChanged)
  listenChange(codeMirrorInstance)
  registerSourceView(
    {
      documentId: () => tabId.value,
      flush: async () => {
        if (editor.value) saveContent(editor.value)
      }
    },
    paneId.value
  )
  if (large) applyLargeFileWindow(props.largeFileWindow, true)
  tryConsumePendingFocus()
})

onBeforeUnmount(() => {
  clearTimeout(scrollOutlineTimer)
  stopEndFollow()
  if (pendingLargeFileScroll) {
    cancelAnimationFrame(pendingLargeFileScroll.frame)
    pendingLargeFileScroll = undefined
  }
  sourceSearch.value?.destroy()
  sourceQuickInsert?.destroy()
  sourceQuickInsert = undefined
  pendingOutline = undefined
  outlineParser.dispose()
  releaseEmbeddedImages?.()
  releaseViewState?.()
  stopCursorActivity?.()
  stopCursorActivity = null
  editor.value?.off('scroll', handleCodeMirrorScroll)
  resizeObserver?.disconnect()
  registerSourceView(null, paneId.value)
  if (editor.value) {
    saveContent(editor.value)
    const outgoing = editorStore.tabs.find(tab => tab.id === tabId.value)
    if (!loadedLargeFile && outgoing) captureSourceHistory(outgoing.id, editor.value, outgoing.markdown)
  }
  viewDestroyed.value = true

  stopActiveBusListeners?.()
  stopActiveBusListeners = null
  bus.off('file-loaded', handleFileChange)
  bus.off('file-changed', handleFileChange)
  bus.off('study-tail-updated', updateCardTrailer)
  bus.off('background-file-reloaded', evictSourceDoc)
  cmDocsByTab.clear()
  bufferedDocs.clear()
  sourceViewByTab.clear()
  bus.off('image-action', handleImageAction)
  if (isActivePane.value) editorStore.SET_SELECTION_WORD_COUNT(null)
  lastSelectionKey = ''

  if (editor.value && tabId.value === currentTab.value?.id && !loadedLargeFile &&
      !usesMarkdownViewport(editorStore.tabs.find(tab => tab.id === tabId.value))) {
    const { cursor, markdown: newMarkdown } = getMarkdownAndCursor(editor.value)
    bus.emit('file-changed', {
      paneId: paneId.value,
      reason: 'source-handoff',
      id: tabId.value,
      markdown: newMarkdown,
      muyaIndexCursor: cursor,
      renderCursor: true
    })
  }
  editor.value?.destroy()
})
</script>

<style>
:where(.source-code) {
  height: 100%;
  box-sizing: border-box;
  overflow: auto;
  background: var(--editorBgColor);
}
.source-code .CodeMirror {
  --source-top-spacing: 32px;
  height: auto;
  /* CodeMirror adds 4px of content padding when the outer container scrolls. */
  margin: calc(var(--source-top-spacing) - 4px) auto 50px;
  max-width: var(--editorAreaWidth);
  background: transparent;
}
.source-code:not(.source-virtual) .cm-scroller {
  overflow: visible;
  height: auto;
}
.source-code.source-virtual {
  overflow: clip;
}
.source-virtual .CodeMirror {
  height: 100%;
  margin: 0 auto;
}
.source-virtual .CodeMirror-lines {
  padding-block: var(--source-top-spacing) 54px;
}
.source-code .CodeMirror-gutters {
  border-right: none;
  background-color: transparent;
}
.source-code .media-search-match {
  outline: 2px solid var(--highlightColor);
  outline-offset: 2px;
}
.source-code .media-search-active {
  outline: 3px solid var(--themeColor);
}
.source-code .cm-searchMatch {
  background-color: var(--selectionColor);
}
.source-code .cm-searchMatch-selected {
  background-color: var(--highlightColor);
  outline: 1px solid var(--themeColor);
  border-radius: 2px;
}
.source-code .CodeMirror-activeline-background,
.source-code .CodeMirror-activeline-gutter {
  background: var(--floatHoverColor);
}
/* Fade the delimiters against the formula. Dimming the inherited colour rather
   than naming one is what carries across every theme; 0.65 is the lowest value
   still clearing 3:1 in all of them, with one-dark at 3.67 setting the floor. */
.source-code .CodeMirror .cm-formatting-math {
  opacity: 0.65;
}
</style>

<style scoped>
.cards-source { position: absolute; inset: auto 16px 12px; max-height: 35%; overflow: auto; z-index: 4; color: var(--editorColor); background: var(--editorBgColor); }
.cards-source pre { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
