<template>
  <el-dialog
    :model-value="true"
    :title="title"
    width="min(500px, 90vw)"
    append-to-body
    align-center
    :show-close="phase !== 'converting'"
    :close-on-click-modal="phase !== 'converting'"
    :close-on-press-escape="phase !== 'converting'"
    @close="emit('close')"
  >
    <p class="target">
      {{ targetName }}
    </p>
    <div
      v-if="phase !== 'done'"
      class="conversion-options"
      role="radiogroup"
      :aria-label="title"
    >
      <label
        v-for="option in conversionOptions"
        :key="option"
      >
        <input
          v-model="mode"
          type="radio"
          name="media-conversion"
          :value="option"
          :disabled="phase === 'converting'"
        >
        {{ t(`mediaConversion.${option}`) }}
      </label>
      <div class="format-options">
        <span>{{ t('mediaConversion.images') }}</span>
        <label
          v-for="format in imageFormats"
          :key="format"
        >
          <input
            v-model="mode"
            type="radio"
            name="media-conversion"
            :value="format"
            :aria-label="t('mediaConversion.imageTarget', { format: formatLabel(format) })"
            :disabled="phase === 'converting'"
          >
          {{ formatLabel(format) }}
        </label>
      </div>
    </div>
    <div
      v-if="phase !== 'done' && mode === 'embed' && (counts.image || counts.video)"
      class="media-types"
    >
      <el-checkbox
        v-model="selection.image"
        :disabled="phase !== 'ready' || !counts.image"
      >
        {{ t('batchMedia.images', { count: counts.image }) }}
      </el-checkbox>
      <el-checkbox
        v-model="selection.video"
        :disabled="phase !== 'ready' || !counts.video"
      >
        {{ t('batchMedia.videos', { count: counts.video }) }}
      </el-checkbox>
    </div>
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
    <template #footer>
      <el-button
        :disabled="phase === 'converting'"
        @click="emit('close')"
      >
        {{ t(phase === 'done' ? 'dialog.close' : 'common.cancel') }}
      </el-button>
      <el-button
        v-if="phase !== 'done'"
        type="primary"
        :disabled="phase !== 'ready' || !selectedCount"
        @click="convert"
      >
        {{ t(mode === 'embed' ? 'batchMedia.convert' : 'mediaConversion.confirm', { count: selectedCount }) }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BatchMediaTarget } from '@/contextMenu/batchMedia'
import { imageFormats, type ImageFormat } from '@/util/imageConversion'
import {
  convertImageStorage,
  convertMediaDocument,
  scanImageStorage,
  scanMediaDocument,
  type ImageStorage,
  type ImageStorageDocument,
  type MediaDocument,
  type MediaEditor
} from '@/services/batchMedia'
import { useEditorStore } from '@/store/editor'
import { usePreferencesStore } from '@/store/preferences'

const props = defineProps<{ target: BatchMediaTarget; edit: MediaEditor }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const conversionOptions = ['embed', 'base64', 'compact'] as const
const formatLabel = (format: ImageFormat) => format === 'webp' ? 'WebP' : format.toUpperCase()
const mode = ref<'embed' | ImageStorage | ImageFormat>('embed')
const tabId = props.target.scope === 'document' ? props.target.tabId : undefined
const targetName = props.target.scope === 'document' ? props.target.pathname || props.target.filename : props.target.pathname
const title = computed(() => t(props.target.scope === 'batch' ? 'batchMedia.title' : 'mediaConversion.convert'))
const phase = ref<'scanning' | 'ready' | 'converting' | 'done'>('scanning')
const selection = reactive({ image: true, video: true })
const selectedTypes = computed(() => mode.value === 'embed' ? selection : { image: true, video: false })
const counts = reactive({ image: 0, video: 0 })
const selectedCount = computed(() => (selectedTypes.value.image ? counts.image : 0) + (selectedTypes.value.video ? counts.video : 0))
const targets = shallowRef<{ files: string[][]; issues: string[] }>()
const documents = shallowRef<(MediaDocument | ImageStorageDocument)[]>([])
const selectedDocuments = computed(() => documents.value.filter(doc =>
  'storage' in doc || doc.media.some(item => selectedTypes.value[item.kind])))
