<template>
  <div
    class="editor-with-tabs"
    :class="{ 'is-multi-pane': isMultiPane, 'is-active-pane': isActivePane }"
    :data-pane-id="paneId"
    :style="{ '--editor-min-width': `${paneMinEditorWidth}px` }"
  >
    <tabs
      v-show="effectiveShowTabBar"
      :pane-id="paneId"
      :is-multi-pane="isMultiPane"
      :is-active-pane="isActivePane"
      :can-activate-immediately="canActivateImmediately"
      :prepare-tab-activation="prepareTabActivation"
    />
    <top-format-toolbar
      v-if="showFormatToolbar && !hostedTopFormatToolbar"
      :key="paneFile?.id"
      ref="formatToolbar"
      v-model:expanded="formatToolbarExpanded"
      :html-enabled="preferences.isHtmlEnabled"
      :footnote-enabled="preferences.footnote"
      :saving-visibility="formatToolbarSaving"
      :state="formatToolbarState"
      :source="paneSourceCode"
      :read-only="paneFile?.readOnly"
      @action="runFormatToolbarAction"
      @insert-table="openInsertTableDialog"
      @disable="setFormatToolbarVisibility(false, $event)"
    />
    <insert-table-dialog
      :key="String(paneFile?.id) + '-' + paneSourceCode"
      ref="tableDialog"
      @insert="insertTable"
    />
    <div class="container">
      <div
        :id="bodyId"
        ref="documentBody"
        class="document-body"
        :class="{
          'split-view': showSplitPreview, 'source-right': effectiveSplitSourcePosition === 'right', 'split-resizing': splitResizing,
          'large-file-document': !!largeFile && largeFile.bufferedViewportPartial !== false,
          'awaiting-mount': !!bufferedOpening
        }"
        :style="{ '--split-source-ratio': splitSourceRatio }"
        :data-document-id="paneFile?.id"
        :aria-busy="!!(largeFile?.largeFilePreparing || largeFile?.largeFileSaving || largeFile?.bufferedViewportStatus === 'loading')"
        @input.capture="checkEmojiTrigger"
        @compositionend.capture="checkEmojiTrigger"
        @contextmenu.self="showBackgroundMenu"
      >
        <editor
          v-show="!currentDrawing"
          ref="renderedEditor"
          :pane-id="paneId"
          :file="paneFile"
          :body-teleport-target="`#${bodyId}`"
          :cover-css="coverPicker?.rules"
          :inert="currentDrawing || paneSourceCode || undefined"
          :suspended="currentDrawing"
          :source-search="sourceEditor?.sourceSearch"
          :format-toolbar-expanded="formatToolbarActive"
          :media-menu-items="mediaMenuItems"
          :markdown="paneMarkdown"
          :cursor="paneCursor"
          :text-direction="textDirection"
          :platform="platform"
          @heading-link="headingLink = $event"
          @edit-embedded-image="handleImage"
          @insert-table="tableDialog?.open()"
          @large-file-source-window="showLargeFileSource"
          @large-file-source-syntax="updateLargeFileSyntax"
          @large-file-source-text="largeFileMarkdown = $event"
          @large-file-select-source="selectBufferedSource"
          @large-file-progress="showLargeFileProgress"
          @large-file-seeking="showLargeFileSeeking"
          @large-file-mounted="showLargeFileMounted"
        />
        <source-code
          v-if="showSourceEditor"
          ref="sourceEditor"
          :pane-id="paneId"
          :file="paneFile"
          :resolve-image="image => renderedEditor?.resolveImage(image)"
          :media-menu-items="mediaMenuItems"
          :markdown="paneMarkdown"
          :muya-index-cursor="paneMuyaIndexCursor"
          :text-direction="textDirection"
          :large-file-window="activeSourceWindow"
          :buffered-selection="renderedEditor?.bufferedSelection"
          :format-toolbar-expanded="formatToolbarActive"
          @heading-link="headingLink = $event"
          @edit-embedded-image="handleImage"
          @large-file-scroll="renderedEditor?.scrollLargeFileSource($event)"
          @large-file-edit="editLargeFileSource"
          @large-file-selection="rememberLargeFileSelection"
          @large-file-keydown="renderedEditor?.largeFileKeydown($event)"
          @large-file-before-input="renderedEditor?.largeFileBeforeInput($event)"
          @large-file-clipboard="renderedEditor?.largeFileClipboard($event)"
          @large-file-select-all="renderedEditor?.largeFileSelectAll()"
          @copy-buffered-for-ai="renderedEditor?.copyBufferedForAi($event)"
          @large-file-pointer-down="renderedEditor?.largeFilePointerDown($event)"
          @large-file-composition="forwardBufferedComposition"
          @large-file-wheel="handlePaneWheel"
          @large-file-undo="renderedEditor?.undoLargeFile($event)"
        />
        <split-preview
          v-if="showSplitPreview && paneFile"
          ref="splitPreviewView"
          :pane-id="paneId"
          :document-id="paneFile.id"
          :pathname="paneFile.pathname"
          :markdown="largeFile ? (activeSourceWindow ? largeFileMarkdown : '') : paneMarkdown"
          :text-direction="textDirection"
          :get-source-view="sourceEditor?.getScrollView"
          :large-file-starts-document="activeSourceWindow?.startsDocument"
          :large-file-ends-document="activeSourceWindow?.endsDocument"
          :large-file-syntax="activeSourceWindow && largeFileSyntax"
          :large-file-revision="activeSourceWindow?.revision"
          :large-file-at-end="activeSourceWindow?.end"
          :large-file-scrolling="activeSourceWindow?.scrolling"
          :finish-scroll="activeSourceWindow?.finishScroll"
          @toggle-task="sourceEditor?.togglePreviewTask($event)"
          @contextmenu="showBackgroundMenu"
          @large-file-wheel="handlePaneWheel"
          @pointerdown.capture="renderedEditor?.takeLargeFileScrollControl()"
          @keydown.capture="renderedEditor?.takeLargeFileScrollControl()"
        />
        <div
          v-if="showSplitPreview"
          class="split-resize-handle"
          role="separator"
          tabindex="0"
          aria-orientation="vertical"
          :aria-label="t('preferences.editor.layout.resizePanes')"
          :aria-valuemin="Math.round(minPaneRatio * 100)"
          :aria-valuemax="Math.round((1 - minPaneRatio) * 100)"
          :aria-valuenow="Math.round(leftPaneRatio * 100)"
          @pointerdown="startSplitResize"
          @pointermove="moveSplitResize"
          @pointerup="endSplitResize"
          @pointercancel="endSplitResize"
          @lostpointercapture="endSplitResize"
          @keydown.left.right.home.end.prevent="resizeSplitWithKeyboard"
        />
        <template
          v-for="file in paneDrawingTabs"
          :key="file.id"
        >
          <drawing-canvas
            v-if="openedDrawings.has(file.id)"
            v-show="currentDrawing && paneFile?.id === file.id"
            :id="'drawing-workspace-' + file.id"
            :file="drawingEditorTabs.has(file.id) ? undefined : file"
            :session="drawingEditorTabs.get(file.id)"
            :show-source="drawingEditorTabs.get(file.id)?.embedded"
            :can-insert="!drawingEditorTabs.has(file.id) && canInsertDrawing(file.id)"
            :insert="(path, content) => insertDrawing(file.id, path, content)"
          />
        </template>
        <div
          v-if="!loadingTab && !bufferedOpening && seekingFile"
          class="document-loading document-seeking"
          role="status"
        >
          <div class="document-seeking-message">
            <span
              class="document-seeking-spinner"
              aria-hidden="true"
            />
            <span>{{ t('largeFile.locating') }}</span>
            <el-button
              class="document-seeking-cancel"
              size="small"
              text
              @mousedown.prevent
              @click="renderedEditor?.takeLargeFileScrollControl()"
              @keydown.esc.prevent.stop="renderedEditor?.takeLargeFileScrollControl()"
            >
              {{ t('common.cancel') }}
            </el-button>
          </div>
        </div>
      </div>
      <div
        v-if="largeFile && largeFile.bufferedViewportPartial !== false && !preferences.hideScrollbar"
        :key="largeFile.id"
        class="large-file-scroll-track"
      >
        <div
          ref="largeFileScrollbar"
          class="large-file-scrollbar"
          aria-hidden="true"
          @scroll.passive="scrollLargeFile"
          @scrollend="finishNativeSeek"
        >
          <div />
        </div>
        <div
          class="large-file-scroll-control"
          role="scrollbar"
          tabindex="0"
          :aria-controls="bodyId"
          aria-orientation="vertical"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-label="largeFile.filename"
          :aria-valuenow="Math.round(scrollProgress * 100)"
          @pointerdown="startScrollbarDrag"
          @pointermove="moveScrollbarThumb"
          @pointerup="releaseScrollbarThumb"
          @pointercancel="cancelScrollbarDrag"
          @lostpointercapture="finishScrollbarDrag"
          @keydown="scrollbarKeydown"
          @wheel.prevent="scrollbarWheel"
        >
          <div
            class="large-file-scroll-thumb"
            :style="{ transform: `translateY(calc(${scrollProgress} * (100cqh - 100%)))` }"
          />
        </div>
      </div>
      <div
        v-if="!loadingTab && largeFile && (largeFile.bufferedViewportStatus || largeFile.largeFileSaving || largeFile.largeFilePreparing)"
        class="document-loading"
        :class="[
          { 'document-seeking': !bufferedOpening },
          largeFile.largeFilePreparing && !largeFile.bufferedViewportStatus ? 'document-preparing' : 'document-refresh'
        ]"
        role="status"
        @mousedown.prevent
        @wheel.prevent
      >
        <div class="document-seeking-message">
          <template v-if="largeFile.bufferedViewportStatus === 'failed'">
            <span>{{ viewportFailure }}</span>
            <el-button
              size="small"
              :disabled="largeFile.largeFileSaving"
              @click="renderedEditor?.retryViewport()"
            >
              {{ t(largeFile.diskConflict && !largeFile.diskMissing && !largeFile.bufferedMemory ? 'largeFile.checkDisk' : 'largeFile.retry') }}
            </el-button>
          </template>
          <template v-else>
            <span
              class="document-seeking-spinner"
              aria-hidden="true"
            />
            <span>{{ t(largeFile.bufferedViewportStatus ? 'largeFile.refreshing' : 'largeFile.saving') }}</span>
          </template>
        </div>
      </div>
      <div
        v-else-if="loadingTab || bufferedOpening"
        class="document-loading document-opening"
        role="status"
      >
        {{ t('editor.tabs.loadingDocument', { name: (loadingTab ?? bufferedOpening)?.filename }) }}
      </div>
    </div>
    <div class="editor-footer">
      <tab-notifications :file="paneFile" />
      <div
        v-if="!hostedTopFormatToolbar"
        ref="formatToolbarFeedback"
        class="format-toolbar-feedback"
        :class="{ 'format-toolbar-feedback-visible': formatToolbarUndoVisible }"
        @mouseenter="pauseFormatToolbarUndo"
        @mouseleave="scheduleFormatToolbarUndo"
      >
        <span role="status">{{ formatToolbarUndoVisible ? t('preferences.editor.layout.formatToolbar.closed') : '' }}</span>
        <button
          v-if="formatToolbarUndoVisible"
          ref="formatToolbarUndoButton"
          type="button"
          :aria-disabled="formatToolbarSaving || undefined"
          @focus="pauseFormatToolbarUndo"
          @blur="scheduleFormatToolbarUndo"
          @click="setFormatToolbarVisibility(true, $event.detail === 0)"
        >
          {{ t('menu.edit.undo') }}
        </button>
      </div>
      <editor-bottom-controls
        :active="isActivePane"
        :file="currentDrawing || loadingTab ? null : paneFile"
        :source="paneSourceCode"
        :code-file="codeFile"
        :selection="isActivePane ? store.selectionWordCount : null"
        :images="imageCounts"
        :progress="progress"
        :menu-items="mediaMenuItems"
        @toggle-reading="store.SET_READ_ONLY($event.id, $event.readOnly)"
        @toggle-source="store.TOGGLE_PANE_SOURCE_CODE(paneId)"
      >
        <cover-picker
          v-if="coverTheme && paneFile && documentBody && !currentDrawing && !store.themeSampleOpen && (!paneSourceCode || showSplitPreview)"
          ref="coverPicker"
          :key="JSON.stringify([bodyId, paneFile.id, coverTheme.id])"
          :body="documentBody"
          :split="showSplitPreview"
          :file-id="paneFile.id"
          :pathname="paneFile.pathname"
          :theme="coverTheme.id"
          :base="coverTheme.base"
        />
        <slot
          v-if="isActivePane"
          name="document-actions"
        />
      </editor-bottom-controls>
    </div>
    <code-block-theme-menu
      v-if="isActivePane && paneFile && !currentDrawing && (!paneSourceCode || showSplitPreview)"
      :key="paneFile.id"
    />
    <emoji-picker
      v-if="emojiTarget"
      :request="emojiTarget"
      @close="emojiTarget = null"
    />
    <heading-link-picker
      v-if="headingLink"
      :request="headingLink"
      @close="headingLink = null"
    />
    <embedded-image-dialog
      v-if="embeddedImage"
      :image="embeddedImage"
      :initial-tab="initialTab"
      @close="embeddedImage = null"
    />
  </div>
