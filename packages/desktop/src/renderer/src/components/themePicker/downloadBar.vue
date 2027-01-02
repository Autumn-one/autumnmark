<template>
  <div
    v-if="current"
    class="transfer"
    role="status"
  >
    <div class="progress">
      <span>{{ total - queue.length }} / {{ total }}</span>
      <span class="current-name">{{ stopped ? t('themePicker.stopping') : online ? current.name : t('themePicker.downloading') }}</span>
      <button
        v-if="queue.length"
        v-tooltip="t('themePicker.stopping')"
        type="button"
        class="stop-downloads"
        @click="downloads.stop"
      >
        {{ t('themePicker.stopDownloads') }}
      </button>
    </div>
    <progress
      :max="total"
      :value="total - queue.length - 1"
      :aria-label="current.name"
    />
  </div>
  <div
    v-else-if="total"
    class="transfer result"
    role="status"
  >
    <span>
      {{ t(stopped ? 'themePicker.stopped' : 'themePicker.completed', { count: completed }) }}
      <span v-if="failed.length">{{ t('themePicker.failed', { count: failed.length }) }}</span>
    </span>
    <button
      v-if="failed.length"
      type="button"
      class="retry-downloads"
      :disabled="loading"
      @click="downloads.enqueue(failed)"
    >
      {{ t('themePicker.retry') }}
    </button>
    <button
      type="button"
      :aria-label="t('dialog.close')"
      @click="downloads.clearResult"
    >
      <Close />
    </button>
  </div>
  <div
    v-if="online && !current && (missing.length || updates.size)"
    class="bulk-actions"
  >
    <button
      v-if="missing.length"
      v-tooltip="t('themePicker.allHint')"
      type="button"
      class="download-all"
      :disabled="loading"
      @click="downloads.enqueue(missing.map(item => item.key))"
    >
      <Download />
      <span>{{ t('themePicker.downloadAll') }} ({{ missing.length }})</span>
    </button>
    <button
      v-if="updates.size"
      v-tooltip="t('themePicker.allHint')"
      type="button"
      class="update-all"
      :disabled="loading"
      @click="downloads.enqueue(Array.from(updates.values(), item => item.key))"
    >
      <Refresh />
      <span>{{ t('themePicker.updateAll') }} ({{ updates.size }})</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { Close, Download, Refresh } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import type { useOnlineThemes } from './useOnlineThemes'

const props = defineProps<{ online: boolean; downloads: ReturnType<typeof useOnlineThemes> }>()
const { t } = useI18n()
const { completed, current, failed, loading, missing, queue, stopped, total, updates } = props.downloads
</script>

<style scoped>
.transfer, .bulk-actions {
  margin: 0 0 6px;
  font-size: 12px;
  overflow-wrap: anywhere;
}
.transfer {
  padding: 4px 6px;
  border-radius: 7px;
  background: var(--wash);
}
.progress, .result, .bulk-actions {
  display: flex;
  align-items: center;
  gap: 5px;
}
.current-name, .result > span {
  flex: 1;
  min-width: 0;
}
.current-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
progress {
  display: block;
  width: 100%;
  height: 4px;
  margin: 3px 0;
  appearance: none;
  overflow: hidden;
  border-radius: 2px;
}
progress::-webkit-progress-bar { background: var(--line); }
progress::-webkit-progress-value { background: var(--accent); }
button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  border: 0;
  border-radius: 6px;
  color: var(--accent);
  background: transparent;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
button:disabled { opacity: .6; cursor: default; }
button:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 18%, var(--paper)); }
button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
button svg { width: 14px; height: 14px; flex: none; }
.bulk-actions { align-items: stretch; }
.bulk-actions button {
  flex: 1;
  gap: 4px;
  min-height: 29px;
  border: 1px solid var(--line);
  background: var(--wash);
}
@container (width < 285px) {
  .bulk-actions:has(button + button) svg { display: none; }
}
</style>
