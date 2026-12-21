<template>
  <el-popover
    v-model:visible="visible"
    trigger="click"
    role="dialog"
    placement="top-end"
    :width="284"
    :show-arrow="false"
    popper-class="document-statistics-popover"
    @show="refreshFileInfo"
  >
    <template #reference>
      <button
        type="button"
        class="document-statistics-trigger"
        :class="{ corner, attention: working || marked }"
        :aria-label="label"
        :title="visible ? undefined : label"
        :aria-expanded="visible"
        aria-haspopup="dialog"
        @mousedown.prevent
      >
        <template v-if="!corner || !working">
          <el-icon v-if="corner || statisticsUnavailable" :size="17"><DataAnalysis /></el-icon>
          <span v-else class="word-count">{{ t('documentImages.words', { count: countPair('word') }) }}</span>
        </template>
        <el-progress
          v-if="working"
          type="circle"
          :width="14"
          :stroke-width="2"
          :percentage="Math.floor(progress.completed / progress.total * 100)"
          :show-text="false"
        />
        <span v-else-if="marked" class="status-dot" :class="{ failed }" />
      </button>
    </template>

    <div
      class="document-statistics"
      @keydown.esc="visible = false"
      :aria-label="t('titleBar.documentStatistics.title')"
    >
      <section class="document-statistics__section">
        <el-text
          class="document-statistics__heading"
          tag="div"
          type="info"
          size="small"
        >
          {{ t('titleBar.documentStatistics.title') }}
        </el-text>
        <div v-if="statisticsUnavailable">{{ t('largeFile.statisticsUnavailable') }}</div>
        <div v-else class="document-statistics__metrics">
          <div
            v-for="row in metricRows"
            :key="row.key"
            class="document-statistics__metric"
          >
            <span class="document-statistics__label">{{ row.label }}</span>
            <span class="document-statistics__value">{{ row.value }}</span>
          </div>
        </div>
      </section>

      <el-divider class="document-statistics__divider" />

      <section class="document-statistics__section">
        <div class="document-statistics__file-row document-statistics__reading-mode">
          <label
            class="document-statistics__file-label"
            :for="readingId"
          >
            <el-icon class="document-statistics__icon"><Lock /></el-icon>
            {{ t('readingMode.title') }}
          </label>
          <el-switch
            :id="readingId"
            class="document-statistics__mode-switch"
            :model-value="readOnly"
            :loading="modeChanging"
            :aria-label="t('readingMode.title')"
            @change="handleReadingChange"
          />
        </div>
      </section>

      <el-divider class="document-statistics__divider" />

      <template v-if="images">
        <section class="image-details">
          <strong>{{ t('documentImages.title') }}</strong>
          <span class="image-counts">{{ t('documentImages.summary', images) }}</span>
          <span v-if="working || failed">{{ hint }}</span>
          <el-button
            v-for="item in menuItems"
            :key="item.id"
            size="small"
            :disabled="!item.enabled"
            @click="startConversion(item)"
          >
            {{ item.label }}
          </el-button>
        </section>
        <el-divider class="document-statistics__divider" />
      </template>

      <section class="document-statistics__section">
        <el-text
          class="document-statistics__heading"
          tag="div"
          type="info"
          size="small"
        >
          {{ t('titleBar.documentStatistics.fileInformation') }}
        </el-text>
        <div class="document-statistics__file-info">
          <div class="document-statistics__file-row">
            <span class="document-statistics__file-label">
              <el-icon class="document-statistics__icon"><Calendar /></el-icon>
              {{ t('titleBar.documentStatistics.created') }}
            </span>
            <span class="document-statistics__file-value">{{ createdText }}</span>
          </div>
          <div class="document-statistics__file-row">
            <span class="document-statistics__file-label">
              <el-icon class="document-statistics__icon"><Clock /></el-icon>
              {{ t('titleBar.documentStatistics.lastModified') }}
            </span>
            <span class="document-statistics__file-value">{{ modifiedText }}</span>
          </div>
        </div>
      </section>
    </div>
  </el-popover>
  <span v-if="images && progress.total" class="image-paste-progress" role="status">{{ hint }}</span>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Calendar, Clock, DataAnalysis, Lock } from '@element-plus/icons-vue'
import type { ContextMenuItem } from '@/contextMenu/popupMenu'
import type { FileWordCount } from '@shared/types/files'
import { formatCountPair, formatTimestamp } from './documentStatisticsFormat'
import type { StatMetric } from './documentStatisticsPersistence'

const props = defineProps<{
  corner: boolean
  images?: { embedded: number; pending: number }
  progress: { total: number; completed: number; failed: number }
  menuItems: ContextMenuItem[]
  pathname?: string
  wordCount?: FileWordCount | null
  selectionWordCount?: FileWordCount | null
  statisticsUnavailable?: boolean
  isSaved?: boolean
  readOnly?: boolean
  modeChanging?: boolean
}>()

const emit = defineEmits<{
  'toggle-reading': [readOnly: boolean]
}>()

const { t, locale } = useI18n()

const handleReadingChange = (value: boolean | string | number): void => {
  visible.value = false
  emit('toggle-reading', Boolean(value))
}

interface MetricConfig {
  labelKey: string
}

const METRIC_KEYS: readonly StatMetric[] = ['word', 'character', 'paragraph', 'all']
const METRIC_CONFIG: Record<StatMetric, MetricConfig> = {
  word: {
    labelKey: 'menu.counter.words'
  },
  character: {
    labelKey: 'menu.counter.characters'
  },
  paragraph: {
    labelKey: 'menu.counter.paragraphs'
  },
  all: {
    labelKey: 'menu.counter.charactersWithSpaces'
  }
}

