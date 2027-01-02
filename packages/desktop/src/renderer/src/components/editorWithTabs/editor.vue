<template>
  <TranslationButton
    v-if="!suspended && preferencesStore.translationEnabled && preferencesStore.translationButton && isActivePane && !translation && !sourceCode"
    :root="editor?.domNode ?? null"
    @translate="translateSelection()"
  />
  <SelectionTranslationPopover
    v-if="translation"
    :key="translationKey"
    :root="editor?.domNode ?? null"
    :target="translation"
    @close="translation = null"
  />
  <div
    v-show="!suspended"
    class="editor-wrapper"
    :inert="suspended || sourceCode || undefined"
    :class="{ typewriter, focus, source: sourceCode, 'use-theme-font': !editorFontFamily || editorFontFamily === 'Open Sans' }"
    :dir="textDirection"
    @click.capture="activateDrawingPreview"
    @keydown.capture="handleEditorKeydown"
    @beforeinput.capture="handleBufferedInput"
    @paste.capture="handleBufferedClipboard"
    @pointerdown.capture="handleBufferedPointerDown"
    @wheel.capture.passive="largeViewport.onWheel($event)"
    @compositionstart.capture="handleBufferedComposition"
    @compositionend="handleBufferedComposition"
    @contextmenu="showDocumentBackgroundMenu"
  >
    <div
      ref="editorRef"
      class="editor-component"
    />
    <media-viewer
      ref="mediaViewer"
      @open="editor?.hideAllFloatTools()"
    />
    <Teleport
      :to="bodyTeleportTarget || '#buffered-document-body'"
      :disabled="!sourceCode"
      defer
    >
      <editor-search
        v-if="!suspended && (!sourceCode || useDocumentSearch || sourceSearch)"
        ref="editorSearch"
        :pane-id="paneId"
        :file="currentFile"
        :source-search="sourceCode && !useDocumentSearch ? sourceSearch : undefined"
        :replacement-progress="replacementProgress"
        :full-document="useDocumentSearch"
        :viewport-selection="getViewportSelection"
        :document-search="documentSearch"
        @search-value="handleSearch"
        @search-visibility="handleSearchVisibility"
        @search-focus-editor="focusSearchEditor"
        @replace-value="handReplace"
        @find-action="handleFindAction"
        @jump-to-match="jumpToSearchMatch"
        @cancel-jump="largeViewport.cancelFindJump()"
        @cancel-replacement="largeViewport.cancelDocumentEdit()"
      />
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { selectionCards } from '@/contextMenu/study'
import { noteBody, splitFlashcardsTrailer } from '@shared/flashcards/trailer'
import TranslationButton from './translationButton.vue'
import SelectionTranslationPopover from './selectionTranslationPopover.vue'
import type { TranslationTarget } from './translationTarget'
import { locateSelectionInMarkdown } from '@shared/editorSelection'
import { DEFAULT_ROOT_PANE_ID } from '@shared/editorPanes'
import {
  sharedBlockViewsByTab,
  sharedEngineHistoryByTab,
  sharedSyntheticHistoryByTab
} from '@/services/editorDocumentCache'
import { capturedRenderedScrollAnchor, registerRenderedViewState, documentViewChanged } from '@/services/documentViewState'
import { LARGE_TAB_MARKDOWN_CHARS, TabPrewarmScheduler } from '@/services/tabPrewarm'
import type { TabHover } from '@/services/tabHover'
import { keepMarkdownParserWarmWhile } from '@/services/markdownParserWorker'
import { getActivationTimer, markBufferedEditor, markHoverAdoption, markTabSwitchEditor, markTabSwitchScroll, markTabSwitchToc } from '@/services/tabSwitchPerf'

import {
  computed,
  ref,
  shallowRef,
  watch,
  onMounted,
  onBeforeUnmount,
  nextTick,
  markRaw
} from 'vue'
import log from 'electron-log'
import {
  Muya,
  decodeInlineDrawing,
  getImageInfo,
  getStateSections,
  headingLinkAt,
  imageLayoutAt,
  linkedImageAt,
  CodeBlockLanguageSelector,
  EmojiSelector,
  FootnoteTool,
  ImageEditTool,
  ImagePathPicker,
  ImageResizeBar,
  ImageToolBar,
  InlineFormatToolbar,
  LinkTools,
  ParagraphFrontButton,
  ParagraphFrontMenu,
  ParagraphQuickInsertMenu,
  PreviewToolBar,
  TableChessboard,
  TableColumnToolbar,
  TableDragBar,
  TableRowColumMenu,
  TableSelectionToolbar,
  type TTableAlign,
  type TSelectionState,
  type ISelectionChangePayload,
  SelectionDirection,
  SelectionType,
  type IPreviewDiagramPayload,
  type IMuyaOptions,
  type IReplaceOption,
  type ISearchOption,
  type IDocumentContext,
  type IRenderedScrollAnchor
} from '@muyajs/core'
import type { IJSONChangePayload } from '@muyajs/core/state/changePayload'
import { getMuyaLocale } from '@/util/muyaLocale'
import { useViewportToc } from './viewportToc'
import { createMuyaShortcutResolvers } from '@/util/muyaShortcuts'
import { useCommandCenterStore } from '@/store/commandCenter'
import type { HeaderFooterPart } from '@/util/exportHtml'
import type { PngAction } from '@shared/types/pngExport'
import { copyCodeBlockImage, exportPng, PngSizeError } from '@/services/pngExport'
import type {
  PptxAspectRatio,
  PptxExportOptions,
  PptxHeadingSplitLevel,
  PptxThemeId
} from '@shared/types/pptxExport'
import { applyCursor, isIndexCursor } from '@/util/cursor'
import EditorSearch from '../search/index.vue'
import MediaViewer from '../mediaViewer/index.vue'
import bus from '@/bus'
import { DEFAULT_EDITOR_FONT_FAMILY, DEFAULT_CODE_FONT_FAMILY } from '@/config'
import notice from '@/services/notification'
import { readPasteText, showDocumentWarning, showPasteLimit } from '@/services/documentWarning'
import { beforeImageDrop } from '@/services/imageDrop'
import type Printer from '@/services/printService'
import { isMac, animatedScrollTo } from '@/util'
import { escape as escapeHtml } from 'lodash'
import { moveImageToFolder, uploadImage } from '@/util/fileSystem'
import { guessClipboardFilePath, copyImageToClipboard, readImagePng, clipboardImagePath } from '@/util/clipboard'
import { dataURLToFile } from '@/util/dataURLToFile'
import { embedImage, embedTransferredImage } from '@/util/embedImage'
import { diskImageFile, diskImageUrl, materializeCompactImages, resolveDiskImagePreview } from '@/util/diskImage'
import { imageConversionMenuItem } from '@/contextMenu/batchMedia'
import { embedDocumentImages } from '@/services/pastedImages'
import { prepareCleanMarkdownForAi, restoreCleanMarkdownFromAi } from '@/services/cleanMarkdownClipboard'
import { pickVideo, videoMarkdown } from '@/util/video'
import { countSelection } from '@/services/wordCount'
import { documentVideos } from '@/util/videoAttachments'
import type { IEmbeddedImageEdit, IUpdateEmbeddedDrawingParams } from '@muyajs/core'
import type { PdfCssOptions } from '@/util/pdf'
import { pendingTheme } from '@/util/builtinTheme'
import {
  getTocHeadingScrollTop,
  resolveTocHeadingElement,
  TOP_LEVEL_HEADINGS_SELECTOR
} from '@/util/tocNavigation'
import { findActiveHeadingSlug, type HeadingPosition } from '@/util/findActiveHeading'
import type { BeginOutlineMove } from '@/util/outlineMove'
import { emojiTrigger, type EmojiRequest } from './emojiTrigger'
import type { HeadingLinkRequest } from '@/util/headingLinks'
import { applyToolbarAction, readToolbarState, type ToolbarAction } from './formatToolbarCommands'
import { addCommonStyle, setEditorWidth } from '@/util/theme'
import { codeBlockSettings } from '@/util/codeBlockTheme'
import { isDarkThemeId, resolveMermaidTheme, themePaletteId } from 'common/theme'
import { usePreferencesStore } from '@/store/preferences'
import {
  registerDocumentView,
  pruneSourceHistory
} from '../../services/documentMode'
import { applyMarkdownEdits, type EditMarkdown } from '@shared/markdownEdits'
import { isLargeFileChange, LARGE_FILE_CLIPBOARD_LIMIT_MIB } from '@shared/largeFile'
import type { IFileState } from '@shared/types/files'
import type { RipgrepTextMatch } from '@shared/ripgrep'
import { usesMarkdownViewport, viewportEditingLocked } from '@shared/types/files'
import { imageLayoutMenu } from '@/contextMenu/imageLayout'
import { popupContextMenu, type ContextMenuItem } from '../../contextMenu/popupMenu'
import { getDocumentLocationMenuItems } from '../../contextMenu/fileLocation'
import {
  hasLinkedDrawingChanged,
  invalidateDrawingPreview,
  linkedDrawingPaths,
  renderEmbeddedDrawingPreview,
  renderLinkedDrawingPreview,
  resolveDrawingPreview
} from '@/services/drawingPreviews'
import type { DrawingPreviewChangedPayload } from '@/services/drawingEditors'
import { isPdfPath } from '@shared/pdf'
import { isImageViewerPath } from '@shared/imageViewer'
import { isCodePath, usesSourceView } from '@shared/sourceView'
import { isDrawingPath, resolveDrawingPath } from '@/util/drawingPaths'
import { drawingInsertionAt } from '@/util/drawingInsertion'
import { isDocumentBackground, isNestedEditorControl } from '../../contextMenu/documentBackground'
import { useEditorStore, type PrepareTabActivation } from '@/store/editor'
import { useLayoutStore } from '@/store/layout'
import { useProjectStore } from '@/store/project'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { SyntheticHistory, type IFileHistoryLike } from './syntheticHistory'
import { LargeFileViewport, type BufferedReplacementProgress, type LargeFileSourceAnchor, type LargeFileSourceScroll, type LargeFileSourceWindow, type LocalSourceSelection } from './largeFileViewport'
import type { DocumentSearchStatus } from '@/services/documentSearch'
import type { SourceSearch } from './sourceSearch'

// Import the engine entrypoint for its editor styles.
import '@muyajs/core'
import '@/assets/themes/codemirror/one-dark.css'

const { t } = useI18n()
const STANDAR_Y = 320

const emit = defineEmits<{
  insertTable: []
  editEmbeddedImage: [image: IEmbeddedImageEdit, event?: MouseEvent]
  headingLink: [request: HeadingLinkRequest | null]
  largeFileSourceWindow: [view: LargeFileSourceWindow]
  largeFileSourceText: [markdown: string]
  largeFileSourceSyntax: [documentId: string, revision: number, syntax: NonNullable<LargeFileSourceWindow['syntax']>]
  largeFileSelectSource: [start: number, end: number]
  largeFileProgress: [documentId: string, progress: number]
  largeFileSeeking: [documentId: string, loading: boolean]
  largeFileMounted: [documentId: string]
}>()
const props = defineProps<{
  paneId?: string
  file?: IFileState | null
  bodyTeleportTarget?: string | HTMLElement
  coverCss?: string
  mediaMenuItems: ContextMenuItem[]
  sourceSearch?: SourceSearch
  markdown?: string
  cursor?: unknown
  textDirection: string
  platform?: string
  suspended?: boolean
  mindMapOpen?: boolean
  formatToolbarExpanded?: boolean
}>()

const preferencesStore = usePreferencesStore()
const editorStore = useEditorStore()
const layoutStore = useLayoutStore()
const commandCenterStore = useCommandCenterStore()
const projectStore = useProjectStore()

const {
  preferLooseListItem,
  autoPairBracket,
  autoPairMarkdownSyntax,
  autoPairQuote,
  bulletListMarker,
  orderListDelimiter,
  tabSize,
  listIndentation,
  frontmatterType,
  cjkEmphasis,
  superSubScript,
  footnote,
  texMathDollars,
  texMathGfm,
  texMathSingleBackslash,
  texMathDoubleBackslash,
  fancyLists,
  highlightSyntax,
  inlineDiff,
  multilineBlockquote,
  githubAlerts,
  isHtmlEnabled,
  softNewlineAsSpace,
  lineHeight,
  fontSize,
  codeFontSize,
  codeFontFamily,
  codeBlockLineNumbers,
  trimUnnecessaryCodeBlockEmptyLines,
  editorFontFamily,
  hideQuickInsertHint,
  hideLinkPopup,
  autoCheck,
  selectAllBehavior,
  copyParagraphNewlines,
  editorLineWidth,
  compactMode,
  compactImageMaxHeight,
  compactVideoMaxHeight,
  compactCodeMaxLines,
  wrapCodeBlocks,
  imageInsertAction,
  shouldEmbedImages,
  imagePreferRelativeDirectory,
  imageRelativeDirectoryBase,
  imageRelativeDirectoryName,
  imageFolderPath,
  theme,
  mermaidLightTheme,
  mermaidDarkTheme,
  sequenceTheme,
  hideScrollbar,
  spellcheckerEnabled,
  spellcheckerNoUnderline,
  language,

  typewriter: typewriterPreference,
  focus: focusPreference
} = storeToRefs(preferencesStore)

const { tabs } = storeToRefs(editorStore)
const paneId = computed(() => props.paneId ?? DEFAULT_ROOT_PANE_ID)
const releaseParser = keepMarkdownParserWarmWhile(() => editorStore.getPaneTabs(paneId.value).some(tab =>
  tab.bufferedViewportPartial || tab.markdown.length >= LARGE_TAB_MARKDOWN_CHARS ||
  (tab.largeFileSizeBytes ?? 0) >= LARGE_TAB_MARKDOWN_CHARS))
onBeforeUnmount(releaseParser)
const translation = shallowRef<TranslationTarget | null>(null)
const translationKey = ref(0)
const isActivePane = computed(() => editorStore.activePaneId === paneId.value)
const currentFile = computed<IFileState | null>(() =>
  props.file !== undefined ? props.file : editorStore.getPaneActiveFile(paneId.value)
)
const documentDirname = (): string =>
  currentFile.value?.pathname ? window.path.dirname(currentFile.value.pathname) : ''
const sourceCodePreference = computed(() =>
  typeof editorStore.isPaneSourceMode === 'function'
    ? editorStore.isPaneSourceMode(paneId.value)
    : preferencesStore.isSourceMode
)
const sourceCode = computed(() => usesSourceView(currentFile.value, sourceCodePreference.value))
const typewriter = computed(() => typewriterPreference.value && !currentFile.value?.readOnly)
const focus = computed(() => focusPreference.value && !currentFile.value?.readOnly)
let loadingContent = false
let scrollingViewport = false
let releaseViewState: (() => void) | undefined
let renderedDocumentId: string | null = null
let lastWysiwygDocumentId: string | null = null
let renderedMarkdown = ''
let deferredWysiwyg = false
let prewarmScheduler: TabPrewarmScheduler | null = null
let bufferedSourcePointer: ((x: number, y: number) => number | undefined) | undefined
let bufferedSourceScroller: (() => HTMLElement | undefined) | undefined
let getSourceSelection: ((revision: number) => LocalSourceSelection | undefined) | undefined
let getBufferedSourceAnchor: ((offset: number) => LargeFileSourceAnchor | undefined) | undefined
let stopBufferedSourceEndFollow: (() => void) | undefined

const isDocPoolEnabled = (): boolean =>
  !(globalThis as { __AUTUMNMARK_DISABLE_DOC_POOL__?: boolean }).__AUTUMNMARK_DISABLE_DOC_POOL__

const documentContextFor = (id: string, pathname?: string | null): IDocumentContext => ({
  id,
  pathname: pathname || undefined,
  dirname: pathname ? window.path.dirname(pathname) : ''
})
let selectionFrame = 0
let selectingText = false
function captureEditorSelection(muya: Muya, documentId: string) {
  if (!isActivePane.value) return
  cancelAnimationFrame(selectionFrame)
  selectionFrame = requestAnimationFrame(() => {
    if (!isActivePane.value || props.suspended || currentFile.value?.id !== documentId || renderedDocumentId !== documentId ||
        editor.value !== muya || largeViewport.hasBufferedSelection) return
    const markdown = muya.getSelectedMarkdown()
    if (!markdown.trim()) {
      editorStore.SET_ACTIVE_SELECTION(null)
      return
    }
    const text = renderedMarkdown
    let range = locateSelectionInMarkdown(text, markdown)
    if (!range && text.includes(markdown)) {
      const cursor = muya.getCursorOffset()
      if (cursor?.anchor && cursor.focus) {
        const { anchor, focus } = cursor
        const first = anchor.line < focus.line || (anchor.line === focus.line && anchor.ch <= focus.ch) ? anchor : focus
        const hint = text.split('\n', first.line).reduce((pos, line) => pos + line.length + 1, first.ch)
        range = locateSelectionInMarkdown(text, markdown, hint)
      }
    }
    const partial = viewportRevision() !== undefined
    editorStore.SET_ACTIVE_SELECTION({
      documentId, mode: 'wysiwyg', markdown, range: partial ? undefined : range,
      viewportOffset: partial ? range?.start : undefined
    })
  })
}

const readingSelectionChanged = () => {
  if (!isActivePane.value || props.suspended || !currentFile.value?.readOnly || !editor.value) return
  const selection = document.getSelection()
  if (selection?.anchorNode && editor.value.domNode.contains(selection.anchorNode)) {
    const markdown = selection.toString()
    setSelectionWordCountFromText(markdown)
    if (!largeViewport.hasBufferedSelection) {
      editorStore.SET_ACTIVE_SELECTION(markdown ? {
        documentId: currentFile.value.id, mode: 'reading', markdown,
        range: locateSelectionInMarkdown(currentFile.value.markdown, markdown)
      } : null)
    }
  }
}


// Preferences loaded from disk allow arbitrary strings; the engine accepts two themes.
const toSequenceTheme = (value: string): IMuyaOptions['sequenceTheme'] =>
  value as IMuyaOptions['sequenceTheme']

const defaultFontFamily = DEFAULT_EDITOR_FONT_FAMILY
const resolveEditorFont = (family: string): string =>
  family ? `${family}, ${defaultFontFamily}` : defaultFontFamily
const resolveCodeFont = (family: string): string =>
  family ? `${family}, ${DEFAULT_CODE_FONT_FAMILY}` : DEFAULT_CODE_FONT_FAMILY
const selectionChange = shallowRef<ISelectionChangePayload | null>(null)
// `shallowRef`: the engine instance is `markRaw`d anyway, and a deep ref
// would map `Muya` through `UnwrapRef` and lose the class's own type.
const editor = shallowRef<Muya | null>(null)
const getViewportOutline = useViewportToc(() => editor.value)
const inlineToc = ref(false)
function updateInlineToc(markdown: string) {
  inlineToc.value = /^[ \t]*\[toc\][ \t]*$/im.test(markdown)
}
const editorSearch = ref<InstanceType<typeof EditorSearch> | null>(null)
const replacementProgress = shallowRef<BufferedReplacementProgress>()
const documentSearch = shallowRef<DocumentSearchStatus & { documentId: string }>()
const syncViewportEditingLock = (muya: Muya, file: IFileState | null) => {
  const locked = !!file && usesMarkdownViewport(file) && viewportEditingLocked(file)
  if (locked === muya.isEditingLocked) return
  // Chromium may move the caret when contenteditable changes on an ancestor.
  const selection = !muya.isReadOnly && muya.hasFocus() ? muya.getSelectionState() : null
  muya.setEditingLocked(locked)
  if (selection) muya.setSelection(selection, { preventScroll: true })
}
// Revealing a match can expand the viewport to the entire file. Switching matchers
// mid-search would reset the ordinal and lose matches spanning Markdown blocks.
const useDocumentSearch = computed(() => {
  const file = currentFile.value
  if (!file || !usesMarkdownViewport(file)) return false
  return file.bufferedViewportPartial !== false ||
    (!sourceCode.value && documentSearch.value?.documentId === file.id && documentSearch.value.index >= 0)
})
let bufferedTocTimer: ReturnType<typeof setTimeout> | undefined
const isActiveDocument = (id: string) => isActivePane.value && editorStore.currentFile?.id === id