</template>

<script setup lang="ts">
import { MIN_EDITOR_WIDTH } from '@/util/editorLayout'
import { DEFAULT_ROOT_PANE_ID, MIN_PANE_WIDTH_PX } from '@shared/editorPanes'
import { usesSourceView } from '@shared/sourceView'
import Tabs from './tabs.vue'
import { computed, defineAsyncComponent, inject, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, shallowReactive, watch, watchPostEffect } from 'vue'
import { attachInteraction } from '@/themeInteraction'
import { displayedExperience, interactionSettings, useExperience } from '@/themeExperience/controller'
import { experienceId } from '@shared/themeExperience'
import { soundCue } from '@/themeAudio/mixer'
import { attachThemeMotion } from '@/themeMotion'
import { displayedTheme, useMotionPreferences } from '@/themeMotion/preferences'
import { hasCovers } from '@/themeCovers/library'
import { chapterSlot } from '@/themeCovers/library'
import { plugins } from '@/themeExperience/pluginFrame'
import CoverPicker from '@/themeCovers/coverPicker.vue'
import { themeBaseId } from 'common/theme'
import { useMainStore } from '@/store'
import { LARGE_FILE_PAGE_BYTES } from '@shared/largeFile'
import { embedDocumentImages, imagePasteJobs } from '@/services/pastedImages'
import { documentMediaMenuItem } from '@/contextMenu/batchMedia'
import { isDocumentBackground } from '@/contextMenu/documentBackground'
import { getDocumentLocationMenuItems } from '@/contextMenu/fileLocation'
import { popupContextMenu } from '@/contextMenu/popupMenu'
import notice from '@/services/notification'
import { t } from '@/i18n'
import EditorBottomControls from './editorBottomControls.vue'
import { imageDestinationEdits, isInlineImage } from '@/util/documentImages'
import { isCodePath } from '@shared/sourceView'
import { isDrawingPath, isDrawingReference } from '@/util/drawingPaths'
import type { EditMarkdown } from '@shared/markdownEdits'
import type { DocumentChatEditor } from '@shared/documentChat'
import { jsonMarkdownBytes } from '@shared/documentChatContext'
import { projectChatSnapshot } from '@shared/documentChatImages'
import { findDocumentImages, type IEmbeddedImageEdit, type IUpdateEmbeddedDrawingParams } from '@muyajs/core'
import { setSplitTabActivation, useEditorStore, type PrepareTabActivation } from '@/store/editor'
import { sharedImageEmbedBusy, sharedImageEmbedReady } from '@/services/editorDocumentCache'
import { documentVideos } from '@/util/videoAttachments'
import EmbeddedImageDialog from './embeddedImageDialog.vue'
import { dragOriginal, showImageMenu, type EmbeddedTab, reportImageError } from '@/util/embeddedImageActions'
import type { EmojiRequest } from './emojiTrigger'
import HeadingLinkPicker from './headingLinkPicker.vue'
import CodeBlockThemeMenu from './codeBlockThemeMenu.vue'
import type { HeadingLinkRequest } from '@/util/headingLinks'
import Editor from './editor.vue'
import SourceCode from './sourceCode.vue'
import TopFormatToolbar from './topFormatToolbar.vue'
import InsertTableDialog from './insertTableDialog.vue'
import type { ToolbarAction } from './formatToolbarCommands'
import TabNotifications from './notifications.vue'
import { useSplitResize } from './useSplitResize'
import { drawingEditorTabs } from '@/services/drawingEditors'
import { LARGE_TAB_MARKDOWN_CHARS, onTabHover } from '@/services/tabPrewarm'
import { usePreferencesStore } from '@/store/preferences'
import type { LargeFileSourceWindow } from './largeFileViewport'
import type { IFileState } from '@shared/types/files'
import { usesMarkdownViewport, viewportEditingLocked } from '@shared/types/files'
import type { UserPreferences } from '@shared/types/preferences'
const EmojiPicker = defineAsyncComponent(() => import('./emojiPicker.vue'))
const DrawingCanvas = defineAsyncComponent(() => import('@/components/drawingCanvas.vue'))
const SplitPreview = defineAsyncComponent(() => import('./splitPreview.vue'))

