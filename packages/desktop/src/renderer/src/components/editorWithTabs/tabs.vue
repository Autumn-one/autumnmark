<template>
  <div
    class="editor-tabs"
    :class="{
      'is-multi-pane': isMultiPane,
      'is-active-pane': isActivePane,
      'is-inactive-pane': isMultiPane && !isActivePane
    }"
    :data-pane-id="paneId"
  >
    <div
      ref="tabContainer"
      class="scrollable-tabs"
    >
      <ul
        ref="tabDropContainer"
        class="tabs-container"
      >
        <li
          v-for="file of paneTabs"
          :key="file.id"
          :title="file.pathname"
          :aria-current="selectedTabId === file.id || undefined"
          :aria-label="
            file.isPreview ? t('editor.tabs.preview', { name: file.filename }) : file.filename
          "
          :class="{
            active: selectedTabId === file.id,
            preview: file.isPreview,
            unsaved: !file.isSaved,
            dragging: tabDragState.active && tabDragState.tabId === file.id
          }"
          :data-id="file.id"
          @pointerenter="handleTabPointerEnter($event, file)"
          @pointerleave="cancelTabHover"
          @pointerdown="handleTabPointerDown($event, file)"
          @click.stop="selectFile($event, file)"
          @click.middle.stop.prevent="removeFileInTab(file)"
          @dblclick.stop="handleTabDblClick($event, file)"
          @contextmenu.prevent="handleContextMenu($event, file)"
        >
          <el-icon
            v-if="file.readOnly"
            class="reading-lock"
            :title="t('readingMode.title')"
            :aria-label="t('readingMode.title')"
          >
            <Lock />
          </el-icon>
          <span>{{ file.filename }}</span>
          <span
            class="unsaved-dot"
            aria-hidden="true"
          />
          <button
            type="button"
            class="plain-button close-icon"
            :aria-label="t('editor.tabs.close', { name: file.filename })"
            @click.stop="removeFileInTab(file)"
            @dblclick.stop
          >
            <el-icon :size="12">
              <Close />
            </el-icon>
          </button>
        </li>
      </ul>
      <div
        v-if="dropIndicatorLeft !== null"
        class="tab-drop-indicator"
        :style="{ left: `${dropIndicatorLeft}px` }"
        aria-hidden="true"
      />
    </div>
    <icon-tooltip :content="t('menu.file.newTab')">
      <button
        type="button"
        class="plain-button new-file"
        :aria-label="t('menu.file.newTab')"
        @click.stop="newFile()"
      >
        <el-icon :size="16">
          <Plus />
        </el-icon>
      </button>
    </icon-tooltip>
    <div class="pane-actions">
      <icon-tooltip :content="splitRightLabel">
        <button
          type="button"
          class="plain-button pane-action-btn split-right-btn"
          :aria-label="splitRightLabel"
          @click.stop="handleSplitButton($event, 'right')"
        >
          <svg
            viewBox="0 0 16 16"
            width="14"
            height="14"
            aria-hidden="true"
          >
            <rect
              x="1.5"
              y="2.5"
              width="13"
              height="11"
              rx="1.5"
              fill="none"
              stroke="currentColor"
              stroke-width="1.2"
            />
            <line
              x1="8"
              y1="2.5"
              x2="8"
              y2="13.5"
              stroke="currentColor"
              stroke-width="1.2"
            />
          </svg>
        </button>
      </icon-tooltip>
      <icon-tooltip :content="splitDownLabel">
        <button
          type="button"
          class="plain-button pane-action-btn split-down-btn"
          :aria-label="splitDownLabel"
          @click.stop="handleSplitButton($event, 'bottom')"
        >
          <svg
            viewBox="0 0 16 16"
            width="14"
            height="14"
            aria-hidden="true"
          >
            <rect
              x="1.5"
              y="2.5"
              width="13"
              height="11"
              rx="1.5"
              fill="none"
              stroke="currentColor"
              stroke-width="1.2"
            />
            <line
              x1="1.5"
              y1="8"
              x2="14.5"
              y2="8"
              stroke="currentColor"
              stroke-width="1.2"
            />
          </svg>
        </button>
      </icon-tooltip>
      <icon-tooltip
        v-if="isMultiPane"
        :content="t('contextMenu.tabs.closePane')"
      >
        <button
          type="button"
          class="plain-button pane-action-btn close-pane-btn"
          :aria-label="t('contextMenu.tabs.closePane')"
          @click.stop="closePane()"
        >
          <el-icon :size="13">
            <Close />
          </el-icon>
        </button>
      </icon-tooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import log from 'electron-log/renderer'
