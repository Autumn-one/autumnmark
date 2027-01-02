<template>
  <div
    class="editor-workspace-root"
    :class="{ 'study-focus': layoutStore.studyFocus, 'is-multi-pane': isMultiPane, 'is-resizing-panes': !!activeDividerDrag, 'dragging-tab': tabDragState.active }"
  >
    <top-format-toolbar
      v-if="isMultiPane && sharedShowFormatToolbar && formatToolbarExpanded"
      ref="sharedFormatToolbar"
      v-model:expanded="formatToolbarExpanded"
      :document-id="activePaneRef?.paneFile?.id"
      docked
      :html-enabled="preferences.isHtmlEnabled"
      :footnote-enabled="preferences.footnote"
      :saving-visibility="formatToolbarSaving"
      :state="sharedFormatToolbarState"
      :composing="activePaneRef?.formatToolbarComposing"
      :source="activePaneRef?.paneSourceCode"
      :read-only="activePaneRef?.paneFile?.readOnly"
      @action="runSharedFormatToolbarAction"
      @insert-table="activePaneRef?.openInsertTableDialog()"
      @disable="setFormatToolbarVisibility(false, $event)"
    />
    <div
      ref="viewportEl"
      class="pane-viewport"
    >
      <div
        ref="stageEl"
        class="pane-stage"
        :style="stageStyle"
      >
        <div
          v-for="leaf in orderedLeaves"
          :key="leaf.id"
          :ref="(el) => setPaneSlotEl(leaf.id, el as HTMLElement | null)"
          class="editor-pane-slot"
          :class="{
            active: leaf.id === activePaneId,
            inactive: isMultiPane && leaf.id !== activePaneId,
            'multi-pane': isMultiPane
          }"
          :data-pane-id="leaf.id"
          :style="paneSlotStyle(leaf.id)"
          @pointerdown.capture="handlePanePointerDown(leaf.id, $event)"
          @focusin.capture="handlePaneActivate(leaf.id)"
        >
          <editor-with-tabs
            :ref="(el) => setPaneComponentRef(leaf.id, el as PaneInstance | null)"
            :pane-id="leaf.id"
            :is-multi-pane="isMultiPane"
            :hosted-top-format-toolbar="isMultiPane"
            :show-tab-bar="showTabBar"
            :text-direction="textDirection"
            :platform="platform"
            :split-source-position="splitSourcePosition"
            :can-insert-drawing="canInsertDrawing"
            :insert-drawing="insertDrawing"
          >
            <template
              v-if="leaf.id === activePaneId"
              #document-actions
            >
              <slot name="document-actions" />
            </template>
          </editor-with-tabs>
          <div
            v-if="dropOverlayZone(leaf.id)"
            class="pane-drop-overlay"
            :class="`zone-${dropOverlayZone(leaf.id)}`"
            aria-hidden="true"
          />
        </div>

        <template v-if="isMultiPane">
          <div
            v-for="divider in pixelLayout.dividers"
            :key="`${divider.splitId}:${divider.index}`"
            class="pane-split-divider"
            :class="[
              divider.direction,
              { resizing: isDividerActive(divider) }
            ]"
            :style="dividerStyle(divider)"
            role="separator"
            tabindex="0"
            :aria-orientation="divider.direction === 'horizontal' ? 'vertical' : 'horizontal'"
            :aria-label="t('preferences.editor.layout.resizePanes')"
            :aria-valuemin="10"
            :aria-valuemax="90"
            :aria-valuenow="Math.round((divider.leadingRatio / Math.max(divider.pairRatioSum, 0.001)) * 100)"
            @pointerdown="startDividerResize($event, divider)"
            @pointermove="moveDividerResize"
            @pointerup="endDividerResize"
            @pointercancel="endDividerResize"
            @lostpointercapture="endDividerResize"
            @dblclick.prevent="equalizeDivider(divider)"
            @keydown="resizeDividerWithKeyboard($event, divider)"
          />
        </template>
      </div>
    </div>

    <div
      v-if="isMultiPane"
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

    <Teleport to="body">
      <div
        v-if="tabDragState.active"
        class="tab-drag-ghost"
        :style="{
          transform: `translate3d(${tabDragState.clientX + 12}px, ${tabDragState.clientY + 12}px, 0)`
        }"
        aria-hidden="true"
      >
        {{ tabDragState.label }}
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowReactive, watch } from 'vue'
import {
  computePixelPaneLayout,
  type PaneDropZone,
  type PixelSplitDividerRect
} from '@shared/editorPanes'
import type { UserPreferences } from '@shared/types/preferences'
import type { EditMarkdown } from '@shared/markdownEdits'
import type { DocumentChatEditor } from '@shared/documentChat'
import type { IUpdateEmbeddedDrawingParams } from '@muyajs/core'
import { useLayoutStore } from '@/store/layout'
import { useEditorStore } from '@/store/editor'
import { usePreferencesStore } from '@/store/preferences'
import { registerPaneBody, tabDragState } from '@/services/tabDrag'
import notice from '@/services/notification'
import { t } from '@/i18n'
import EditorWithTabs from './index.vue'
import TopFormatToolbar from './topFormatToolbar.vue'
import type { ToolbarRequest } from './formatToolbarCommands'