const props = defineProps<{
  paneId?: string
  isMultiPane?: boolean
  hostedTopFormatToolbar?: boolean
  markdown?: string
  // Tab cursor payloads cross the store boundary as unknown.
  cursor?: unknown
  muyaIndexCursor?: unknown
  sourceCode?: boolean
  splitSourcePosition?: UserPreferences['splitSourcePosition']
  showTabBar: boolean
  textDirection: string
  platform: string
  canInsertDrawing: (id: string) => boolean
  insertDrawing: (id: string, path: string, content?: string) => Promise<boolean>
}>()

const store = useEditorStore()
const preferences = usePreferencesStore()
const paneId = computed(() => props.paneId ?? DEFAULT_ROOT_PANE_ID)
const isMultiPane = computed(() => props.isMultiPane ?? store.isMultiPane)
const isActivePane = computed(() => store.activePaneId === paneId.value)
const paneFile = computed<IFileState | null>(() => store.getPaneActiveFile(paneId.value))
const paneMarkdown = computed(() => {
  if (paneFile.value) return paneFile.value.markdown
  return props.markdown ?? ''
})
const paneCursor = computed(() => paneFile.value?.cursor ?? props.cursor ?? null)
const paneMuyaIndexCursor = computed(() => paneFile.value?.muyaIndexCursor ?? props.muyaIndexCursor)
const paneSourceCode = computed(() =>
  paneFile.value
    ? usesSourceView(paneFile.value, store.isPaneSourceMode(paneId.value))
    : !!props.sourceCode
)
const effectiveSplitSourcePosition = computed(() =>
  preferences.editorLayout === 'split' && !isCodePath(paneFile.value?.pathname)
    ? (props.splitSourcePosition ?? preferences.splitSourcePosition)
    : undefined
)
const effectiveShowTabBar = computed(() => props.showTabBar || isMultiPane.value)
const bodyId = computed(() =>
  !isMultiPane.value && paneId.value === DEFAULT_ROOT_PANE_ID
    ? 'buffered-document-body'
    : `buffered-document-body-${paneId.value}`
)
const paneMinEditorWidth = computed(() =>
  isMultiPane.value ? MIN_PANE_WIDTH_PX : MIN_EDITOR_WIDTH
)

const embeddedImage = shallowRef<IEmbeddedImageEdit | null>(null)
const initialTab = shallowRef<EmbeddedTab>('preview')
function handleImage(image: IEmbeddedImageEdit, event?: MouseEvent) {
  if (paneFile.value) image = documentVideos(paneFile.value.id).edit(image)
  const open = (tab: EmbeddedTab) => {
    initialTab.value = tab
    embeddedImage.value = image
  }
  if (event?.type === 'dragstart') dragOriginal(image.src, image.name, image.kind)
  else if (event?.type === 'contextmenu') void showImageMenu(image, event, open).catch(error => reportImageError(error, image.kind))
  else open('preview')
}
const headingLink = shallowRef<HeadingLinkRequest | null>(null)
watch(headingLink, request => renderedEditor.value?.requestOutline(!!request && !request.file))
const largeFile = computed(() => usesMarkdownViewport(paneFile.value) ? paneFile.value ?? undefined : undefined)
const largeFileWindow = shallowRef<LargeFileSourceWindow>()
const largeFileSyntax = shallowRef<LargeFileSourceWindow['syntax']>()
const activeSourceWindow = computed(() =>
  largeFileWindow.value?.documentId === largeFile.value?.id ? largeFileWindow.value : undefined)