import { DEFAULT_ROOT_PANE_ID, type PaneSplitSide } from '@shared/editorPanes'
import { useEditorStore, type PrepareTabActivation } from '@/store/editor'
import {
  beginTabPointerDrag,
  clearTabDragDblClickSuppression,
  isTabDragDblClickSuppressed,
  registerTabBar,
  tabDragState
} from '@/services/tabDrag'
import { Plus, Close, Lock } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import IconTooltip from '@/components/iconTooltip/index.vue'
import { showContextMenu } from '../../contextMenu/tabs'
import { cancelTabHover, notifyTabHover } from '@/services/tabPrewarm'
import type { IFileState } from '@shared/types/files'

const { t } = useI18n()
const editorStore = useEditorStore()
const props = defineProps<{
  paneId?: string
  isMultiPane?: boolean
  isActivePane?: boolean
  canActivateImmediately: (file: IFileState) => boolean
  prepareTabActivation: PrepareTabActivation
}>()

const paneId = computed(() => props.paneId ?? DEFAULT_ROOT_PANE_ID)
const isMultiPane = computed(() => props.isMultiPane ?? editorStore.isMultiPane)
const isActivePane = computed(() => props.isActivePane ?? editorStore.activePaneId === paneId.value)
const paneTabs = computed(() => editorStore.getPaneTabs(paneId.value))
const selectedTabId = computed(() => editorStore.getPaneSelectedTabId(paneId.value))

const splitRightLabel = computed(() =>
  paneTabs.value.length > 1
    ? t('contextMenu.tabs.splitRightMove')
    : t('contextMenu.tabs.splitRightNew')
)
const splitDownLabel = computed(() =>
  paneTabs.value.length > 1
    ? t('contextMenu.tabs.splitDownMove')
    : t('contextMenu.tabs.splitDownNew')
)

const dropIndicatorLeft = computed(() => {
  if (!tabDragState.active || tabDragState.target?.kind !== 'tabbar') return null
  return tabDragState.target.paneId === paneId.value ? tabDragState.target.indicatorLeft : null
})

// Delay scrolling a pointer-clicked overflow tab until the OS double-click window passes (Windows default 500ms).
const CLICK_SCROLL_DELAY_MS = 500

const tabContainer = ref<HTMLElement | null>(null)
const tabDropContainer = ref<HTMLElement | null>(null)
let unregisterTabBar: (() => void) | null = null

let lastPrimaryClickTabId: string | null = null
let pendingClickScrollTabId: string | null = null
let scrollDelayTimer: ReturnType<typeof setTimeout> | null = null

const cancelDeferredScroll = (): void => {
  if (scrollDelayTimer !== null) {
    clearTimeout(scrollDelayTimer)
    scrollDelayTimer = null
  }
}

const scheduleDeferredScroll = (): void => {
  cancelDeferredScroll()
  scrollDelayTimer = setTimeout(() => {
    scrollDelayTimer = null
    pendingClickScrollTabId = null
    nextTick(scrollActiveTabIntoView)
  }, CLICK_SCROLL_DELAY_MS)
}

const handleTabPointerEnter = (event: PointerEvent, file: IFileState): void => {
  if (event.pointerType !== 'touch' && file.id && file.id !== selectedTabId.value) {
    notifyTabHover(file.id)
  }
}

const handleTabPointerDown = (event: PointerEvent, file: IFileState): void => {
  beginTabPointerDrag(event, paneId.value, file.id, file.filename)
}

let loggedSwitch = false
const selectFile = (event: MouseEvent, file: IFileState): void => {
  const isSelected = file.id === selectedTabId.value
  if (event.detail === 1) {
    lastPrimaryClickTabId = file.id
    if (isSelected) {
      pendingClickScrollTabId = file.id
      scheduleDeferredScroll()
    }
  } else if (lastPrimaryClickTabId !== file.id) {
    lastPrimaryClickTabId = null
  }

  if (isSelected) {
    if (!isActivePane.value) {
      editorStore.FOCUS_PANE(paneId.value)
    }
    return
  }

  pendingClickScrollTabId = file.id
  const immediate = props.canActivateImmediately(file)
  if (!loggedSwitch) {
    loggedSwitch = true
    log.info(`[editor ${window.marktext?.env?.windowId}] tab switch requested immediate=${immediate}`)
  }
  if (immediate) {
    editorStore.UPDATE_CURRENT_FILE(file, { paneId: paneId.value })
  } else {
    editorStore.SELECT_TAB_AFTER_PAINT(file.id, props.prepareTabActivation, paneId.value)
  }
}

