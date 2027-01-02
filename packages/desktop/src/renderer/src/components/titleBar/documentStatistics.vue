<template>
  <el-popover
    v-model:visible="visible"
    trigger="click"
    role="dialog"
    placement="top-end"
    :width="300"
    :show-arrow="false"
    popper-class="document-statistics-popover"
    @show="refreshFileInfo"
  >
    <template #reference>
      <button
        v-tooltip="!visible"
        type="button"
        class="document-statistics-trigger"
        :class="{ corner, attention: working || marked }"
        :aria-label="label"
        :aria-expanded="visible"
        aria-haspopup="dialog"
        @mousedown.prevent
      >
        <template v-if="!corner || !working">
          <el-icon
            v-if="corner || (!countsText && !showEncoding)"
            :size="17"
          >
            <DataAnalysis />
          </el-icon>
          <span
            v-if="!corner && countsText"
            class="word-count"
          >{{ countsText }}</span>
          <span
            v-if="!corner && showEncoding"
            class="encoding-name"
          >{{ currentEncoding }}</span>
        </template>
        <el-progress
          v-if="working"
          type="circle"
          :width="14"
          :stroke-width="2"
          :percentage="Math.floor(progress.completed / progress.total * 100)"
          :show-text="false"
        />
        <span
          v-else-if="marked"
          class="status-dot"
          :class="{ failed }"
        />
      </button>
    </template>

    <div
      class="document-statistics"
      :aria-label="t('titleBar.documentStatistics.title')"
      @keydown.esc="visible = false"
    >
      <section class="document-statistics__section">
        <div class="document-statistics__header">
          <span class="document-statistics__heading">{{ t('titleBar.documentStatistics.title') }}</span>
          <span
            :id="displayId"
            class="document-statistics__hint"
          >{{ t('titleBar.documentStatistics.showInBar') }}</span>
        </div>
        <div
          v-if="corner"
          class="document-statistics__hint corner-hint"
        >
          {{ t('titleBar.documentStatistics.cornerHint') }}
        </div>
        <div v-if="countStatus" class="document-statistics__header">
          <span>{{ countStatus }}</span>
          <el-button
            v-if="file.wordCountState === 'failed' || file.wordCountState === 'deferred'"
            size="small"
            @click="retryWordCount(file)"
          >
            {{ t('largeFile.retry') }}
          </el-button>
        </div>
        <div
          v-else
          class="document-statistics__metrics"
        >
          <label
            v-for="row in metricRows"
            :key="row.key"
            class="document-statistics__metric"
            @mousedown.prevent
          >
            <input
              type="checkbox"
              :value="row.key"
              :checked="statusFields.includes(row.key)"
              :aria-describedby="displayId"
              @change="toggleField(row.key, $event)"
            >
            <span>{{ row.label }}</span>
            <span class="document-statistics__value">{{ row.value }}</span>
          </label>
        </div>
      </section>

      <section class="document-statistics__encoding">
        <div class="document-statistics__header">
          <label
            class="document-statistics__metric"
            @mousedown.prevent
          >
            <input
              type="checkbox"
              value="encoding"
              :checked="showEncoding"
              :aria-describedby="displayId"
              @change="toggleField('encoding', $event)"
            >
            {{ t('titleBar.documentStatistics.encoding') }}
          </label>
          <span
            :id="encodingHintId"
            class="document-statistics__hint"
            role="status"
          >{{ encodingHint }}</span>
        </div>
        <select
          class="themed-select"
          :aria-label="t('titleBar.documentStatistics.encoding')"
          :aria-describedby="encodingHintId"
          :value="currentId"
          :disabled="!canChangeEncoding(file)"
          @change="convertEncoding"
        >
          <option
            v-if="!encodingTarget(currentId, paged)"
            :value="currentId"
            disabled
          >
            {{ currentEncoding }}
          </option>
          <optgroup
            v-for="(group, index) in groups"
            :key="index"
            :label="t(index ? 'titleBar.documentStatistics.moreEncodings' : 'titleBar.documentStatistics.commonEncodings')"
          >
            <option
              v-for="option in group"
              :key="option.id"
              :value="option.id"
            >
              {{ option.label }}
            </option>
          </optgroup>
        </select>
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
            :model-value="file.readOnly"
            :loading="file.modeChanging"
            :disabled="file.encodingChanging"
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
  <span
    v-if="images && progress.total"
    class="image-paste-progress"
    role="status"
  >{{ hint }}</span>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Calendar, Clock, DataAnalysis, Lock } from '@element-plus/icons-vue'