const largeFileMarkdown = ref('')
const largeFileScrollbar = ref<HTMLElement | null>(null)
const seekingFile = shallowRef<IFileState>()
const mountedBufferedId = ref<string>()
const bufferedOpening = computed(() => largeFile.value?.id !== mountedBufferedId.value ? largeFile.value : undefined)
const viewportFailure = computed(() => {
  const file = largeFile.value
  if (file && !file.bufferedMemory) {
    if (file.diskMissing) return t('largeFile.openMissing', { name: file.filename })
    if (file.diskConflict) return t('largeFile.openConflict', { name: file.filename })
  }
  return bufferedOpening.value ? t('largeFile.openFailed', { name: file?.filename }) : t('largeFile.refreshFailed')
})
const scrollProgress = ref(0)
let scrollbarDrag: { pointer: number; offset: number; track?: { top: number; travel: number } } | undefined
let appliedScrollbarTop: number | undefined
let scrollbarTravel = 0
let pendingOpenSeek: number | undefined
watch(() => largeFile.value?.id, id => {
  scrollProgress.value = 0
  scrollbarDrag = undefined
  appliedScrollbarTop = undefined
  pendingOpenSeek = undefined
  if (largeFileWindow.value?.documentId !== id) {
    largeFileWindow.value = undefined
    largeFileSyntax.value = undefined
  }
  if (seekingFile.value?.id !== id) seekingFile.value = undefined
  if (mountedBufferedId.value !== id) mountedBufferedId.value = undefined
}, { flush: 'sync' })
watch(() => paneSourceCode.value, () => {
  if (largeFile.value) mountedBufferedId.value = undefined
})
watch([largeFile, () => largeFile.value?.bufferedViewportStatus], ([file, status], [previous, priorStatus]) => {
  const bar = largeFileScrollbar.value
  if (!bar || file !== previous || !priorStatus || status) return
  // A native scroll started during refresh can be delivered after the new pages become editable.
  appliedScrollbarTop = undefined
  positionLargeFileScrollbar(bar)
}, { flush: 'sync' })
watch(largeFileScrollbar, (bar, _previous, onCleanup) => {
  appliedScrollbarTop = undefined
  scrollbarTravel = 0
  if (!bar) {
    if (scrollbarDrag) endScrollbarDrag()
    return
  }
  const measure = () => {
    scrollbarTravel = bar.scrollHeight - bar.clientHeight
    if (scrollbarDrag) scrollbarDrag.track = undefined
    else positionLargeFileScrollbar(bar)
  }
  measure()
  const observer = new ResizeObserver(measure)
  observer.observe(bar)
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })

function showLargeFileSource(view: LargeFileSourceWindow): void {
  if (view.documentId !== largeFile.value?.id) return
  largeFileMarkdown.value = view.markdown
  largeFileSyntax.value = view.syntax
  largeFileWindow.value = view
  void nextTick(() => {
    if (view !== activeSourceWindow.value || !paneSourceCode.value) return
    showLargeFileMounted(view.documentId)
    // The source viewport can take DOM focus once document opening releases inert.
    if (view.focus && isActivePane.value && !documentBody.value?.inert) sourceEditor.value?.focusBufferedWindow(view)
  })
}

function updateLargeFileSyntax(id: string, revision: number, syntax: LargeFileSourceWindow['syntax']): void {
  if (activeSourceWindow.value?.documentId === id && activeSourceWindow.value.revision === revision)
    largeFileSyntax.value = syntax
}

function showLargeFileMounted(id: string): void {
  if (id !== largeFile.value?.id) return
  mountedBufferedId.value = id
  if (pendingOpenSeek === undefined) return
  // The mount event fires before the editor finishes installing its scroll anchors.
  void nextTick(() => {
    if (id !== mountedBufferedId.value || pendingOpenSeek === undefined) return
    const progress = pendingOpenSeek
    pendingOpenSeek = undefined
    renderedEditor.value?.seekLargeFile(progress, true)
  })
}

function handlePaneWheel(event: WheelEvent, pane: HTMLElement, previous: number): void {
  renderedEditor.value?.largeFileWheel(event, pane, previous)
}

function editLargeFileSource(revision: number, markdown: string): void {
  renderedEditor.value?.editLargeFileSource(revision, markdown)
}
function selectBufferedSource(start: number, end: number): void {
  sourceEditor.value?.selectBufferedRange(start, end)
}
function forwardBufferedComposition(active: boolean, text?: string): void {
  renderedEditor.value?.largeFileComposition(active, text)
}

function rememberLargeFileSelection(revision: number, anchor: number, focus: number): void {
  renderedEditor.value?.rememberLargeFileSelection(revision, anchor, focus)
}

function showLargeFileProgress(id: string, progress: number): void {
  if (id !== largeFile.value?.id || scrollbarDrag || pendingOpenSeek !== undefined) return
  scrollProgress.value = progress
  const bar = largeFileScrollbar.value
  if (bar) positionLargeFileScrollbar(bar)
}

function showLargeFileSeeking(id: string, loading: boolean): void {
  if (id === largeFile.value?.id) seekingFile.value = loading ? largeFile.value : undefined
}

function positionLargeFileScrollbar(bar: HTMLElement): void {
  const top = scrollProgress.value * scrollbarTravel
  if (appliedScrollbarTop !== undefined && Math.abs(appliedScrollbarTop - top) < 1) return
  bar.scrollTop = top
  appliedScrollbarTop = bar.scrollTop
}

function scrollLargeFile(event: Event): void {
  const bar = largeFileScrollbar.value
  if (scrollbarDrag || !bar || event.currentTarget !== bar) return
  const max = bar.scrollHeight - bar.clientHeight
  if (max <= 0) return
  if (appliedScrollbarTop !== undefined && Math.abs(bar.scrollTop - Math.min(max, appliedScrollbarTop)) < 1) return
  appliedScrollbarTop = undefined
  seekFromScrollbar(bar.scrollTop / max)
}

function finishNativeSeek(): void {
  if (!scrollbarDrag) renderedEditor.value?.finishLargeFileSeek()
}

function seekFromScrollbar(progress: number, dragging = false): void {
  if (largeFile.value?.bufferedViewportStatus) return
  scrollProgress.value = Math.min(Math.max(progress, 0), 1)
  const bar = largeFileScrollbar.value
  // While captured, the visible thumb owns the position. Mirroring every
  // sample would force a scrollTop readback and dispatch extra scroll events.
  if (bar && !scrollbarDrag) positionLargeFileScrollbar(bar)
  if (bufferedOpening.value || pendingOpenSeek !== undefined) {
    pendingOpenSeek = scrollProgress.value
    return
  }
  renderedEditor.value?.seekLargeFile(scrollProgress.value, false, dragging)
}

function startScrollbarDrag(event: PointerEvent): void {
  if (largeFile.value?.bufferedViewportStatus) return
  const control = event.currentTarget as HTMLElement
  const thumb = control.firstElementChild
  if (event.button !== 0 || !event.isPrimary || !thumb) return
  if (renderedEditor.value?.hasScrollableSelection()) event.preventDefault()
  const bounds = thumb.getBoundingClientRect()
  scrollbarDrag = {
    pointer: event.pointerId,
    offset: event.target === thumb ? event.clientY - bounds.top : bounds.height / 2,
    track: scrollbarTrack(control, bounds.height)
  }
  control.setPointerCapture(event.pointerId)
  if (event.target !== thumb) moveScrollbarThumb(event)
}

function scrollbarTrack(control: HTMLElement, thumbHeight = control.firstElementChild?.getBoundingClientRect().height ?? 0) {
  const { top, height } = control.getBoundingClientRect()
  return { top, travel: height - thumbHeight }
}

function moveScrollbarThumb(event: PointerEvent): void {
  if (scrollbarDrag?.pointer !== event.pointerId) return
  if (!scrollbarDrag.track) scrollbarDrag.track = scrollbarTrack(event.currentTarget as HTMLElement)
  const { top, travel } = scrollbarDrag.track
  if (travel <= 0) return
  const progress = Math.min(Math.max((event.clientY - top - scrollbarDrag.offset) / travel, 0), 1)
  if (progress !== scrollProgress.value) seekFromScrollbar(progress, true)
}

function releaseScrollbarThumb(event: PointerEvent): void {
  if (scrollbarDrag?.pointer !== event.pointerId) return
  scrollbarDrag.track = undefined
  moveScrollbarThumb(event)
  endScrollbarDrag()
}

