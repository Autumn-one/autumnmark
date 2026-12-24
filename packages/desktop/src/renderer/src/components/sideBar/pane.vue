<template>
  <div
    v-show="visible"
    class="side-bar-pane theme-sidebar"
    :class="[
      `side-bar-${side}`,
      { 'side-bar': hasPanels, 'side-bar-single': paneTabs.length === 1 }
    ]"
    :data-sidebar-side="side"
    :style="{ width: `${effectiveWidth}px` }"
  >
    <div
      v-if="hasPanels && activeView !== 'search'"
      class="sidebar-header"
      @contextmenu.prevent="openHeaderContextMenu"
    >
      <div
        class="sidebar-tabs"
        role="tablist"
        :aria-label="t(side === 'right' ? 'sideBar.rightTitle' : 'sideBar.leftTitle')"
        @keydown.left.right.home.end.prevent="navigateTabs"
      >
        <button
          v-for="tab in paneTabs"
          :id="`sidebar-tab-${tab.view}`"
          :key="tab.view"
          v-tooltip="t(tab.label)"
          type="button"
          class="plain-button sidebar-tab"
          role="tab"
          :aria-selected="activeView === tab.view"
          :aria-controls="`sidebar-panel-${tab.view}`"
          :tabindex="activeView === tab.view ? 0 : -1"
          @click="selectTab(tab.view)"
          @contextmenu.prevent.stop="openTabContextMenu($event, tab.view)"
        >
          <component
            :is="tab.icon"
            class="sidebar-tab-icon"
            aria-hidden="true"
          />
          <span class="text-overflow">{{ t(tab.label) }}</span>
        </button>
      </div>
    </div>
    <div
      ref="contentEl"
      class="sidebar-content"
    />
    <div
      v-if="showFooter"
      class="sidebar-footer"
    >
      <button
        v-tooltip
        type="button"
        class="plain-button settings-button"
        :aria-label="t('sideBar.icons.settings')"
        @pointerenter="prepareSettings"
        @focus="prepareSettings"
        @click="projectStore.OPEN_SETTING_WINDOW()"
      >
        <Setting aria-hidden="true" />
      </button>
      <button
        v-tooltip.top
        type="button"
        class="plain-button history-button"
        :aria-label="t('history.title')"
        @click="emit('open-history')"
      >
        <Clock aria-hidden="true" />
      </button>
      <button
        v-if="showSidebarStargazer"
        v-tooltip.top="stargazerTooltip"
        type="button"
        class="plain-button stargazer-sidebar-badge stargazer-trigger"
        :aria-label="stargazerTooltip"
        @click="stargazer.openDialog()"
      >
        <stargazer-emblem
          :size="16"
          interactive
        />
      </button>
      <button
        v-tooltip
        type="button"
        class="plain-button add-folder-button"
        :aria-label="t('menu.file.addFolder')"
        @click="projectStore.ASK_FOR_OPEN_PROJECT()"
      >
        <Plus aria-hidden="true" />
      </button>
    </div>
    <div
      ref="dragBar"
      class="drag-bar"
      role="separator"
      tabindex="0"
      :aria-label="t(side === 'right' ? 'sideBar.resizeRight' : 'sideBar.resize')"
      aria-orientation="vertical"
      :aria-valuemin="MIN_SIDEBAR_WIDTH"
      :aria-valuemax="maximumWidth"
      :aria-valuenow="effectiveWidth"
      @keydown.left.right.home.end.prevent="resizeWithKeyboard"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import log from 'electron-log/renderer'
import { useI18n } from 'vue-i18n'
import { ChatLineRound, Clock, FolderOpened, List, Plus, Setting } from '@element-plus/icons-vue'
import type { SidebarPanelId, SidebarSide } from '@shared/types/applicationState'
import { MIN_SIDEBAR_WIDTH } from '@shared/applicationState/defaults'
import { useLayoutStore } from '@/store/layout'
import { usePreferencesStore } from '@/store/preferences'
import { useProjectStore } from '@/store/project'
import { useStargazerStore } from '@/store/stargazer'
import { isMac } from '@/util'
import StargazerEmblem from '@/components/stargazer/stargazerEmblem.vue'
import { popupContextMenu, type ContextMenuItem } from '@/contextMenu/popupMenu'