const viewportLayout = computed(() => ({
  width: editorLineWidth.value, font: editorFontFamily.value, size: fontSize.value, lineHeight: lineHeight.value,
  codeFont: codeFontFamily.value, codeSize: codeFontSize.value, wrap: wrapCodeBlocks.value, compact: compactMode.value,
  codeLines: compactCodeMaxLines.value, imageHeight: compactImageMaxHeight.value, videoHeight: compactVideoMaxHeight.value,
  theme: theme.value, css: preferencesStore.customCss, direction: props.textDirection, layout: preferencesStore.editorLayout
}))
const largeViewport = new LargeFileViewport({
  layoutKey: () => viewportLayout.value,
  canPrepareViewport: () => isDocPoolEnabled() && !editorSearch.value?.isOpen && !composing.value,
  onOpened: () => prewarmScheduler?.scheduleAfterPaint(),
  isActivePane: () => isActivePane.value,
  isTabOpen: id => tabs.value.some(tab => tab.id === id),
  isVisibleInOtherPane: id => editorStore.paneLeaves.some(leaf => leaf.id !== paneId.value && leaf.activeTabId === id),
  editor: () => editor.value,
  show(file, markdown, state, outside, overlap, scrolling, cacheKey, prepared) {
    const muya = editor.value
    if (!muya) return
    loadingContent = true
    try {
      const sameDocument = renderedDocumentId === file.id
      scrollingViewport = sameDocument && !!scrolling
      const freshDraft = file.bufferedMemory && !file.pathname && !file.readOnly && !sameDocument
      const context = documentContextFor(file.id, file.pathname)
      const key = isDocPoolEnabled() && !editorSearch.value?.isOpen && !composing.value &&
        !viewportEditingLocked(file) && !muya.isEditingLocked && !muya.editor.isComposing ? cacheKey : undefined
      let activated: ReturnType<Muya['activateDocument']> | undefined
      if (!sameDocument && key && !overlap) {
        activated = muya.activateDocument({
          id: file.id, markdown, context, readOnly: !!file.readOnly,
          viewport: { key, state, before: outside.before, after: outside.after }
        })
      } else {
        muya.bindActiveDocument(file.id, markdown, context, true)
        muya.setReadOnly(file.readOnly)
        syncViewportEditingLock(muya, file)
        muya.updateViewportContent(state, overlap, outside)
        muya.editor.documentSessions.bindViewport(key)
      }
      muya.setViewportSuspended(false)
      if (!sameDocument) {
        if (activated?.preparedViewport) markHoverAdoption(paneId.value, file.id, activated.preparedViewport)
        markBufferedEditor(paneId.value, file.id, activated?.hotHit ? 'rendered' : prepared ? 'parsed' : 'cold',
          state.length, muya.editor.documentSessions.retainedViewportNodes)
      }
      const views = !sameDocument ? blockViewsByTab.get(file.id) : undefined
      const matchingView = views && largeViewport.viewportComplete && views.markdown === markdown ? views : undefined
      if (!activated?.hotHit && matchingView?.folds.length) muya.setHeadingFoldState(matchingView.folds)
      if (!activated?.hotHit && matchingView?.expanded.length) muya.editor.compactBlocks.restoreExpandedPaths(matchingView.expanded)
      if (views) blockViewsByTab.delete(file.id)
      if (!sourceCode.value && editorSearch.value?.isOpen) {
        if (!sameDocument) editorSearch.value.refreshSearch()
        else if (useDocumentSearch.value && largeViewport.active) {
          if (bufferedSearchQuery && !bufferedSearchOptions?.isRegexp && !documentSearch.value?.error) {
            const highlightIndex = largeViewport.viewportComplete ? documentSearch.value?.index : undefined
            updateSearchSelection(() => muya.search(bufferedSearchQuery, { ...bufferedSearchOptions, highlightIndex, selectHighlight: false }))
          }
        } else if (localSearchQuery) {
          updateSearchSelection(() => muya.search(localSearchQuery, { ...localSearchOptions, selectHighlight: false }))
        }
      }
      updateInlineToc(markdown)
      muya.domNode.style.visibility = 'visible'
      muya.domNode.style.pointerEvents = 'auto'
      renderedDocumentId = file.id
      lastWysiwygDocumentId = file.id
      renderedMarkdown = markdown
      if (!sameDocument) bus.emit('pane-document-activated', { paneId: paneId.value, documentId: file.id })
      clearTimeout(bufferedTocTimer)
      const headings = () => activated?.toc ??
        (state.some(block => block.name === 'atx-heading' || block.name === 'setext-heading') ? muya.getTOC() : [])
      if (scrolling && !largeViewport.viewportComplete) {
        // The sidebar uses the document-wide index while the local headings change with each slice.
        bufferedTocTimer = setTimeout(() => {
          if (currentFile.value?.id === file.id && renderedDocumentId === file.id && !sourceCode.value &&
              editor.value === muya && !largeViewport.viewportComplete) editorStore.UPDATE_BUFFERED_LOCAL_TOC(headings(), file.id)
        }, 120)
      } else if (!largeViewport.viewportComplete) editorStore.UPDATE_BUFFERED_LOCAL_TOC(headings(), file.id)
      else if (sameDocument || activated?.hotHit) editorStore.SYNC_TOC(headings(), false, file.id)
      else editorStore.UPDATE_TOC(headings(), file.id)
      documentViewChanged(file.id)
      emit('largeFileMounted', file.id)
      tryConsumePendingFocus(file.id)
      const selection = matchingView?.selection ?? activated?.restoredSelection
      if (selection && !file.readOnly && !sourceCode.value) {
        const preserveFocus = !isActivePane.value || (!muya.hasFocus() && document.activeElement !== document.body)
        muya.setSelection(selection, { preventScroll: true, preserveFocus })
      } else if (freshDraft && isActivePane.value && document.activeElement === document.body) focusFreshEditor()
    } finally {
      scrollingViewport = false
      loadingContent = false
    }
  },
  sourceMode: file => file ? usesSourceView(file, sourceCodePreference.value) : sourceCode.value,
  splitMode: file => preferencesStore.editorLayout === 'split' && !isCodePath((file ?? currentFile.value)?.pathname),
  rememberScrollPosition: () => preferencesStore.rememberDocumentScrollPosition,
  showSource: view => {
    updateInlineToc(view.markdown)
    emit('largeFileSourceWindow', view)
  },
  updateSourceSyntax: (id, revision, syntax) => emit('largeFileSourceSyntax', id, revision, syntax),
  selectSource: (start, end) => emit('largeFileSelectSource', start, end),
  stopSourceEndFollow: () => stopBufferedSourceEndFollow?.(),
  sourceScroller: () => bufferedSourceScroller?.(),
  sourceSelection: revision => getSourceSelection?.(revision),
  clearSelectionCount: id => {
    if (isActiveDocument(id)) editorStore.SET_SELECTION_WORD_COUNT(null)
  },
  bufferedSelectionChanged: (documentId, markdown, truncated) => {
    if (!isActiveDocument(documentId) || props.suspended) return
    editorStore.SET_ACTIVE_SELECTION(markdown ? { documentId, markdown, mode: 'buffered', truncated } : null)
  },
  sourcePointer: (x, y) => bufferedSourcePointer?.(x, y),
  sourceAnchorForVisibleOffset: offset => getBufferedSourceAnchor?.(offset),
  updateSource: markdown => {
    updateInlineToc(markdown)
    emit('largeFileSourceText', markdown)
  },
  progress: (file, progress) => emit('largeFileProgress', file.id, progress),
  seeking: (file, loading) => emit('largeFileSeeking', file.id, loading),
  replacing: (file, progress) => {
    if (!progress || file.id === currentFile.value?.id) replacementProgress.value = progress
  },
  searching: (file, status) => {
    if (!status || file.id === currentFile.value?.id) {
      documentSearch.value = status ? { ...status, documentId: file.id } : undefined
      const muya = editor.value
      if (status?.error && muya) updateSearchSelection(() => muya.search('', { selectHighlight: false }))
    }
  },
  outline: (status, id) => editorStore.SET_BUFFERED_OUTLINE(status, id),
  activeHeading: (slug, id) => editorStore.SET_ACTIVE_HEADING(slug, id),
  sourceCaretRestored: id => restoreCaretHeading(id),
  customAnchor: (anchor, id) => {
    if (isActiveDocument(id)) editorStore.REVEAL_CUSTOM_ANCHOR(anchor)
  },
  searchRevealed: match => {
    const muya = editor.value
    if (!muya || sourceCode.value || !documentSearch.value) return
    if (bufferedSearchOptions?.isRegexp) {
      const text = match && match.length < 4096 ? match : ''
      updateSearchSelection(() => muya.search(text, { isCaseSensitive: true, selectHighlight: false }))
    } else updateSearchSelection(() => muya.search(bufferedSearchQuery, { ...bufferedSearchOptions, selectHighlight: false }))
    scrollToSearchResult()
  },
  publish: (file, markdown, partial, sizeBytes) => editorStore.UPDATE_BUFFERED_DOCUMENT_VIEW(file.id, markdown, partial, sizeBytes),
  update: (file, edits) => editorStore.UPDATE_LARGE_FILE_EDITS(file.id, edits),
  touchMemory: file => editorStore.MARK_MEMORY_BUFFER_DIRTY(file.id),
  updateMemory: (file, markdown) => editorStore.LISTEN_FOR_CONTENT_CHANGE({
    id: file.id, markdown: noteBody(markdown) + splitFlashcardsTrailer(file.markdown).trailer
  }),
  remember: (file, page) => editorStore.UPDATE_LARGE_FILE_PAGE(file.id, page),
  error: cause => {
    log.warn('[document viewport]', cause)
    if (isLargeFileChange(cause)) {
      void notice.notify({ title: t('largeFile.reopen'), type: 'warning' })
    } else {
      void notice.notify({ title: cause instanceof Error ? cause.message : String(cause), type: 'error' })
    }
  },
  showClipboardLimit() {
    showDocumentWarning(t('menu.edit.copy'), t('largeFile.clipboardLimit', { limit: `${LARGE_FILE_CLIPBOARD_LIMIT_MIB} MiB` }))
  },
  showPasteLimit,
  replaceBlockLimit: () => t('largeFile.replaceBlockLimit'),
  ambiguousCapture: () => t('search.ambiguousCapture'),
  editLimit: (hasPendingEdits = true) => t(hasPendingEdits ? 'largeFile.editLimit' : 'largeFile.singleEditLimit')
})

const outlineRequested = ref(false)
watch(() => layoutStore.showToc || outlineRequested.value || inlineToc.value || !!props.mindMapOpen,
  visible => largeViewport.setOutlineVisible(visible), { immediate: true })

watch(
  () => [editor.value, currentFile.value?.id, currentFile.value?.largeFileVersion] as const,
  ([muya, id], [, previousId]) => {
    if (!muya) return
    // Block paths are document-relative only when the entire document was mounted.
    if (previousId && previousId !== id && previousId === renderedDocumentId && largeViewport.viewportComplete) {
      captureBlockViews(renderedMarkdown)
    }
    largeViewport.open(currentFile.value ?? undefined)
  },
  { flush: 'sync' }
)
watch(() => [
  currentFile.value?.id, currentFile.value?.readOnly,
  currentFile.value?.largeFileSaving, currentFile.value?.bufferedHistoryRebasing, currentFile.value?.bufferedViewportStatus
], () => {
  if (editor.value) syncViewportEditingLock(editor.value, currentFile.value)
  largeViewport.flushHistoryActions()
}, { flush: 'sync' })
watch(() => currentFile.value?.largeFileSaving, saving => largeViewport.onSavingChange(!!saving))
watch(() => tabs.value.map(file => file.id), (ids, previous) => {
  largeViewport.keepHistory(ids)
  if (isActivePane.value && prewarmScheduler) {
    if (ids.length > previous.length) largeViewport.primeTabParser(editorStore.getPaneTabs(paneId.value))
    prewarmScheduler.scheduleAfterQuiet()
  }
})
watch(useDocumentSearch, enabled => {
  if (!enabled) largeViewport.cancelFind()
})
watch(() => preferencesStore.editorLayout, () => {
  if (sourceCode.value) largeViewport.setSourceMode(true, true)
})

function handleEditorKeydown(event: KeyboardEvent): void {
  if (event.target instanceof Node && editor.value?.domNode.contains(event.target)) largeViewport.keydown(event)
  if (!event.defaultPrevented) activateDrawingByKey(event)
}
function handleBufferedInput(event: InputEvent): void {
  if (event.target instanceof Node && editor.value?.domNode.contains(event.target)) largeViewport.beforeInput(event)
}
function handleBufferedClipboard(event: ClipboardEvent): void {
  if (event.target instanceof Node && editor.value?.domNode.contains(event.target)) largeViewport.clipboard(event)
  if (
    event.defaultPrevented || event.type !== 'paste' || props.suspended || sourceCode.value ||
    !editor.value?.isEditable || !(event.target instanceof Node) ||
    !editor.value.domNode.contains(event.target) || isNestedEditorControl(event.target)
  ) return
  const plain = event.clipboardData?.getData('text/plain') ?? ''
  const activeRaw = currentFile.value ? (readMarkdown(currentFile.value.id) ?? currentFile.value.markdown) : undefined
  const restored = restoreCleanMarkdownFromAi(plain, activeRaw, currentFile.value ? documentVideos(currentFile.value.id) : undefined)
  if (restored.restoredCount > 0) {
    event.preventDefault()
    event.stopPropagation()
    void editor.value.editor.clipboard.pasteHandler(event, restored.text, '')
  }
}

const composing = ref(false)
// Capture the start before the selection changes, but let Muya commit the text before reading it again.
function handleBufferedComposition(event: CompositionEvent): void {
  if (isNestedEditorControl(event.target)) return
  composing.value = event.type === 'compositionstart'
  largeViewport.composition(composing.value, event.data)
}

function ownsBufferedCommand(target: EventTarget | null): boolean {
  return !props.suspended && largeViewport.hasBufferedSelection && usesMarkdownViewport(currentFile.value) &&
    largeViewport.ownsSelectionTarget(target)
}

function handleDocumentCopy(event: ClipboardEvent): void {
  if (ownsBufferedCommand(event.target))
    largeViewport.clipboard(event)
}

function handleDocumentEscape(event: KeyboardEvent): void {
  if (event.key === 'Escape' && ownsBufferedCommand(event.target)) largeViewport.dismissRange(true)
}

function handleBufferedPointerDown(event: PointerEvent): void {
  if (event.target instanceof Node && editor.value?.domNode.contains(event.target)) {
    selectingText = true
    largeViewport.pointerDown(event)
  }
}
const handleBufferedPointerMove = (event: PointerEvent) => largeViewport.pointerMove(event)
function handleBufferedPointerUp(event: PointerEvent) {
  largeViewport.pointerUp(event)
  if (!selectingText) return
  selectingText = false
  const muya = editor.value
  if (muya?.hasFocus() && currentFile.value?.id && !sourceCode.value && !currentFile.value.readOnly &&
      !largeViewport.hasBufferedSelection && (largeViewport.hasLocalSelection() || muya.editor.selection.table.hasSelection)) {
    captureEditorSelection(muya, currentFile.value.id)
  }
}
watch(() => commandCenterStore.activeKeybindings, () => {
  editor.value?.refreshShortcutHints()
})
const editorRef = ref<HTMLDivElement | null>(null)
const mediaViewer = ref<InstanceType<typeof MediaViewer> | null>(null)

let paletteTarget: TranslationTarget | undefined

function captureTranslation(): TranslationTarget | undefined {
  const muya = editor.value
  const file = currentFile.value
  if (!file || !muya || sourceCode.value || props.suspended || file.modeChanging || renderedDocumentId !== file.id) return
  const revision = muya.editor.jsonState.revision
  const viewport = viewportRevision()
  const readOnly = file.readOnly
  const active = () => isActivePane.value && !props.suspended && !sourceCode.value && editor.value === muya &&
    currentFile.value?.id === file.id && !file.modeChanging && file.readOnly === readOnly &&
    renderedDocumentId === file.id
  const valid = () => active() && revision === muya.editor.jsonState.revision && viewportRevision() === viewport
  const native = document.getSelection()
  const range = native?.rangeCount ? native.getRangeAt(0) : undefined
  const rect = range && muya.domNode.contains(range.commonAncestorContainer) ? range.getBoundingClientRect() : undefined
  if (largeViewport.hasBufferedSelection) {
    const snapshot = editorStore.activeSelection
    if (snapshot?.mode !== 'buffered' || snapshot.documentId !== file.id || snapshot.truncated) return
    return { text: snapshot.markdown, rect: rect ?? muya.domNode.getBoundingClientRect(), active, valid }
  }
  if (readOnly) {
    if (rect && native) return { text: native.toString(), rect, active, valid }
    return
  }
  const state = muya.getSelectionState()
  const selection = muya.getSelection()
  const anchor = rect ?? selection?.context.selectionCoords
  if (!selection || !anchor) return
  const text = muya.getSelectedText()
  const target = { text, rect: anchor, active, valid }
  if (state?.kind !== SelectionType.TEXT || selection.kind !== SelectionType.TEXT || !muya.isEditable ||
    !largeViewport.canFormatLocalSelection()) return target
  const end = selection.context.direction === SelectionDirection.BACKWARD ? state.anchor : state.focus
  return {
    ...target,
    async write(value, below) {
      if (!muya.isEditable || muya.editor.isComposing) throw new Error('stale')
      const restored = muya.setSelection(state, { preventScroll: true })
      if (!restored || muya.getSelectedText() !== text) throw new Error('stale')
      if (below) {
        const placed = muya.setSelection({ ...state, anchor: end, focus: end }, { preventScroll: true })
        if (!placed) throw new Error('stale')
        muya.insertParagraph('after', value, true)
      } else {
        const event = new ClipboardEvent('paste', { clipboardData: new DataTransfer() })
        await muya.editor.clipboard.pasteHandler(event, value, '')
      }
    }
  }
}

function translateSelection(origin?: unknown) {
  if (!preferencesStore.translationEnabled) return
  const target = origin === 'palette' ? paletteTarget : captureTranslation()
  paletteTarget = undefined
  if (!target?.text.trim() || !target.valid()) return
  translationKey.value++
  translation.value = target
}

const showReadingContextMenu = ({ event, href, image }: { event: MouseEvent; href?: string; image?: string }): void => {
  const muya = editor.value
  const tab = currentFile.value
  if (!muya || !tab) return
  const hasSelection = largeViewport.hasBufferedSelection || document.getSelection()?.isCollapsed === false
  const formatted = hasSelection && (!largeViewport.hasDocumentRange || largeViewport.hasScrollSelection)
  const alternateCopyLabel = copyParagraphNewlines.value === 'single'
    ? t('menu.edit.copyAsStandardMarkdown')
    : t('menu.edit.copyAsSingleNewline')
  const items = [
    { label: t('menu.edit.copy'), enabled: hasSelection, click: () => document.execCommand('copy') },
    { label: alternateCopyLabel, enabled: formatted, click: () => handleCopyPaste('copyAlternateNewlines') },
    { label: t('menu.edit.copyAsRich'), enabled: formatted, click: () => handleCopyPaste('copyAsRich') },
    { label: t('menu.edit.copyAsHtml'), enabled: formatted, click: () => handleCopyPaste('copyAsHtml') },
    ...(hasSelection ? selectionCards(document.getSelection()?.toString() ?? '') : []),
    ...(preferencesStore.translationEnabled ? [{ label: t('translation.title'), enabled: hasSelection, click: () => translateSelection() }] : []),
    { label: t('menu.edit.copyForAi'), click: () => void handleCopyForAi() },
    { label: t('menu.edit.selectAll'), click: () => largeViewport.selectAll() },
    ...(href ? [{ label: t('readingMode.copyLink'), click: () => window.electron.clipboard.writeText(href) }] : []),
    ...(image ? [{ label: t('readingMode.viewImage'), click: () => mediaViewer.value?.openImage(image) }] : [])
  ]
  const locationItems = isDocumentBackground(event) ? [{ type: 'separator' }, ...getDocumentLocationMenuItems(tab), { type: 'separator' }, ...props.mediaMenuItems] : []
  popupContextMenu([...items, ...locationItems], { x: event.clientX, y: event.clientY })
}

const viewportRevision = () => largeViewport.viewportRevision

function readMarkdown(id: string, revision?: number): string | undefined {
  const muya = editor.value
  if (!muya || renderedDocumentId !== id || !muya.isEditable || sourceCode.value ||
    revision !== viewportRevision()) return
  muya.flush()
  return muya.getMarkdown()
}

const editMarkdown: EditMarkdown = (id, prepare, options) => {
  const muya = editor.value
  const markdown = readMarkdown(id, options?.viewportRevision)
  if (!muya || markdown === undefined) throw new Error(t('batchMedia.changed'))
  const edits = prepare(markdown)
  if (!edits.length) return
  const folds = muya.getHeadingFoldState()
  const expanded = muya.editor.compactBlocks.expandedPaths()
  muya.replaceContent(applyMarkdownEdits(markdown, edits), undefined, options)
  muya.setHeadingFoldState(folds)
  muya.editor.compactBlocks.restoreExpandedPaths(expanded)
}

const hasPassiveLocalCaret = (): boolean =>
  !sourceCode.value && largeViewport.hasPassiveScrolledCaret

function drawingInsertion(id: string) {
  const muya = editor.value
  const markdown = readMarkdown(id, viewportRevision())
  if (!muya || markdown === undefined || hasPassiveLocalCaret()) return
  const selection = muya.getSelection()
  if (selection?.kind !== SelectionType.TEXT || !selection.context.isSelectionInSameBlock ||
    !['paragraph.content', 'atxheading.content', 'setextheading.content', 'table.cell.content'].includes(selection.context.focusBlock.blockName)) return
  const focus = muya.getCursorOffset()?.focus
  if (!focus) return
  const lines = markdown.split('\n')
  const offset = lines.slice(0, focus.line).reduce((length, line) => length + line.length + 1, focus.ch)
  return drawingInsertionAt(markdown, offset)
}