type PaneInstance = InstanceType<typeof EditorWithTabs>

defineProps<{
  splitSourcePosition?: UserPreferences['splitSourcePosition']
  showTabBar: boolean
  textDirection: string
  platform: string
  canInsertDrawing: (id: string) => boolean
  insertDrawing: (id: string, path: string, content?: string) => Promise<boolean>
}>()

const editorStore = useEditorStore()
const layoutStore = useLayoutStore()
onMounted(() => {
  const stop = window.electron.ipcRenderer.on('mt::study::selection', (_event, type, text) => {
    void import('@pro/study').then(({ useStudyStore }) => useStudyStore().fromSelection(type, text))
  })
  stopSelection = stop
})
let stopSelection: (() => void) | undefined
onBeforeUnmount(() => stopSelection?.())
watch(() => editorStore.currentFile?.isLearningCenter, active => {
  if (!active) layoutStore.studyFocus = false
})
const preferences = usePreferencesStore()

const viewportEl = ref<HTMLElement | null>(null)
const stageEl = ref<HTMLElement | null>(null)
const viewportWidth = ref(0)
const viewportHeight = ref(0)
let viewportResizeObserver: ResizeObserver | null = null
const paneRefs = shallowReactive(new Map<string, PaneInstance>())
const slotCleanups = new Map<string, () => void>()

const updateViewportSize = (rect?: DOMRectReadOnly): void => {
  const el = viewportEl.value
  if (!el) return
  // Rounded client sizes can toggle scrollbars on alternate frames at fractional zoom.
  viewportWidth.value = rect?.width ?? el.clientWidth
  viewportHeight.value = rect?.height ?? el.clientHeight
}

onMounted(() => {
  updateViewportSize()
  if (viewportEl.value && typeof ResizeObserver !== 'undefined') {
    viewportResizeObserver = new ResizeObserver(([entry]) => updateViewportSize(entry?.contentRect))
    viewportResizeObserver.observe(viewportEl.value)
  }
})

const setPaneComponentRef = (paneId: string, instance: PaneInstance | null): void => {
  if (instance) paneRefs.set(paneId, instance)
  else paneRefs.delete(paneId)
}

const setPaneSlotEl = (paneId: string, element: HTMLElement | null): void => {
  slotCleanups.get(paneId)?.()
  slotCleanups.delete(paneId)
  if (!element) return
  const release = registerPaneBody(paneId, element)
  slotCleanups.set(paneId, release)
}

const isMultiPane = computed(() => editorStore.isMultiPane)
const activePaneId = computed(() => editorStore.activePaneId)
// Stable ID order prevents DOM re-insertion (which resets scroll/focus) when splitting left/top.
const orderedLeaves = computed(() =>
  [...editorStore.paneLeaves].sort((a, b) => a.id.localeCompare(b.id))
)
const pixelLayout = computed(() =>
  computePixelPaneLayout(
    editorStore.paneLayout.root,
    viewportWidth.value,
    viewportHeight.value
  )
)
const rectByPaneId = computed(() => {
  const map = new Map<string, { left: number; top: number; width: number; height: number }>()
  for (const rect of pixelLayout.value.leaves) {
    map.set(rect.paneId, rect)
  }
  return map
})
const stageStyle = computed(() =>
  isMultiPane.value
    ? {
        width: pixelLayout.value.stageWidth > viewportWidth.value ? `${pixelLayout.value.stageWidth}px` : '100%',
        height: pixelLayout.value.stageHeight > viewportHeight.value ? `${pixelLayout.value.stageHeight}px` : '100%'
      }
    : undefined
)