const issues = ref<string[]>([])
const singleScanError = computed(() => !!tabId && phase.value === 'ready' && issues.value.length === 1)
const processed = ref(0)
const converted = ref(0)
const total = ref(0)
let closed = false
const status = computed(() => {
  if (phase.value === 'done') return t(mode.value === 'embed' ? 'batchMedia.done' : 'mediaConversion.imagesDone', { count: converted.value })
  if (phase.value === 'ready') {
    if (singleScanError.value) return issues.value[0]
    if (!documents.value.length) {
      if (issues.value.length) return ''
      return t(mode.value === 'embed' ? 'mediaConversion.noLinks' : 'mediaConversion.empty')
    }
    if (mode.value === 'compact' || mode.value === 'base64') {
      const encoding = mode.value === 'compact' ? 'UTF-16LE' : 'UTF-8'
      if (tabId) return t('mediaConversion.documentPending', { encoding })
      return t('mediaConversion.pending', { files: documents.value.length, encoding })
    }
    const scope = tabId ? '' : t('batchMedia.pending', { count: selectedDocuments.value.length })
    if (mode.value === 'embed') return scope
    const format = t('mediaConversion.formatPending', { format: formatLabel(mode.value) })
    return scope ? `${format} ${scope}` : format
  }
  return t(phase.value === 'scanning' ? 'batchMedia.scanning' : 'batchMedia.converting', {
    current: processed.value, total: total.value
  })
})
function report(pathname: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  issues.value.push(tabId ? message : pathname + ' — ' + message)
}

onMounted(async() => {
  const store = useEditorStore()
  store.flushActiveEditor()
  const { target } = props
  if (target.scope === 'document' || store.tabs.some(tab => tab.isPendingCreation && tab.pathname === target.pathname)) {
    targets.value = { files: [[target.pathname]], issues: [] }
    return
  }
  try {
    targets.value = await window.electron.ipcRenderer.invoke(
      'mt::media::list-documents', target.pathname, target.isDirectory, [...usePreferencesStore().treePathExcludePatterns],
      store.tabs.map(tab => tab.pathname).filter(Boolean)
    )
  } catch (error) {
    report(target.pathname, error)
    phase.value = 'ready'
  }
})

watch([targets, mode], async([list, option], _, onCleanup) => {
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
  const scanned: (MediaDocument | ImageStorageDocument)[] = []
  for (const paths of list.files) {
    try {
      const doc = option === 'base64' || option === 'compact'
        ? await scanImageStorage(paths, option, tabId)
        : await scanMediaDocument(paths, option === 'embed' ? undefined : option, tabId)
      if (cancelled) return
      if ('storage' in doc) {
        if (doc.count) scanned.push(doc)
        counts.image += doc.count
      } else {
        if (doc.media.length) scanned.push(doc)
        for (const item of doc.media) counts[item.kind]++
      }
    } catch (error) {
      if (cancelled) return
      report(paths[0], error)
    }
    processed.value++
  }
  documents.value = scanned
  phase.value = 'ready'
})
onBeforeUnmount(() => { closed = true })

async function convert() {
  if (phase.value !== 'ready' || !selectedCount.value) return
  phase.value = 'converting'
  processed.value = 0
  const pending = selectedDocuments.value
  total.value = pending.length
  for (const doc of pending) {
    if (closed) return
    try {
      let count: number
      if ('storage' in doc) count = await convertImageStorage(doc)
      else count = await convertMediaDocument(doc, selectedTypes.value, props.edit, detail => report(doc.pathname, detail))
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
.target, .status, .issues li {
  overflow-wrap: anywhere;
}
.target {
  max-height: 12vh;
  overflow: auto;
  margin: 0 0 14px;
  color: var(--editorColor60);
  font-size: 13px;
}
.conversion-options {
  padding-block: 8px;
  border-block: 1px solid var(--editorColor10);
  color: var(--editorColor);
}
.conversion-options label, .format-options {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
}
.conversion-options label {
  cursor: pointer;
}
.conversion-options input {
  margin: 0;
  accent-color: var(--themeColor);
}
.format-options {
  flex-wrap: wrap;
  column-gap: 16px;
}
.media-types, .status {
  margin: 12px 0 0;
}
.media-types {
  --el-color-primary: var(--themeColor);
}
.status {
  color: var(--editorColor80);
  line-height: 1.5;
}
.issues {
  margin-top: 12px;
}
.issues ul {
  max-height: 24vh;
  overflow: auto;
  padding-inline-start: 20px;
}
</style>