const ALL_TABS = [
  { view: 'files', label: 'sideBar.icons.files', icon: FolderOpened },
  { view: 'outline', label: 'sideBar.toc.title', icon: List },
  { view: 'documentChat', label: 'documentChat.tab', icon: ChatLineRound }
] as const

const props = defineProps<{
  side: SidebarSide
}>()

const emit = defineEmits<{
  'open-history': []
}>()

const { t } = useI18n()
const layoutStore = useLayoutStore()
const preferencesStore = usePreferencesStore()
const projectStore = useProjectStore()
const stargazer = useStargazerStore()

const titleBarStyle = computed(() => window.marktext?.env?.titleBarStyle ?? preferencesStore.titleBarStyle)
const showSidebarStargazer = computed(
  () => stargazer.isVerified && preferencesStore.showStargazerBadge && !isMac && titleBarStyle.value === 'native'
)
const stargazerTooltip = computed(() =>
  t('stargazer.tooltip', { login: stargazer.snapshot.verified?.login ?? '' })
)

const contentEl = ref<HTMLDivElement | null>(null)
const dragBar = ref<HTMLDivElement | null>(null)

defineExpose({
  contentEl
})

const panels = computed(() =>
  props.side === 'right' ? layoutStore.rightPanels : layoutStore.leftPanels
)
const hasPanels = computed(() => panels.value.length > 0)
const paneTabs = computed(() => ALL_TABS.filter((tab) => panels.value.includes(tab.view)))

const visible = computed(() =>
  props.side === 'right' ? layoutStore.effectiveRightVisible : layoutStore.effectiveLeftVisible
)
const activeView = computed(() =>
  props.side === 'right' ? layoutStore.rightActiveView : layoutStore.leftActiveView
)
const effectiveWidth = computed(() =>
  props.side === 'right' ? layoutStore.effectiveRightWidth : layoutStore.effectiveLeftWidth
)
const maximumWidth = computed(() =>
  props.side === 'right' ? layoutStore.rightSideBarMaximumWidth : layoutStore.leftSideBarMaximumWidth
)

// Render shared footer controls once: prefer the left sidebar, fall back to right when left is hidden.
const showFooter = computed(() =>
  props.side === 'left'
    ? layoutStore.effectiveLeftVisible
    : !layoutStore.effectiveLeftVisible && layoutStore.effectiveRightVisible
)

const prepareSettings = (): void => {
  window.electron.ipcRenderer.send('mt::prepare-setting-window')
}

let loggedSwitch = false
const selectTab = (view: SidebarPanelId): void => {
  const previous = activeView.value
  layoutStore.selectPaneView(props.side, view)
  if (previous === view) return
  const applied = activeView.value === view
  if (!applied) {
    log.warn(`[editor ${window.marktext?.env?.windowId}] sidebar switch side=${props.side} applied=false requested=${view} active=${activeView.value}`)
  } else if (!loggedSwitch) {
    loggedSwitch = true
    log.info(`[editor ${window.marktext?.env?.windowId}] sidebar switch side=${props.side} applied=true`)
  }
}

const navigateTabs = (event: KeyboardEvent): void => {
  const tabs = paneTabs.value
  if (tabs.length === 0) return
  const currentIndex = tabs.findIndex((tab) => tab.view === activeView.value)
  const index = currentIndex >= 0 ? currentIndex : 0
  const offset = event.key === 'ArrowLeft' ? -1 : 1
  let next = (index + offset + tabs.length) % tabs.length
  if (event.key === 'Home') next = 0
  if (event.key === 'End') next = tabs.length - 1
  const view = tabs[next].view
  selectTab(view)
  nextTick(() => document.getElementById(`sidebar-tab-${view}`)?.focus())
}