const removeFileInTab = (file: IFileState): void => {
  editorStore.CLOSE_TAB(file)
}

const handleTabDblClick = (event: MouseEvent, file: IFileState): void => {
  const clickedTabId = lastPrimaryClickTabId
  lastPrimaryClickTabId = null

  if (event.button !== 0) return
  if (event.target instanceof Element && event.target.closest('button')) return
  if (isTabDragDblClickSuppressed()) {
    clearTabDragDblClickSuppression()
    return
  }
  if (clickedTabId !== file.id) return
  removeFileInTab(file)
}

const newFile = () => {
  editorStore.NEW_UNTITLED_TAB({ paneId: paneId.value })
}

const handleSplitButton = (event: MouseEvent, defaultSide: PaneSplitSide) => {
  const side: PaneSplitSide = event.altKey
    ? (defaultSide === 'right' ? 'bottom' : 'right')
    : defaultSide
  if (paneTabs.value.length > 1) {
    const activeId = selectedTabId.value ?? paneTabs.value[0]?.id
    if (activeId) {
      editorStore.SPLIT_PANE_WITH_TAB({ tabId: activeId, targetPaneId: paneId.value, side })
    }
  } else {
    editorStore.SPLIT_PANE_NEW_TAB({ targetPaneId: paneId.value, side })
  }
}

const closePane = () => {
  editorStore.CLOSE_PANE(paneId.value)
}

// Keep the active tab visible when the selection changes by something other
// than a direct click on a visible tab (keyboard cycle, switch-by-index, open
// from the sidebar): the strip has `overflow: hidden` and only scrolls on the
// wheel, so an off-screen tab would otherwise stay hidden (#3958).
const scrollActiveTabIntoView = () => {
  const container = tabContainer.value
  if (!container) return
  const activeTab = container.querySelector<HTMLElement>('li.active')
  if (!activeTab) return

  const containerRect = container.getBoundingClientRect()
  const tabRect = activeTab.getBoundingClientRect()
  if (tabRect.left < containerRect.left) {
    container.scrollLeft -= containerRect.left - tabRect.left
  } else if (tabRect.right > containerRect.right) {
    container.scrollLeft += tabRect.right - containerRect.right
  }
}

const handleTabScroll = (event: WheelEvent) => {
  cancelDeferredScroll()
  pendingClickScrollTabId = null
  lastPrimaryClickTabId = null

  // Use mouse wheel value first but prioritize X value more (e.g. touchpad input).
  let delta = event.deltaY
  if (event.deltaX !== 0) {
    delta = event.deltaX
  }

  const tabsEl = tabContainer.value
  if (!tabsEl) return
  const newLeft = Math.max(0, Math.min(tabsEl.scrollLeft + delta, tabsEl.scrollWidth))
  tabsEl.scrollLeft = newLeft
}

const handleContextMenu = (event: MouseEvent, tab: IFileState) => {
  if (tab.id) {
    showContextMenu(event, tab, paneId.value)
  }
}

watch(
  selectedTabId,
  (activeId) => {
    const deferScroll = !!activeId && activeId === pendingClickScrollTabId
    pendingClickScrollTabId = null
    cancelDeferredScroll()
    if (deferScroll) {
      scheduleDeferredScroll()
      return
    }
    lastPrimaryClickTabId = null
    nextTick(scrollActiveTabIntoView)
  }
)

watch(
  () => paneTabs.value.map((tab) => tab.id).join('\0'),
  () => {
    lastPrimaryClickTabId = null
  }
)

watch(
  [paneId, tabDropContainer, tabContainer],
  ([id, list, scroller]) => {
    unregisterTabBar?.()
    unregisterTabBar = null
    if (list && scroller) {
      unregisterTabBar = registerTabBar(id, list, scroller)
    }
  },
  { flush: 'post', immediate: true }
)

onMounted(() => {
  tabContainer.value?.addEventListener('wheel', handleTabScroll)
})

onBeforeUnmount(() => {
  unregisterTabBar?.()
  unregisterTabBar = null
  cancelDeferredScroll()
  cancelTabHover()
  tabContainer.value?.removeEventListener('wheel', handleTabScroll)
})
</script>

<style scoped>
.reading-lock {
  margin-inline-end: 6px;
  flex-shrink: 0;
}

