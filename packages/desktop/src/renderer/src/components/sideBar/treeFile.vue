<template>
  <div
    ref="fileEl"
    :title="file.pathname"
    class="side-bar-file"
    :data-tree-path="file.pathname"
    data-tree-directory="false"
    :draggable="!renameCache && !projectStore.createCache.dirname"
    :style="{ opacity: file.isMarkdown || isPdfPath(file.pathname) || isImageViewerPath(file.pathname) || isDrawingPath(file.pathname) ? 1 : 0.75 }"
    :class="{ current: isCurrentFile, active: isActive }"
    @click="handleFileClick"
    @dblclick="handleFileDblClick"
  >
    <pdf-icon v-if="isPdfPath(file.pathname)" />
    <image-icon v-else-if="isImageViewerPath(file.pathname)" />
    <file-icon
      v-else
      :name="file.name"
      aria-hidden="true"
    />
    <input
      v-if="renameCache === file.pathname"
      ref="renameInput"
      v-model="nameInputValue"
      type="text"
      class="rename"
      @click.stop="noop"
      @keypress.enter="rename"
    >
    <span v-else>{{ file.name }}</span>
    <tree-sync-badge
      v-if="donorAccessGranted && renameCache !== file.pathname"
      :pathname="file.pathname"
      :unsaved="unsaved"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, inject, ref, onMounted, onUnmounted, nextTick } from 'vue'
import { storeToRefs } from 'pinia'
import { useProjectStore } from '@/store/project'
import { useEditorStore } from '@/store/editor'
import { usePreferencesStore } from '@/store/preferences'
import PdfIcon from '../pdfIcon.vue'
import ImageIcon from '../imageIcon.vue'
import FileIcon from './icon.vue'
import { TreeSyncBadge } from '@pro/badges'
import { syncSummary } from '@pro/sync'
import { donorAccessGranted } from '@/services/license'
import { showContextMenu } from '../../contextMenu/sideBar'
import bus from '../../bus'
import { renameSelectionEnd } from './renameKey'
import { CURRENT_TREE_PATH, useTreeRow } from './rowRegistry'
import type { TreeFileNode } from './types'
import { isPdfPath } from '@shared/pdf'
import { isImageViewerPath } from '@shared/imageViewer'
import { isDrawingPath } from '@/util/drawingPaths'

const props = defineProps<{
  file: TreeFileNode
}>()

const projectStore = useProjectStore()
const editorStore = useEditorStore()
const preferencesStore = usePreferencesStore()

const fileEl = ref<HTMLDivElement | null>(null)
const renameInput = ref<HTMLInputElement | null>(null)

useTreeRow(() => props.file.pathname, fileEl)

const { renameCache } = storeToRefs(projectStore)
const { nameInputValue } = storeToRefs(projectStore)
const { activeItem } = storeToRefs(projectStore)
const { clipboard } = storeToRefs(projectStore)
const { currentFile, tabs } = storeToRefs(editorStore)
const unsaved = computed(() => !!syncSummary.value?.folders.length && tabs.value.some(tab => !tab.isSaved && !!tab.pathname && window.fileUtils.isSamePathSync(tab.pathname, props.file.pathname)))
const currentPath = inject(CURRENT_TREE_PATH, null)
const isCurrentFile = computed(() => currentPath ? currentPath.has(props.file.pathname) : currentFile.value?.pathname === props.file.pathname)
const isActive = computed(() => activeItem.value.id === props.file.id)

const handleFileClick = (event: MouseEvent): void => {
  // Select before the open-file branch runs, so non-markdown rows select too.
  projectStore.CHANGE_ACTIVE_ITEM(props.file)
  // A double-click's second click must not re-issue the open request.
  if (event.detail === 2) return
  const { isMarkdown, pathname } = props.file
  if (isDrawingPath(pathname)) {
    bus.emit('drawing::open', pathname)
    return
  }
  if (!isMarkdown && !isPdfPath(pathname) && !isImageViewerPath(pathname)) return
  const openedTab = tabs.value.find((f) => window.fileUtils.isSamePathSync(f.pathname, pathname))
  if (openedTab) {
    editorStore.CANCEL_PENDING_SIDEBAR_OPEN()
    if (currentFile.value?.pathname === openedTab.pathname) {
      return
    }
    editorStore.UPDATE_CURRENT_FILE(openedTab)
    // Restoring the tab's caret pulls DOM focus into the editor.
    bus.emit('SIDEBAR::focus-tree')
  } else {
    const preview = preferencesStore.openFilesInPreviewMode
    const requestId = editorStore.BEGIN_SIDEBAR_OPEN(pathname, preview)
    if (requestId == null) return
    window.electron.ipcRenderer.send('mt::open-file', pathname, { preview, requestId })
  }
}

const handleFileDblClick = (): void => {
  if (!props.file.isMarkdown && !isPdfPath(props.file.pathname) && !isImageViewerPath(props.file.pathname)) return
  editorStore.FOCUS_FILE(props.file.pathname)
}

const noop = (): void => {}

const focusRenameInput = (): void => {
  // The `v-if` input mounts on the next tick; the store seeds its value.
  nextTick(() => {
    if (!renameInput.value) return
    renameInput.value.focus()
    renameInput.value.setSelectionRange(0, renameSelectionEnd(props.file.name))
  })
}

const rename = (): void => {
  projectStore.RENAME_IN_SIDEBAR(nameInputValue.value)
}

onMounted(() => {
  if (fileEl.value) {
    fileEl.value.addEventListener('contextmenu', (event) => {
      event.preventDefault()
      projectStore.CHANGE_ACTIVE_ITEM(props.file)
      showContextMenu(event, !!clipboard.value, props.file)
    })
  }

  bus.on('SIDEBAR::show-rename-input', focusRenameInput)
})

onUnmounted(() => {
  bus.off('SIDEBAR::show-rename-input', focusRenameInput)
})
</script>

<style scoped>
.side-bar-file {
  display: flex;
  align-items: center;
  cursor: default;
  user-select: none;
  height: var(--tree-node-height);
  min-width: var(--tree-node-min-width);
  box-sizing: border-box;
  border-radius: 5px;
  padding-inline: var(--tree-chevron-width) 7px;
  &:hover {
    background: var(--sideBarItemHoverBgColor);
  }
  & > span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  & > .file-icon {
    width: 16px;
  }
  & > .image-icon {
    width: 16px;
    height: 16px;
    margin-inline-end: 5px;
  }
}
.side-bar-file.current > span {
  color: var(--editorColor80);
  font-weight: 600;
}
/* After :hover so the selection stays visible while the pointer is over it. */
.side-bar-file.active {
  background: var(--themeColor20);
}
.side-bar-file.active > span {
  color: var(--sideBarTitleColor);
}
input.rename {
  height: 22px;
  outline: none;
  margin: 5px 0;
  padding: 0 8px;
  color: var(--sideBarColor);
  border: 1px solid var(--focusColor);
  background: var(--floatBorderColor);
  width: 100%;
  min-width: 0;
  border-radius: 3px;
}
</style>
