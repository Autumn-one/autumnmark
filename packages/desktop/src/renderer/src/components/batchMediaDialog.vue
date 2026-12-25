<template>
  <el-dialog
    :model-value="true"
    :title="title"
    width="min(520px, 92vw)"
    append-to-body
    align-center
    :show-close="!busy"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    @close="emit('close')"
  >
    <div class="conversion-body">
      <p class="target">
        {{ targetName }}
      </p>
      <el-tabs
        v-if="phase !== 'done'"
        v-model="section"
        class="conversion-tabs"
      >
        <el-tab-pane
          name="storage"
          :label="t('mediaConversion.storage')"
          :disabled="busy"
        >
          <div
            class="destinations"
            role="radiogroup"
            :aria-label="t('mediaConversion.storage')"
          >
            <div
              v-for="option in destinations"
              :key="option.value"
              class="destination"
              :class="{ selected: destination === option.value, unavailable: option.disabled }"
            >
              <input
                :id="`media-destination-${option.value}`"
                v-model="destination"
                type="radio"
                name="media-destination"
                :value="option.value"
                :aria-describedby="`media-hint-${option.value}`"
                :disabled="busy || option.disabled"
              >
              <span>
                <label :for="`media-destination-${option.value}`">{{ t(`mediaConversion.${option.value}`) }}</label>
                <button
                  v-if="option.disabled && uploader === null"
                  :id="`media-hint-${option.value}`"
                  type="button"
                  class="hint configure"
                  :disabled="busy"
                  @click="configureUploader"
                >
                  {{ option.hint }}
                </button>
                <span
                  v-else
                  :id="`media-hint-${option.value}`"
                  class="hint"
                >{{ option.hint }}</span>
              </span>
            </div>
          </div>
          <div
            v-if="embedding && counts.video"
            class="media-types"
          >
            <el-checkbox
              v-if="counts.image"
              v-model="selection.image"
              :disabled="phase !== 'ready'"
            >
              {{ t('batchMedia.images', { count: counts.image }) }}
            </el-checkbox>
            <el-checkbox
              v-model="selection.video"
              :disabled="phase !== 'ready'"
            >
              {{ t('batchMedia.videos', { count: counts.video }) }}
            </el-checkbox>
          </div>
        </el-tab-pane>
        <el-tab-pane
          name="format"
          :label="t('mediaConversion.formatTab')"
          :disabled="busy"
        >
          <div
            class="format-options"
            role="radiogroup"
            :aria-label="t('mediaConversion.images')"
          >
            <label
              v-for="item in imageFormats"
              :key="item"
            >
              <input
                v-model="format"
                type="radio"
                name="image-format"
                :value="item"
                :aria-label="t('mediaConversion.imageTarget', { format: formatLabel(item) })"
                :disabled="busy"
              >
              {{ formatLabel(item) }}
            </label>
          </div>
          <p class="hint">
            {{ t(single ? 'embeddedImage.formatHint' : 'mediaConversion.formatPending', { format: formatLabel(format) }) }}
          </p>
        </el-tab-pane>
      </el-tabs>
      <p
        v-if="status"
        class="status"
        role="status"
      >
        {{ status }}
      </p>
      <details
        v-if="issues.length && !singleScanError"
        class="issues"
      >
        <summary>{{ t('batchMedia.issues', { count: issues.length }) }}</summary>
        <ul>
          <li
            v-for="(issue, index) in issues"
            :key="index"
          >
            {{ issue }}
          </li>
        </ul>
      </details>
    </div>
    <template #footer>
      <el-button
        :disabled="busy"
        @click="emit('close')"
      >
        {{ t(phase === 'done' ? 'dialog.close' : 'common.cancel') }}
      </el-button>
      <el-button
        v-if="phase !== 'done'"
        type="primary"
        :loading="!!single && busy"
        :disabled="!canConvert"
        @click="convert"
      >
        {{ t(confirmLabel, { count: selectedCount }) }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BatchMediaTarget } from '@/contextMenu/batchMedia'