function updateEmbeddedDrawing(id: string, params: IUpdateEmbeddedDrawingParams): boolean {
  const muya = editor.value
  if (!muya || renderedDocumentId !== id || muya.isReadOnly || sourceCode.value) return false
  return muya.updateEmbeddedDrawing(params)
}

const canActivateImmediately = (file: IFileState): boolean => {
  const muya = editor.value
  if (!muya || usesSourceView(file, sourceCodePreference.value) || file.modeChanging || !isDocPoolEnabled() ||
    isDrawingPath(file.pathname || file.filename) || editorSearch.value?.isOpen) return false
  return muya.canActivateRetainedDocument({
    id: file.id,
    markdown: file.markdown,
    context: documentContextFor(file.id, file.pathname),
    readOnly: !!file.readOnly
  })
}

const prepareTabActivation: PrepareTabActivation = (file, isPending) =>
  prewarmScheduler?.prepareForActivation(file, isPending)

function formatToolbarTarget() {
  const muya = editor.value
  if (!muya || props.suspended || sourceCode.value || muya.isReadOnly || composing.value || muya.editor.isComposing ||
      currentFile.value?.id !== renderedDocumentId) return
  return muya
}

const formatToolbarState = computed(() => {
  if (!props.formatToolbarExpanded || !selectionChange.value) return null
  const muya = formatToolbarTarget()
  return muya ? readToolbarState(muya) : null
})

function emojiRequest(): EmojiRequest | undefined {
  const muya = formatToolbarTarget()
  if (!muya?.canMutate || !muya.domNode.contains(document.activeElement)) return
  const selection = muya.getSelection()
  if (selection?.kind !== SelectionType.TEXT || !selection.context.isCollapsed) return
  const block = selection.context.anchorBlock
  if (block.blockName !== 'paragraph.content') return
  const end = selection.anchor.offset
  const text = block.text
  const trigger = emojiTrigger(text, end)
  if (!trigger || !selection.context.cursorCoords) return
  const start = end - trigger.length
  muya.hideAllFloatTools()
  return {
    rect: selection.context.cursorCoords,
    finish(value) {
      if (formatToolbarTarget() !== muya || !muya.canMutate || !block.domNode?.isConnected || block.text !== text) return
      muya.domNode.focus({ preventScroll: true })
      if (!value) {
        block.setCursor(end, end, true)
        return
      }
      muya.transact(() => {
        block.replaceTextRange(start, end, value)
        block.setCursor(start + value.length, start + value.length, true)
      })
    }
  }
}

function runFormatToolbarAction(action: ToolbarAction): void {
  const muya = formatToolbarTarget()
  if (!muya || hasPassiveLocalCaret()) return
  muya.flush()
  applyToolbarAction(muya, action, () => largeViewport.active && !largeViewport.viewportComplete ? null : muya.getMarkdown())
}

watch(() => props.formatToolbarExpanded, expanded => {
  if (expanded) editor.value?.hideAllFloatTools()
})

function mindMapDocument() {
  const muya = editor.value
  if (!muya || currentFile.value?.id !== renderedDocumentId || sourceCode.value) return
  muya.flush()
  muya.hideAllFloatTools()
  const headings = muya.getTOC()
  editorStore.REFRESH_TOC(headings, currentFile.value.id)
  return { kind: 'rendered' as const, blocks: muya.editor.jsonState.rawState, headings }
}

function revealListItem(path: number[]) {
  const muya = editor.value
  const container = getScrollContainer()
  const element = muya?.editor.scrollPage?.queryBlock([...path])?.domNode
  if (!container || !muya || !element) return
  muya.completeEstimatedLayout()
  muya.revealElement(element)
  revealAnchor(container, getTocHeadingScrollTop(container, element))
}

defineExpose({
  mindMapDocument, revealListItem,
  bufferedMapMarkdown: () => {
    if (!sourceCode.value) editor.value?.flush()
    return largeViewport.completeMarkdown()
  },
  revealDocumentLine: (line: number) => largeViewport.revealDocumentLine(line),
  restoreMindMapFocus: () => editor.value?.domNode.focus({ preventScroll: true }),
  prewarmTab: (file: IFileState, signal: AbortSignal) => prewarmScheduler?.prioritizePress(file.id, signal),
  canActivateImmediately, prepareTabActivation, drawingInsertion, editMarkdown, readMarkdown, viewportRevision, updateEmbeddedDrawing,
  composing, formatToolbarState, runFormatToolbarAction, emojiRequest,
  resolveImage: (image: string | File) => imageAction(image, null),
  canFormatViewportSelection: () => largeViewport.canFormatLocalSelection(),
  coverOffset: () => largeViewport.coverOffset(),
  refreshDrawingNote: largeViewport.refreshDrawingNote.bind(largeViewport),
  readChatMarkdown: largeViewport.readChatMarkdown.bind(largeViewport),
  chatViewport: largeViewport.chatViewport.bind(largeViewport),
  editChatMarkdown: largeViewport.editChatMarkdown.bind(largeViewport),
  requestOutline: (needed: boolean) => { outlineRequested.value = needed },
  canMountSynchronously: (file: IFileState) => largeViewport.canMountSynchronously(file),
  canActivateBufferedTab: (file: IFileState) => largeViewport.canActivateImmediately(file),
  prewarmBufferedTab: (file: IFileState, signal?: AbortSignal, activating = false) => largeViewport.prewarmTab(file, signal, activating),
  hoverBufferedTab: (file: IFileState, hover: TabHover, preview?: Muya) =>
    largeViewport.hoverTab(file, hover, documentContextFor(file.id, file.pathname), preview),
  seekLargeFile: (progress: number, continuingOpen = false, dragging = false) =>
    largeViewport.seek(progress, continuingOpen, dragging),
  finishLargeFileSeek: () => largeViewport.finishSeek(),
  retryViewport: () => largeViewport.retryViewport(),
  scrollLargeFileSource: (position: LargeFileSourceScroll) => largeViewport.onSourceScroll(position),
  rememberLargeFileSelection: (revision: number, anchor: number, focus: number) =>
    largeViewport.rememberSourceSelection(revision, anchor, focus),
  editLargeFileSource: (revision: number, markdown: string) => largeViewport.editSource(revision, markdown),
  largeFileKeydown: (event: KeyboardEvent) => largeViewport.keydown(event),
  largeFileBeforeInput: (event: InputEvent) => largeViewport.beforeInput(event),
  largeFileClipboard: (event: ClipboardEvent) => largeViewport.clipboard(event),
  hasScrollableSelection: () => largeViewport.hasBufferedSelection || largeViewport.hasLocalSelection(),
  bufferedSelection: () => largeViewport.hasBufferedSelection
    ? { cut: largeViewport.canCutSelection, local: largeViewport.hasScrollSelection, paste: () => largeViewport.pastePlainText(readPasteText) }
    : undefined,
  largeFileSelectAll: () => largeViewport.selectAll(),
  copyBufferedForAi: (selection: string) => copyForAi(selection),
  largeFilePointerDown: (event: PointerEvent) => largeViewport.pointerDown(event),
  setBufferedSourceAccess: (
    scroller: () => HTMLElement | undefined, pointer: (x: number, y: number) => number | undefined,
    anchor: (offset: number) => LargeFileSourceAnchor | undefined, stopEndFollow: () => void,
    selection: (revision: number) => LocalSourceSelection | undefined
  ) => {
    bufferedSourceScroller = scroller
    getSourceSelection = selection
    bufferedSourcePointer = pointer
    getBufferedSourceAnchor = anchor
    stopBufferedSourceEndFollow = stopEndFollow
  },
  largeFileComposition: (composing: boolean, text?: string) => largeViewport.composition(composing, text),
  takeLargeFileScrollControl: (wheel = false) => largeViewport.takeScrollControl(wheel),
  largeFileWheel: (event: WheelEvent, pane: HTMLElement, previous: number) => largeViewport.onWheel(event, pane, previous),
  undoLargeFile: (redo: boolean) => largeViewport.undo(redo)
})

function openInlineDrawing(wrapper: HTMLElement, event: Event) {
  const muya = editor.value
  if (!muya) return
  const { token } = getImageInfo(wrapper)
  const source = decodeInlineDrawing(token.attrs.src ?? '')
  if (source === undefined) return
  const previews = [...muya.domNode.querySelectorAll('.mu-embedded-drawing, .mu-inline-drawing')]
  const index = previews.indexOf(wrapper)
  if (index < 0) return
  event.preventDefault()
  event.stopPropagation()
  bus.emit('drawing::open-embedded', { source, index })
}

function activateDrawingByKey(event: KeyboardEvent) {
  if (event.isComposing || !(event.target instanceof HTMLElement) || !event.target.matches('.mu-inline-drawing')) return
  if (event.key === 'Enter' || event.key === ' ') {
    openInlineDrawing(event.target, event)
    return
  }
  const muya = editor.value
  const parent = event.target.parentNode
  if (!muya || muya.isReadOnly || !parent || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
    (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
  const before = event.key === (props.textDirection === 'rtl' ? 'ArrowRight' : 'ArrowLeft')
  const offset = [...parent.childNodes].indexOf(event.target)
  event.preventDefault()
  event.stopPropagation()
  muya.domNode.focus()
  parent.ownerDocument?.getSelection()?.collapse(parent, before ? offset : offset + 1)
}

function activateDrawingPreview(event: MouseEvent) {
  const muya = editor.value
  const tab = currentFile.value
  if (!muya || !tab || !(event.target instanceof Element)) return
  if (!event.target.matches('img')) return
  const inline = event.target.closest<HTMLElement>('.mu-inline-drawing')
  if (inline) {
    openInlineDrawing(inline, event)
    return
  }
  const linked = linkedImageAt(muya, event.target)
  const path = linked && resolveDrawingPath(linked.src, tab.pathname)
  if (path) {
    event.preventDefault()
    event.stopPropagation()
    bus.emit('drawing::open-linked', { path, noteId: tab.id })
  }
}

const editorMenuOptions = () => ({
  translationEnabled: preferencesStore.translationEnabled,
  selectionText: largeViewport.hasBufferedSelection ? '' : document.getSelection()?.toString() ?? '',
  bufferedSelection: largeViewport.hasBufferedSelection
    ? { cut: largeViewport.canCutSelection, formatted: largeViewport.hasScrollSelection } : undefined,
  spellcheckerEnabled: spellcheckerEnabled.value,
  copyParagraphNewlines: copyParagraphNewlines.value
})

const showDocumentBackgroundMenu = (event: MouseEvent): void => {
  const tab = currentFile.value
  if (event.defaultPrevented || !tab || isNestedEditorControl(event.target)) return
  const muya = editor.value
  const linked = muya && event.target instanceof Element ? linkedImageAt(muya, event.target) : undefined
  const drawing = linked && resolveDrawingPath(linked.src, tab.pathname)
  if (drawing) {
    event.preventDefault()
    popupContextMenu([{ label: t('drawing.open'), click: () => bus.emit('drawing::open-linked', { path: drawing, noteId: tab.id }) }], { x: event.clientX, y: event.clientY })
    return
  }
  if (linked && !tab.readOnly) {
    event.preventDefault()
    const { id, pathname } = tab
    const current = () => currentFile.value?.id === id && currentFile.value.pathname === pathname &&
      !currentFile.value.readOnly && !sourceCode.value && linked.current()
    const picture = event.target instanceof HTMLImageElement ? event.target : null
    const size = picture?.getBoundingClientRect()
    const scaleMenu = size && size.width && size.height ? [{
      label: t('preferences.editor.layout.formatToolbar.scale'),
      submenu: [50, 75, 125, 150, 200].map(percent => ({
        label: percent + '%',
        click: () => {
          if (!current() || !picture?.isConnected) return
          const width = Math.max(1, Math.round(size.width * percent / 100))
          const height = picture.hasAttribute('height') ? Math.max(1, Math.round(size.height * percent / 100)) : undefined
          linked.resize(width, height)
        }
      }))
    }] : []
    const layout = muya && event.target instanceof Element ? imageLayoutAt(muya, event.target)?.menu : undefined
    popupContextMenu([{ type: 'separator' }, layout ? imageLayoutMenu(layout, current) : null,
      ...scaleMenu, imageConversionMenuItem(tab, linked.src, current, linked.embed)], {
      x: event.clientX, y: event.clientY,
      editor: editorMenuOptions()
    })
    return
  }
  const backdrop = event.target instanceof Element
    ? event.target.closest('.mu-picture-backdrop')?.querySelector('.mu-image-background') : null
  if (backdrop && muya && !tab.readOnly && !sourceCode.value) {
    const image = imageLayoutAt(muya, backdrop)
    if (image) {
      event.preventDefault()
      const current = () => currentFile.value?.id === tab.id && editor.value === muya && !currentFile.value.readOnly && !sourceCode.value
      const backgroundMenu = imageLayoutMenu(image.menu, current)
      backgroundMenu.label = muya.i18n.t('Paragraph background')
      backgroundMenu.submenu?.push(
        { type: 'separator' },
        { label: muya.i18n.t('Edit Image'), click: () => { if (current()) image.edit?.() } },
        { label: muya.i18n.t('Remove Image'), click: () => { if (current()) image.remove() } }
      )
      popupContextMenu([{ type: 'separator' }, backgroundMenu], {
        x: event.clientX, y: event.clientY, editor: editorMenuOptions()
      })
      return
    }
  }
  const cellContext = !tab.readOnly && !sourceCode.value && !largeViewport.hasRepeatedTableHeader(event.target)
    ? muya?.editor.selection.table.cellContext(event.target) : undefined
  if (cellContext && muya) {
    event.preventDefault()
    const revision = muya.editor.jsonState.revision
    const options = editorMenuOptions()
    if (muya.editor.selection.table.hasSelection) options.selectionText = muya.getSelectedText()
    const canApplyCellEdit = () =>
      currentFile.value?.id === tab.id && editor.value === muya && !currentFile.value.readOnly &&
      !sourceCode.value && muya.editor.jsonState.revision === revision
    const alignItems: Array<{ id: string; label: string; value: TTableAlign }> = [
      { id: 'alignCellLeft', label: t('contextMenu.alignLeft'), value: 'left' },
      { id: 'alignCellCenter', label: t('contextMenu.alignCenter'), value: 'center' },
      { id: 'alignCellRight', label: t('contextMenu.alignRight'), value: 'right' }
    ]
    const menuItems = [
      { type: 'separator' },
      cellContext.mergeAction
        ? {
            id: cellContext.mergeAction.type,
            label: t(`contextMenu.${cellContext.mergeAction.type}`),
            click: () => {
              if (!canApplyCellEdit()) return
              cellContext.mergeAction?.run()
            }
          }
        : null,
      {
        id: 'cellAlignment',
        label: t('contextMenu.cellAlignment'),
        submenu: [
          ...alignItems.map(item => ({
            id: item.id,
            label: item.label,
            type: 'checkbox',
            checked: cellContext.align === item.value,
            click: () => {
              if (!canApplyCellEdit()) return
              cellContext.alignCells(item.value)
            }
          })),
          { type: 'separator' },
          {
            id: 'followColumnAlignment',
            label: t('contextMenu.followColumnAlignment'),
            enabled: cellContext.hasOverrides,
            click: () => {
              if (!canApplyCellEdit()) return
              cellContext.resetAlign()
            }
          }
        ]
      },
      { type: 'separator' },
      { id: 'newDrawing', label: t('drawing.insert'), click: () => bus.emit('drawing::insert', { id: tab.id, atCaret: true }) }
    ]
    popupContextMenu(menuItems, { x: event.clientX, y: event.clientY, editor: options })
    return
  }
  const background = isDocumentBackground(event)
  if (!background && !largeViewport.hasBufferedSelection) return
  event.preventDefault()
  if (tab.readOnly) {
    showReadingContextMenu({ event })
    return
  }
  const locationItems = background ? [...getDocumentLocationMenuItems(tab), { type: 'separator' }, ...props.mediaMenuItems] : []
  popupContextMenu([{ type: 'separator' }, ...locationItems,
    { id: 'newDrawing', label: t('drawing.insert'), click: () => bus.emit('drawing::insert', { id: tab.id, atCaret: false }) }], {
    x: event.clientX,
    y: event.clientY,
    editor: editorMenuOptions()
  })
}

let printer: Printer | null = null
// The engine has no `scroll` event; we listen on the scroll container directly.
let scrollHandler: ((e: Event) => void) | null = null

// Keep engine undo history per tab; the store uses a separate save-tracking history shape.
const engineHistoryByTab = sharedEngineHistoryByTab

const blockViewsByTab = sharedBlockViewsByTab

const captureBlockViews = (viewportMarkdown?: string): void => {
  const muya = editor.value
  if (!muya || !renderedDocumentId || !tabs.value.some(tab => tab.id === renderedDocumentId)) return
  const selection = viewportMarkdown !== undefined && !muya.isReadOnly && !largeViewport.hasBufferedSelection
    ? muya.getSelectionState() : null
  const folds = muya.domNode.querySelector('.mu-fold-toggle[aria-expanded="false"]') ? muya.getHeadingFoldState() : []
  const expanded = muya.editor.compactBlocks.expandedPaths()
  if (!folds.length && !expanded.length && !selection) {
    blockViewsByTab.delete(renderedDocumentId)
    return
  }
  blockViewsByTab.set(renderedDocumentId, {
    markdown: viewportMarkdown ?? muya.getMarkdown(),
    selection,
    folds,
    expanded
  })
}

// Capture the WYSIWYG caret before source mode moves DOM focus into CodeMirror.
let preSourceModeSelection: TSelectionState | null = null

// Track save state by content with monotonic IDs; undo depth is reused for different documents.
const syntheticHistoryByTab = sharedSyntheticHistoryByTab
const getSyntheticHistory = (id: string, baselineContent: string): SyntheticHistory => {
  let tracker = syntheticHistoryByTab.get(id)
  if (!tracker) {
    tracker = new SyntheticHistory(baselineContent)
    syntheticHistoryByTab.set(id, tracker)
  }
  return tracker
}
// Re-baseline a tab's id allocator to the given content (id 0). Called after
// `setContent` reloads the document so the freshly loaded content is clean.
const resetSyntheticHistory = (id: string, baselineContent: string): void => {
  syntheticHistoryByTab.set(id, new SyntheticHistory(baselineContent))
}
const makeSyntheticHistory = (id: string, content: string): IFileHistoryLike => {
  return getSyntheticHistory(id, content).build(content)
}
// Tab IDs are session-unique; prune closed tabs so per-tab maps and retained sessions cannot grow indefinitely.
const knownTabIds = new Set<string>()
const pruneClosedTabState = (liveTabIds: Set<string>): void => {
  pruneSourceHistory(liveTabIds)
  for (const id of knownTabIds) {
    if (!liveTabIds.has(id)) {
      editor.value?.evictDocument(id)
      knownTabIds.delete(id)
      linkedPathsByTab.delete(id)
      linkedDrawingVersionsByTab.delete(id)
      linkedDrawingRefreshesByTab.delete(id)
    }
  }
  for (const id of liveTabIds) knownTabIds.add(id)
  for (const id of engineHistoryByTab.keys()) {
    if (!liveTabIds.has(id)) engineHistoryByTab.delete(id)
  }
  for (const id of syntheticHistoryByTab.keys()) {
    if (!liveTabIds.has(id)) syntheticHistoryByTab.delete(id)
  }
  for (const id of blockViewsByTab.keys()) {
    if (!liveTabIds.has(id)) blockViewsByTab.delete(id)
  }
}

const handleBackgroundFileReloaded = (tabId: unknown): void => {
  if (typeof tabId !== 'string' || !tabId) return
  largeViewport.invalidateBackgroundTab(tabId)
  editor.value?.evictDocument(tabId)
  engineHistoryByTab.delete(tabId)
  syntheticHistoryByTab.delete(tabId)
  blockViewsByTab.delete(tabId)
}

watch(() => tabs.value.map(tab => [tab.id, tab.pathname ?? ''] as const), (paths, previous) => {
  const oldPaths = new Map(previous)
  for (const [id, pathname] of paths) {
    if (oldPaths.has(id) && oldPaths.get(id) !== pathname) {
      editor.value?.updateDocumentContext(documentContextFor(id, pathname), (evictedId, history) => {
        engineHistoryByTab.set(evictedId, history)
      })
    }
  }
}, { flush: 'post' })

// Adapt engine blockName to the functionType expected by desktop menu state.
const CONTAINER_FUNCTION_TYPE: Record<string, string> = {
  'code-block': 'fencecode',
  frontmatter: 'frontmatter',
  table: 'table',
  'html-block': 'html',
  'math-block': 'multiplemath',
  diagram: 'diagram'
}

// Desktop menus still use start/end spans; object selections only supply their ancestry.
const adaptSelectionChange = ({ selection }: ISelectionChangePayload) => {
  const text = selection?.kind === SelectionType.TEXT ? selection : null
  const {
    anchorBlock,
    focusBlock,
    anchorBlockInfo: anchorInfo,
    focusBlockInfo: focusInfo
  } = text?.context ?? {}
  const rawAffiliation = selection?.context.affiliation ?? []
  const affiliation = rawAffiliation.map((entry) => {
    const functionType =
      entry.type === 'pre' || entry.type === 'figure'
        ? CONTAINER_FUNCTION_TYPE[entry.blockName]
        : undefined
    if (!functionType) {
      return {
        ...entry
      }
    }
    return {
      ...entry,
      functionType
    }
  })
  return {
    start: {
      key: text?.anchor.path.join('/') ?? '',
      offset: text?.anchor.offset ?? 0,
      block: {
        text: anchorBlock?.text,
        functionType: anchorInfo?.functionType
      },
      type: anchorInfo?.type
    },
    end: {
      key: text?.focus.path.join('/') ?? '',
      offset: text?.focus.offset ?? 0,
      block: {
        text: focusBlock?.text,
        functionType: focusInfo?.functionType
      },
      type: focusInfo?.type
    },
    affiliation
  }
}

// Native drag notifications are coalesced by the engine to one per frame.
const setSelectionWordCountFromText = (selectedText: string) => {
  if (!isActivePane.value || largeViewport.hasScrollSelection) return
  const hasSelection = selectedText.trim().length > 0
  if (hasSelection && currentFile.value) countSelection(currentFile.value.id, selectedText, editorStore.SET_SELECTION_WORD_COUNT)
  else editorStore.SET_SELECTION_WORD_COUNT(null)
}

// Watch tab IDs to prune history maps only when tabs are added or closed.
watch(
  () => tabs.value.map((t) => t.id),
  (ids) => {
    pruneClosedTabState(new Set(ids))
  }
)

watch(typewriter, (value) => {
  if (value) {
    largeViewport.takeScrollControl()
    scrollToCursor()
  }
})

watch(focus, (value) => {
  if (editor.value) {
    editor.value.setFocusMode(value)
  }
})

// In source-code mode the Paragraph and Format menus operate on the hidden
// WYSIWYG engine, so grey them out. On return to WYSIWYG, re-apply the menu
// state for the CURRENT cursor context (a code block/table still disables some
// items) rather than blanket-enabling everything (#3531).
watch([isActivePane, sourceCode], ([active, isSource]) => {
  if (!active) return
  const windowId = window.marktext?.env?.windowId ?? -1
  window.electron.ipcRenderer.send('mt::set-editor-format-menus-enabled', windowId, !isSource)
  if (!isSource && selectionChange.value) {
    pushSelectionMenuState(selectionChange.value as ISelectionChangePayload)
  }
}, { flush: 'post', immediate: true })

// nextTick: the rebuilt headings have to be in the DOM before we pair them up.
watch(
  [isActivePane, () => editorStore.listToc, () => currentFile.value?.bufferedViewportPartial],
  () => {
    nextTick(rebuildHeadingCache)
  }
)

watch(fontSize, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ fontSize: value })
  }
})

