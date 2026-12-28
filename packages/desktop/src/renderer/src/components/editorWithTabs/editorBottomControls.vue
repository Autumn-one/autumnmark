<template>
  <div v-if="style !== 'hidden'" class="bottom-controls" :class="style">
    <div class="shortcuts">
      <button
        v-tooltip
        type="button"
        class="sidebar-toggle"
        :disabled="layout.themePickerOpen || (!layout.leftSideBarEnabled && !layout.rightSideBarEnabled)"
        :aria-pressed="left ? layout.effectiveLeftVisible : layout.effectiveRightVisible"
        :aria-label="t(left ? 'menu.view.toggleSidebar' : 'menu.view.toggleRightSidebar')"
        @click="layout.TOGGLE_LAYOUT_ENTRY(left ? 'showSideBar' : 'showRightSideBar')"
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <rect class="sidebar-fill" :x="left ? 2 : 13" y="3" width="5" height="14" rx="1" />
          <rect x="2" y="3" width="16" height="14" rx="2" />
          <path :d="left ? 'M7 3v14' : 'M13 3v14'" />
        </svg>
      </button>
      <button
        v-if="file && !codeFile && preferences.editorLayout !== 'split'"
        v-tooltip
        type="button"
        class="source-toggle"
        :disabled="file.readOnly || file.modeChanging"
        :aria-pressed="source"
        :aria-label="t('menu.view.sourceCodeMode')"
        @click="emit('toggle-source')"
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="m5 6-4 4 4 4m10-8 4 4-4 4M12 3 8 17" />
        </svg>
      </button>
    </div>
    <div class="document-status">
      <slot />
      <document-statistics
        v-if="file"
        :key="file.id"
        :corner="style === 'corner'"
        :pathname="file.pathname"
        :word-count="file.wordCount"
        :selection-word-count="selection"
        :statistics-unavailable="file.largeFileEdits !== undefined && !file.bufferedDocumentComplete"
        :is-saved="file.isSaved"
        :read-only="file.readOnly"
        :mode-changing="file.modeChanging"
        :images="codeFile ? undefined : images"
        :progress="progress"
        :menu-items="menuItems"
        @toggle-reading="emit('toggle-reading', { id: file.id, readOnly: $event })"
      />
      <stargazer-badge v-if="active && file" />
    </div>
  </div>
  <div v-else class="preview-actions"><slot /></div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLayoutStore } from '@/store/layout'
import { usePreferencesStore } from '@/store/preferences'
import type { FileWordCount, IFileState } from '@shared/types/files'
import type { ContextMenuItem } from '@/contextMenu/popupMenu'
import StargazerBadge from '../stargazer/stargazerBadge.vue'
import DocumentStatistics from '../titleBar/documentStatistics.vue'

defineProps<{
  active: boolean
  file: IFileState | null
  source: boolean
  codeFile: boolean
  selection?: FileWordCount | null
  images: { embedded: number; pending: number }
  progress: { total: number; completed: number; failed: number }
  menuItems: ContextMenuItem[]
}>()
const emit = defineEmits<{
  'toggle-reading': [change: { id: string; readOnly: boolean }]
  'toggle-source': []
}>()
const { t } = useI18n()
const preferences = usePreferencesStore()
const layout = useLayoutStore()
const left = computed(() => layout.leftSideBarEnabled)
const style = computed(() => preferences.editorBottomBarStyle)
</script>

<style scoped>
.bottom-controls {
  --control-opacity: 0.62;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 10px;
  color: var(--editorColor);
  -webkit-app-region: no-drag;
}
.bar {
  box-sizing: border-box;
  height: 30px;
  background: var(--editorBgColor);
  border-top: 1px solid color-mix(in srgb, var(--editorColor) 6%, transparent);
}
.corner, .preview-actions {
  position: absolute;
  inset-inline: 6px;
  bottom: calc(100% + 10px);
  z-index: 2;
  pointer-events: none;
  --control-opacity: 0.42;
}
.preview-actions {
  inset-inline-start: auto;
  inset-inline-end: 16px;
  pointer-events: auto;
}
.shortcuts, .document-status {
  display: flex;
  align-items: center;
  gap: 4px;
  pointer-events: auto;
}
:global(.editor-with-tabs.is-multi-pane:not(.is-active-pane) .bottom-controls:not(:hover, :focus-within)) {
  --control-opacity: 0.3;
}
.shortcuts button, .document-status :deep(.document-statistics-trigger) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: inherit;
  opacity: var(--control-opacity);
  cursor: pointer;
  transition: opacity 150ms;
}
.shortcuts svg {
  width: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.sidebar-fill { stroke: none; }
.sidebar-toggle[aria-pressed="true"] .sidebar-fill { fill: currentColor; }
.source-toggle[aria-pressed="true"] { color: var(--themeColor); opacity: 0.9; }
.shortcuts button:disabled { opacity: 0.25; cursor: default; }
.shortcuts button:enabled:is(:hover, :focus-visible),
.document-status :deep(.document-statistics-trigger:is(:hover, :focus-visible, [aria-expanded="true"])) {
  opacity: 1;
  background: var(--floatHoverColor);
}
.bar .document-status :deep(.document-statistics-trigger) {
  width: auto;
  padding: 0 6px;
}
.document-status :deep(.document-statistics-trigger.attention) { opacity: 1; }
</style>