import { imageFormats, type ImageFormat } from '@/util/imageConversion'
import type { UploadImagePreferences } from '@/util/fileSystem'
import { mediaFolderName } from '@/util/mediaAssets'
import { imageStorageOverride } from '@shared/diskImage'
import { availableUploader, needsExternalImage, relativeFolder, type ExternalTarget } from '@/services/imageDestinations'
import {
  convertImageStorage,
  convertSingleImage,
  convertMediaDocument,
  scanEmbeddedMedia,
  scanMediaDocument,
  type ImageStorage,
  type ImageStorageDocument,
  type MediaDocument,
  type MediaEditor
} from '@/services/batchMedia'
import { useEditorStore } from '@/store/editor'
import { usePreferencesStore } from '@/store/preferences'

type Destination = ImageStorage | 'relative' | 'upload'
type ScannedDocument = MediaDocument | ImageStorageDocument
const props = defineProps<{ target: BatchMediaTarget; edit: MediaEditor }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const prefs = usePreferencesStore()
const formatLabel = (format: ImageFormat) => format === 'webp' ? 'WebP' : format.toUpperCase()
const single = props.target.scope === 'image' ? props.target : undefined
const explicit = single ? imageStorageOverride(single.src) : undefined
const destination = ref<Destination>(explicit === 'base64' || (!explicit && prefs.imageInsertAction === 'compact') ? 'compact' : 'base64')
const format = ref<ImageFormat>(single?.src.startsWith('data:image/png;') ? 'jpeg' : 'png')
const section = ref('storage')
const mode = computed(() => section.value === 'storage' ? destination.value : format.value)
const embedding = computed(() => mode.value === 'base64' || mode.value === 'compact')
const tabId = props.target.scope === 'batch' ? undefined : props.target.tabId
const targetName = props.target.scope === 'batch' ? props.target.pathname : props.target.pathname || props.target.filename
const title = computed(() => {
  if (single) return t('embeddedImage.convert')
  return t(props.target.scope === 'batch' ? 'batchMedia.title' : 'mediaConversion.convert')
})
const phase = ref<'scanning' | 'ready' | 'converting' | 'done'>('scanning')
const busy = computed(() => phase.value === 'converting')
const folder = relativeFolder(prefs.imageRelativeDirectoryName)
const displayFolder = props.target.scope === 'batch' && props.target.isDirectory
  ? folder
  : mediaFolderName(folder, window.path.basename(targetName))
const uploader = shallowRef<UploadImagePreferences | null>()
const uploaderCheck = ref(0)
const destinations = computed(() => [
  { value: 'base64', hint: t(single ? 'embeddedImage.base64Hint' : 'mediaConversion.base64Hint') },
  { value: 'compact', hint: t('mediaConversion.compactHint') },
  { value: 'relative', hint: t(single ? 'embeddedImage.relativeHint' : 'mediaConversion.relativeHint', { folder: './' + displayFolder + '/' }) },
  {
    value: 'upload',
    hint: uploader.value
      ? t('mediaConversion.uploadHint', { name: t(`preferences.image.uploader.services.${uploader.value.currentUploader}`) })
      : t(uploader.value === undefined ? 'mediaConversion.checkUploader' : 'mediaConversion.configureUploader'),
    disabled: !uploader.value
  }
])
const selection = reactive({ image: true, video: false })
const counts = reactive({ image: 0, video: 0 })
const selectedTypes = computed(() => embedding.value && counts.video ? selection : { image: true, video: false })
const selectedCount = computed(() => {
  if (!single) return (selectedTypes.value.image ? counts.image : 0) + (selectedTypes.value.video ? counts.video : 0)
  const choice = mode.value
  if (choice === 'upload' || choice === 'relative') {
    if (choice === 'upload' && !uploader.value) return 0
    return needsExternalImage(single.src, single.pathname, externalTarget(choice)) ? 1 : 0
  }
  if (choice === 'base64' || choice === 'compact') return explicit === choice ? 0 : 1
  return single.src.startsWith('data:image/' + choice + ';') ? 0 : 1
})
const hasVideos = computed(() => selectedTypes.value.video && counts.video > 0)
const canConvert = computed(() => phase.value === 'ready' && selectedCount.value > 0 && (mode.value !== 'upload' || !!uploader.value))
const confirmLabel = computed(() => {
  if (single) return mode.value === 'upload' ? 'embeddedImage.upload' : 'embeddedImage.convert'
  if (mode.value === 'upload') return 'mediaConversion.uploadConfirm'
  return hasVideos.value ? 'batchMedia.convert' : 'mediaConversion.confirm'
})
const targets = shallowRef<{ files: string[][]; issues: string[] }>()
const documents = shallowRef<ScannedDocument[]>([])
const selectedDocuments = computed(() => documents.value.filter(doc =>
  ('storage' in doc && doc.embeddedCount && selectedTypes.value.image) || doc.media.some(item => selectedTypes.value[item.kind])))