import type { ContextMenuItem } from '@/contextMenu/popupMenu'
import type { FileWordCount, IFileState } from '@shared/types/files'
import { canChangeEncoding, encodingGroups, encodingId, encodingLabel, encodingTarget } from '@shared/fileEncoding'
import { needsBackgroundCount, retryWordCount } from '@/services/wordCount'
import { formatCountPair, formatTimestamp } from './documentStatisticsFormat'
import { STAT_METRICS, setStatusField, statusFields, type StatMetric, type StatusField } from './documentStatisticsPersistence'
import '@/assets/styles/themedSelect.css'

const props = defineProps<{
  corner: boolean
  images?: { embedded: number; pending: number }
  progress: { total: number; completed: number; failed: number }
  menuItems: ContextMenuItem[]
  file: IFileState
  selectionWordCount?: FileWordCount | null
}>()

const emit = defineEmits<{
  'toggle-reading': [readOnly: boolean]
  'convert-encoding': [target: string]
}>()

const { t, locale } = useI18n()

const handleReadingChange = (value: boolean | string | number): void => {
  visible.value = false
  emit('toggle-reading', Boolean(value))
}

const metricLabels = {
  word: 'menu.counter.words',
  character: 'menu.counter.characters',
  paragraph: 'menu.counter.paragraphs',
  all: 'menu.counter.charactersWithSpaces'
}
const barLabels = {
  word: 'documentImages.words',
  character: 'titleBar.documentStatistics.characters',
  paragraph: 'documentImages.paragraphs',
  all: 'titleBar.documentStatistics.withSpaces'
}
const displayId = useId()
const encodingHintId = useId()
const paged = computed(() => props.file.largeFileEdits !== undefined)
const countStatus = computed(() => {
  const { wordCountState: state, wordCountProgress } = props.file
  if (state === 'ready') return ''
  if (state === 'pending') return t('largeFile.counting') + (wordCountProgress === undefined ? '' : ' ' + wordCountProgress + '%')
  if (state === 'deferred') return t('largeFile.countDeferred')
  if (state === 'missing') return t('largeFile.counterMissing')
  if (state === 'failed' || needsBackgroundCount(props.file)) return t('largeFile.statisticsUnavailable')
  return ''
})
const groups = computed(() => encodingGroups(paged.value))
const currentId = computed(() => encodingId(props.file.encoding))
const currentEncoding = computed(() => encodingLabel(props.file.encoding))
const showEncoding = computed(() => statusFields.value.includes('encoding'))
const encodingHint = computed(() => {
  if (props.file.encodingChanging) return t('titleBar.documentStatistics.converting')
  if (!canChangeEncoding(props.file)) return ''
  return props.file.pathname && !props.file.isPendingCreation
    ? t('titleBar.documentStatistics.savesOnChange')
    : t('titleBar.documentStatistics.onFirstSave')
})

function toggleField(field: StatusField, event: Event) {
  setStatusField(field, (event.target as HTMLInputElement).checked)
}

function convertEncoding(event: Event) {
  const select = event.target as HTMLSelectElement
  const target = select.value
  select.value = currentId.value
  if (target !== currentId.value && canChangeEncoding(props.file)) emit('convert-encoding', target)
}

const visible = ref(false)
const readingId = useId()
const working = computed(() => !!props.images && props.progress.completed < props.progress.total)
const failed = computed(() => !!props.images && !working.value && props.progress.failed > 0)
const marked = computed(() => !!(props.images?.pending || failed.value || props.file.readOnly))
const hint = computed(() => {
  if (!props.images) return ''
  if (failed.value) return t('embeddedImage.pasteFailed', props.progress)
  if (working.value) return t('embeddedImage.pasteProgress', props.progress)
  const { embedded, pending } = props.images
  if (!embedded && !pending) return t('documentImages.noImages')
  return pending ? t('documentImages.pending', { count: pending }) : t('documentImages.allEmbedded')
})

function startConversion(item: ContextMenuItem) {
  visible.value = false
  item.click?.()
}

const fileInfo = ref<{ createdAt: number | null; modifiedAt: number | null } | null>(null)
let fileInfoRequest = 0

const countPair = (metric: StatMetric) =>
  formatCountPair(props.file.wordCount[metric], props.selectionWordCount?.[metric], locale.value)

