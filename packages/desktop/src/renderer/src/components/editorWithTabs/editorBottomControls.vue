<template>
  <div
    v-if="style !== 'hidden'"
    class="bottom-controls"
    :class="style === 'bar' ? 'bar' : 'corner'"
    @contextmenu="showButtonMenu"
  >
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
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <rect
            class="sidebar-fill"
            :x="left ? 2 : 13"
            y="3"
            width="5"
            height="14"
            rx="1"
          />
          <rect
            x="2"
            y="3"
            width="16"
            height="14"
            rx="2"
          />
          <path :d="left ? 'M7 3v14' : 'M13 3v14'" />
        </svg>
      </button>
      <button
        v-tooltip
        type="button"
        class="cards-toggle"
        :aria-pressed="layout.isPanelVisible('flashcards')"
        :aria-label="t('study.toggle')"
        @click="layout.toggleCards()"
      >
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <path d="M3 13V5q0-2 2-2h9" />
          <rect
            x="6"
            y="6"
            width="11"
            height="11"
            rx="2"
          />
          <path d="M9 10h5m-5 3h3" />
        </svg>
      </button>
      <button
        v-if="file && !file.isLearningCenter && !codeFile && preferences.editorLayout !== 'split'"
        v-tooltip
        type="button"
        class="source-toggle"
        :disabled="file.readOnly || file.modeChanging"
        :aria-pressed="source && !mindMapOpen"
        :aria-label="t('menu.view.sourceCodeMode')"
        @click="emit('toggle-source')"
      >
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <path d="m5 6-4 4 4 4m10-8 4 4-4 4M12 3 8 17" />
        </svg>
      </button>
      <button
        v-if="file && !codeFile"
        v-tooltip
        type="button"
        class="mind-map-toggle"
        :disabled="file.modeChanging || mindMapDisabled"
        :aria-pressed="mindMapOpen"
        :aria-label="mindMapOpen ? t('mindMap.back') + ' (Esc)' : t('menu.view.mindMap')"
        @mousedown.prevent
        @click="emit('toggle-mind-map')"
      >
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <path
            v-if="mindMapOpen"
            d="M17 10H3m6-6-6 6 6 6"
          />
          <g v-else>
            <rect
              x="1.4"
              y="7.6"
              width="5.3"
              height="4.8"
              rx="1.1"
            />
            <rect
              x="13"
              y="2.1"
              width="5.6"
              height="4.3"
              rx="1"
            />
            <rect
              x="13"
              y="13.6"
              width="5.6"
              height="4.3"
              rx="1"
            />
            <path d="M6.7 10h3.1M13 4.2h-1.5Q9.8 4.2 9.8 6v8q0 1.8 1.7 1.8H13" />
          </g>
        </svg>
      </button>
    </div>
    <div
      v-if="showDocumentControls"
      class="document-status"
    >
      <slot />
      <div
        v-if="image && imageMeta"
        class="image-meta"
        aria-live="polite"
      >
        <span v-if="imageMeta.format">{{ imageMeta.format }}</span>
        <span v-if="imageMeta.width && imageMeta.height">{{ imageMeta.width }} × {{ imageMeta.height }} px</span>
        <span v-if="formattedImageSize">{{ formattedImageSize }}</span>
      </div>
      <sync-indicator
        v-if="donorAccessGranted && file?.pathname && preferences.showsBottomButton('sync')"
        :path="file.pathname"
        :saved="file.isSaved"
        :corner="style === 'corner'"
      />
      <document-statistics
        v-if="file && preferences.showsBottomButton('statistics')"
        :file="file"
        :corner="style === 'corner'"
        :selection-word-count="selection"
        :images="codeFile ? undefined : images"
        :progress="progress"
        :menu-items="menuItems"
        @toggle-reading="emit('toggle-reading', { id: file.id, readOnly: $event })"
        @convert-encoding="emit('convert-encoding', { id: file.id, target: $event })"
      />
      <stargazer-badge v-if="active && file" />
    </div>
  </div>
  <div
    v-if="!showDocumentControls"
    :hidden="style === 'leftOnly'"
    class="preview-actions"
  >
    <!-- The cover picker also maintains the document's cover styles and export rules. -->
    <slot />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLayoutStore } from '@/store/layout'