/* Padding widens the hit area and keeps the inset focus ring off the glyph. */
.close-icon {
  padding: 2px;
  border-radius: 4px;
  transition:
    opacity 0.15s ease-in-out,
    background-color 0.15s ease-in-out;
}

.close-icon:hover {
  color: var(--focusColor);
  background-color: var(--floatHoverColor);
}

.editor-tabs {
  --file-tab-height: 26px;
  -webkit-app-region: no-drag;
  position: relative;
  display: flex;
  align-items: center;
  gap: 4px;
  height: var(--editorToolbarHeight);
  padding-inline: 8px;
  flex-shrink: 0;
  user-select: none;
  overflow: hidden;
  &:hover > .new-file,
  &:hover > .pane-actions .pane-action-btn {
    opacity: 1 !important;
  }
}

.editor-tabs.is-multi-pane {
  border-bottom: 1px solid var(--editorColor10);
}

.editor-tabs.is-multi-pane.is-active-pane {
  box-shadow: inset 0 2px 0 var(--themeColor);
}

.editor-tabs.is-multi-pane.is-inactive-pane {
  background: var(--editorColor04);
}

.scrollable-tabs {
  position: relative;
  flex: 0 1 auto;
  min-width: 0;
  height: 100%;
  overflow: hidden;
}
.tabs-container {
  min-width: min-content;
  list-style: none;
  margin: 0;
  padding: 0;
  height: 100%;
  position: relative;
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-y: hidden;
  z-index: 2;
  &::-webkit-scrollbar:horizontal {
    display: none;
  }
  & > li:not(.tab-drop-indicator) {
    transition: background-color 0.15s ease-in-out;
    position: relative;
    isolation: isolate;
    padding: 0 28px 0 8px;
    cursor: pointer;
    color: var(--editorColor60);
    font-size: 12px;
    height: var(--file-tab-height);
    max-width: 280px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    &::before {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      border-radius: inherit;
      background: var(--themeColor10);
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.15s ease-in-out;
    }
    &.dragging {
      opacity: 0.4;
    }
    & > .close-icon {
      position: absolute;
      top: 50%;
      right: 4px;
      transform: translateY(-50%);
      width: 20px;
      height: 20px;
      margin: 0;
      box-sizing: border-box;
      opacity: 0;
    }
    &:focus {
      outline: none;
    }
    &:not(.active):hover {
      background: var(--editorColor04);
    }
    &:hover > .close-icon,
    & > .close-icon:focus-visible {
      opacity: 1;
    }
    & > span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    & > .unsaved-dot {
      display: none;
      position: absolute;
      top: 50%;
      right: 11px;
      transform: translateY(-50%);
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--themeColor);
      flex-shrink: 0;
      pointer-events: none;
    }
  }
  & > li.unsaved {
    & > .unsaved-dot {
      display: block;
    }
    &:hover > .unsaved-dot,
    &:has(> .close-icon:focus-visible) > .unsaved-dot {
      visibility: hidden;
    }
  }
  & > li.active {
    animation: none;
    transition: none;
    color: var(--editorColor80);
    &::before {
      opacity: 1;
      animation: none;
      transition: none;
    }
  }
  & > li.preview > span {
    font-style: italic;
  }
}

.editor-tabs.is-inactive-pane .tabs-container > li.active {
  color: var(--editorColor60);
  &::before {
    background: var(--editorColor04);
  }
}

.tab-drop-indicator {
  position: absolute;
  top: 5px;
  bottom: 5px;
  width: 2px;
  border-radius: 1px;
  background: var(--themeColor);
  pointer-events: none;
  z-index: 4;
  transform: translateX(-1px);
}

.editor-tabs > .new-file {
  flex: 0 0 28px;
  width: 28px;
  height: var(--file-tab-height);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: space-around;
  cursor: pointer;
  color: var(--editorColor60);
  opacity: 0;
  &:focus-visible {
    opacity: 1;
  }
}

.editor-tabs > .new-file:hover {
  background: var(--editorColor04);
  color: var(--editorColor);
}

.pane-actions {
  margin-inline-start: auto;
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.pane-action-btn {
  width: 24px;
  height: var(--file-tab-height);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--editorColor60);
  opacity: 0;
  transition: opacity 0.15s ease-in-out, background-color 0.15s ease-in-out, color 0.15s ease-in-out;
  &:focus-visible {
    opacity: 1;
  }
  &:hover {
    background: var(--editorColor04);
    color: var(--editorColor);
  }
}

.editor-tabs.is-multi-pane .pane-action-btn {
  opacity: 0.72;
}
</style>