watch(lineHeight, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ lineHeight: value })
  }
})

watch(editorFontFamily, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ editorFontFamily: resolveEditorFont(value) })
  }
})

watch(preferLooseListItem, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({
      preferLooseListItem: value
    })
  }
})

watch(tabSize, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ tabSize: value })
  }
})

const paletteId = computed(() => themePaletteId(theme.value, preferencesStore))
watch([paletteId, mermaidLightTheme, mermaidDarkTheme, () => editorStore.themeSampleOpen], () => {
  if (!editor.value || editorStore.themeSampleOpen) return
  const dark = isDarkThemeId(paletteId.value)
  const mermaidTheme = resolveMermaidTheme(
    paletteId.value,
    mermaidLightTheme.value,
    mermaidDarkTheme.value
  )
  const vegaTheme = dark ? 'dark' : 'latimes'
  const options = editor.value.options
  if (mermaidTheme === options.mermaidTheme && vegaTheme === options.vegaTheme) return
  const hasDiagrams = !!editor.value.domNode.querySelector('.mu-diagram-preview')
  editor.value.setOptions({ mermaidTheme, vegaTheme }, hasDiagrams)
  // A retained tab can still contain diagrams when the active document has none.
  if (!hasDiagrams) editor.value.invalidateDocuments()
})

watch(sequenceTheme, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ sequenceTheme: toSequenceTheme(value) }, true)
  }
})

watch(
  () => preferencesStore.plantumlServer,
  (value, oldValue) => {
    if (value !== oldValue && editor.value) {
      editor.value.setOptions({ plantumlServer: value }, true)
    }
  }
)

watch(listIndentation, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setListIndentation(value)
  }
})

watch(frontmatterType, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ frontmatterType: value })
  }
})

// `setOptions(..., true)` re-renders headings in place without emitting
// `json-change`, so nothing else refreshes the outline after a toggle.
const applyOutlineAffectingOption = (options: Partial<IMuyaOptions>): void => {
  const muya = editor.value
  if (!muya) return
  muya.setOptions(options, true)
  largeViewport.invalidateTabOutlines()
  if (largeViewport.active && !largeViewport.viewportComplete) largeViewport.refreshOutline()
  else editorStore.REFRESH_TOC(muya.getTOC())
}

watch(cjkEmphasis, (value, oldValue) => {
  if (value !== oldValue) applyOutlineAffectingOption({ cjkEmphasis: value })
})

watch(superSubScript, (value, oldValue) => {
  if (value !== oldValue) applyOutlineAffectingOption({ superSubScript: value })
})

watch(footnote, (value, oldValue) => {
  if (value !== oldValue) applyOutlineAffectingOption({ footnote: value })
})

watch(texMathDollars, (value, oldValue) => {
  if (value !== oldValue) applyOutlineAffectingOption({ texMathDollars: value })
})

watch(isHtmlEnabled, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ disableHtml: !value }, true)
  }
})

watch(texMathGfm, (value, oldValue) => {
  if (value !== oldValue) applyOutlineAffectingOption({ texMathGfm: value })
})

watch(texMathSingleBackslash, (value, oldValue) => {
  if (value !== oldValue) applyOutlineAffectingOption({ texMathSingleBackslash: value })
})

watch(texMathDoubleBackslash, (value, oldValue) => {
  if (value !== oldValue) applyOutlineAffectingOption({ texMathDoubleBackslash: value })
})

watch(fancyLists, (value, oldValue) => {
  if (value !== oldValue) applyOutlineAffectingOption({ fancyLists: value })
})

watch(highlightSyntax, (value, oldValue) => {
  if (value !== oldValue) applyOutlineAffectingOption({ highlightSyntax: value })
})

watch(inlineDiff, (value, oldValue) => {
  if (value !== oldValue) applyOutlineAffectingOption({ inlineDiff: value })
})

watch(githubAlerts, (value, oldValue) => {
  if (value !== oldValue) applyOutlineAffectingOption({ githubAlerts: value })
})

watch(multilineBlockquote, (value, oldValue) => {
  if (value !== oldValue) applyOutlineAffectingOption({ multilineBlockquote: value })
})

watch(softNewlineAsSpace, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ softNewlineAsSpace: value }, true)
  }
})

watch(selectAllBehavior, value => {
  editor.value?.setOptions({ selectAllBehavior: value })
})

watch(copyParagraphNewlines, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ copyParagraphNewlines: value }, false)
  }
})

watch(hideQuickInsertHint, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ hideQuickInsertHint: value })
  }
})

watch(editorLineWidth, (value, oldValue) => {
  if (value !== oldValue) {
    setEditorWidth(value)
  }
})

watch([compactMode, compactImageMaxHeight, compactVideoMaxHeight, compactCodeMaxLines], ([enabled, imageHeight, videoHeight, lines]) => {
  editor.value?.setOptions({
    compactMode: enabled,
    compactImageMaxHeight: imageHeight,
    compactVideoMaxHeight: videoHeight,
    compactCodeMaxLines: lines
  })
})

watch(wrapCodeBlocks, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ wrapCodeBlocks: value })
  }
})

watch(autoPairBracket, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ autoPairBracket: value })
  }
})

watch(autoPairMarkdownSyntax, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ autoPairMarkdownSyntax: value })
  }
})

watch(autoPairQuote, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ autoPairQuote: value })
  }
})

watch(trimUnnecessaryCodeBlockEmptyLines, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ trimUnnecessaryCodeBlockEmptyLines: value })
  }
})

watch(bulletListMarker, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ bulletListMarker: value })
  }
})

watch(orderListDelimiter, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ orderListDelimiter: value })
  }
})

watch(hideLinkPopup, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ hideLinkPopup: value })
  }
})

watch(autoCheck, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ autoCheck: value })
  }
})

watch(codeFontSize, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ codeFontSize: value })
    // Source-mode CodeMirror is a separate surface muya doesn't own.
    addCommonStyle({
      codeFontSize: value,
      codeFontFamily: codeFontFamily.value,
      hideScrollbar: hideScrollbar.value
    })
  }
})

watch(codeBlockLineNumbers, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ codeBlockLineNumbers: value }, true)
  }
})

watch(codeFontFamily, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    editor.value.setOptions({ codeFontFamily: resolveCodeFont(value) })
    // Source-mode CodeMirror is a separate surface muya doesn't own.
    addCommonStyle({
      codeFontSize: codeFontSize.value,
      codeFontFamily: value,
      hideScrollbar: hideScrollbar.value
    })
  }
})

watch(hideScrollbar, (value, oldValue) => {
  if (value !== oldValue) {
    addCommonStyle({
      codeFontSize: codeFontSize.value,
      codeFontFamily: codeFontFamily.value,
      hideScrollbar: value
    })
  }
})

watch(spellcheckerEnabled, (value, oldValue) => {
  if (value === oldValue) return

  editor.value?.setOptions({ spellcheckEnabled: value })
})

watch(spellcheckerNoUnderline, (value, oldValue) => {
  if (value !== oldValue && editor.value) {
    // Hide only the spelling squiggle; the native checker (and its right-click
    // suggestions) stays controlled by `spellcheckerEnabled`.
    editor.value.setOptions({ spellcheckHideMarks: value })
  }
})

watch(currentFile, (value, oldValue) => {
  if (value && value !== oldValue) {
    if (editor.value) {
      editor.value.hideAllFloatTools()
    }
    mediaViewer.value?.close()
  }
})

const isRenderedViewportHidden = computed(() => props.suspended || sourceCode.value || isPdfPath(currentFile.value?.pathname) ||
  isImageViewerPath(currentFile.value?.pathname) ||
  isDrawingPath(currentFile.value?.pathname || currentFile.value?.filename || ''))

watch(isRenderedViewportHidden, (hidden) => {
  if (hidden) {
    // The viewer is teleported to body, outside the pane that becomes inert.
    mediaViewer.value?.close()
    editor.value?.setViewportSuspended(true)
  }
}, { flush: 'sync' })

watch(() => [isRenderedViewportHidden.value, currentFile.value?.id] as const, ([hidden]) => {
  const file = currentFile.value
  if (!hidden && file?.id === renderedDocumentId) {
    editor.value?.setViewportSuspended(false)
    flushDirtyDrawingPreviews(file)
  }
}, { flush: 'post' })

watch(
  () => props.suspended,
  (isSuspended) => {
    const muya = editor.value
    if (!muya) return
    if (isSuspended) {
      muya.hideAllFloatTools()
      if (muya.hasFocus()) muya.domNode.blur()
      return
    }
  }
)

watch(
  sourceCode,
  (value, oldValue) => {
    if (largeViewport.active) {
      editor.value?.flush()
      editor.value?.hideAllFloatTools()
      largeViewport.setSourceMode(value)
      return
    }
    if (value && value !== oldValue) {
      if (editor.value?.isReadOnly) return
      if (editor.value) {
        editor.value.hideAllFloatTools()
        // Flush the engine's queued rAF-batch ops into the tab before
        // sourceCode.vue mounts and snapshots `currentFile.markdown` — an edit
        // made in the same frame as the mode switch (e.g. a task-checkbox
        // click) would otherwise be missing from the snapshot, and the swap
        // back out of source mode cancels the scheduled flush, dropping the
        // edit permanently. Same guard as saving (#3803) and tab switch
        // (#2938).
        editor.value.flush()
        // Save a source-markdown cursor before the source view mounts and moves focus.
        if (currentFile.value) {
          currentFile.value.muyaIndexCursor = editor.value.getCursorOffset() ?? null
        }
        // Capture the block-key caret too (same fresh selection getCursorOffset
        // reads) so the post-handoff undo can restore it — see
        // `preSourceModeSelection`.
        preSourceModeSelection = editor.value.getSelection()
      }
    }
  },
  { flush: 'sync' }
)

watch(
  [() => currentFile.value?.id, () => currentFile.value?.readOnly],
  ([id, value], [previousId]) => {
    if (props.suspended) return
    // Same-tab read-only toggles apply immediately; cross-tab switches apply readOnly in handleFileChange
    // so the outgoing document is never repainted before replacement.
    if (id && id === previousId) {
      if (largeViewport.hasScrollSelection) largeViewport.dismissRange(true)
      editor.value?.setReadOnly(!!value)
    }
  },
  { flush: 'sync' }
)

// Engine links may have no usable href (#4356).
const jumpClick = (linkInfo: { href?: string | null } | null) => {
  if (!linkInfo) return
  const { href } = linkInfo
  editorStore.FORMAT_LINK_CLICK({ data: { href: href ?? null }, dirname: documentDirname() })
}

interface ImagePathSuggestion {
  type: 'directory' | 'file' | string
  file: string
  [key: string]: unknown
}

const imagePathAutoComplete = async (src: string) => {
  const files = (await editorStore.ASK_FOR_IMAGE_AUTO_PATH(src)) as unknown as ImagePathSuggestion[]
  return files.map((f) => {
    const iconClass = f.type === 'directory' ? 'icon-folder' : 'icon-image'
    return Object.assign(f, { iconClass, text: f.file + (f.type === 'directory' ? '/' : '') })
  })
}

const imageAction = async (
  image: string | File,
  id: string | null,
  alt: string = ''
): Promise<string> => {
  if (!currentFile.value) return ''
  const { filename, pathname: currentPathname } = currentFile.value
  if (shouldEmbedImages.value) {
    const src = await embedImage(image, currentPathname)
    if (id && sourceCode.value) bus.emit('image-action', { id, result: src, alt })
    return src
  }

  // A pasted screenshot / bitmap clipboard comes in as a `data:` URL string
  // rather than a file path. `moveImageToFolder` and `uploadImage` treat any
  // string as a local path, which would silently keep the base64 inline — so
  // normalize it back into a `File` up front and let the branches below handle
  // it as binary.
  if (typeof image === 'string' && image.startsWith('data:')) {
    const file = await diskImageFile(image) ?? dataURLToFile(image)
    if (file) image = file
  }

  const isTabSavedOnDisk = !!currentPathname && !currentFile.value.isPendingCreation
  let relativeBasePath: string | null = isTabSavedOnDisk
    ? window.path.dirname(currentPathname)
    : null
  if (isTabSavedOnDisk && imageRelativeDirectoryBase.value !== 'file') {
    const rootPath = projectStore.ROOT_BASE(currentPathname)
    if (rootPath && window.fileUtils.isChildOfDirectory(rootPath, currentPathname)) {
      relativeBasePath = rootPath
    }
  }

  const getResolvedImagePath = (imagePath: string) => {
    const replacement = isTabSavedOnDisk
      ? filename.replace(/\.[^/.]+$/, '')
      : ''
    return imagePath.replace(/\${filename}/g, replacement)
  }

  const resolvedGlobalImageFolderPath = getResolvedImagePath(imageFolderPath.value)
  const resolvedImageRelativeDirectoryName = getResolvedImagePath(imageRelativeDirectoryName.value)
  const resolvedImageRelativeFullDirectoryPath = relativeBasePath
    ? window.path.join(relativeBasePath, resolvedImageRelativeDirectoryName)
    : null
  let destImagePath = ''
  switch (imageInsertAction.value) {
    case 'upload': {
      try {
        destImagePath = (await uploadImage(
          currentPathname,
          image,
          preferencesStore.$state as unknown as import('@/util/fileSystem').UploadImagePreferences
        )) as string
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err)
        void notice.notify({
          title: 'Upload Image',
          type: 'warning',
          message: escapeHtml(detail)
        })
        destImagePath = (await moveImageToFolder(
          currentPathname,
          image,
          resolvedGlobalImageFolderPath
        )) as string
      }
      break
    }
    case 'folder': {
      if (isTabSavedOnDisk && imagePreferRelativeDirectory.value) {
        // `image` may be a path string (paste/drag/image-selector) — pass
        // `currentPathname` so moveImageToFolder can resolve relative paths
        // via `path.dirname(pathname)` instead of crashing on `dirname(null)`.
        destImagePath = (await moveImageToFolder(
          currentPathname,
          image,
          resolvedImageRelativeFullDirectoryPath as string,
          true,
          currentPathname
        )) as string
      } else {
        destImagePath = (await moveImageToFolder(
          currentPathname,
          image,
          resolvedGlobalImageFolderPath
        )) as string
      }
      break
    }
    case 'path': {
      if (typeof image === 'string') {
        destImagePath = image
      } else {

        if (isTabSavedOnDisk && imagePreferRelativeDirectory.value) {
          destImagePath = (await moveImageToFolder(
            null as unknown as string,
            image,
            resolvedImageRelativeFullDirectoryPath as string,
            true,
            currentPathname
          )) as string
        } else {
          destImagePath = (await moveImageToFolder(
            currentPathname,
            image,
            resolvedGlobalImageFolderPath
          )) as string
        }
      }
      break
    }
  }

  if (id && sourceCode.value) {
    bus.emit('image-action', {
      id,
      result: destImagePath,
      alt
    })
  }
  return destImagePath
}

// Adapt the engine's `imageAction` contract (`{ src, alt, title }`) to the
// desktop's `imageAction(image, id, alt)`. The engine handles a single inline
// image edit (no `id` round-trip / source-mode bus event), so we pass `null`
// for `id`.
const muyaImageAction = (state: { src: string; alt?: string; title?: string }): Promise<string> =>
  imageAction(state.src, null, state.alt ?? '')

const imagePathPicker = () => {
  return editorStore.ASK_FOR_IMAGE_PATH()
}

const handleInvalidateImageCache = () => {
  if (editor.value) {
    editor.value.invalidateImageCache()
  }
}

interface LinkedDrawingChange {
  load: () => Promise<string>
}

const linkedDrawingChanges = new Map<string, LinkedDrawingChange>()
const linkedDrawingVersionsByTab = new Map<string, Map<string, LinkedDrawingChange>>()
const linkedDrawingRefreshesByTab = new Map<string, Map<string, LinkedDrawingChange>>()
const recentLinkedPreviews = new Map<LinkedDrawingChange, string>()
const linkedPathsByTab = new Map<string, { markdown: string; pathname?: string | null; paths: string[] }>()

type DrawingPreviewTab = Pick<NonNullable<typeof currentFile.value>, 'id' | 'markdown' | 'pathname' | 'bufferedViewportPartial'>

const drawingPathsForTab = (file: DrawingPreviewTab): string[] => {
  if (file.bufferedViewportPartial && renderedDocumentId === file.id && editor.value)
    return linkedDrawingPaths(editor.value.getMarkdown(), file.pathname)
  const cached = linkedPathsByTab.get(file.id)
  if (cached?.markdown === file.markdown && cached.pathname === file.pathname) return cached.paths
  const paths = linkedDrawingPaths(file.markdown, file.pathname)
  linkedPathsByTab.set(file.id, { markdown: file.markdown, pathname: file.pathname, paths })
  return paths
}

const noteLinkedDrawingChange = (path: string, load = () => renderLinkedDrawingPreview(path)) => {
  const key = [...linkedDrawingChanges.keys()].find(previous => window.fileUtils.isSamePathSync(previous, path)) ?? path
  const previous = linkedDrawingChanges.get(key)
  if (previous) recentLinkedPreviews.delete(previous)
  invalidateDrawingPreview(path)
  let pending: Promise<string> | undefined
  const change: LinkedDrawingChange = {
    load: () => {
      const cached = recentLinkedPreviews.get(change)
      if (cached !== undefined) return Promise.resolve(cached)
      pending ??= load().then(url => {
        if (linkedDrawingChanges.get(key) === change) {
          recentLinkedPreviews.set(change, url)
          if (recentLinkedPreviews.size > 32) {
            const oldest = recentLinkedPreviews.keys().next().value
            if (oldest) recentLinkedPreviews.delete(oldest)
          }
        }
        return url
      }).finally(() => { pending = undefined })
      return pending
    }
  }
  linkedDrawingChanges.set(key, change)
}