const paneSlotStyle = (paneId: string): Record<string, string> => {
  if (!isMultiPane.value) {
    return {
      left: '0%',
      top: '0%',
      width: '100%',
      height: '100%'
    }
  }
  const rect = rectByPaneId.value.get(paneId)
  if (!rect) {
    return { left: '0%', top: '0%', width: '100%', height: '100%' }
  }
  return {
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`
  }
}

const dividerStyle = (divider: PixelSplitDividerRect): Record<string, string> => {
  if (divider.direction === 'horizontal') {
    return {
      left: `${divider.left}px`,
      top: `${divider.top}px`,
      height: `${divider.height}px`
    }
  }
  return {
    left: `${divider.left}px`,
    top: `${divider.top}px`,
    width: `${divider.width}px`
  }
}

const dropOverlayZone = (paneId: string): PaneDropZone | null => {
  if (!tabDragState.active || tabDragState.target?.kind !== 'pane') return null
  return tabDragState.target.paneId === paneId ? tabDragState.target.zone : null
}

const handlePanePointerDown = (paneId: string, event: PointerEvent): void => {
  if (event.button === 0 && event.target instanceof Element && event.target.closest('.editor-tabs li[data-id]') &&
    !event.target.closest('button')) return
  editorStore.CANCEL_PENDING_EDITOR_FOCUS()
  handlePaneActivate(paneId)
}

const handlePaneActivate = (paneId: string): void => {
  if (editorStore.activePaneId !== paneId) {
    editorStore.FOCUS_PANE(paneId)
  }
}

interface ActiveDividerDrag {
  pointerId: number
  handle: HTMLElement
  splitId: string
  index: number
  direction: 'horizontal' | 'vertical'
  previousPos: number
  leadingRatio: number
  pairRatioSum: number
  splitSpanPx: number
  minLeadingRatio: number
  minTrailingRatio: number
  baseSizes: number[]
}

const activeDividerDrag = ref<ActiveDividerDrag | null>(null)
let resizeFrame: number | undefined

const isDividerActive = (divider: PixelSplitDividerRect): boolean =>
  activeDividerDrag.value?.splitId === divider.splitId &&
  activeDividerDrag.value?.index === divider.index

const commitDividerRatio = (drag: ActiveDividerDrag): void => {
  drag.baseSizes[drag.index] = drag.leadingRatio
  drag.baseSizes[drag.index + 1] = drag.pairRatioSum - drag.leadingRatio
  editorStore.RESIZE_SPLIT(
    drag.splitId,
    drag.index,
    drag.leadingRatio,
    drag.minLeadingRatio,
    drag.minTrailingRatio,
    [...drag.baseSizes]
  )
}

const flushDividerResize = (): void => {
  resizeFrame = undefined
  if (activeDividerDrag.value) commitDividerRatio(activeDividerDrag.value)
}

const stopDividerResize = (): void => {
  const drag = activeDividerDrag.value
  if (!drag) return
  if (resizeFrame !== undefined) {
    cancelAnimationFrame(resizeFrame)
    flushDividerResize()
  }
  activeDividerDrag.value = null
  if (drag.handle.hasPointerCapture(drag.pointerId)) {
    drag.handle.releasePointerCapture(drag.pointerId)
  }
}

const computeMinRatios = (
  divider: PixelSplitDividerRect
): { splitSpanPx: number; minLeadingRatio: number; minTrailingRatio: number } => {
  const splitSpanPx = Math.max(1, divider.splitSpanPx)
  return {
    splitSpanPx,
    minLeadingRatio: Math.max(0.08, divider.minLeadingPx / splitSpanPx),
    minTrailingRatio: Math.max(0.08, divider.minTrailingPx / splitSpanPx)
  }
}

const startDividerResize = (event: PointerEvent, divider: PixelSplitDividerRect): void => {
  const handle = event.currentTarget
  if (activeDividerDrag.value || event.button !== 0 || !event.isPrimary || !(handle instanceof HTMLElement)) return
  const { splitSpanPx, minLeadingRatio, minTrailingRatio } = computeMinRatios(divider)
  activeDividerDrag.value = {
    pointerId: event.pointerId,
    handle,
    splitId: divider.splitId,
    index: divider.index,
    direction: divider.direction,
    previousPos: divider.direction === 'horizontal' ? event.clientX : event.clientY,
    leadingRatio: divider.leadingRatio,
    pairRatioSum: divider.pairRatioSum,
    splitSpanPx,
    minLeadingRatio,
    minTrailingRatio,
    baseSizes: [...divider.effectiveSizes]
  }
  handle.setPointerCapture(event.pointerId)
  handle.focus({ preventScroll: true })
  event.preventDefault()
}

const moveDividerResize = (event: PointerEvent): void => {
  const drag = activeDividerDrag.value
  if (!drag || event.pointerId !== drag.pointerId) return
  const pos = drag.direction === 'horizontal' ? event.clientX : event.clientY
  const delta = pos - drag.previousPos
  if (delta === 0) return
  drag.previousPos = pos
  const maxLeading = drag.pairRatioSum - Math.min(drag.minTrailingRatio, drag.pairRatioSum / 2)
  const minLeading = Math.min(drag.minLeadingRatio, drag.pairRatioSum / 2)
  drag.leadingRatio = Math.max(minLeading, Math.min(maxLeading, drag.leadingRatio + delta / drag.splitSpanPx))
  resizeFrame ??= requestAnimationFrame(flushDividerResize)
}

const endDividerResize = (event: PointerEvent): void => {
  if (event.pointerId === activeDividerDrag.value?.pointerId) {
    stopDividerResize()
  }
}

const equalizeDivider = (divider: PixelSplitDividerRect): void => {
  editorStore.EQUALIZE_SPLIT(divider.splitId)
}

const resizeDividerWithKeyboard = (event: KeyboardEvent, divider: PixelSplitDividerRect): void => {
  const { splitSpanPx, minLeadingRatio, minTrailingRatio } = computeMinRatios(divider)
  const step = (event.shiftKey ? 48 : 16) / splitSpanPx
  const isHorizontal = divider.direction === 'horizontal'
  let nextLeading: number | null = null

  if ((isHorizontal && event.key === 'ArrowLeft') || (!isHorizontal && event.key === 'ArrowUp')) {
    nextLeading = divider.leadingRatio - step
  } else if ((isHorizontal && event.key === 'ArrowRight') || (!isHorizontal && event.key === 'ArrowDown')) {
    nextLeading = divider.leadingRatio + step
  } else if (event.key === 'Home') {
    nextLeading = minLeadingRatio
  } else if (event.key === 'End') {
    nextLeading = divider.pairRatioSum - minTrailingRatio
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    equalizeDivider(divider)
    return
  }

  if (nextLeading !== null) {
    event.preventDefault()
    editorStore.RESIZE_SPLIT(
      divider.splitId,
      divider.index,
      nextLeading,
      minLeadingRatio,
      minTrailingRatio,
      [...divider.effectiveSizes]
    )
  }
}

// Shared top format toolbar for multi-pane mode.
const activePaneRef = computed<PaneInstance | undefined>(() => paneRefs.get(activePaneId.value))
const sharedFormatToolbar = ref<InstanceType<typeof TopFormatToolbar> | null>(null)
const formatToolbarExpanded = computed({
  get: () => preferences.topFormatToolbarExpanded,
  set: (value: boolean) => preferences.SET_SINGLE_PREFERENCE({ type: 'topFormatToolbarExpanded', value })
})
const formatToolbarSaving = ref(false)
const formatToolbarUndoVisible = ref(false)
const formatToolbarFeedback = ref<HTMLElement | null>(null)
const formatToolbarUndoButton = ref<HTMLButtonElement | null>(null)
let formatToolbarUndoTimer: ReturnType<typeof setTimeout> | undefined

const sharedShowFormatToolbar = computed(() => Boolean(activePaneRef.value?.showFormatToolbar))
const sharedFormatToolbarState = computed(() => activePaneRef.value?.formatToolbarState ?? null)

const runSharedFormatToolbarAction = (action: ToolbarRequest): void => {
  void activePaneRef.value?.runFormatToolbarAction(action)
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
  if (formatToolbarUndoVisible.value && !formatToolbarFeedback.value?.matches(':hover, :focus-within')) {
    formatToolbarUndoTimer = setTimeout(hideFormatToolbarUndo, 8000)
  }
}

watch(() => preferences.showTopFormatToolbar, enabled => {
  if (enabled) hideFormatToolbarUndo()
}, { flush: 'sync' })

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
      if (enabled) sharedFormatToolbar.value?.focusCloseButton()
      else formatToolbarUndoButton.value?.focus({ preventScroll: true })
    }
  } catch {
    void notice.notify({ type: 'error', message: t('preferences.general.startup.failure') })
  } finally {
    formatToolbarSaving.value = false
  }
}

// Route document-targeted operations to the pane currently hosting that document.
const paneRefForDocument = (id?: string): PaneInstance | undefined => {
  if (id) {
    const ownerPaneId = editorStore.getPaneIdForTab(id)
    if (ownerPaneId) {
      const owner = paneRefs.get(ownerPaneId)
      if (owner?.paneFile?.id === id) return owner
    }
    for (const pane of paneRefs.values()) {
      if (pane.paneFile?.id === id) return pane
    }
  }
  return activePaneRef.value
}

const readMarkdown = (id: string, revision?: number): string | undefined =>
  paneRefForDocument(id)?.readMarkdown(id, revision)
const viewportRevision = (id?: string) => paneRefForDocument(id)?.viewportRevision()
const refreshDrawingNote = (id: string) => paneRefForDocument(id)?.refreshDrawingNote(id)
const drawingInsertion = (id: string) => paneRefForDocument(id)?.drawingInsertion(id)
const editMarkdown: EditMarkdown = (id, prepare, options) => {
  const pane = paneRefForDocument(id)
  if (!pane) throw new Error(t('batchMedia.changed'))
  pane.editMarkdown(id, prepare, options)
}
const updateEmbeddedDrawing = (id: string, params: IUpdateEmbeddedDrawingParams): boolean =>
  paneRefForDocument(id)?.updateEmbeddedDrawing(id, params) ?? false
const chatEditor: DocumentChatEditor = {
  read: async(id, maxBytes, options) => paneRefForDocument(id)?.chatEditor.read(id, maxBytes, options),
  viewport: (...args) => paneRefForDocument(args[0])?.chatEditor.viewport(...args),
  async edit(id, before, after, section, isCurrent) {
    const pane = paneRefForDocument(id)
    if (!pane) throw new Error('Document unavailable')
    return pane.chatEditor.edit(id, before, after, section, isCurrent)
  }
}
const bufferedOpening = computed(() => activePaneRef.value?.bufferedOpening)

onBeforeUnmount(() => {
  viewportResizeObserver?.disconnect()
  viewportResizeObserver = null
  stopDividerResize()
  pauseFormatToolbarUndo()
  for (const cleanup of slotCleanups.values()) cleanup()
  slotCleanups.clear()
})

defineExpose({
  drawingInsertion,
  editMarkdown,
  readMarkdown,
  viewportRevision,
  refreshDrawingNote,
  updateEmbeddedDrawing,
  chatEditor,
  bufferedOpening
})
</script>

<style scoped>
.editor-workspace-root {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--editorBgColor);
}

.editor-workspace-root.is-resizing-panes {
  user-select: none;
}

.pane-viewport {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: auto;
}

.pane-stage {
  position: relative;
  overflow: hidden;
  width: 100%;
  height: 100%;
}

.editor-pane-slot {
  position: absolute;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  box-sizing: border-box;
  overflow: hidden;
}

.pane-split-divider {
  position: absolute;
  z-index: 6;
  touch-action: none;
}

.pane-split-divider.horizontal {
  width: 9px;
  transform: translateX(-50%);
  cursor: col-resize;
}

.pane-split-divider.vertical {
  height: 9px;
  transform: translateY(-50%);
  cursor: row-resize;
}

.pane-split-divider::before {
  content: '';
  position: absolute;
  background: var(--editorColor10);
  transition: background-color 0.12s ease;
}

.pane-split-divider.horizontal::before {
  inset: 0 4px;
}

.pane-split-divider.vertical::before {
  inset: 4px 0;
}

.pane-split-divider:hover::before,
.pane-split-divider:focus-visible::before,
.pane-split-divider.resizing::before {
  background: var(--themeColor);
}

.pane-split-divider:focus-visible {
  outline: none;
}

.pane-split-divider.horizontal:focus-visible::before {
  inset: 0 3px;
}

.pane-split-divider.vertical:focus-visible::before {
  inset: 3px 0;
}

.pane-drop-overlay {
  position: absolute;
  z-index: 15;
  pointer-events: none;
  background: color-mix(in srgb, var(--themeColor) 16%, transparent);
  border: 2px solid color-mix(in srgb, var(--themeColor) 70%, transparent);
  border-radius: 6px;
  box-sizing: border-box;
  transition: inset 0.08s ease-out;
}

.pane-drop-overlay.zone-center {
  inset: 6px;
}

.pane-drop-overlay.zone-left {
  inset: 6px 50% 6px 6px;
}

.pane-drop-overlay.zone-right {
  inset: 6px 6px 6px 50%;
}

.pane-drop-overlay.zone-top {
  inset: 6px 6px 50% 6px;
}

.pane-drop-overlay.zone-bottom {
  inset: 50% 6px 6px 6px;
}

.format-toolbar-feedback {
  position: absolute;
  bottom: 56px;
  left: 50%;
  z-index: 10;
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
</style>

<style>
.tab-drag-ghost {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 9999;
  pointer-events: none;
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid var(--floatBorderColor);
  background: var(--floatBgColor);
  color: var(--editorColor);
  font-size: 12px;
  box-shadow: 0 4px 14px var(--editorColor20);
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

<style scoped>
.study-focus .editor-pane-slot.inactive, .study-focus .pane-split-divider { display: none; }
.study-focus .editor-pane-slot.active { inset: 0 !important; width: 100% !important; height: 100% !important; }
</style>