const issues = ref<string[]>([])
const singleScanError = computed(() => !!tabId && phase.value === 'ready' && issues.value.length === 1)
const processed = ref(0)
const converted = ref(0)
const total = ref(0)
let closed = false
const status = computed(() => {
  if (single) {
    if (busy.value) return ''
    if (issues.value.length) return issues.value[0]
    return selectedCount.value ? '' : t('mediaConversion.empty')
  }
  if (phase.value === 'done') return t(hasVideos.value ? 'batchMedia.done' : 'mediaConversion.imagesDone', { count: converted.value })
  if (phase.value === 'ready') {
    if (singleScanError.value) return issues.value[0]
    if (!documents.value.length) return issues.value.length ? '' : t('mediaConversion.empty')
    if (!selectedCount.value) return ''
    return tabId ? '' : t('batchMedia.pending', { count: selectedDocuments.value.length })
  }
  return t(phase.value === 'scanning' ? 'batchMedia.scanning' : 'batchMedia.converting', {
    current: processed.value, total: total.value
  })
})

function report(pathname: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  issues.value.push(tabId ? message : pathname + ' — ' + message)
}

function configureUploader() {
  window.electron.ipcRenderer.send('mt::open-setting-window', 'imageUploader')
}

function recheckUploader() {
  if (!uploader.value) uploaderCheck.value++
}

watch(() => [
  prefs.currentUploader,
  prefs.cliScript,
  prefs.piclistUrl,
  prefs.piclistPicbed,
  prefs.piclistConfigName,
  prefs.piclistHasServerKey,
  prefs.piclistKeyRevision,
  uploaderCheck.value
] as const, async([currentUploader, cliScript, piclistUrl, piclistPicbed, piclistConfigName, piclistHasServerKey, piclistKeyRevision], _, onCleanup) => {
  let stale = false
  onCleanup(() => { stale = true })
  if (busy.value || phase.value === 'done') return
  uploader.value = undefined
  if (destination.value === 'upload') destination.value = 'base64'
  const detected = await availableUploader({
    currentUploader,
    cliScript,
    piclistUrl,
    piclistPicbed,
    piclistConfigName,
    piclistHasServerKey,
    piclistKeyRevision
  }).catch(() => null)
  if (!stale) uploader.value = detected
}, { immediate: true })

onMounted(async() => {
  window.addEventListener('focus', recheckUploader)
  const { target } = props
  if (target.scope === 'image') {
    phase.value = 'ready'
    return
  }
  const store = useEditorStore()
  store.flushActiveEditor()
  if (target.scope === 'document' || store.tabs.some(tab => tab.isPendingCreation && tab.pathname === target.pathname)) {
    targets.value = { files: [[target.pathname]], issues: [] }
    return
  }
  try {
    targets.value = await window.electron.ipcRenderer.invoke(
      'mt::media::list-documents', target.pathname, target.isDirectory, [...prefs.treePathExcludePatterns],
      store.tabs.map(tab => tab.pathname).filter(Boolean)
    )
  } catch (error) {
    report(target.pathname, error)
    phase.value = 'ready'
  }
})

function externalTarget(mode: 'relative' | 'upload'): ExternalTarget {
  if (mode === 'relative') return { mode, folder }
  if (!uploader.value) throw new Error(t('mediaConversion.configureUploader'))
  return { mode, uploader: uploader.value }
}

function scan(paths: string[], option: Destination | ImageFormat) {
  if (option === 'base64' || option === 'compact') return scanEmbeddedMedia(paths, option, tabId)
  const target = option === 'relative' || option === 'upload' ? externalTarget(option) : option
  return scanMediaDocument(paths, target, tabId)
}