const visible = ref(false)
const readingId = useId()
const working = computed(() => !!props.images && props.progress.completed < props.progress.total)
const failed = computed(() => !!props.images && !working.value && props.progress.failed > 0)
const marked = computed(() => !!(props.images?.pending || failed.value || props.readOnly))
const hint = computed(() => {
  if (!props.images) return ''
  if (failed.value) return t('embeddedImage.pasteFailed', props.progress)
  if (working.value) return t('embeddedImage.pasteProgress', props.progress)
  const { embedded, pending } = props.images
  if (!embedded && !pending) return t('documentImages.noImages')
  return pending ? t('documentImages.pending', { count: pending }) : t('documentImages.allEmbedded')
})
const label = computed(() => [
  t('titleBar.documentStatistics.open'),
  props.statisticsUnavailable ? t('largeFile.statisticsUnavailable') : t('documentImages.words', { count: countPair('word') }),
  props.readOnly ? t('readingMode.title') : '',
  hint.value
].filter(Boolean).join(' · '))

function startConversion(item: ContextMenuItem) {
  visible.value = false
  item.click?.()
}


const fileInfo = ref<{ createdAt: number | null; modifiedAt: number | null } | null>(null)
let fileInfoRequest = 0

const metricRows = computed(() => {
  const metrics = props.wordCount
  if (!metrics) return []

  return METRIC_KEYS.map((key) => ({
    key,
    label: t(METRIC_CONFIG[key].labelKey),
    value: formatCountPair(metrics[key], props.selectionWordCount?.[key], locale.value)
  }))
})

const countPair = (metric: StatMetric) =>
  formatCountPair(props.wordCount?.[metric] ?? 0, props.selectionWordCount?.[metric], locale.value)

const createdText = computed(
  () =>
    formatTimestamp(fileInfo.value?.createdAt, locale.value) ??
    t('titleBar.documentStatistics.unavailable')
)
const modifiedText = computed(
  () =>
    formatTimestamp(fileInfo.value?.modifiedAt, locale.value) ??
    t('titleBar.documentStatistics.unavailable')
)

const refreshFileInfo = async (): Promise<void> => {
  const pathname = props.pathname
  const request = ++fileInfoRequest
  if (!pathname) {
    fileInfo.value = null
    return
  }

  try {
    const stats = await window.fileUtils.stat(pathname)
    if (request !== fileInfoRequest) return
    fileInfo.value = {
      createdAt: stats.birthtimeMs > 0 ? stats.birthtimeMs : null,
      modifiedAt: stats.mtimeMs > 0 ? stats.mtimeMs : null
    }
  } catch {
    if (request === fileInfoRequest) fileInfo.value = null
  }
}

watch(
  () => props.pathname,
  () => {
    fileInfoRequest += 1
    fileInfo.value = null
  }
)

watch(
  () => props.isSaved,
  (saved, wasSaved) => {
    if (saved && !wasSaved && visible.value) void refreshFileInfo()
  }
)
</script>

<style scoped>
.document-statistics-trigger {
  position: relative;
  gap: 4px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.status-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--themeColor);
}
.corner .status-dot {
  position: absolute;
  top: 4px;
  inset-inline-end: 4px;
}
.status-dot.failed { background: var(--el-color-danger); }
.image-details { display: grid; gap: 9px; color: var(--editorColor); }
.image-details .el-button {
  margin: 0;
  height: auto;
  white-space: normal;
  line-height: 1.4;
}
.image-counts { font-size: 13px; color: var(--editorColor80); font-variant-numeric: tabular-nums; }
.image-paste-progress { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.document-statistics {
  color: var(--editorColor);
}

.document-statistics__section + .document-statistics__section {
  margin-top: 2px;
}

.document-statistics__heading {
  margin-bottom: 10px;
  color: var(--editorColor50);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
}

.document-statistics__metrics {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
}

.document-statistics__metric {
  width: 100%;
  height: 26px;
  padding: 0 8px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  color: var(--editorColor);
  font-size: 14px;
}

.document-statistics__icon {
  flex: none;
  margin-right: 12px;
  color: var(--editorColor50);
  font-size: 18px;
}

.document-statistics__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.document-statistics__value {
  flex: none;
  margin-left: auto;
  padding-left: 12px;
  color: var(--editorColor);
  font-variant-numeric: tabular-nums;
}

.document-statistics__divider {
  margin: 12px 0;
  border-color: var(--editorColor10);
}

.document-statistics__file-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  white-space: nowrap;
}

.document-statistics__mode-switch {
  margin-left: auto;
  flex: none;
}

.document-statistics__reading-mode .document-statistics__file-label {
  flex: 1;
  min-width: 0;
  white-space: normal;
}

.document-statistics__reading-mode .document-statistics__icon {
  flex-shrink: 0;
}

.document-statistics__file-row + .document-statistics__file-row {
  margin-top: 10px;
}

.document-statistics__file-info .document-statistics__file-row {
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.document-statistics__file-label {
  flex: none;
  display: inline-flex;
  align-items: center;
  color: var(--editorColor);
  font-size: 14px;
  white-space: nowrap;
}

.document-statistics__file-value {
  flex: none;
  margin-left: auto;
  color: var(--editorColor80);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.document-statistics__file-info .document-statistics__file-value {
  margin-left: 0;
  padding-left: 30px;
}
</style>

<style>
.document-statistics-popover.el-popover.el-popper {
  max-height: calc(100vh - 80px);
  overflow-y: auto;
  padding: 14px;
  border: 1px solid var(--floatBorderColor);
  border-radius: 14px;
  background: var(--floatBgColor);
  box-shadow: var(--floatShadow);
  color: var(--editorColor);
}
</style>