const metricRows = computed(() => STAT_METRICS.map(key => ({
  key, label: t(metricLabels[key]), value: countPair(key)
})))
const countsText = computed(() => {
  const fields = STAT_METRICS.filter(key => statusFields.value.includes(key))
  if (countStatus.value) return props.file.wordCountState && fields.length ? countStatus.value : ''
  return fields.map(key => t(barLabels[key], { count: countPair(key) })).join(' · ')
})
const label = computed(() => [
  t('titleBar.documentStatistics.open'),
  countStatus.value || countsText.value,
  showEncoding.value ? currentEncoding.value : '',
  props.file.readOnly ? t('readingMode.title') : '',
  hint.value
].filter(Boolean).join(' · '))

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
  const pathname = props.file.pathname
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

watch(() => props.file.id, () => {
  visible.value = false
})

watch(
  () => props.file.pathname,
  () => {
    fileInfoRequest += 1
    fileInfo.value = null
  }
)

watch(
  () => props.file.isSaved,
  (saved, wasSaved) => {
    if (saved && !wasSaved && visible.value) void refreshFileInfo()
  }
)

watch(() => props.file.encoding, () => {
  if (visible.value) void refreshFileInfo()
})
</script>

<style scoped>
.document-statistics-trigger {
  position: relative;
  gap: 4px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.word-count, .encoding-name {
  overflow: hidden;
  text-overflow: ellipsis;
}
.encoding-name { flex-shrink: 0; max-width: 100%; }
.word-count + .encoding-name {
  padding-inline-start: 8px;
  margin-inline-start: 4px;
  border-inline-start: 1px solid var(--editorColor30);
  box-sizing: border-box;
}
.status-dot {
  flex: none;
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

.document-statistics__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}
.document-statistics__header .document-statistics__heading { margin: 0; }
.document-statistics__hint {
  color: var(--editorColor60);
  font-size: 12px;
  line-height: 1.35;
  text-align: end;
}
.corner-hint {
  text-align: start;
  margin-bottom: 6px;
}

.document-statistics__heading {
  margin-bottom: 10px;
  color: var(--editorColor50);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  line-height: 1.4;
}

.document-statistics__metrics {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
}

.document-statistics__metric {
  min-height: 27px;
  padding: 3px 5px;
  margin: 0 -5px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--editorColor);
  font-size: 14px;
  line-height: 1.4;
  border-radius: 6px;
  cursor: pointer;
}
.document-statistics__metric:hover { background: var(--floatHoverColor); }
.document-statistics__metric input {
  appearance: none;
  display: grid;
  place-content: center;
  flex: none;
  width: 14px;
  height: 14px;
  margin: 0;
  border-radius: 4px;
  border: 1px solid var(--editorColor30);
  cursor: pointer;
}
.document-statistics__metric input:checked {
  border-color: var(--themeColor);
  background: var(--themeColor);
}
.document-statistics__metric input:checked::after {
  content: '';
  width: 7px;
  height: 4px;
  border: solid var(--floatBgColor);
  border-width: 0 0 2px 2px;
  transform: translateY(-1px) rotate(-45deg);
}
.document-statistics__metric input:focus-visible {
  outline: 2px solid var(--themeColor);
  outline-offset: 2px;
}
.document-statistics__encoding {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--editorColor10);
}
.document-statistics__encoding label { flex: none; }
.document-statistics__encoding select {
  width: 100%;
  height: 32px;
  box-sizing: border-box;
  border-radius: 7px;
  border: 1px solid var(--editorColor30);
  background: var(--editorColor04, transparent);
  padding: 0 10px;
  color: var(--editorColor);
  font: inherit;
  font-size: 13px;
}
.document-statistics__encoding select:enabled:is(:hover, :open) {
  border-color: var(--themeColor);
}
.document-statistics__encoding select:disabled {
  cursor: default;
  color: var(--editorColor80);
}
.document-statistics__encoding optgroup {
  color: var(--editorColor60);
  font-size: 12px;
  font-weight: 600;
}
.document-statistics__encoding optgroup + optgroup {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px solid var(--editorColor10);
}
.document-statistics__encoding option {
  color: var(--editorColor);
  font-size: 13px;
}
.document-statistics__encoding option:not(:checked) { font-weight: 400; }

.document-statistics__icon {
  flex: none;
  margin-right: 12px;
  color: var(--editorColor50);
  font-size: 18px;
}

.document-statistics__value {
  flex: none;
  margin-left: auto;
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
  max-width: calc(100vw - 24px);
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