import { usePreferencesStore } from '@/store/preferences'
import type { FileWordCount, IFileState } from '@shared/types/files'
import { popupContextMenu, type ContextMenuItem } from '@/contextMenu/popupMenu'
import { bottomRightButtons } from '@shared/types/preferences'
import { formatImageFileSize, type ImageMetadata } from '@shared/imageViewer'
import { SyncIndicator } from '@pro/badges'
import { donorAccessGranted } from '@/services/license'
import StargazerBadge from '../stargazer/stargazerBadge.vue'
import DocumentStatistics from '../titleBar/documentStatistics.vue'

const props = defineProps<{
  active: boolean
  pdf?: boolean
  image?: boolean
  imageMeta?: ImageMetadata | null
  file: IFileState | null
  source: boolean
  mindMapOpen?: boolean
  mindMapDisabled?: boolean
  codeFile: boolean
  selection?: FileWordCount | null
  images: { embedded: number; pending: number }
  progress: { total: number; completed: number; failed: number }
  menuItems: ContextMenuItem[]
}>()
const emit = defineEmits<{
  'toggle-reading': [change: { id: string; readOnly: boolean }]
  'convert-encoding': [change: { id: string; target: string }]
  'toggle-source': []
  'toggle-mind-map': []
}>()
const { t } = useI18n()
const preferences = usePreferencesStore()
const layout = useLayoutStore()
const left = computed(() => layout.leftSideBarEnabled)
const style = computed(() => (props.pdf || props.image) && preferences.editorBottomBarStyle !== 'hidden'
  ? 'bar'
  : preferences.editorBottomBarStyle)
const showDocumentControls = computed(() => style.value === 'bar' || style.value === 'corner')
const formattedImageSize = computed(() =>
  props.imageMeta?.sizeBytes != null ? formatImageFileSize(props.imageMeta.sizeBytes) : ''
)

function showButtonMenu(event: MouseEvent) {
  const target = event.target
  if (!(target instanceof Element) || target.closest('[popover]')) return
  if (style.value !== 'bar' && !target.closest('.document-status')) return
  event.preventDefault()
  event.stopPropagation()
  popupContextMenu([
    ...bottomRightButtons(donorAccessGranted.value).map(({ id, label }) => ({
      type: 'checkbox',
      label: t(label),
      checked: preferences.showsBottomButton(id),
      click: () => preferences.toggleBottomButton(id)
    })),
    { type: 'separator' },
    {
      label: t('preferences.editor.layout.customizeBottomRight'),
      click: () => window.electron.ipcRenderer.send('mt::open-setting-window', 'hiddenBottomRightButtons')
    }
  ], { x: event.clientX, y: event.clientY })
}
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
.bottom-controls.corner, .preview-actions {
  position: absolute;
  inset-inline: 6px;
  bottom: calc(100% + 4px);
  z-index: 2;
  pointer-events: none;
  --control-opacity: 0.42;
}
.preview-actions {
  bottom: calc(100% + 10px);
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
.document-status { min-width: 0; }
.shortcuts { flex: none; }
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
.source-toggle[aria-pressed="true"], .mind-map-toggle[aria-pressed="true"] { color: var(--themeColor); opacity: 0.9; }
.mind-map-toggle[aria-pressed="true"] { background: var(--floatHoverColor); }
.shortcuts button:disabled { opacity: 0.25; cursor: default; }
.shortcuts button:enabled:is(:hover, :focus-visible),
.document-status :deep(.document-statistics-trigger:is(:hover, :focus-visible, [aria-expanded="true"])) {
  opacity: 1;
  background: var(--floatHoverColor);
}
.bar .document-status :deep(.document-statistics-trigger) {
  width: auto;
  min-width: 28px;
  padding: 0 6px;
}
.document-status :deep(.document-statistics-trigger.attention) { opacity: 1; }
.image-meta {
  display: flex;
  align-items: center;
  white-space: nowrap;
  font-size: 12px;
  line-height: 1.3;
  letter-spacing: 0.05px;
  color: color-mix(in srgb, var(--editorColor) 76%, var(--editorBgColor));
  font-variant-numeric: tabular-nums;
  padding-inline-end: 8px;
}
.image-meta::before {
  content: '';
  width: 1px;
  height: 13px;
  background: color-mix(in srgb, var(--editorColor) 13%, transparent);
  margin-inline: 6px 13px;
}
.image-meta > span {
  display: inline-flex;
  align-items: center;
}
.image-meta > span + span::before {
  content: '';
  display: inline-block;
  width: 2px;
  height: 2px;
  background: currentColor;
  opacity: 0.55;
  margin: 0 10px;
  border-radius: 50%;
}
</style>