function cancelScrollbarDrag(event: PointerEvent): void {
  if (scrollbarDrag?.pointer !== event.pointerId) return
  scrollbarDrag = undefined
  pendingOpenSeek = undefined
  const bar = largeFileScrollbar.value
  if (bar) positionLargeFileScrollbar(bar)
  renderedEditor.value?.takeLargeFileScrollControl()
}

function finishScrollbarDrag(event: PointerEvent): void {
  if (scrollbarDrag?.pointer === event.pointerId) endScrollbarDrag()
}

function endScrollbarDrag(): void {
  scrollbarDrag = undefined
  appliedScrollbarTop = undefined
  const bar = largeFileScrollbar.value
  if (bar) positionLargeFileScrollbar(bar)
  renderedEditor.value?.finishLargeFileSeek()
}

function scrollbarKeydown(event: KeyboardEvent): void {
  const steps: Record<string, number> = { ArrowUp: -0.01, ArrowDown: 0.01, PageUp: -0.1, PageDown: 0.1, Home: -1, End: 1 }
  if (!Object.hasOwn(steps, event.key)) return
  event.preventDefault()
  seekFromScrollbar(scrollProgress.value + steps[event.key])
}

function scrollbarWheel(event: WheelEvent): void {
  seekFromScrollbar(scrollProgress.value + Math.sign(event.deltaY) * 0.01)
}
const documentBody = ref<HTMLElement | null>(null)
const loadingTab = computed(() => {
  const id = store.pendingTabSelections[paneId.value]
  if (!id) return undefined
  const file = store.tabs.find(tab => tab.id === id)
  return file && (usesMarkdownViewport(file) || file.markdown.length >= LARGE_TAB_MARKDOWN_CHARS) &&
    !isDrawingPath(file.pathname || file.filename) ? file : undefined
})
const currentDrawing = computed(() => !!paneFile.value && isDrawingPath(paneFile.value.pathname || paneFile.value.filename))
const codeFile = computed(() => isCodePath(paneFile.value?.pathname))
const showSplitPreview = computed(() => !!effectiveSplitSourcePosition.value && paneSourceCode.value && !currentDrawing.value)
const motion = useMotionPreferences()
const mainStore = useMainStore()
const illustratedTheme = inject(displayedTheme)
const experience = inject(displayedExperience)
const coverPicker = ref<InstanceType<typeof CoverPicker> | null>(null)
const coverTheme = computed(() => {
  const current = experience?.value ?? preferences.theme
  const id = typeof current === 'string' ? current : current.id
  const base = illustratedTheme?.value ?? themeBaseId(id)
  return plugins.value.installed.some(item => item.id === base) && hasCovers(base) ? { base, id } : null
})
const themeOptions = useExperience(() => experience?.value ?? preferences.theme)
const interaction = computed<ReturnType<typeof interactionSettings>>(previous =>
  interactionSettings(themeOptions.value, previous))
// Even short files can use the paged viewport. Only its loaded slice is reflected in paneMarkdown.
const largeDocument = computed(() =>
  (paneFile.value?.largeFileSizeBytes ?? 0) >= LARGE_FILE_PAGE_BYTES || paneMarkdown.value.length >= LARGE_TAB_MARKDOWN_CHARS
)
const splitPreviewView = ref<InstanceType<typeof SplitPreview> | null>(null)
let lastInteractionFile: string | undefined
let previousChapterSlot = 1
// The previous chapter is no longer measurable once Muya replaces the tab's document.
watch(() => paneFile.value?.id, () => {
  if (!coverTheme.value) return
  const host = documentBody.value?.querySelector<HTMLElement>('.split-preview-pane, .editor-wrapper')
  previousChapterSlot = host ? chapterSlot(host) : 1
})
const hasPaneDocument = computed(() => !!paneFile.value?.id)
const motionTarget = computed(() => {
  const body = documentBody.value
  const options = motion?.value
  if (!body || !options || !hasPaneDocument.value || currentDrawing.value || store.themeSampleOpen ||
      (options.themeMotionDisableLargeFiles && largeDocument.value)) return
  const split = showSplitPreview.value
  if (paneSourceCode.value && (!split || !splitPreviewView.value)) return
  const host = body.querySelector<HTMLElement>(split ? '.split-preview-pane' : '.editor-wrapper')
  const base = themeBaseId(illustratedTheme?.value ?? preferences.theme)
  return host ? { host, base, options, body, revision: plugins.value.installed.find(item => item.id === base)?.revision } : undefined
})

// The scene observes changes to its headings. Gestures and delayed rewards belong to one document.
watchPostEffect(onCleanup => {
  const target = motionTarget.value
  if (!target) return
  const { host, base, options, body } = target
  const effect = attachThemeMotion(host, base, options, body)
  if (!effect) return
  const stop = watch(() => mainStore.windowActive, effect.setActive, { immediate: true, flush: 'sync' })
  const stopDocument = watch(() => paneFile.value?.id, effect.changeDocument, { flush: 'post' })
  onCleanup(() => {
    stop()
    stopDocument()
    effect.dispose()
  })
})
watchPostEffect(onCleanup => {
  const previousFile = lastInteractionFile
  lastInteractionFile = paneFile.value?.id
  const target = motionTarget.value
  if (!target) return
  const { host, base, options } = target
  const id = experienceId(experience?.value ?? base)
  const actions = attachInteraction(host, id, interaction.value, cue => soundCue(id, cue),
    options.themeMotionReduce, options.themeMotionPauseTyping, () => isActivePane.value)
  if (!actions) return
  if (actions.bufferedScroll) {
    const stopScroll = watch(scrollProgress, actions.bufferedScroll, { immediate: true, flush: 'post' })
    onCleanup(stopScroll)
  }
  const stop = watch(() => mainStore.windowActive, actions.setActive, { immediate: true, flush: 'sync' })
  if (lastInteractionFile !== previousFile) actions.changeDocument?.(!!previousFile, previousChapterSlot)
  const stopFocus = watch(() => preferences.focus, enabled => {
    if (enabled) actions.focus?.()
  }, { flush: 'post' })
  const stopWriting = interaction.value.writing ? watch(
    [() => paneFile.value?.id, () => paneFile.value?.isSaved, () => Math.floor((paneFile.value?.wordCount?.character ?? 0) / 1000)],
    ([fileId, saved, count], [previousId, wasSaved, previous]) => {
      if (!isActivePane.value || fileId !== previousId) return
      if (saved && !wasSaved) actions.celebrate('save')
      if (!saved && count > previous) actions.celebrate('milestone')
    }) : undefined
  onCleanup(() => {
    stop()
    stopFocus?.()
    stopWriting?.()
    actions.dispose()
  })
})
const tableDialog = ref<InstanceType<typeof InsertTableDialog> | null>(null)
const formatToolbar = ref<InstanceType<typeof TopFormatToolbar> | null>(null)
const formatToolbarExpanded = computed({
  get: () => preferences.topFormatToolbarExpanded,
  set: (value: boolean) => preferences.SET_SINGLE_PREFERENCE({ type: 'topFormatToolbarExpanded', value })
})
const formatToolbarSaving = ref(false)
const formatToolbarUndoVisible = ref(false)
const formatToolbarFeedback = ref<HTMLElement | null>(null)
const formatToolbarUndoButton = ref<HTMLButtonElement | null>(null)
let formatToolbarUndoTimer: ReturnType<typeof setTimeout> | undefined
const showFormatToolbar = computed(() => preferences.showTopFormatToolbar && !preferences.focus && !!paneFile.value)
const canFormatDocument = computed(() => !!paneFile.value && !paneFile.value.readOnly &&
  !codeFile.value && !currentDrawing.value && !loadingTab.value && !bufferedOpening.value &&
  !seekingFile.value && !paneFile.value.modeChanging && !viewportEditingLocked(paneFile.value))