const focusPanelAfterMove = async (panel: SidebarPanelId, targetSide: SidebarSide): Promise<void> => {
  await nextTick()
  const targetActive = targetSide === 'right' ? layoutStore.rightActiveView : layoutStore.leftActiveView
  if (targetActive === 'search') {
    const searchInput = document.querySelector<HTMLInputElement>(
      `[data-sidebar-side="${targetSide}"] .side-bar-search input`
    )
    searchInput?.focus()
    return
  }
  document.getElementById(`sidebar-tab-${panel}`)?.focus()
}

const openTabContextMenu = (event: MouseEvent, panel: SidebarPanelId): void => {
  const targetSide: SidebarSide = props.side === 'left' ? 'right' : 'left'
  const items: ContextMenuItem[] = [
    {
      label: t(targetSide === 'right' ? 'sideBar.contextMenu.moveToRight' : 'sideBar.contextMenu.moveToLeft'),
      click: () => {
        layoutStore.movePanel(panel, targetSide)
        void focusPanelAfterMove(panel, targetSide)
      }
    },
    { type: 'separator' },
    {
      label: t('sideBar.contextMenu.hide'),
      click: () => {
        layoutStore.toggleSidebar(props.side)
      }
    }
  ]

  if (layoutStore.rightPanels.length > 0) {
    items.push({
      label: t('sideBar.contextMenu.resetLayout'),
      click: () => {
        layoutStore.resetSidebarLayout()
        void nextTick(() => {
          const active = layoutStore.leftActiveView
          if (active !== 'search') document.getElementById(`sidebar-tab-${active}`)?.focus()
        })
      }
    })
  }

  popupContextMenu(items, { x: event.clientX, y: event.clientY })
}

const openHeaderContextMenu = (event: MouseEvent): void => {
  const fallbackPanel = paneTabs.value.find((tab) => tab.view === activeView.value)?.view ?? paneTabs.value[0]?.view
  if (!fallbackPanel) return
  openTabContextMenu(event, fallbackPanel)
}

const resizeWithKeyboard = (event: KeyboardEvent): void => {
  const delta = props.side === 'right'
    ? (event.key === 'ArrowLeft' ? 10 : -10)
    : (event.key === 'ArrowLeft' ? -10 : 10)
  let width = effectiveWidth.value + delta
  if (event.key === 'Home') width = MIN_SIDEBAR_WIDTH
  if (event.key === 'End') width = maximumWidth.value
  layoutStore.commitSidebarDrag(props.side, Math.min(maximumWidth.value, Math.max(MIN_SIDEBAR_WIDTH, width)))
}

let stopDragging: (() => void) | undefined

onUnmounted(() => {
  stopDragging?.()
})

onMounted(() => {
  stargazer.ensureInitialized()
  nextTick(() => {
    const dragBarEl = dragBar.value
    if (!dragBarEl) return
    let startX = 0
    let startWidth = 0
    let dragging = false
    let moved = false

    const mouseUpHandler = (): void => {
      document.removeEventListener('mousemove', mouseMoveHandler, false)
      document.removeEventListener('mouseup', mouseUpHandler, false)
      if (dragging) {
        dragging = false
        if (moved) layoutStore.commitSidebarDrag(props.side)
        else layoutStore.clearSidebarDrag()
        moved = false
      }
    }

    const mouseMoveHandler = (event: MouseEvent): void => {
      const offset = props.side === 'right' ? startX - event.clientX : event.clientX - startX
      if (!moved && offset === 0) return
      moved = true
      layoutStore.previewSidebarDrag(props.side, startWidth + offset)
    }

    const mouseDownHandler = (event: MouseEvent): void => {
      if (event.button !== 0) return
      dragging = true
      moved = false
      startX = event.clientX
      startWidth = effectiveWidth.value
      document.addEventListener('mousemove', mouseMoveHandler, false)
      document.addEventListener('mouseup', mouseUpHandler, false)
    }

    dragBarEl.addEventListener('mousedown', mouseDownHandler, false)
    stopDragging = () => {
      dragBarEl.removeEventListener('mousedown', mouseDownHandler, false)
      document.removeEventListener('mousemove', mouseMoveHandler, false)
      document.removeEventListener('mouseup', mouseUpHandler, false)
      if (dragging) {
        dragging = false
        moved = false
        layoutStore.clearSidebarDrag()
      }
    }
  })
})
</script>