const flushDirtyDrawingPreviews = (file: DrawingPreviewTab) => {
  const muya = editor.value
  if (!muya || !linkedDrawingChanges.size || renderedDocumentId !== file.id || isRenderedViewportHidden.value) return
  const seen = linkedDrawingVersionsByTab.get(file.id) ?? new Map<string, LinkedDrawingChange>()
  const pending = linkedDrawingRefreshesByTab.get(file.id) ?? new Map<string, LinkedDrawingChange>()
  linkedDrawingVersionsByTab.set(file.id, seen)
  linkedDrawingRefreshesByTab.set(file.id, pending)
  for (const path of drawingPathsForTab(file)) {
    const key = linkedDrawingChanges.has(path) ? path : [...linkedDrawingChanges.keys()].find(candidate =>
      window.fileUtils.isSamePathSync(path, candidate))
    const change = key && linkedDrawingChanges.get(key)
    if (!change || seen.get(path) === change || pending.get(path) === change) continue
    pending.set(path, change)
    const pathname = file.pathname
    void muya.refreshImagePreview(path, change.load, { confirmCurrent: true }).then(committed => {
      if (committed && file.pathname === pathname && linkedDrawingChanges.get(key) === change)
        seen.set(path, change)
    }).finally(() => {
      if (pending.get(path) === change) pending.delete(path)
    })
  }
}

const refreshDrawingPreviews = (payload?: unknown) => {
  const detail = payload && typeof payload === 'object' ? payload as DrawingPreviewChangedPayload : undefined
  if (detail?.path) noteLinkedDrawingChange(detail.path, detail.previewLoader)
  const file = currentFile.value
  if (!file || renderedDocumentId !== file.id || isRenderedViewportHidden.value) return
  if (detail?.path) {
    flushDirtyDrawingPreviews(file)
    return
  }
  for (const path of drawingPathsForTab(file)) {
    void (async() => {
      const changed = await hasLinkedDrawingChanged(path)
      if (!changed) return
      noteLinkedDrawingChange(path)
      if (currentFile.value?.id === file.id) flushDirtyDrawingPreviews(file)
    })()
  }
}

const handleWindowDrawingFocus = () => {
  if (props.suspended) return
  refreshDrawingPreviews()
}

const replaceMisspelling = (payload: unknown) => {
  if (props.suspended || hasPassiveLocalCaret()) return
  const { word, replacement } = payload as { word: string; replacement: string }
  if (editor.value) {
    editor.value.replaceCurrentWordInlineUnsafe(word, replacement)
  }
}

const handleUndo = () => {
  if (props.suspended || sourceCode.value) {
    return
  }

  if (largeViewport.active) {
    largeViewport.undo()
  } else if (editor.value) {
    editor.value.undo()
  }
}

const handleRedo = () => {
  if (props.suspended || sourceCode.value) {
    return
  }

  if (largeViewport.active) {
    largeViewport.undo(true)
  } else if (editor.value) {
    editor.value.redo()
  }
}

const handleSelectAll = () => {
  if (isRenderedViewportHidden.value) return

  const focused = document.activeElement
  if (focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement) {
    focused.select()
    return
  }

  const muya = editor.value
  if (!muya) return
  // A loaded tab can be visible before any control has taken focus.
  const documentHasNoFocusedControl = focused === document.body &&
    renderedDocumentId === currentFile.value?.id && !muya.domNode.closest('[inert]')
  if (muya.hasFocus() || documentHasNoFocusedControl) largeViewport.selectAll()
}

// Rich copy sets text/html and text/plain; HTML copy puts source only in text/plain.
const COPY_PASTE_METHOD_MAP: Record<
  string,
  'copyWithAlternateNewlines' | 'copyAsRich' | 'copyAsHtml' | 'pasteAsPlainText'
> = {
  copyAlternateNewlines: 'copyWithAlternateNewlines',
  copyAsRich: 'copyAsRich',
  copyAsHtml: 'copyAsHtml',
  pasteAsPlainText: 'pasteAsPlainText'
}
const handleCopyPaste = (type: unknown) => {
  if (props.suspended) return
  if (type === 'pasteAsPlainText' && largeViewport.hasBufferedSelection) {
    void largeViewport.pastePlainText(readPasteText)
    return
  }
  if (sourceCode.value || hasPassiveLocalCaret()) return
  const method = COPY_PASTE_METHOD_MAP[type as string]
  if (!editor.value || !method) return
  if (method !== 'pasteAsPlainText' && largeViewport.hasDocumentRange && !largeViewport.hasScrollSelection) {
    showDocumentWarning(t('menu.edit.copy'), t('largeFile.formattedCopyLimit'))
    return
  }
  void editor.value[method]()
}

const handleCopyForAi = async(): Promise<void> => {
  if (props.suspended || sourceCode.value) return
  editor.value?.flush()
  const selected = !largeViewport.hasDocumentRange ? editor.value?.editor.clipboard.getClipboardData().text : ''
  await copyForAi(selected ?? '')
}