const formatToolbarActive = computed(() => showFormatToolbar.value && formatToolbarExpanded.value && canFormatDocument.value)
watch(() => preferences.showTopFormatToolbar, enabled => {
  if (enabled) hideFormatToolbarUndo()
}, { flush: 'sync' })
let focusedSource: HTMLElement | undefined
// Release inert before file-changed runs. CodeMirror keeps the same input across document swaps.
watch([documentBody, loadingTab, bufferedOpening], ([body, switchingTab, openingBuffer]) => {
  if (!body) return
  const loading = switchingTab ?? openingBuffer
  if (loading && !body.inert && showSplitPreview.value) {
    const focused = document.activeElement
    if (focused instanceof HTMLElement && body.contains(focused) && focused.closest('.source-code')) {
      focusedSource = focused
    }
  }
  body.inert = !!loading
  if (!loading && focusedSource) {
    const input = focusedSource
    focusedSource = undefined
    void nextTick(() => {
      if (!body.inert && input.isConnected && document.activeElement === document.body) input.focus({ preventScroll: true })
    })
  }
}, { flush: 'sync' })
const {
  sourceRatio: splitSourceRatio, leftRatio: leftPaneRatio, minPaneRatio, resizing: splitResizing,
  startResize: startSplitResize, moveResize: moveSplitResize, endResize: endSplitResize,
  resizeWithKeyboard: resizeSplitWithKeyboard
} = useSplitResize(documentBody, showSplitPreview, () => effectiveSplitSourcePosition.value === 'right')
const paneDrawingTabs = computed(() =>
  store.getPaneTabs(paneId.value).filter(file => isDrawingPath(file.pathname || file.filename))
)
const openedDrawings = shallowReactive(new Set<string>())
watch(() => paneFile.value?.id, id => {
  if (id && currentDrawing.value) openedDrawings.add(id)
}, { immediate: true })
watch(paneDrawingTabs, files => {
  for (const id of openedDrawings) if (!files.some(file => file.id === id)) openedDrawings.delete(id)
})
const sourceEditor = ref<InstanceType<typeof SourceCode> | null>(null)
// Wait for the initial text, but keep the same editor and its tab history during later window loads.
const showSourceEditor = computed(() => paneSourceCode.value && !currentDrawing.value &&
  (!largeFile.value || !!activeSourceWindow.value || !!sourceEditor.value))
watch(paneSourceCode, source => {
  if (!source) largeFileWindow.value = undefined
})
const renderedEditor = ref<InstanceType<typeof Editor> | null>(null)
const canActivateImmediately = (file: IFileState): boolean =>
  usesMarkdownViewport(file) ? renderedEditor.value?.isBufferedTabReady(file) ?? false : (paneSourceCode.value
    ? splitPreviewView.value?.canActivateImmediately?.(file) ?? false
    : renderedEditor.value?.canActivateImmediately(file) ?? false)
const prepareTabActivation: PrepareTabActivation = (file, isPending) => {
  if (usesMarkdownViewport(file)) return renderedEditor.value?.prewarmBufferedTab(file)
  return paneSourceCode.value ? splitPreviewView.value?.prepareTabActivation(file, isPending) :
    renderedEditor.value?.prepareTabActivation(file, isPending)
}
const stopHoverPrewarm = onTabHover(id => {
  if (store.getPaneIdForTab(id) !== paneId.value) return
  const file = store.tabs.find(tab => tab.id === id)
  if (file && !store.pendingTabSelections[paneId.value]) void renderedEditor.value?.prewarmBufferedTab(file)
})
onMounted(() => {
  setSplitTabActivation({ canActivateImmediately, prepareTabActivation }, paneId.value)
  renderedEditor.value?.setBufferedSourceAccess(
    () => sourceEditor.value?.getSourceScroller() ?? undefined,
    (x, y) => sourceEditor.value?.getBufferedPointerOffset(x, y),
    offset => sourceEditor.value?.getBufferedSourceAnchor(offset),
    () => sourceEditor.value?.stopEndFollow(),
    revision => sourceEditor.value?.getSourceSelection(revision)
  )
})
onBeforeUnmount(() => {
  stopHoverPrewarm()
  setSplitTabActivation(null, paneId.value)
  pauseFormatToolbarUndo()
})
const activeEditor = computed(() => paneSourceCode.value ? sourceEditor.value : renderedEditor.value)
const emojiTarget = shallowRef<EmojiRequest | null>(null)
watch([() => paneFile.value?.id, activeEditor, isActivePane], () => { emojiTarget.value = null })

function checkEmojiTrigger(event: Event) {
  if (event instanceof InputEvent && event.isComposing) return
  const data = (event as InputEvent | CompositionEvent).data
  if (!data || !/[情i]$/i.test(data)) return
  setTimeout(() => {
    if (!emojiTarget.value && isActivePane.value) emojiTarget.value = activeEditor.value?.emojiRequest() ?? null
  })
}
const formatToolbarState = computed(() => {
  if (!formatToolbarActive.value) return null
  const state = activeEditor.value?.formatToolbarState
  return renderedEditor.value?.canFormatViewportSelection() ? state ?? null : null
})

function insertTable(dimensions: { rows: number; columns: number }): void {
  if (!isActivePane.value || !canFormatDocument.value || !renderedEditor.value?.canFormatViewportSelection()) return
  if (paneSourceCode.value && !formatToolbarActive.value) return
  activeEditor.value?.runFormatToolbarAction({ kind: 'table', ...dimensions })
}

async function runFormatToolbarAction(action: ToolbarAction): Promise<void> {
  if (action.kind === 'footnote' && !preferences.footnote) {
    if (!formatToolbarState.value?.footnote) return
    const documentId = paneFile.value?.id
    const editor = activeEditor.value
    preferences.SET_SINGLE_PREFERENCE({ type: 'footnote', value: true })
    // Both editors refresh their Markdown parsers in preference watchers.
    await nextTick()
    if (paneFile.value?.id !== documentId || activeEditor.value !== editor || !preferences.footnote) return
  }
  if (formatToolbarActive.value && renderedEditor.value?.canFormatViewportSelection())
    activeEditor.value?.runFormatToolbarAction(action)
}

function pauseFormatToolbarUndo(): void {
  clearTimeout(formatToolbarUndoTimer)
}

function hideFormatToolbarUndo(): void {
  pauseFormatToolbarUndo()
  formatToolbarUndoVisible.value = false
}

function scheduleFormatToolbarUndo(): void {
  pauseFormatToolbarUndo()
  if (formatToolbarUndoVisible.value && !formatToolbarFeedback.value?.matches(':hover, :focus-within'))
    formatToolbarUndoTimer = setTimeout(hideFormatToolbarUndo, 8000)
}