watch([targets, mode], async([list, option], _, onCleanup) => {
  if (single) issues.value = []
  if (!list) return
  let cancelled = false
  onCleanup(() => { cancelled = true })
  phase.value = 'scanning'
  documents.value = []
  issues.value = [...list.issues]
  counts.image = 0
  counts.video = 0
  processed.value = 0
  total.value = list.files.length
  const scanned: ScannedDocument[] = []
  for (const paths of list.files) {
    try {
      const doc = await scan(paths, option)
      if (cancelled) return
      if ('storage' in doc) counts.image += doc.embeddedCount
      for (const item of doc.media) counts[item.kind]++
      if (doc.media.length || ('storage' in doc && doc.embeddedCount)) scanned.push(doc)
    } catch (error) {
      if (cancelled) return
      report(paths[0], error)
    }
    processed.value++
  }
  selection.image = !!counts.image
  selection.video = !!counts.video && !counts.image
  documents.value = scanned
  phase.value = 'ready'
})
onBeforeUnmount(() => {
  closed = true
  window.removeEventListener('focus', recheckUploader)
})

async function convert() {
  if (!canConvert.value) return
  phase.value = 'converting'
  if (single) {
    issues.value = []
    try {
      const choice = mode.value
      await convertSingleImage(single, choice === 'relative' || choice === 'upload' ? externalTarget(choice) : choice)
      emit('close')
    } catch (error) {
      report(single.pathname, error)
      phase.value = 'ready'
    }
    return
  }
  processed.value = 0
  const pending = selectedDocuments.value
  total.value = pending.length
  for (const doc of pending) {
    if (closed) return
    try {
      const detail = (message: string) => report(doc.pathname, message)
      const count = 'storage' in doc
        ? await convertImageStorage(doc, selectedTypes.value, props.edit, detail)
        : await convertMediaDocument(doc, selectedTypes.value, props.edit, detail)
      converted.value += count
    } catch (error) {
      report(doc.pathname, error)
    }
    processed.value++
  }
  phase.value = 'done'
}
</script>

<style scoped>
.conversion-body {
  max-height: 68vh;
  overflow: auto;
  overflow-wrap: anywhere;
}
.target {
  max-height: 10vh;
  overflow: auto;
  margin: 0 0 6px;
  color: var(--editorColor60);
  font-size: 13px;
}
.conversion-tabs {
  --el-color-primary: var(--themeColor);
  --el-text-color-primary: var(--editorColor);
  --el-border-color-light: var(--editorColor10);
  --el-tabs-header-height: 36px;
}
.conversion-tabs :deep(.el-tabs__header) {
  margin-bottom: 10px;
}
.destinations {
  display: grid;
  gap: 3px;
}
.destination {
  position: relative;
  display: flex;
  padding: 9px 12px;
  border-radius: 7px;
  align-items: flex-start;
  gap: 10px;
  line-height: 20px;
  color: var(--editorColor);
  cursor: pointer;
}
.destination label {
  cursor: inherit;
  font-weight: 550;
}
.destination label::before {
  content: '';
  position: absolute;
  inset: 0;
}
.destination:hover:not(.unavailable) {
  background: var(--editorColor04);
}
.destination.selected, .destination.selected:hover {
  background: var(--themeColor10);
}
.destination.selected label {
  color: var(--themeColor);
}
.destination.unavailable {
  color: var(--editorColor60);
  cursor: not-allowed;
}
.hint {
  display: block;
  margin: 2px 0 0;
  color: var(--editorColor60);
  font-size: 12px;
  line-height: 1.5;
}
.configure {
  position: relative;
  border: 0;
  padding: 0;
  background: transparent;
  text-align: start;
  color: var(--themeColor);
  cursor: pointer;
}
.configure:hover {
  text-decoration: underline;
}
.conversion-tabs input {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  margin: 0;
  accent-color: var(--themeColor);
}
.destination input {
  margin-top: 3px;
}
.format-options, .format-options label {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 18px;
}
.format-options label {
  gap: 7px;
  padding-block: 8px;
  cursor: pointer;
}
.media-types, .status, .issues {
  margin-top: 10px;
}
.media-types, .status {
  border-top: 1px solid var(--editorColor10);
  padding-top: 10px;
}
.conversion-tabs:has(.media-types) + .status {
  border: 0;
  padding-top: 0;
  margin-top: 4px;
}
.status {
  margin-bottom: 0;
  color: var(--editorColor80);
  line-height: 1.5;
}
.issues ul {
  max-height: 24vh;
  overflow: auto;
  padding-inline-start: 20px;
}
</style>