<style scoped>
.side-bar-pane {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: 280px;
  min-width: 220px;
  box-sizing: border-box;
  position: relative;
  color: var(--sideBarColor);
  user-select: none;
  background: var(--sideBarBgColor);
}

.side-bar-right {
  border-inline-start: 1px solid var(--sideBarBorderColor);
}

.sidebar-footer {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  padding: 4px 8px;
  -webkit-app-region: no-drag;
}

.sidebar-header {
  height: var(--editorToolbarHeight);
  box-sizing: border-box;
  flex-shrink: 0;
  border-block-end: 1px solid var(--sideBarBorderColor);
  container-type: inline-size;
  -webkit-app-region: no-drag;
}

.add-folder-button {
  margin-left: auto;
}

.sidebar-tabs {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  column-gap: 3px;
  height: 100%;
  padding-inline: 12px;
}

.side-bar-single .sidebar-tabs {
  grid-auto-columns: max-content;
  justify-content: flex-start;
}

.sidebar-tab {
  position: relative;
  min-width: 0;
  gap: 4px;
  border-radius: 5px 5px 0 0;
  font-size: 13px;
  color: var(--sideBarColor);
}

.side-bar-single .sidebar-tab {
  justify-content: flex-start;
  padding-inline: 2px;
}

.sidebar-tab > span {
  min-width: 0;
}

.sidebar-tab-icon {
  width: 15px;
  height: 15px;
  flex: none;
}

.sidebar-tab[aria-selected='true'] {
  color: color-mix(in srgb, var(--sideBarTitleColor) 80%, var(--themeColor));
  font-weight: 600;
}

.sidebar-tab[aria-selected='true']::after {
  content: '';
  position: absolute;
  inset-inline: 0;
  inset-block-end: -1px;
  width: 28px;
  height: 2px;
  margin-inline: auto;
  border-radius: 2px;
  background: color-mix(in srgb, var(--themeColor) 75%, var(--sideBarTitleColor));
}

.side-bar-single .sidebar-tab[aria-selected='true']::after {
  display: none;
}

@media (forced-colors: active) {
  .sidebar-tab[aria-selected='true']::after {
    forced-color-adjust: none;
    background: Highlight;
  }
}

@container (width < 270px) {
  .sidebar-tabs {
    padding-inline: 8px;
  }

  .sidebar-tab {
    font-size: 12px;
  }

  .side-bar-pane:not(.side-bar-single) .sidebar-tab-icon {
    display: none;
  }
}

.sidebar-footer button {
  width: 28px;
  height: 28px;
  border-radius: 4px;
  color: var(--sideBarIconColor);
}

.sidebar-tab[aria-selected='false']:hover,
.sidebar-footer button:hover {
  background: var(--sideBarItemHoverBgColor);
}

.sidebar-footer svg {
  width: 18px;
  height: 18px;
}

.sidebar-content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.drag-bar {
  position: absolute;
  top: 0;
  bottom: 0;
  height: 100%;
  width: 5px;
  cursor: col-resize;
  -webkit-app-region: no-drag;
}

.side-bar-left .drag-bar {
  right: 0;
}

.side-bar-right .drag-bar {
  left: 0;
}

.side-bar-left .drag-bar:hover,
.side-bar-left .drag-bar:focus-visible {
  box-shadow: inset -2px 0 var(--iconColor);
}

.side-bar-right .drag-bar:hover,
.side-bar-right .drag-bar:focus-visible {
  box-shadow: inset 2px 0 var(--iconColor);
}
</style>