async function setFormatToolbarVisibility(enabled: boolean, moveFocus: boolean): Promise<void> {
  if (formatToolbarSaving.value || preferences.showTopFormatToolbar === enabled) return
  formatToolbarSaving.value = true
  try {
    const result = await window.electron.ipcRenderer.invoke('mt::preferences::update', { showTopFormatToolbar: enabled })
    if (result.status !== 'persisted') throw new Error(result.reason)
    preferences.SET_USER_PREFERENCE({ showTopFormatToolbar: result.preferences.showTopFormatToolbar })
    if (!formatToolbarFeedback.value) return

    if (!enabled) {
      formatToolbarUndoVisible.value = true
      scheduleFormatToolbarUndo()
    }
    if (moveFocus) {
      await nextTick()
      if (enabled) formatToolbar.value?.focusCloseButton()
      else formatToolbarUndoButton.value?.focus({ preventScroll: true })
    }
  } catch {
    void notice.notify({ type: 'error', message: t('preferences.general.startup.failure') })
  } finally {
    formatToolbarSaving.value = false
  }
}

const readMarkdown = (id: string, revision?: number): string | undefined => activeEditor.value?.readMarkdown(id, revision)
const viewportRevision = () => activeEditor.value?.viewportRevision()
const refreshDrawingNote = (id: string) => renderedEditor.value?.refreshDrawingNote(id)
const drawingInsertion = (id: string) => activeEditor.value?.drawingInsertion(id)
const editMarkdown: EditMarkdown = (id, prepare, options) => {
  const view = activeEditor.value
  if (!view) throw new Error(t('batchMedia.changed'))
  view.editMarkdown(id, prepare, options)
}
const updateEmbeddedDrawing = (id: string, params: IUpdateEmbeddedDrawingParams): boolean =>
  paneSourceCode.value ? false : renderedEditor.value?.updateEmbeddedDrawing(id, params) ?? false
const chatEditor: DocumentChatEditor = {
  async read(id, maxBytes, options) {
    const file = store.tabs.find(tab => tab.id === id)
    if (!file) return
    const active = id === paneFile.value?.id
    if (active && usesMarkdownViewport(file)) {
      if (bufferedOpening.value) return
      return renderedEditor.value?.readChatMarkdown(id, maxBytes, options)
    }
    if (file.largeFileEdits !== undefined) {
      return window.electron.ipcRenderer.invoke('mt::large-file::chat-snapshot', id, file.largeFileEdits, maxBytes, options)
    }
    const source = (active && !usesMarkdownViewport(file) ? readMarkdown(id) : undefined) ?? file.markdown
    const snapshot = projectChatSnapshot(source, options)
    if (snapshot.markdown.length > maxBytes || jsonMarkdownBytes(snapshot.markdown) > maxBytes) return null
    return snapshot
  },
  viewport: (...args) => renderedEditor.value?.chatViewport(...args),
  async edit(id, before, after, section, isCurrent) {
    const view = renderedEditor.value
    if (!view) throw new Error('Document unavailable')
    return view.editChatMarkdown(id, before, after, section, isCurrent)
  }
}
function openInsertTableDialog(): void {
  if (formatToolbarState.value?.table) tableDialog.value?.open()
}
defineExpose({
  paneId,
  paneSourceCode,
  paneFile,
  showFormatToolbar,
  formatToolbarState,
  runFormatToolbarAction,
  openInsertTableDialog,
  drawingInsertion,
  editMarkdown,
  readMarkdown,
  viewportRevision,
  refreshDrawingNote,
  updateEmbeddedDrawing,
  chatEditor,
  bufferedOpening
})
const imageCounts = shallowRef({ embedded: 0, pending: 0 })
const imageCountsCache = new Map<string, { markdown: string; counts: { embedded: number; pending: number } }>()
const computeImageCounts = (markdown: string): { embedded: number; pending: number } => {
  const images = findDocumentImages(markdown).filter(image => !isDrawingReference(image.src))
  const pending = images.filter(image => !isInlineImage(image.src)).length
  return { embedded: images.length - pending, pending }
}
watch([() => paneFile.value?.id, () => paneMarkdown.value, codeFile], ([id, markdown], previous, onCleanup) => {
  if (!id || codeFile.value || currentDrawing.value || (largeFile.value && !largeFile.value.bufferedDocumentComplete)) {
    imageCounts.value = { embedded: 0, pending: 0 }
    return
  }
  const text = markdown ?? ''
  const cached = imageCountsCache.get(id)
  if (cached && cached.markdown === text) {
    imageCounts.value = cached.counts
    return
  }
  // Never run a synchronous micromark full-document scan on the tab-switch click stack.
  const refresh = () => {
    const counts = computeImageCounts(text)
    imageCountsCache.set(id, { markdown: text, counts })
    if (paneFile.value?.id === id && (paneMarkdown.value ?? '') === text) {
      imageCounts.value = counts
    }
  }
  if (id !== previous?.[0]) {
    if (typeof requestIdleCallback === 'function') {
      const handle = requestIdleCallback(refresh, { timeout: 200 })
      onCleanup(() => cancelIdleCallback(handle))
    } else {
      const timer = setTimeout(refresh, 0)
      onCleanup(() => clearTimeout(timer))
    }
  } else {
    const timer = setTimeout(refresh, 160)
    onCleanup(() => clearTimeout(timer))
  }
}, { immediate: true })

const busy = sharedImageEmbedBusy
const ready = sharedImageEmbedReady
const mediaMenuItems = computed(() => {
  const tab = paneFile.value
  if (!tab || codeFile.value || currentDrawing.value) return []
  const conversion = documentMediaMenuItem(tab, busy.has(tab.id))
  const count = imageCounts.value.pending
  if (!count) return [conversion]
  return [{
    id: 'embedDocumentImages',
    label: t('documentImages.convertAll', { count }),
    enabled: conversion.enabled,
    click: () => { if (tab.id === paneFile.value?.id) void convertCurrentImages() }
  }, conversion]
})

function showBackgroundMenu(event: MouseEvent) {
  const tab = paneFile.value
  if (!tab || currentDrawing.value || !isDocumentBackground(event)) return
  event.preventDefault()
  popupContextMenu([...getDocumentLocationMenuItems(tab), { type: 'separator' }, ...mediaMenuItems.value], {
    x: event.clientX, y: event.clientY
  })
}

async function convertCurrentImages() {
  const tab = paneFile.value
  if (!tab || tab.readOnly || tab.modeChanging || busy.has(tab.id)) return
  store.flushActiveEditor({ paneId: paneId.value, documentId: tab.id })
  const sources = findDocumentImages(tab.markdown).map(image => image.src).filter(src => !isInlineImage(src) && !isDrawingReference(src))
  if (!sources.length) return
  const { id, pathname } = tab
  busy.add(id)
  try {
    const converted = await embedDocumentImages(sources, tab)
    if (converted.size && store.tabs.some(file => file.id === id)) ready.set(id, { pathname, converted })
  } finally {
    busy.delete(id)
  }
}