async function copyForAi(selection: string) {
  const tab = currentFile.value
  if (!tab || props.suspended) return
  editorStore.flushActiveEditor()
  let raw: string | undefined
  try {
    raw = tab.bufferedViewportPartial ? await largeViewport.readForAiCopy(tab.id, selection) :
      selection || tab.markdown
  } catch (error) {
    showDocumentWarning(t('menu.edit.copy'), String(error))
    return
  }
  if (raw === undefined || !isActiveDocument(tab.id)) return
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

const insertImage = (src: unknown) => {
  if (!props.suspended && !sourceCode.value && !hasPassiveLocalCaret()) {
    editor.value && editor.value.insertImage({ src: src as string })
  }
}

// muya's search/replace/find return the live Search instance (circular:
// Search -> muya -> ... -> ScrollPage) and each match carries a live `block`
// reference. The store deep-clones (JSON.stringify) its payload, so extract
// only the serializable status the search UI needs.
const toSearchMatches = (result: unknown) => {
  const r = (result ?? {}) as {
    index?: number
    value?: string
    error?: 'mediaLimit'
    matches?: Array<{ start: number; end: number; match: string }>
  }
  return {
    index: r.index ?? -1,
    matches: (r.matches ?? []).map((m) => ({ start: m.start, end: m.end, match: m.match })),
    value: r.value ?? '',
    error: r.error
  }
}

let updatingSearchSelection = false
let bufferedSearchOptions: ISearchOption | undefined
let bufferedSearchQuery = ''
let localSearchOptions: ISearchOption | undefined
let localSearchQuery = ''

const updateSearchSelection = (operation: () => unknown): void => {
  updatingSearchSelection = true
  try {
    editorStore.SEARCH(toSearchMatches(operation()), currentFile.value?.id)
  } finally {
    updatingSearchSelection = false
  }
}

const revealFolderMatch = (payload: unknown) => {
  const { id, range } = payload as { id: string; range: RipgrepTextMatch['range'] }
  if (id === currentFile.value?.id) void largeViewport.revealFolderMatch(range)
}

const getViewportSelection = () => {
  if (!currentFile.value || props.suspended || !isActivePane.value) return ''
  return largeViewport.selectionForFind(currentFile.value.id)
}

const handleSearch = (payload: unknown) => {
  if (props.suspended || !editor.value) return
  const muya = editor.value
  const { value, opt } = payload as { value: string; opt?: ISearchOption }
  if (useDocumentSearch.value && largeViewport.active) {
    bufferedSearchOptions = opt
    bufferedSearchQuery = value
    localSearchOptions = undefined
    localSearchQuery = ''
    if (!sourceCode.value) updateSearchSelection(() => muya.search(opt?.isRegexp ? '' : value, { ...opt, selectHighlight: false }))
    largeViewport.findDocument({
      query: value, caseSensitive: !!opt?.isCaseSensitive, wholeWord: !!opt?.isWholeWord, regexp: !!opt?.isRegexp
    }, opt?.selectHighlight === true)
    return
  }
  bufferedSearchOptions = undefined
  bufferedSearchQuery = ''
  localSearchOptions = opt
  localSearchQuery = value
  largeViewport.cancelFind()
  updateSearchSelection(() => muya.search(value, opt))
  if (opt?.selectHighlight) scrollToSearchResult()
}

const handleSearchVisibility = (visible: unknown) => {
  if (props.suspended || !editor.value) return
  const muya = editor.value
  if (visible === false) {
    bufferedSearchOptions = undefined
    bufferedSearchQuery = ''
    localSearchOptions = undefined
    localSearchQuery = ''
    largeViewport.cancelFind()
    largeViewport.cancelDocumentEdit()
  }
  updateSearchSelection(() => muya.setSearchVisible(visible === true))
  if (visible === false && isActivePane.value && !sourceCode.value && document.activeElement?.closest('.search-bar')) {
    editor.value.domNode.focus({ preventScroll: true })
  }
}

const focusSearchEditor = () => {
  if (!isActivePane.value || props.suspended) return
  const muya = editor.value
  if (!muya) return
  const selection = muya.getSelectionState()
  muya.domNode.focus({ preventScroll: true })
  if (selection) muya.setSelection(selection)
}

const handReplace = (payload: unknown) => {
  if (props.suspended || !editor.value) return
  const muya = editor.value
  const { value, opt, query } = payload as { value: string; opt?: IReplaceOption; query?: string }
  if (opt?.isSingle && useDocumentSearch.value && largeViewport.active) {
    void largeViewport.replaceSearchMatch(value)
    return
  }
  if (opt?.isSingle === false && largeViewport.active && useDocumentSearch.value && query) {
    void largeViewport.replaceAll(query, value, !!opt.isCaseSensitive, !!opt.isWholeWord, !!opt.isRegexp).then(changed => {
      if (changed && editor.value === muya && !sourceCode.value && muya.editor.searchModule.value === query)
        updateSearchSelection(() => muya.search(query, opt))
    })
    return
  }
  updateSearchSelection(() => muya.replace(value, { ...opt, fromSelection: true }))
  nextTick(scrollToSearchResult)
}

const handleFindAction = (action: unknown) => {
  if (props.suspended || !editor.value) return
  if (action !== 'previous' && action !== 'next') return
  const muya = editor.value
  if (useDocumentSearch.value && largeViewport.active) {
    largeViewport.navigateFind(action)
    return
  }
  updateSearchSelection(() => muya.find(action))
  if (muya.editor.searchModule.matches.length) nextTick(scrollToSearchResult)
}

const jumpToSearchMatch = (index: number) => {
  const muya = editor.value
  if (props.suspended || !muya) return
  if (useDocumentSearch.value && largeViewport.active) {
    largeViewport.jumpToFindMatch(index)
    return
  }
  updateSearchSelection(() => muya.editor.searchModule.selectMatch(index))
  nextTick(scrollToSearchResult)
}

const handleUploadedImage = (url: unknown, deletionUrl?: unknown) => {
  if (props.suspended || hasPassiveLocalCaret()) return
  insertImage(url)
  editorStore.SHOW_IMAGE_DELETION_URL(deletionUrl as string)
}

// The engine DOM node owns scrolling as well as contenteditable.
const getScrollContainer = (): HTMLElement | null =>
  (editor.value?.domNode as HTMLElement | undefined) ?? null

const revealCodeCaret = (viewport: HTMLElement, caret: Pick<DOMRect, 'top' | 'bottom'>): number => {
  const top = viewport.getBoundingClientRect().top + viewport.clientTop
  const bottom = top + viewport.clientHeight
  const previous = viewport.scrollTop
  if (caret.top < top) {
    viewport.scrollTop += caret.top - top
  } else if (caret.bottom > bottom) {
    viewport.scrollTop += caret.bottom - bottom
  }
  // Document scrolling uses the caret position after the inner scrollbar has moved.
  return caret.top - (viewport.scrollTop - previous)
}

// Viewport-relative caret position for scrolling outside selection-change events.
const getCursorY = (): number | null => {
  const sel = window.getSelection()
  if (!sel || !sel.rangeCount) return null
  const range = sel.getRangeAt(0).cloneRange()
  let rects = range.getClientRects()
  if (rects.length === 0 && range.startContainer) {
    const parent =
      range.startContainer.nodeType === Node.ELEMENT_NODE
        ? (range.startContainer as Element)
        : range.startContainer.parentElement
    rects = parent ? parent.getClientRects() : rects
  }
  // Match Muya's caret geometry at soft wraps (#3510).
  return rects.length ? rects[range.collapsed ? rects.length - 1 : 0].y : null
}

// Only the slug-to-element pairing is cached. Positions are not: typing body
// text moves every later heading without changing the TOC, so a stored offset
// is stale within a keystroke and the highlight lands a section ahead.
interface CachedHeading extends HeadingPosition {
  el: HTMLElement
}

let headingElementCache: CachedHeading[] = []

const rebuildHeadingCache = (): void => {
  const container = getScrollContainer()
  if (!isActivePane.value || !container || currentFile.value?.bufferedViewportPartial || editorStore.listToc.length === 0) {
    headingElementCache = []
    return
  }
  const headingEls = container.querySelectorAll(TOP_LEVEL_HEADINGS_SELECTOR)
  headingElementCache = editorStore.listToc
    .map((item, index) => {
      const el = headingEls[index] as HTMLElement | undefined
      if (!el || typeof item.slug !== 'string') return null
      return {
        slug: item.slug,
        el,
        get top() {
          const rects = el.getClientRects()
          if (rects.length === 0) return null
          // Fractional caret positions must be compared with unrounded heading positions.
          return rects.length === 1 ? rects[0].top : el.getBoundingClientRect().top
        }
      }
    })
    .filter((entry): entry is CachedHeading => entry != null)
}

const updateActiveHeading = (viewportY: number): void => {
  if (largeViewport.active && !largeViewport.viewportComplete) {
    largeViewport.updateOutlineHighlight(viewportY)
    return
  }
  if (!isActivePane.value) return
  // Locale and view restoration replace the whole block tree without a content-change event.
  if (editor.value && headingElementCache.length > 0 && !headingElementCache[0].el.isConnected) {
    editorStore.REFRESH_TOC(editor.value.getTOC(), currentFile.value?.id)
    rebuildHeadingCache()
  }
  if (headingElementCache.length === 0) return
  editorStore.SET_ACTIVE_HEADING(findActiveHeadingSlug(headingElementCache, viewportY), currentFile.value?.id)
}

let revealingAnchor = false
let sourceHandoffScrollTop: number | null = null

const restoreCaretHeading = (id: string): void => {
  if (sourceCode.value || !isActivePane.value || currentFile.value?.id !== id) return
  const container = getScrollContainer()
  if (!container?.contains(window.getSelection()?.focusNode ?? null)) return
  const y = getCursorY()
  if (y == null) return
  // The queued scroll event belongs to caret restoration, so keep the caret's section active.
  sourceHandoffScrollTop = container.scrollTop
  rebuildHeadingCache()
  updateActiveHeading(y)
}

const scrollToCursor = (duration = 300) => {
  nextTick(() => {
    if (revealingAnchor || largeViewport.hasPassiveScrolledCaret) return
    const container = getScrollContainer()
    if (!container) return
    const y = getCursorY()
    if (y == null) return
    animatedScrollTo(container, container.scrollTop + y - STANDAR_Y, duration)
  })
}

let pendingScrollFrame: number | undefined
function cancelScrollRestore(): void {
  if (pendingScrollFrame !== undefined) cancelAnimationFrame(pendingScrollFrame)
  pendingScrollFrame = undefined
}
watch(() => currentFile.value?.id, cancelScrollRestore, { flush: 'sync' })
onBeforeUnmount(cancelScrollRestore)

const scrollToCords = (y: number, alreadyAtTop = false) => {
  cancelScrollRestore()
  const container = getScrollContainer()
  if (!container) return
  container.style.visibility = 'visible'
  container.style.pointerEvents = 'auto'
  if (revealingAnchor || (alreadyAtTop && y === 0)) return

  // Apply scrollTop synchronously so the first painted frame lands at the saved offset.
  container.scrollTop = y
  if (y > 0 && container.scrollTop < y - 1) {
    // Temporarily pad partially rendered documents (e.g. un-decoded images) so saved offsets are not clamped.
    const maxScrollHeight = container.scrollHeight - container.clientHeight
    if (y > maxScrollHeight) {
      const editorId = container.firstElementChild as HTMLElement | null
      if (editorId) {
        editorId.style.paddingBottom = `${y - maxScrollHeight + 100}px`
        resizeObserverForEditor.observe(editorId)
      }
      container.scrollTop = y
    }
    pendingScrollFrame = requestAnimationFrame(() => {
      pendingScrollFrame = undefined
      if (!revealingAnchor && container.isConnected) container.scrollTop = y
    })
  }
}

const revealAnchor = (container: HTMLElement, top: number) => {
  // A tab's deferred caret/viewport restoration must not cancel its link destination.
  revealingAnchor = true
  animatedScrollTo(container, top, 300, () => { revealingAnchor = false })
}

const scrollToSearchResult = () => {
  const container = getScrollContainer()
  if (!container) return
  revealingAnchor = false
  // A rapid find command supersedes any pending caret or navigation animation.
  animatedScrollTo(container, container.scrollTop, 0)
  const highlight = container.querySelector('.mu-highlight')
  if (!highlight) {
    scrollToCursor(0)
    return
  }
  editor.value?.completeEstimatedLayout()
  const bounds = container.getBoundingClientRect()
  const match = highlight.getBoundingClientRect()
  const bar = editorRef.value?.closest('.document-body')?.querySelector<HTMLElement>('.search-bar')
  // Reserve the settled height even while the bar is sliding into view.
  const barBottom = bar?.offsetParent
    ? bar.offsetParent.getBoundingClientRect().top + bar.offsetTop + bar.offsetHeight
    : bounds.top
  const top = Math.max(bounds.top + 20, barBottom + 16)
  const bottom = bounds.bottom - 20
  if (match.top < top || match.bottom > bottom) {
    const targetY = Math.min(STANDAR_Y, (top + bottom) / 2)
    animatedScrollTo(container, container.scrollTop + match.top - targetY, 0)
  }
}

/** Resolve TOC slugs against top-level headings in document order. */
const scrollToHeader = (slug: unknown) => {
  if (props.suspended) return
  if (largeViewport.active && typeof slug === 'string' && slug.startsWith('buffered-')) {
    void largeViewport.revealOutlineHeading(slug)
    return
  }
  if (sourceCode.value) return
  const container = getScrollContainer()
  if (!container) return
  const heading = resolveTocHeadingElement(container, editorStore.listToc, slug)
  if (!heading) return
  editor.value?.completeEstimatedLayout()
  editor.value?.revealElement(heading)
  revealAnchor(container, getTocHeadingScrollTop(container, heading))
}

const scrollToBufferedAnchor = (anchor: unknown): void => {
  if (!props.suspended && typeof anchor === 'string') largeViewport.revealOutlineAnchor(anchor)
}

// Custom anchors are resolved separately from heading slugs.
const scrollToAnchorElement = (element: unknown) => {
  if (props.suspended) return
  if (element instanceof Element) {
    editor.value?.completeEstimatedLayout()
    editor.value?.revealElement(element)
    const container = getScrollContainer()
    if (container) revealAnchor(container, container.scrollTop + element.getBoundingClientRect().y - STANDAR_Y)
  }
}

interface ExportOptions extends PdfCssOptions {
  type: string
  pngAction?: PngAction
  header?: unknown
  footer?: unknown
  headerFooterStyled?: unknown
  htmlTitle?: string
  pdfTitle?: string
  tocTitle?: string
  tocIncludeTopHeading?: boolean
  pageSize?: string
  pageSizeWidth?: number
  pageSizeHeight?: number
  isLandscape?: boolean
  pptxAspectRatio?: PptxAspectRatio
  pptxHeadingLevel?: PptxHeadingSplitLevel
  pptxTheme?: PptxThemeId
  pptxShowSlideNumbers?: boolean
  pptxIncludeFrontMatterCover?: boolean
  pptxTitle?: string
  [key: string]: unknown
}

const handleExport = async (options: unknown) => {
  if (props.suspended) return
  const opts = options as ExportOptions
  if (opts.type === 'png') {
    const file = currentFile.value
    if (!file || !opts.pngAction) return
    const { id, pathname } = file
    await exportPng({
      target: 'document', action: opts.pngAction, pathname: pathname ?? undefined, title: editorStore.documentTitle
    }, async() => {
      if (isActiveDocument(id) && currentFile.value?.pathname === pathname && !props.suspended) {
        return prepareExport(opts)
      }
    })
    return
  }
  await prepareExport(opts)
}

const prepareExport = async (opts: ExportOptions): Promise<string | void> => {
  const { type, headerFooterStyled, htmlTitle, pdfTitle } = opts

  if (!/^(?:pdf|print|styledHtml|pptx|png)$/.test(type)) {
    throw new Error(`Invalid type to export: "${type}".`)
  }

  const muya = editor.value
  const file = currentFile.value
  if (!muya || !file) return
  const { id, pathname } = file
  const current = () => isActiveDocument(id) && currentFile.value?.pathname === pathname && !props.suspended

  let tools: typeof import('@/services/editorExport')
  try {
    tools = await import('@/services/editorExport')
  } catch (error) {
    void notice.notify({ title: t('editor.export.error'), message: String(error), type: 'error' })
    return
  }
  if (!current()) return
  const { getCssForOptions, exportStyledHTML, capturePdfEditorTheme, preparePptxExport } = tools

  const defaultTheme = !opts.theme || opts.theme === 'default'
  const tocOptions = {
    tocTitle: opts.tocTitle,
    tocIncludeTopHeading: opts.tocIncludeTopHeading,
    dark: defaultTheme && isDarkThemeId(paletteId.value)
  }
  const includeTheme = (type === 'pdf' || type === 'styledHtml' || type === 'png') && defaultTheme
  if (includeTheme) await pendingTheme()
  if (!current()) return
  const editorTheme = includeTheme
    ? capturePdfEditorTheme(!editorFontFamily.value || editorFontFamily.value === 'Open Sans')
    : undefined
  editorStore.flushActiveEditor()
  if (editorTheme && props.coverCss) editorTheme.css += '\n' + props.coverCss
  const draft = file?.largeFileEdits
  if (type === 'pdf' && file && draft !== undefined) {
    const { pageSize, pageSizeWidth, pageSizeHeight, isLandscape } = opts
    const extraCss = await getCssForOptions(opts, !!editorTheme)
    if (!current()) return
    const {
      cjkEmphasis, superSubScript, footnote, texMathGfm, texMathDollars, texMathSingleBackslash, texMathDoubleBackslash,
      highlightSyntax, inlineDiff, multilineBlockquote, githubAlerts, fancyLists, softNewlineAsSpace, codeFontFamily,
      sequenceTheme, plantumlServer, mermaidTheme, vegaTheme, fontSize, lineHeight, editorFontFamily, codeFontSize
    } = muya.options
    editorStore.EXPORT({
      type, pageOptions: { pageSize, pageSizeWidth, pageSizeHeight, isLandscape }, pdfTitle,
      bufferedPdf: {
        documentId: file.id, draft,
        options: {
          printOptimization: true, extraCss, editorTheme, dir: props.textDirection,
          tocOptions,
          header: (opts.header ?? null) as HeaderFooterPart | null,
          footer: (opts.footer ?? null) as HeaderFooterPart | null,
          headerFooterStyled: headerFooterStyled as boolean | undefined
        },
        engineOptions: {
          cjkEmphasis, superSubScript, footnote, texMathGfm, texMathDollars, texMathSingleBackslash, texMathDoubleBackslash,
          highlightSyntax, inlineDiff, multilineBlockquote, githubAlerts, fancyLists, softNewlineAsSpace, codeFontFamily,
          sequenceTheme, plantumlServer, mermaidTheme, vegaTheme, fontSize, lineHeight, editorFontFamily, codeFontSize
        }
      }
    })
    return
  }
  let snapshot: string | null | undefined = file?.bufferedMemory ? file.markdown : undefined
  if (file?.largeFileEdits !== undefined) {
    try {
      snapshot = file.bufferedDocumentComplete ? file.markdown :
        await window.electron.ipcRenderer.invoke('mt::large-file::export-snapshot', file.id, file.largeFileEdits)
    } catch (error) {
      log.error('Could not read the document for export:', error)
      void notice.notify({ title: t('editor.export.error'), message: String(error), type: 'error' })
      return
    }
    if (snapshot === null) {
      void notice.notify({ title: t('editor.export.error'), message: t('largeFile.exportLimit'), type: 'error' })
      return
    }
  }
  if (!current()) return
  const extraCss = await getCssForOptions(opts, !!editorTheme)
  if (!current()) return
  // The hidden WYSIWYG engine keeps its pre-source-mode document until the handoff.
  let text = noteBody(snapshot ?? (sourceCode.value ? file?.markdown ?? '' : muya.getMarkdown()))
  if (type === 'png' && text.length > 32 * 1024 * 1024) throw new PngSizeError()
  const preserveAttachments = type === 'styledHtml' || type === 'pptx'
  if (!preserveAttachments && text.includes(';am-compact=')) {
    try {
      text = await materializeCompactImages(text)
      if (!current()) return
    } catch (error) {
      void notice.notify({ title: t('editor.export.error'), message: String(error), type: 'error' })
      return
    }
  }
  const videos = file && documentVideos(file.id)
  const markdown = videos ? (preserveAttachments ? videos.expand(text) : videos.externalText(text)) : text
  const header = (opts.header ?? null) as HeaderFooterPart | null
  const footer = (opts.footer ?? null) as HeaderFooterPart | null

  switch (type) {
    case 'png':
    case 'styledHtml': {
      try {
        const content = await exportStyledHTML(muya, markdown, {
          staticScreen: type === 'png',
          documentPath: pathname,
          title: htmlTitle || '',
          printOptimization: false,
          editorLineWidth: editorLineWidth.value,
          extraCss,
          editorTheme,
          tocOptions,
          dir: props.textDirection
        })
        if (!current()) return
        if (type === 'png') return content
        editorStore.EXPORT({ type, content })
      } catch (err) {
        log.error('Failed to export document:', err)
        notice.notify({
          title: t('editor.export.failed', { type: type === 'png' ? 'PNG' : htmlTitle || 'html' }),
          type: 'error',
          message:
            (err as { message?: string } | null | undefined)?.message ?? t('editor.export.error')
        })
      }
      break
    }
    case 'pdf': {
      // NOTE: We need to set page size via Electron.
      try {
        const { pageSize, pageSizeWidth, pageSizeHeight, isLandscape } = opts
        const pageOptions = {
          pageSize,
          pageSizeWidth,
          pageSizeHeight,
          isLandscape
        }

        const html = await exportStyledHTML(muya, markdown, {
          documentPath: pathname,
          title: '',
          printOptimization: true,
          extraCss,
          editorTheme,
          tocOptions,
          header,
          footer,
          headerFooterStyled: headerFooterStyled as boolean | undefined,
          dir: props.textDirection
        })
        if (!current()) return
        editorStore.EXPORT({ type, pageOptions, content: html, pdfTitle })
      } catch (err) {
        log.error('Failed to export document:', err)
        notice.notify({
          title: t('editor.export.failed', { type: 'PDF' }),
          type: 'error',
          message: t('editor.export.errorExporting', { type: htmlTitle || 'PDF' })
        })
        handlePrintServiceClearup()
      }
      break
    }
    case 'pptx': {
      try {
        const pptxTheme = opts.pptxTheme ?? 'light'
        const prepared = await preparePptxExport(
          muya,
          markdown,
          pathname,
          pptxTheme
        )
        const pptxOptions: PptxExportOptions = {
          aspectRatio: opts.pptxAspectRatio ?? '16x9',
          headingLevel: opts.pptxHeadingLevel ?? 2,
          theme: pptxTheme,
          showSlideNumbers: opts.pptxShowSlideNumbers ?? true,
          includeFrontMatterCover: opts.pptxIncludeFrontMatterCover ?? true,
          title: opts.pptxTitle || undefined,
          fontFamily: typeof opts.fontFamily === 'string' ? opts.fontFamily : null,
          ...prepared.media
        }
        if (!current()) return
        editorStore.EXPORT({
          type,
          content: prepared.markdown,
          pptxOptions
        })
      } catch (err) {
        log.error('Failed to export document as PPTX:', err)
        notice.notify({
          title: t('editor.export.failed', { type: 'PPTX' }),
          type: 'error',
          message:
            (err as { message?: string } | null | undefined)?.message ??
            t('editor.export.errorExporting', { type: 'PPTX' })
        })
      }
      break
    }
    case 'print': {
      // NOTE: Print doesn't support page size or orientation.
      try {
        const html = await exportStyledHTML(muya, markdown, {
          documentPath: pathname,
          title: '',
          printOptimization: true,
          extraCss,
          tocOptions,
          header,
          footer,
          headerFooterStyled: headerFooterStyled as boolean | undefined,
          dir: props.textDirection
        })
        if (!current()) return
        printer ??= new tools.Printer()
        await printer.renderMarkdown(html, props.textDirection)
        if (!current()) {
          handlePrintServiceClearup()
          return
        }
        editorStore.PRINT_RESPONSE()
      } catch (err) {
        log.error('Failed to export document:', err)
        notice.notify({
          title: t('editor.print.failed'),
          type: 'error',
          message: t('editor.print.error', { title: htmlTitle || '' })
        })
        handlePrintServiceClearup()
      }
      break
    }
  }
}

const handlePrintServiceClearup = () => {
  printer?.clearup()
}

let emptySelectionMenu: { documentId: string; hasFrontMatter: boolean } | undefined
// Push the current selection to the application-menu / toolbar state. Called on
// every muya selection-change, and again right after a paragraph action: a no-op
// action (e.g. "Paragraph" inside a list/quote) fires no selection-change, so the
// clicked checkbox menu item's auto-toggled OS checkmark would otherwise linger.
const pushSelectionMenuState = (changes: ISelectionChangePayload) => {
  if (!isActivePane.value || sourceCode.value) return
  const { selection } = changes
  const documentId = currentFile.value?.id
  const hasFrontMatter = editor.value?.editor.scrollPage?.firstChild?.blockName === 'frontmatter'
  if (scrollingViewport && !selection && emptySelectionMenu && emptySelectionMenu.documentId === documentId &&
      emptySelectionMenu.hasFrontMatter === hasFrontMatter) return
  emptySelectionMenu = !selection && documentId ? { documentId, hasFrontMatter } : undefined
  editorStore.SELECTION_CHANGE({ ...adaptSelectionChange(changes), hasFrontMatter })
  const formats =
    selection?.kind === SelectionType.TEXT
      ? selection.context.formats.map((token) => ({
          ...token
        }))
      : []
  editorStore.SELECTION_FORMATS(formats)
}

const handleEditParagraph = (type: unknown) => {
  if (props.suspended || sourceCode.value || hasPassiveLocalCaret()) {
    return
  }
  if (type === 'table') {
    emit('insertTable')
  } else if (editor.value) {
    editor.value.updateParagraph(type as string)
    // Re-sync the menu so a no-op action (e.g. "Paragraph" inside a list/quote)
    // does not leave the clicked checkbox item checked. A real conversion fires
    // its own selection-change, which resyncs again.
    if (selectionChange.value) {
      pushSelectionMenuState(selectionChange.value as ISelectionChangePayload)
    }
  }
}

const handleParagraph = (type: unknown) => {
  if (props.suspended || sourceCode.value || hasPassiveLocalCaret()) {
    return
  }
  if (editor.value) {
    switch (type) {
      case 'duplicate': {
        return editor.value.duplicate()
      }
      case 'createParagraph': {
        return editor.value.insertParagraph('after', '', true)
      }
      case 'deleteParagraph': {
        return editor.value.deleteParagraph()
      }
      default:
        console.error(`unknown paragraph edit type: ${type}`)
    }
  }
}

const handleInlineFormat = (type: unknown) => {
  if (props.suspended || sourceCode.value || hasPassiveLocalCaret()) {
    return
  }
  const muya = editor.value
  if (!muya || muya.isReadOnly) return
  if (type === 'video') {
    const tab = currentFile.value
    void muya.editor.clipboard.insertVideo(pickVideo().then(file => file ? videoMarkdown(file, tab) : ''))
    return
  }
  muya.format(type as string)
}

function beginOutlineMove(begin: unknown) {
  if (props.suspended || typeof begin !== 'function') return
  if (largeViewport.active && !largeViewport.viewportComplete) {
    largeViewport.beginOutlineMove(begin as BeginOutlineMove)
    return
  }
  const muya = editor.value
  const id = currentFile.value?.id
  if (!muya || !id || sourceCode.value || muya.isReadOnly || typeof begin !== 'function') return
  muya.flush()
  const state = muya.getState()
  const outline = getStateSections(state)
  const revision = muya.editor.jsonState.revision
  const live = muya.getTOC()
  if (live.some((item, i) => item.slug !== editorStore.listToc[i]?.slug)) return
  const send = begin as BeginOutlineMove
  send({ outline, apply([from, pivot, to]) {
    muya.flush()
    if (currentFile.value?.id !== id || sourceCode.value || muya.isReadOnly || muya.editor.jsonState.revision !== revision) return
    muya.replaceContent([...state.slice(0, from), ...state.slice(pivot, to), ...state.slice(from, pivot), ...state.slice(to)])
  } })
}

function updateHeadingLink({ selection }: ISelectionChangePayload) {
  if (hasPassiveLocalCaret()) {
    emit('headingLink', null)
    return
  }
  const muya = editor.value
  if (!muya || sourceCode.value) return
  const id = currentFile.value?.id
  if (muya.isReadOnly || selection?.kind !== SelectionType.TEXT || !selection.context.isCollapsed ||
      !selection.context.cursorCoords || !muya.hasFocus()) {
    emit('headingLink', null)
    return
  }
  const block = selection.context.anchorBlock
  const text = block.text
  const offset = selection.anchor.offset
  const link = 'getFormatsInRange' in block ? headingLinkAt(text, offset) : undefined
  if (!link) {
    emit('headingLink', null)
    return
  }
  emit('headingLink', { file: link.file, query: link.query, rect: selection.context.cursorCoords,
    apply(href, title) {
      const live = muya.getSelection()
      if (currentFile.value?.id !== id || sourceCode.value || muya.isReadOnly || block.text !== text ||
          live?.kind !== SelectionType.TEXT || !live.context.isCollapsed || live.context.anchorBlock !== block ||
          live.anchor.offset !== offset) return
      const edit = link.complete(href, title)
      muya.transact(() => {
        block.text = text.slice(0, edit.from) + edit.text + text.slice(edit.to)
        block.setCursor(edit.from + edit.text.length, edit.from + edit.text.length, true)
      })
    }
  })
}

interface FileLoadedPayload {
  paneId?: string
  id?: string
  markdown?: string
  cursor?: unknown
}

const setMarkdownToEditor = (payload: unknown) => {
  const { paneId: targetPaneId, id, markdown: newMarkdown, cursor: newCursor } = (payload ?? {}) as FileLoadedPayload
  if (targetPaneId ? targetPaneId !== paneId.value : !isActivePane.value) return
  if (props.suspended) return
  if (usesMarkdownViewport(currentFile.value)) {
    return
  }
  if (editor.value) {
    captureBlockViews()
    const targetId = id ?? currentFile.value?.id ?? null
    const nextMarkdown = noteBody(newMarkdown ?? '')
    deferredWysiwyg = isPdfPath(currentFile.value?.pathname) || isImageViewerPath(currentFile.value?.pathname) || isCodePath(currentFile.value?.pathname) ||
      (sourceCode.value && nextMarkdown.length >= LARGE_TAB_MARKDOWN_CHARS)
    if (deferredWysiwyg) {
      renderedDocumentId = null
      lastWysiwygDocumentId = targetId
      renderedMarkdown = nextMarkdown
      return
    }
    if (targetId) {
      editor.value.bindActiveDocument(targetId, nextMarkdown, documentContextFor(targetId, currentFile.value?.pathname))
      bus.emit('pane-document-activated', { paneId: paneId.value, documentId: targetId })
    }
    // `setContent` resets the document and clears the undo history; only set a
    // cursor afterwards (a freshly-opened file has no history to restore).
    editor.value.setContent(nextMarkdown)
    renderedDocumentId = targetId
    lastWysiwygDocumentId = targetId
    renderedMarkdown = nextMarkdown
    // Seed baseline ID 0 from engine serialization so undoing the first edit marks the tab clean.
    if (id) {
      resetSyntheticHistory(id, editor.value.getMarkdown())
    }
    if (newCursor) {
      applyCursor(editor.value, newCursor)
      // A folder-search jump carries an index cursor; a freshly opened file
      // starts scrolled to the top, so reveal the resolved caret.
      if (isIndexCursor(newCursor)) {
        scrollToCursor()
      }
    }
    // `setContent` rebuilds the block tree synchronously but fires no
    // `json-change`, so seed the TOC explicitly (otherwise it stays empty until
    // the first edit, and a file switch keeps the previous file's TOC).
    editorStore.UPDATE_TOC(editor.value.getTOC(), targetId ?? undefined)
    // A freshly created/opened tab should be ready to type into.
    if (isActivePane.value && editorStore.TAKE_OPEN_INTENT(currentFile.value?.pathname) !== false) focusFreshEditor()
    documentViewChanged(targetId ?? undefined)
    prewarmScheduler?.scheduleAfterPaint()
  }
}

const restoreBufferedFileHistory = (payload: unknown) => largeViewport.restoreBackgroundHistory(payload as IFileState)

interface FileChangePayload {
  paneId?: string
  reason?: string
  id?: string
  markdown?: string
  pathname?: string
  readOnly?: boolean
  cursor?: unknown
  renderCursor?: boolean
  history?: unknown
  scrollTop?: number
  muyaIndexCursor?: unknown
  blocks?: unknown
  isReload?: boolean
  preserveFocus?: boolean
}

const handleFileChange = (payload: unknown) => {
  const {
    paneId: targetPaneId,
    id,
    markdown: rawMarkdown,
    pathname: payloadPathname,
    readOnly: payloadReadOnly,
    cursor: newCursor,
    muyaIndexCursor,
    history: payloadHistory,
    scrollTop,
    isReload,
    preserveFocus,
    reason
  } = (payload ?? {}) as FileChangePayload
  const newMarkdown = typeof rawMarkdown === 'string' ? noteBody(rawMarkdown) : rawMarkdown
  if (targetPaneId ? targetPaneId !== paneId.value : !isActivePane.value) return
  revealingAnchor = false
  sourceHandoffScrollTop = null
  if (currentFile.value?.id === id && usesMarkdownViewport(currentFile.value)) {
    if (currentFile.value?.bufferedMemory && isReload) largeViewport.open(currentFile.value, true)
    return
  }
  if (!editor.value) return
  const isSourceModeHandoff =
    reason === 'source-handoff' ||
    (isIndexCursor(muyaIndexCursor) && !newCursor && payloadHistory == null)
  // In source-code mode the WYSIWYG editor stays hidden; skip rebuilding it until exiting source mode.
  if (isCodePath(currentFile.value?.pathname) || (sourceCode.value && !isSourceModeHandoff)) {
    renderedDocumentId = null
    return
  }
  const container = getScrollContainer()
  if (!container) return

  const targetReadOnly = typeof payloadReadOnly === 'boolean' ? payloadReadOnly : !!currentFile.value?.readOnly
  const resolvedPathname = payloadPathname ?? (id && currentFile.value?.id === id ? currentFile.value.pathname : undefined)
  let restoredScrollTop: number | null = null
  let restoredScrollAnchor: IRenderedScrollAnchor | undefined
  let alreadyAtTop = false

  if (typeof newMarkdown === 'string') {
    const sameTabSourceHandoff = isSourceModeHandoff && !!id && lastWysiwygDocumentId === id
    if (sameTabSourceHandoff && deferredWysiwyg) {
      // A document opened in source mode still needs an undo baseline at the handoff.
      editor.value.bindActiveDocument(id, renderedMarkdown, documentContextFor(id, resolvedPathname))
      editor.value.setContent(renderedMarkdown)
      resetSyntheticHistory(id, editor.value.getMarkdown())
    }
    deferredWysiwyg = false
    const poolEnabled = isDocPoolEnabled()
    if (!poolEnabled || isReload || sameTabSourceHandoff) {
      captureBlockViews()
    }
    if (sameTabSourceHandoff) {
      // Record source edits as one undo boundary; remap the caret even when content is unchanged.
      loadingContent = true
      try {
        editor.value.replaceContent(newMarkdown, preSourceModeSelection)
        if (id) {
          editor.value.markActiveDocumentModified(newMarkdown)
          if (!poolEnabled) engineHistoryByTab.set(id, editor.value.getHistory())
          if (currentFile.value?.id === id)
            currentFile.value.history = makeSyntheticHistory(id, newMarkdown)
        }
      } finally {
        loadingContent = false
      }
      preSourceModeSelection = null
      editorStore.UPDATE_TOC(editor.value.getTOC(), id)
      // Map the CodeMirror `{ line, ch }` cursor onto a block-key cursor so the
      // WYSIWYG caret lands where the source-mode cursor was (PG2).
      if (isIndexCursor(muyaIndexCursor)) editor.value.setCursorByOffset(muyaIndexCursor)
    } else if (isReload) {
      // Keep external disk reloads undoable, restoring the pre-reload document on the first undo.
      if (id) {
        resetSyntheticHistory(id, newMarkdown)
      }
      loadingContent = true
      try {
        editor.value.replaceContent(newMarkdown, undefined, preserveFocus ? { preserveFocus: true } : undefined)
        if (id) {
          editor.value.markActiveDocumentModified(newMarkdown)
          if (!poolEnabled) engineHistoryByTab.set(id, editor.value.getHistory())
        }
      } finally {
        loadingContent = false
      }
      editorStore.UPDATE_TOC(editor.value.getTOC(), id)
      if (newCursor) {
        applyCursor(editor.value, newCursor, preserveFocus ? { preserveFocus: true } : undefined)
      }
    } else {
      preSourceModeSelection = null
      let pooledActivated = false
      if (typeof id === 'string' && poolEnabled) {
        try {
          const targetFile = id === currentFile.value?.id ? currentFile.value : undefined
          const savedView = targetFile?.viewState
          const opensAtTop = scrollTop === 0 && !newCursor && !isIndexCursor(muyaIndexCursor) &&
            !isSourceModeHandoff && !savedView?.muyaSelection && (savedView?.renderedScrollTopPx ?? 0) === 0
          const timer = getActivationTimer()
          const result = editor.value.activateDocument({
            id,
            markdown: newMarkdown,
            context: documentContextFor(id, resolvedPathname),
            readOnly: targetReadOnly,
            scrollTop,
            deferInitialOffscreenLayout: opensAtTop,
            searchOpen: editorSearch.value?.isOpen ?? false,
            onPhase: timer,
            onEvict: (evictedId, history) => {
              engineHistoryByTab.set(evictedId, history)
            }
          })
          pooledActivated = true
          markTabSwitchEditor({ hotHit: result.hotHit, blocks: result.blocks, historyLength: result.historyLength })
          editorStore.UPDATE_TOC(result.toc, id)
          markTabSwitchToc()
          restoredScrollAnchor = result.restoredScrollAnchor
          if (!restoredScrollAnchor && targetFile && typeof scrollTop === 'number' && scrollTop > 0) {
            restoredScrollAnchor = capturedRenderedScrollAnchor(targetFile)
          }

          if (result.hotHit) {
            const start = timer ? performance.now() : 0
            if (isSourceModeHandoff && isIndexCursor(muyaIndexCursor)) {
              editor.value.setCursorByOffset(muyaIndexCursor)
            } else {
              const targetSelection = result.restoredSelection ?? newCursor
              if (targetSelection) {
                applyCursor(editor.value, targetSelection, { preventScroll: true })
              } else {
                alreadyAtTop = result.outgoingScrollTop === 0
              }
            }
            timer?.('selection', start)
            if (!syntheticHistoryByTab.has(id)) {
              getSyntheticHistory(id, newMarkdown)
            }
            restoredScrollTop = result.restoredScrollTop
          } else {
            alreadyAtTop = opensAtTop && result.outgoingScrollTop === 0
            if (newCursor) {
              applyCursor(editor.value, newCursor, { preventScroll: true })
            } else if (isIndexCursor(muyaIndexCursor)) {
              editor.value.setCursorByOffset(muyaIndexCursor)
            }
            const savedEngineHistory = engineHistoryByTab.get(id)
            if (savedEngineHistory) {
              editor.value.setHistory(savedEngineHistory)
              engineHistoryByTab.delete(id)
            }
            if (!syntheticHistoryByTab.has(id)) {
              getSyntheticHistory(id, newMarkdown)
            }
            const savedViews = blockViewsByTab.get(id)
            if (savedViews) {
              const markdown = editor.value.getMarkdown()
              if (savedViews.markdown === markdown) {
                editor.value.setHeadingFoldState(savedViews.folds)
                editor.value.editor.compactBlocks.restoreExpandedPaths(savedViews.expanded)
              }
              blockViewsByTab.delete(id)
            }
          }
        } catch (err) {
          log.warn('[tab-switch-pool] fallback to setContent', {
            tabId: id,
            reason: err instanceof Error ? err.message : String(err)
          })
          editor.value.evictDocument(id)
        }
      }

      if (!pooledActivated) {
        if (typeof id === 'string') {
          editor.value.bindActiveDocument(id, newMarkdown, documentContextFor(id, resolvedPathname))
        }
        // Apply readOnly option before rebuilding the incoming tree so the outgoing tree is never repainted.
        if (editor.value.isReadOnly !== targetReadOnly) {
          editor.value.options.readOnly = targetReadOnly
          editor.value.eventCenter.emit('read-only-changed', targetReadOnly)
        }
        // setContent clears history; restore this tab’s engine history after replacing its document.
        editor.value.setContent(newMarkdown)
        markTabSwitchEditor({ hotHit: false })
        // Tab switch swaps content without firing `json-change`, so re-seed the
        // TOC (otherwise returning to an open tab keeps the other tab's TOC).
        editorStore.UPDATE_TOC(editor.value.getTOC(), id)
        markTabSwitchToc()
        if (newCursor) {
          applyCursor(editor.value, newCursor)
        } else if (isIndexCursor(muyaIndexCursor)) {
          // Source-mode handoff for a tab the engine has no history for (e.g.
          // first interaction after load): fall back to a caret-only remap.
          editor.value.setCursorByOffset(muyaIndexCursor)
        }
        const savedEngineHistory = id ? engineHistoryByTab.get(id) : undefined
        if (savedEngineHistory) {
          editor.value.setHistory(savedEngineHistory)
        }
        const savedViews = id ? blockViewsByTab.get(id) : undefined
        if (id && !syntheticHistoryByTab.has(id)) {
          // Avoid synchronous full-tree getMarkdown() on first visit; seed baseline from incoming markdown.
          getSyntheticHistory(id, newMarkdown)
        }
        if (id && savedViews) {
          const markdown = editor.value.getMarkdown()
          // Paths are valid only for the captured document, including after source edits or disk reloads.
          if (savedViews.markdown === markdown) {
            editor.value.setHeadingFoldState(savedViews.folds)
            editor.value.editor.compactBlocks.restoreExpandedPaths(savedViews.expanded)
          }
        }
      }
    }
  } else if (newCursor) {
    applyCursor(editor.value, newCursor)
  }

  if (typeof newMarkdown === 'string') {
    renderedDocumentId = id ?? currentFile.value?.id ?? null
    lastWysiwygDocumentId = renderedDocumentId
    renderedMarkdown = newMarkdown
    if (renderedDocumentId) {
      bus.emit('pane-document-activated', { paneId: paneId.value, documentId: renderedDocumentId })
    }
    documentViewChanged(renderedDocumentId ?? undefined)
    if (currentFile.value && currentFile.value.id === renderedDocumentId) {
      flushDirtyDrawingPreviews(currentFile.value)
    }
    prewarmScheduler?.scheduleAfterPaint()
  }

  const anchoredTop = restoredScrollAnchor ? editor.value?.scrollTopForAnchor(restoredScrollAnchor) : null
  const targetScrollTop = anchoredTop ?? (typeof scrollTop === 'number' ? scrollTop : restoredScrollTop)
  if (typeof targetScrollTop === 'number') {
    scrollToCords(targetScrollTop, alreadyAtTop)
  } else {
    container.style.visibility = 'visible'
    container.style.pointerEvents = 'auto'
    scrollToCursor(0)
  }
  if (id && isSourceModeHandoff && isIndexCursor(muyaIndexCursor)) {
    nextTick(() => restoreCaretHeading(id))
  }
  markTabSwitchScroll()
  tryConsumePendingFocus(renderedDocumentId)
}

const handleInsertParagraph = (location: unknown) => {
  if (props.suspended || hasPassiveLocalCaret()) return
  editor.value && editor.value.insertParagraph(location as Parameters<Muya['insertParagraph']>[0])
}

const blurEditor = () => {
  if (props.suspended) return
  editor.value?.blur(false, true)
}

const flushActiveEditor = (target?: unknown) => {
  if (props.suspended) return
  const filter = (target ?? undefined) as { paneId?: string; documentId?: string } | undefined
  if (filter?.paneId && filter.paneId !== paneId.value) return
  if (filter?.documentId && filter.documentId !== currentFile.value?.id && filter.documentId !== renderedDocumentId) return
  editor.value?.flush()
  largeViewport.flushMemory()
  largeViewport.captureScrollPosition()
}

const handlePaneDocumentActivated = (payload: unknown) => {
  const { paneId: sourcePaneId, documentId } = (payload ?? {}) as { paneId?: string; documentId?: string }
  if (!documentId || sourcePaneId === paneId.value) return
  editor.value?.evictDocument(documentId)
}

const handleActivePaneChanged = (payload: unknown) => {
  const { paneId: activeId } = (payload ?? {}) as { paneId?: string }
  if (!activeId) return
  if (activeId !== paneId.value) editor.value?.hideAllFloatTools()
}

const tryConsumePendingFocus = (targetDocId = renderedDocumentId): void => {
  if (props.suspended || sourceCode.value || !isActivePane.value) return
  const pending = editorStore.pendingFocusRequest
  if (!pending || pending.paneId !== paneId.value || pending.documentId !== targetDocId) return
  const ed = editor.value
  if (!ed) return
  const apply = (): void => {
    if (props.suspended || sourceCode.value || !isActivePane.value) return
    const live = editorStore.pendingFocusRequest
    if (!live || live.epoch !== pending.epoch || live.paneId !== paneId.value || live.documentId !== renderedDocumentId) return
    const currentEd = editor.value
    if (!currentEd) return
    currentEd.domNode.focus()
    currentEd.focus()
    editorStore.CONSUME_PENDING_EDITOR_FOCUS(live.paneId, live.documentId, live.epoch)
  }
  if (ed.domNode.style.visibility === 'hidden') {
    requestAnimationFrame(apply)
  } else {
    apply()
  }
}

watch(() => editorStore.pendingFocusRequest, () => {
  tryConsumePendingFocus()
}, { flush: 'post' })

// The engine's `focus()` only sets the selection range; the contenteditable
// also needs DOM focus or no caret blinks.
const focusEditor = (payload?: unknown) => {
  if (props.suspended || sourceCode.value) return
  const request = payload as { paneId?: string; documentId?: string; epoch?: number } | undefined
  if (request && typeof request === 'object' && typeof request.paneId === 'string') {
    tryConsumePendingFocus()
    return
  }
  const ed = editor.value
  if (!ed) return
  ed.domNode.focus()
  ed.focus()
}

// Focus a freshly opened/created tab's editor. The sibling `file-changed`
// handler (emitted first, while the store commits the tab switch) hides the
// editor and queues a `requestAnimationFrame` via `scrollToCords` to restore
// it, and focus() is a no-op while the container is `visibility:hidden`. Our
// rAF is registered after that restore rAF, so it runs once the editor is
// visible; then take DOM focus (the engine's `focus()` only sets the selection
// range — the contenteditable also needs focus or no caret blinks) and place
// the caret at the document start.
const focusFreshEditor = () => {
  const id = renderedDocumentId
  if (!id || !isActivePane.value) return
  requestAnimationFrame(() => {
    if (!isActivePane.value || renderedDocumentId !== id || currentFile.value?.id !== id) return
    const ed = editor.value
    if (!ed) return
    ed.domNode.focus()
    ed.focus()
  })
}

// When a focus-trapping modal (the command palette) opens, release the editor's
// contenteditable focus first. element-plus's el-dialog restores focus to the
// previously focused element on close; restoring it into the engine's
// contenteditable while its selection is uncommitted makes the focus-trap and
// the engine's selection handling fight, freezing the renderer. Blurring up
// front removes the editor as the restore target and avoids the loop.
const handleModalOpening = () => {
  paletteTarget = captureTranslation()
  if (editor.value && editor.value.hasFocus()) {
    editor.value.blur(true, true)
  }
}

// Chromium no longer fires programmatic paste; insert the saved screenshot via imageAction.
const handleScreenShot = (filePath?: unknown) => {
  if (props.suspended || hasPassiveLocalCaret()) return
  if (editor.value && typeof filePath === 'string' && filePath) {
    editor.value.pasteImage(filePath)
  }
}

const handleResetPaddingBottom = () => {
  const container = getScrollContainer()
  if (!container) return
  const firstChild = container.firstElementChild as HTMLElement | null
  if (!firstChild) return
  const newScrollableHeightWithoutPadding =
    container.scrollHeight - container.clientHeight - parseFloat(firstChild.style.paddingBottom)

  if (currentFile.value && newScrollableHeightWithoutPadding > currentFile.value.scrollTop) {
    firstChild.style.paddingBottom = ''
    resizeObserverForEditor.unobserve(firstChild)
  }
}

const handleLanguageChanged = (newLocale?: unknown) => {
  if (editor.value) {
    const locale = typeof newLocale === 'string' ? newLocale : language.value
    const next = getMuyaLocale(locale)
    if (editor.value.i18n.lang === next.name) return
    editor.value.locale(next)
    if (currentFile.value && !sourceCode.value && (!largeViewport.active || largeViewport.viewportComplete)) {
      editorStore.REFRESH_TOC(editor.value.getTOC(), currentFile.value.id)
    }
  }
}
const resizeObserverForEditor = new ResizeObserver(handleResetPaddingBottom)

const embedPastedImages = async(sources: string[]) => {
  const tab = currentFile.value
  if (!tab) return new Map<string, string>()
  const result = await embedDocumentImages(sources, tab)
  return currentFile.value?.id === tab.id && !sourceCode.value ? result : new Map<string, string>()
}

watch(shouldEmbedImages, enabled => {
  editor.value?.setOptions({ embedPastedImages: enabled ? embedPastedImages : undefined })
})

let stopActiveBusListeners: (() => void) | null = null

onMounted(() => {
  const ele = editorRef.value
  if (!ele) return

  Muya.use(TableChessboard)
  const shortcuts = createMuyaShortcutResolvers(commandCenterStore.getAccelerator, isMac)
  Muya.use(ParagraphQuickInsertMenu, {
    keyboardShortcuts: false,
    getShortcut: shortcuts.paragraph
  })
  Muya.use(CodeBlockLanguageSelector)
  Muya.use(EmojiSelector)
  Muya.use(ImagePathPicker)
  Muya.use(ImageEditTool, {
    imageAction: muyaImageAction,
    imagePathPicker,
    imagePathAutoComplete
  })
  Muya.use(ImageResizeBar)
  Muya.use(ImageToolBar)
  Muya.use(InlineFormatToolbar, {
    keyboardShortcuts: false,
    getShortcut: shortcuts.format,
    showOnSelection: () => !props.formatToolbarExpanded
  })
  Muya.use(ParagraphFrontButton)
  Muya.use(ParagraphFrontMenu, { getShortcut: shortcuts.front })
  Muya.use(PreviewToolBar)
  Muya.use(LinkTools, {
    jumpClick
  })
  Muya.use(FootnoteTool)
  Muya.use(TableColumnToolbar)
  Muya.use(TableDragBar)
  Muya.use(TableRowColumMenu)
  Muya.use(TableSelectionToolbar)

  deferredWysiwyg = isPdfPath(currentFile.value?.pathname) || isImageViewerPath(currentFile.value?.pathname) || isCodePath(currentFile.value?.pathname) ||
    (sourceCode.value && (props.markdown?.length ?? 0) >= LARGE_TAB_MARKDOWN_CHARS)
  const initialContentReady = !deferredWysiwyg && !usesMarkdownViewport(currentFile.value)
  const options: Partial<IMuyaOptions> = {
    focusMode: focus.value,
    markdown: initialContentReady ? noteBody(props.markdown ?? '') : '',
    readOnly: !!currentFile.value?.readOnly,
    locale: getMuyaLocale(language.value),
    getViewportOutline,
    preferLooseListItem: preferLooseListItem.value,
    autoPairBracket: autoPairBracket.value,
    autoPairMarkdownSyntax: autoPairMarkdownSyntax.value,
    trimUnnecessaryCodeBlockEmptyLines: trimUnnecessaryCodeBlockEmptyLines.value,
    autoPairQuote: autoPairQuote.value,
    bulletListMarker: bulletListMarker.value,
    orderListDelimiter: orderListDelimiter.value,
    tabSize: tabSize.value,
    fontSize: fontSize.value,
    lineHeight: lineHeight.value,
    editorFontFamily: resolveEditorFont(editorFontFamily.value),
    codeFontSize: codeFontSize.value,
    codeFontFamily: resolveCodeFont(codeFontFamily.value),
    compactMode: compactMode.value,
    compactImageMaxHeight: compactImageMaxHeight.value,
    compactVideoMaxHeight: compactVideoMaxHeight.value,
    compactCodeMaxLines: compactCodeMaxLines.value,
    wrapCodeBlocks: wrapCodeBlocks.value,
    codeBlockLineNumbers: codeBlockLineNumbers.value,
    codeBlockSettings,
    listIndentation: listIndentation.value,
    frontmatterType: frontmatterType.value,
    cjkEmphasis: cjkEmphasis.value,
    superSubScript: superSubScript.value,
    footnote: footnote.value,
    resolveExternalFootnote: identifier => largeViewport.resolveExternalFootnote(identifier),
    texMathDollars: texMathDollars.value,
    texMathGfm: texMathGfm.value,
    texMathSingleBackslash: texMathSingleBackslash.value,
    texMathDoubleBackslash: texMathDoubleBackslash.value,
    fancyLists: fancyLists.value,
    highlightSyntax: highlightSyntax.value,
    inlineDiff: inlineDiff.value,
    multilineBlockquote: multilineBlockquote.value,
    githubAlerts: githubAlerts.value,
    disableHtml: !isHtmlEnabled.value,
    softNewlineAsSpace: softNewlineAsSpace.value,
    selectAllBehavior: selectAllBehavior.value,
    copyParagraphNewlines: copyParagraphNewlines.value,
    hideQuickInsertHint: hideQuickInsertHint.value,
    hideLinkPopup: hideLinkPopup.value,
    autoCheck: autoCheck.value,
    sequenceTheme: toSequenceTheme(sequenceTheme.value),
    plantumlServer: preferencesStore.plantumlServer,
    spellcheckEnabled: spellcheckerEnabled.value,
    spellcheckHideMarks: spellcheckerNoUnderline.value,
    clipboardFilePath: guessClipboardFilePath,
    // Read the OS clipboard's plain text for "Paste as Plain Text" (execCommand('paste') no longer fires).
    clipboardText: async() => {
      const text = (await readPasteText()) ?? ''
      const activeRaw = currentFile.value ? (readMarkdown(currentFile.value.id) ?? currentFile.value.markdown) : undefined
      return restoreCleanMarkdownFromAi(text, activeRaw, currentFile.value ? documentVideos(currentFile.value.id) : undefined).text
    },
    clipboardWriteText: text => window.electron.clipboard.writeText(currentFile.value ? documentVideos(currentFile.value.id).externalText(text) : text),
    resolveCodeBlockText: codeBlock => largeViewport.resolveCodeBlockText(codeBlock),
    copyCodeBlockImage,
    documentId: () => currentFile.value?.pathname || currentFile.value?.id || '',
    clipboardWriteImage: (data) => copyImageToClipboard(() => readImagePng(data.src), data),
    clipboardImageAction: (src) => imageAction(clipboardImagePath(src), null),
    fetchLinkHtml: (url) => window.electron.fetchLinkHtml(url),
    // Clipboard and drag-drop handlers read these callbacks from engine options, separately from ImageEditTool.
    imageAction: muyaImageAction,
    resolveImageAttachment: diskImageUrl,
    resolveImagePreview: (src, pathname) => resolveDiskImagePreview(src) ?? resolveDrawingPreview(src, pathname),
    deferOffscreenPreviews: true,
    onPreviewScrollAdjustment: (previous, current) => largeViewport.onPreviewScrollAdjustment(previous, current),
    deferOffscreenBlockLayout: true,
    embeddedDrawing: {
      preview: renderEmbeddedDrawingPreview,
      open: (source, index) => bus.emit('drawing::open-embedded', { source, index }),
      label: () => t('drawing.embedded'),
      quickInsert: {
        title: () => t('drawing.insert'),
        startTrace: () => {
          const traceId = crypto.randomUUID()
          return (stage, details = {}) => log.info('[drawing-quick-insert]', traceId, stage, details)
        },
        open: (target, trace) => {
          const tab = currentFile.value
          if (tab?.id === renderedDocumentId) {
            trace?.('editor-dispatched')
            bus.emit('drawing::insert-at', { id: tab.id, target, trace })
          } else {
            trace?.('editor-dispatch-rejected', { hasActiveTab: !!tab })
          }
        }
      }
    },
    beforeImageDrop,
    importVideo: input => videoMarkdown(input, currentFile.value),
    videoAttachments: {
      compact: (text, id) => {
        const targetId = id ?? currentFile.value?.id
        return targetId ? documentVideos(targetId).compact(text) : text
      },
      expand: (text, id) => {
        const targetId = id ?? currentFile.value?.id
        return targetId ? documentVideos(targetId).externalText(text) : text
      },
      playback: (src, id) => {
        const targetId = id ?? currentFile.value?.id
        return targetId ? documentVideos(targetId).playback(src) : undefined
      }
    },
    editEmbeddedImage: (image, event) => emit('editEmbeddedImage', image, event),
    embedImage: (image, fallbackBitmap) => shouldEmbedImages.value
      ? embedTransferredImage(image, currentFile.value, fallbackBitmap) : undefined,
    embedPastedImages: shouldEmbedImages.value ? embedPastedImages : undefined,
    getPathForFile: (file: File) => window.electron.webUtils.getPathForFile(file)
  }

  const darkTheme = isDarkThemeId(paletteId.value)
  Object.assign(options, {
    mermaidTheme: resolveMermaidTheme(
      paletteId.value,
      mermaidLightTheme.value,
      mermaidDarkTheme.value
    ),
    vegaTheme: darkTheme ? 'dark' : 'latimes'
  })

  // Keep the engine outside Vue proxies: DOM/block identity is required by rendering.
  const muya = markRaw(new Muya(ele, options))
  const initialFile = currentFile.value
  if (initialFile?.id && initialContentReady) {
    muya.bindActiveDocument(
      initialFile.id,
      initialFile.markdown ?? '',
      documentContextFor(initialFile.id, initialFile.pathname)
    )
  }
  muya.setViewportSuspended(isRenderedViewportHidden.value)
  muya.init({
    focus: isActivePane.value && editorStore.TAKE_OPEN_INTENT(currentFile.value?.pathname) !== false
  })
  editor.value = muya
  if (isActivePane.value) largeViewport.primeTabParser(editorStore.getPaneTabs(paneId.value))
  muya.on('video-import-error', () => {
    void notice.notify({ title: t('video.invalid'), type: 'error' })
  })
  muya.on('image-drop-error', error => {
    if (import.meta.env.DEV && error instanceof Error) {
      // Image errors can include private URLs. Keep only the exception type and call sites.
      const frames = error.stack?.split('\n').filter(line => /^\s+at /.test(line)).slice(0, 8)
      console.warn('Image insertion failed', error.name, frames?.join('\n'))
    }
    void notice.notify({ title: t('editor.imageDrop.failed'), type: 'error' })
  })
  muya.on('reading-context-menu', showReadingContextMenu)
  document.addEventListener('selectionchange', readingSelectionChanged)
  document.addEventListener('copy', handleDocumentCopy, true)
  document.addEventListener('cut', handleDocumentCopy, true)
  document.addEventListener('keydown', handleDocumentEscape, true)
  registerDocumentView(
    {
      documentId: () => currentFile.value?.id ?? null,
      setReadOnly: (value) => muya.setReadOnly(value)
    },
    paneId.value
  )
  // A paged document owns the view only once show() replaces Muya's initial empty paragraph.
  if (initialFile?.id && initialContentReady) {
    knownTabIds.add(initialFile.id)
    getSyntheticHistory(initialFile.id, muya.getMarkdown())
    editorStore.UPDATE_TOC(muya.getTOC(), initialFile.id)
  }

  const container = getScrollContainer()!
  lastWysiwygDocumentId = initialFile?.id ?? null
  renderedDocumentId = initialContentReady ? lastWysiwygDocumentId : null
  renderedMarkdown = initialContentReady ? noteBody(initialFile?.markdown ?? '') : ''
  if (renderedDocumentId) {
    bus.emit('pane-document-activated', { paneId: paneId.value, documentId: renderedDocumentId })
  }
  releaseViewState = registerRenderedViewState(
    {
      documentId: () => renderedDocumentId,
      markdown: () => {
        const file = currentFile.value
        // Muya serializes a final LF even when the complete disk-backed page preserves its absence.
        if (file && file.id === renderedDocumentId && !sourceCode.value && !file.bufferedMemory &&
            file.largeFileEdits !== undefined && file.bufferedDocumentComplete && file.bufferedViewportPartial === false &&
            renderedMarkdown.length === file.markdown.length + 1 && !file.markdown.endsWith('\n') &&
            renderedMarkdown.endsWith('\n') && renderedMarkdown.startsWith(file.markdown)) return file.markdown
        return renderedMarkdown
      },
      view: {
        engine: muya,
        container,
        refreshToc: () => editorStore.UPDATE_TOC(muya.getTOC(), currentFile.value?.id)
      }
    },
    paneId.value
  )
  prewarmScheduler = new TabPrewarmScheduler({
    getPaneId: () => paneId.value,
    getMuya: () => editor.value,
    getTabs: () => editorStore.getPaneTabs(paneId.value).filter(file => !usesMarkdownViewport(file)),
    prewarmBufferedNeighbor: quiet => {
      void largeViewport.prewarmNeighbor(editorStore.getPaneTabs(paneId.value), () =>
        quiet() && !props.suspended && isActivePane.value && !document.hidden && !composing.value)
    },
    interruptBufferedNeighbor: pressedId => largeViewport.interruptIdleRead(pressedId),
    getActiveTabId: () => currentFile.value?.id ?? null,
    isTabPending: () => !!editorStore.pendingTabSelections[paneId.value],
    isComposing: () => composing.value,
    isSuspended: file => file ? isPdfPath(file.pathname) || isImageViewerPath(file.pathname) || isDrawingPath(file.pathname || file.filename) : !!props.suspended,
    isSourceMode: file => file ? usesSourceView(file, sourceCodePreference.value) : sourceCode.value,
    isPoolEnabled: isDocPoolEnabled,
    contextFor: (tab) => documentContextFor(tab.id, tab.pathname),
    onEvict: (evictedId, history) => {
      engineHistoryByTab.set(evictedId, history)
    }
  })
  prewarmScheduler.scheduleAfterPaint({ startup: true })
  muya.on('selection-change', () => documentViewChanged(currentFile.value?.id))
  muya.on('selection-change', updateHeadingLink)

  const activeBusBindings: Array<[string, (...args: unknown[]) => void]> = []
  const onActivePaneBus = (event: string, handler: (...args: unknown[]) => void): void => {
    const wrapped = (...args: unknown[]): void => {
      if (props.mindMapOpen && event !== 'export' && event !== 'print-service-clearup' && event !== 'buffered-file-saved') return
      if (isActivePane.value) handler(...args)
    }
    activeBusBindings.push([event, wrapped])
    bus.on(event, wrapped)
  }
  stopActiveBusListeners = () => {
    for (const [event, wrapped] of activeBusBindings) bus.off(event, wrapped)
    activeBusBindings.length = 0
  }

  onActivePaneBus('begin-outline-move', beginOutlineMove)

  bus.on('language-changed', handleLanguageChanged)

  if (typewriter.value) {
    scrollToCursor()
  }

  bus.on('file-loaded', setMarkdownToEditor)
  onActivePaneBus('buffered-file-saved', restoreBufferedFileHistory)
  bus.on('invalidate-image-cache', handleInvalidateImageCache)
  bus.on('drawing::preview-changed', refreshDrawingPreviews)
  window.addEventListener('focus', handleWindowDrawingFocus)
  onActivePaneBus('undo', handleUndo)
  onActivePaneBus('redo', handleRedo)
  onActivePaneBus('selectAll', handleSelectAll)
  onActivePaneBus('export', handleExport)
  onActivePaneBus('print-service-clearup', handlePrintServiceClearup)
  onActivePaneBus('paragraph', handleEditParagraph)
  onActivePaneBus('format', handleInlineFormat)
  bus.on('reveal-folder-match', revealFolderMatch)
  onActivePaneBus('insert-image', insertImage)
  onActivePaneBus('image-uploaded', handleUploadedImage)
  bus.on('file-changed', handleFileChange)
  bus.on('background-file-reloaded', handleBackgroundFileReloaded)
  bus.on('flush-active-editor', flushActiveEditor)
  bus.on('active-pane-changed', handleActivePaneChanged)
  bus.on('pane-document-activated', handlePaneDocumentActivated)
  onActivePaneBus('editor-blur', blurEditor)
  onActivePaneBus('editor-focus', focusEditor)
  onActivePaneBus('copyAlternateNewlines', handleCopyPaste)
  onActivePaneBus('copyAsRich', handleCopyPaste)
  onActivePaneBus('copyAsHtml', handleCopyPaste)
  onActivePaneBus('translateSelection', translateSelection)
  onActivePaneBus('copyForAi', handleCopyForAi)
  onActivePaneBus('pasteAsPlainText', handleCopyPaste)
  onActivePaneBus('duplicate', handleParagraph)
  onActivePaneBus('createParagraph', handleParagraph)
  onActivePaneBus('deleteParagraph', handleParagraph)
  onActivePaneBus('insertParagraph', handleInsertParagraph)
  onActivePaneBus('scroll-to-header', scrollToHeader)
  onActivePaneBus('scroll-to-buffered-anchor', scrollToBufferedAnchor)
  onActivePaneBus('scroll-to-anchor-element', scrollToAnchorElement)
  onActivePaneBus('screenshot-captured', handleScreenShot)
  onActivePaneBus('show-command-palette', handleModalOpening)
  onActivePaneBus('replace-misspelling', replaceMisspelling)

  // Engine json-change emits operations; the desktop pipeline consumes a derived document snapshot.
  editor.value.on('json-change', (change: IJSONChangePayload) => {
    const tab = currentFile.value
    // Capture the tab ID before a later tab switch can redirect this update.
    if (loadingContent || !tab || tab.id !== renderedDocumentId || tab.readOnly || !editor.value) return
    const { id, pathname } = tab
    if (!id) return
    if (usesMarkdownViewport(tab)) {
      const { markdown: rendered, offsets } = editor.value.editor.jsonState.getMarkdownWithBlockOffsets()
      clearTimeout(bufferedTocTimer)
      largeViewport.edit(rendered, offsets, change)
      updateInlineToc(rendered)
      renderedMarkdown = rendered
      if (largeViewport.viewportComplete) editorStore.SYNC_TOC(editor.value.getTOC(), false, id)
      else editorStore.UPDATE_BUFFERED_LOCAL_TOC(editor.value.getTOC(), id)
      return
    }
    const rendered = editor.value.getMarkdown()
    // Muya adds a line ending to its placeholder paragraph even in an empty draft.
    const markdown = !pathname && rendered === '\n' ? '' : rendered
    renderedDocumentId = id
    lastWysiwygDocumentId = id
    renderedMarkdown = markdown
    // Persist engine undo history on every keystroke only when the document pool is disabled;
    // with the pool enabled, live history stays in Muya and serializes on LRU eviction.
    if (!isDocPoolEnabled()) {
      const engineHistory = editor.value.getHistory()
      engineHistoryByTab.set(id, engineHistory)
    }
    editorStore.LISTEN_FOR_CONTENT_CHANGE({
      id,
      markdown: markdown + splitFlashcardsTrailer(tab.markdown).trailer,
      cursor: editor.value.getSelectionState(),
      // Synthetic, desktop-shaped history so the store's save/dirty tracking
      // keeps working (the engine history shape is incompatible).
      history: makeSyntheticHistory(id, markdown),
      toc: editor.value.getTOC()
    })
    // Sync session sourceMarkdown with the store's trailing-newline-normalized value.
    editor.value.markActiveDocumentModified(noteBody(tab.markdown))
  })

  // The engine does not emit `scroll`; listen on the scroll container directly
  // so the desktop can persist each tab's scroll position.
  scrollHandler = () => {
    const tab = currentFile.value
    if (loadingContent || !tab || tab.id !== renderedDocumentId) return
    let measured = false
    largeViewport.onScroll(undefined, 0, (top, measurements) => {
      measured = true
      if (!sourceCode.value && container.scrollTop !== sourceHandoffScrollTop) {
        largeViewport.updateOutlineHighlight(top + 80, measurements)
      }
    })
    documentViewChanged(tab.id)
    const top = container.scrollTop
    const restored = top === sourceHandoffScrollTop
    sourceHandoffScrollTop = null
    if (!measured && !sourceCode.value && !restored) updateActiveHeading(container.getBoundingClientRect().top + 80)
    if (tab.scrollTop !== top) tab.scrollTop = top
  }
  container.addEventListener('scroll', scrollHandler, { passive: true })
  document.addEventListener('pointermove', handleBufferedPointerMove, true)
  document.addEventListener('pointerup', handleBufferedPointerUp, true)
  document.addEventListener('pointercancel', handleBufferedPointerUp, true)

  editor.value.on(
    'heading-copy-link',
    async ({ key, onCopied }: { key: string; onCopied?: (ok: boolean) => void }) => {
      if (largeViewport.active && !largeViewport.viewportComplete) {
        const local = editor.value?.getTOC() ?? []
        const item = local.find(heading => heading.slug === key)
        const container = getScrollContainer()
        const element = container && resolveTocHeadingElement(container, local, key)
        const anchor = (element && largeViewport.indexedAnchorFor(element)) ?? item?.anchor
        const ok = anchor ? await window.electron.clipboard.writeText(`#${anchor}`).catch(() => false) : false
        onCopied?.(ok)
        return
      }
      editorStore.REFRESH_TOC(editor.value?.getTOC() ?? [], currentFile.value?.id)
      const ok = await editorStore.copyGithubSlug(key)
      onCopied?.(ok)
    }
  )

  editor.value.on(
    'format-click',
    ({ event, formatType, data }: { event: MouseEvent; formatType: string; data: unknown }) => {
      const ctrlOrMeta = (isMac && event.metaKey) || (!isMac && event.ctrlKey)
      if (formatType === 'link' && (ctrlOrMeta || currentFile.value?.readOnly)) {
        editorStore.FORMAT_LINK_CLICK({
          data: data as { href: string; [key: string]: unknown },
          dirname: documentDirname()
        })
      } else if (formatType === 'image' && ctrlOrMeta) {
        mediaViewer.value?.openImage(data as string)
      }
    }
  )

  editor.value.on('preview-image', ({ data }: { data: string }) => {
    mediaViewer.value?.openImage(data)
  })

  // A preference toggle can change the result set under an open find bar; its
  // count/index come from a snapshot the search handlers own.
  editor.value.on('search-refreshed', (result: unknown) => {
    editorStore.SEARCH(toSearchMatches(result), currentFile.value?.id)
  })

  editor.value.on('preview-diagram', (payload: IPreviewDiagramPayload) => {
    const options = editor.value?.options
    mediaViewer.value?.openDiagram(
      {
        type: payload.type,
        code: payload.code,
        preview: payload.preview,
        mermaidTheme: options?.mermaidTheme ?? 'default',
        vegaTheme: options?.vegaTheme ?? 'latimes',
        plantumlServer: options?.plantumlServer ?? '',
        sequenceTheme: toSequenceTheme(sequenceTheme.value)
      },
      payload.label
    )
  })

  editor.value.on('selection-change', (changes: ISelectionChangePayload) => {
    const { selection } = changes
    const passiveScrolledCaret = largeViewport.hasPassiveScrolledCaret
    if (selection && passiveScrolledCaret) return
    const coords = selection?.context.cursorCoords
    if (coords && !changes.preventScroll && !currentFile.value?.readOnly && !largeViewport.hasScrollSelection) {
      // A table command can change the document while the scrollbar owns
      // focus. The saved caret may still be in a paragraph far above the view.
      const followCaret = selection.kind === SelectionType.TEXT && selection.context.isCollapsed &&
        !updatingSearchSelection && !revealingAnchor &&
        (!largeViewport.active || !changes.docChanged || muya.hasFocus())
      let y = coords.y
      if (followCaret) {
        const viewport = selection.context.focusBlock.domNode?.parentElement
        if (viewport?.classList.contains('mu-code') && viewport.scrollHeight > viewport.clientHeight) {
          y = revealCodeCaret(viewport, coords)
        }
      }
      // Before the scrolling below: a 0-duration `animatedScrollTo` assigns
      // `scrollTop` at once, moving the headings out from under `y`.
      updateActiveHeading(y)

      if (typewriter.value && followCaret) {
        const startPosition = container.scrollTop
        const toPosition = startPosition + y - STANDAR_Y

        // Prevent micro shakes and unnecessary scrolling.
        if (Math.abs(startPosition - toPosition) > 2) {
          animatedScrollTo(container, toPosition, 100)
        }
      }

      // Used to fix #628: auto scroll cursor to visible if the cursor is too low.
      // Find reveals its active match after restoring focus to the search input.
      if (followCaret && container.clientHeight > 0) {
        const { top } = container.getBoundingClientRect()
        const bottom = top + container.clientHeight
        const margin = Math.min(100, container.clientHeight / 3)
        if (bottom - y < margin) {
          animatedScrollTo(container, container.scrollTop + (y - (bottom - margin)), 0)
        } else if (y - top < margin) {
          // Symmetric to #628: scroll up when the cursor rises above the top edge
          // (e.g. Arrow-Up), otherwise the caret leaves the viewport (#3329).
          animatedScrollTo(container, container.scrollTop + (y - (top + margin)), 0)
        }
      }
    }

    selectionChange.value = changes
    if (!sourceCode.value && editor.value) {
      const hasRange = selection?.kind === SelectionType.TABLE ||
        (selection?.kind === SelectionType.TEXT && !selection.context.isCollapsed)
      setSelectionWordCountFromText(hasRange ? editor.value.getSelectedText() : '')
      if (!props.suspended && !loadingContent && !currentFile.value?.readOnly && !largeViewport.hasBufferedSelection &&
          currentFile.value?.id && renderedDocumentId === currentFile.value.id && selection && muya.hasFocus()) {
        if (hasRange) {
          if (!selectingText) captureEditorSelection(muya, currentFile.value.id)
        } else {
          cancelAnimationFrame(selectionFrame)
          editorStore.SET_ACTIVE_SELECTION(null)
        }
      }
    }
    // Persist the caret so a click/arrow-key move (which never fires
    // `json-change`) survives an in-session tab switch — `tab.cursor` is what
    // `handleFileChange` replays on re-activation. Cheap: serialized caret only.
    if (!loadingContent && currentFile.value?.id && renderedDocumentId === currentFile.value.id && editor.value && !passiveScrolledCaret) {
      editorStore.PERSIST_CURSOR(currentFile.value.id, editor.value.getSelectionState())
    }
    pushSelectionMenuState(changes)
  })


  setEditorWidth(editorLineWidth.value)
})

onBeforeUnmount(() => {
  if (editor.value && renderedDocumentId && !usesMarkdownViewport(currentFile.value) &&
      tabs.value.some((tab) => tab.id === renderedDocumentId)) {
    captureBlockViews()
    engineHistoryByTab.set(renderedDocumentId, editor.value.getHistory())
  }
  document.removeEventListener('pointermove', handleBufferedPointerMove, true)
  document.removeEventListener('pointerup', handleBufferedPointerUp, true)
  document.removeEventListener('pointercancel', handleBufferedPointerUp, true)
  clearTimeout(bufferedTocTimer)
  largeViewport.dispose()
  prewarmScheduler?.dispose()
  prewarmScheduler = null
  releaseViewState?.()
  registerDocumentView(null, paneId.value)
  cancelAnimationFrame(selectionFrame)
  document.removeEventListener('selectionchange', readingSelectionChanged)
  document.removeEventListener('copy', handleDocumentCopy, true)
  document.removeEventListener('cut', handleDocumentCopy, true)
  document.removeEventListener('keydown', handleDocumentEscape, true)
  stopActiveBusListeners?.()
  stopActiveBusListeners = null
  bus.off('file-loaded', setMarkdownToEditor)
  bus.off('invalidate-image-cache', handleInvalidateImageCache)
  bus.off('drawing::preview-changed', refreshDrawingPreviews)
  window.removeEventListener('focus', handleWindowDrawingFocus)
  bus.off('reveal-folder-match', revealFolderMatch)
  bus.off('file-changed', handleFileChange)
  bus.off('background-file-reloaded', handleBackgroundFileReloaded)
  bus.off('flush-active-editor', flushActiveEditor)
  bus.off('active-pane-changed', handleActivePaneChanged)
  bus.off('pane-document-activated', handlePaneDocumentActivated)
  bus.off('language-changed', handleLanguageChanged)

  if (isActivePane.value) editorStore.SET_SELECTION_WORD_COUNT(null)

  // Remove the manual scroll listener; engine `on(...)` listeners are torn down
  // by `destroy()` → `eventCenter.unsubscribeAll()`.
  if (scrollHandler && editor.value) {
    const container = getScrollContainer()
    container?.removeEventListener('scroll', scrollHandler)
  }
  scrollHandler = null

  resizeObserverForEditor.disconnect()

  if (editor.value) {
    editor.value.destroy()
    editor.value = null
  }
})
</script>

<style>
.editor-wrapper {
  height: 100%;
  position: relative;
  /* Contain the editor's z-indexed children (e.g. the math/diagram preview
     popups at z-index 10000) in their own stacking context so they cannot
     paint above modal dialogs rendered outside the editor. */
  isolation: isolate;
  flex: 1;
  color: var(--editorColor);
}

.editor-wrapper.source {
  position: absolute;
  z-index: -1;
  top: 0;
  left: 0;
  overflow: hidden;
  /* `z-index: -1` only hides the editor visually; `document.elementsFromPoint`
     ignores stacking, so muya's mousemove-driven float tools (front button/menu,
     table drag/column toolbars, preview toolbar) still re-trigger over the source
     editor. Drop the subtree from hit-testing too so they cannot (#4731). */
  pointer-events: none;
}

.editor-component {
  height: 100%;
  overflow: auto;
  box-sizing: border-box;
  cursor: default;
  overflow-anchor: none !important;
}

.editor-component:has(> .mu-estimated-block-layout) {
  overflow-anchor: auto !important;
}

.editor-component[data-virtual-document]::-webkit-scrollbar:vertical {
  display: none;
}

.editor-component .mu-container {
  padding-top: 20px;
  padding-bottom: 100vh;
}

.editor-component[data-virtual-document] .mu-container {
  padding-bottom: 24px;
}

.editor-component[data-table-scroll-buffer]::before,
.editor-component[data-table-scroll-buffer]::after {
  display: block;
  height: 200%;
  content: '';
}

.editor-component[data-table-scroll-buffer] > .mu-container {
  position: sticky;
}

.typewriter .editor-component {
  padding-top: calc(50vh - 136px);
  padding-bottom: calc(50vh - 54px);
}
</style>