// A tab can change editors during a download. Commit through its live editor so undo and concurrent typing survive.
watch([() => paneFile.value, () => paneSourceCode.value ? sourceEditor.value : renderedEditor.value,
  () => paneFile.value && ready.get(paneFile.value.id)], ([tab, view, result]) => {
  if (!tab || !view || !result) return
  ready.delete(tab.id)
  if (!tab.readOnly && !tab.modeChanging && tab.pathname === result.pathname) {
    view.editMarkdown(tab.id, markdown => imageDestinationEdits(markdown, result.converted))
  }
}, { flush: 'post' })
watch(() => store.tabs.map(tab => tab.id), ids => {
  const live = new Set(ids)
  for (const id of ready.keys()) if (!live.has(id)) ready.delete(id)
  for (const id of imageCountsCache.keys()) if (!live.has(id)) imageCountsCache.delete(id)
})
const progress = computed(() => {
  const totals = { completed: 0, total: 0, failed: 0 }
  for (const job of imagePasteJobs) {
    if (!job.visible || job.tabId !== paneFile.value?.id) continue
    totals.completed += job.completed
    totals.total += job.total
    totals.failed += job.failed
  }
  return totals
})
watch([() => paneSourceCode.value, () => paneFile.value?.id, () => paneFile.value?.readOnly], () => {
  embeddedImage.value = null
  headingLink.value = null
})

</script>

<style scoped>
.editor-footer {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: none;
}
.format-toolbar-feedback {
  position: absolute;
  inset-block-end: calc(100% + 52px);
  left: 50%;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: calc(100% - 24px);
  width: max-content;
  color: var(--editorColor80);
  font-size: 12px;
  overflow-wrap: anywhere;
  transform: translateX(-50%);
  pointer-events: none;
}
.format-toolbar-feedback-visible {
  padding: 4px 6px 4px 10px;
  border: 1px solid var(--floatBorderColor);
  border-radius: 7px;
  background: var(--floatBgColor);
  pointer-events: auto;
}
.format-toolbar-feedback button {
  min-height: 24px;
  padding: 2px 6px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--themeColor);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.format-toolbar-feedback button:is(:hover, :focus-visible) {
  background: var(--floatHoverColor);
}
@media (pointer: coarse) {
  .format-toolbar-feedback button {
    min-width: 44px;
    min-height: 44px;
  }
}
.editor-with-tabs {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  container-type: inline-size;
  display: flex;
  flex-direction: column;

  overflow: hidden;
  background: var(--editorBgColor);
  & > .container {
    display: flex;
    position: relative;
    min-height: 0;
    flex: 1;
    overflow-x: auto;
    overflow-y: hidden;
  }
}
.document-body {
  position: relative;
  flex: 1;
  min-width: var(--editor-min-width);
  container-type: inline-size;
  height: 100%;
  overflow: hidden;
}
.document-body.awaiting-mount {
  opacity: 0;
}
.document-body[data-offscreen-selection] :deep(.mu-editor),
.document-body[data-offscreen-selection] :deep(.cm-content) {
  caret-color: transparent !important;
}
.document-body[data-offscreen-selection] :deep(.cm-cursorLayer) {
  visibility: hidden;
}
.large-file-scroll-track {
  --scroll-thumb-height: 18px;
  position: relative;
  z-index: 4;
  flex: 0 0 8px;
  background: var(--floatHoverColor);
  user-select: none;
}
.large-file-scrollbar, .large-file-scroll-control {
  position: absolute;
  inset: 0;
}
.large-file-scrollbar {
  overflow: hidden scroll;
  scrollbar-width: none;
}
.large-file-scrollbar > div {
  width: 1px;
  height: 8000000px;
}
.large-file-scroll-control {
  container-type: size;
  touch-action: none;
}
.large-file-scroll-control:focus-visible {
  outline: 1px solid var(--themeColor);
  outline-offset: -1px;
}
.large-file-scroll-thumb {
  position: absolute;
  top: 0;
  inset-inline: 0;
  height: var(--scroll-thumb-height);
  background: var(--editorColor30);
}
.large-file-scroll-control:hover .large-file-scroll-thumb,
.large-file-scroll-control:active .large-file-scroll-thumb {
  background: var(--editorColor50);
}
.large-file-document :deep(.split-preview::-webkit-scrollbar:vertical) {
  display: none;
}
.split-view {
  --split-source-width: calc((100% - 1px) * var(--split-source-ratio, 0.5));
  display: grid;
  grid-template-columns: var(--split-source-width) 1px minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  grid-template-areas: 'source divider preview';
  direction: ltr;
  background: var(--editorColor10);
}
.split-view.source-right {
  grid-template-columns: minmax(0, 1fr) 1px var(--split-source-width);
  grid-template-areas: 'preview divider source';
}
.split-view > .source-code {
  grid-area: source;
}
.split-view > .split-preview-pane {
  grid-area: preview;
  background: var(--editorBgColor);
}
.split-resize-handle {
  position: relative;
  z-index: 2;
  grid-area: divider;
  justify-self: center;
  width: 11px;
  cursor: col-resize;
  touch-action: none;
}
.split-resize-handle::before {
  position: absolute;
  inset: 0 5px;
  background: var(--editorColor10);
  content: '';
}
.split-resize-handle:hover::before,
.split-resize-handle:focus-visible::before,
.split-resizing > .split-resize-handle::before {
  background: var(--themeColor);
}
.split-resize-handle:focus-visible::before {
  inset-inline: 4px;
}
.split-resizing {
  cursor: col-resize;
  user-select: none;
}
.document-loading {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: grid;
  place-items: center;
  padding: 24px;
  background: var(--editorBgColor);
  color: var(--editorColor60);
  font-size: 13px;
  overflow-wrap: anywhere;
  text-align: center;
}
.document-opening {
  pointer-events: none;
}
.document-loading.document-seeking {
  align-items: end;
  background: transparent;
  color: var(--editorColor);
  pointer-events: none;
}
.document-seeking-message {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--floatBgColor);
  box-shadow: var(--floatShadow);
}
.document-loading.document-refresh {
  pointer-events: auto;
  z-index: 4;
}
.document-seeking-cancel {
  pointer-events: auto;
}
.document-seeking-spinner {
  flex: 0 0 16px;
  height: 16px;
  box-sizing: border-box;
  border: 2px solid var(--editorColor30);
  border-top-color: var(--editorColor);
  border-radius: 50%;
  animation: document-seeking-spin 0.8s linear infinite;
}
@keyframes document-seeking-spin {
  to { transform: rotate(360deg); }
}
@media (prefers-reduced-motion: reduce) {
  .document-seeking-spinner { animation: none; }
}
</style>

<style>
.mu-embedded-image:not(.mu-embedded-picture),
.embedded-image-chip {
  display: inline-flex;
  align-items: center;
  border: 1px solid;
  border-radius: 4px;
  padding: 0.1em 0.45em;
  font: 0.85em var(--codeFontFamily, monospace);
  vertical-align: middle;
  cursor: pointer;
}
.mu-embedded-image:not(.mu-embedded-picture) {
  border-color: var(--editorColor10);
  background: var(--floatHoverColor);
  color: var(--editorColor);
  flex-direction: column;
  max-width: 100%;
}
.embedded-image-chip {
  color: inherit;
  border-color: color-mix(in srgb, currentColor 25%, transparent);
  background: color-mix(in srgb, currentColor 8%, transparent);
}
.mu-embedded-video video {
  max-width: 100%;
  max-height: 36vh;
  object-fit: contain;
  cursor: default;
}
.mu-embedded-video > button {
  max-width: 100%;
  border: 0;
  padding: 0.15em 0.4em;
  background: transparent;
  color: inherit;
  font: inherit;
  overflow-wrap: anywhere;
  cursor: grab;
}
.mu-embedded-video > button:is(:hover, :focus-visible) {
  text-decoration: underline;
}
</style>
