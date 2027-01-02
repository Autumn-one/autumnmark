<template>
  <el-dialog
    :model-value="true"
    append-to-body
    align-center
    width="min(970px, calc(100vw - 24px))"
    class="catalog-theme-preview"
    :title="t('studio.preview')"
    :show-close="!busy"
    :close-on-press-escape="!busy"
    :close-on-click-modal="!busy"
    @close="close"
  >
    <div class="preview-toolbar">
      <div class="preview-controls">
        <el-select
          class="preview-picker"
          :model-value="choice.key"
          :aria-label="t('preferences.theme.chooseTheme')"
          :disabled="busy"
          filterable
          :show-arrow="false"
          popper-class="pref-dropdown"
          @change="emit('select', $event)"
          @visible-change="pickerOpen = $event"
          @wheel="selectWithWheel"
        >
          <el-option
            v-for="option in choices"
            :key="option.key"
            :label="themeOptionLabel(option.id, option.name, t('preferences.theme.featured'))"
            :value="option.key"
          />
        </el-select>
        <div
          class="preview-modes"
          role="group"
          :aria-label="t('studio.preview')"
        >
          <el-button
            size="small"
            :aria-pressed="!source"
            @click="source = false"
          >
            {{ t('studio.document') }}
          </el-button>
          <el-button
            size="small"
            :aria-pressed="source"
            @click="source = true"
          >
            {{ t('studio.source') }}
          </el-button>
        </div>
      </div>
      <preview-audio
        v-if="candidate && !source"
        :theme="candidate"
      />
      <el-button
        :icon="Grid"
        :aria-pressed="comparison"
        :disabled="!canCompare"
        @click="compare = !compare"
      >
        {{ t('preferences.theme.compare') }}
      </el-button>
    </div>
    <div
      class="preview-boards"
      :class="{ 'is-comparing': comparison }"
    >
      <figure v-if="comparison">
        <figcaption><strong>{{ currentName }}</strong> · {{ t('preferences.theme.currentTheme') }}</figcaption>
        <div class="preview-board">
          <preview-frame
            :theme="current"
            :title="currentName"
            :markdown="sample.markdown"
            :filename="sample.filename"
            :sidebar="t('studio.sample')"
            :source="source"
            @dismiss="close"
          />
        </div>
      </figure>
      <figure>
        <figcaption v-if="comparison">
          <strong>{{ choice.name }}</strong> · {{ t('preferences.theme.previewing') }}
        </figcaption>
        <div class="preview-board">
          <preview-frame
            v-if="candidate !== undefined"
            :theme="candidate"
            :title="choice.name"
            :markdown="sample.markdown"
            :filename="sample.filename"
            :sidebar="t('studio.sample')"
            :source="source"
            @dismiss="close"
          />
          <div
            v-else
            class="preview-message"
          >
            <p
              v-if="status === 'loading'"
              role="status"
            >
              {{ t('preferences.theme.previewLoading') }}
            </p>
            <template v-else>
              <p role="alert">
                {{ t('preferences.theme.previewFailed') }}
              </p>
              <el-button
                size="small"
                @click="loadPreview"
              >
                {{ t('remoteContent.retry') }}
              </el-button>
              <img
                v-if="choice.image"
                :src="choice.image"
                :alt="choice.name"
                referrerpolicy="no-referrer"
              >
            </template>
          </div>
        </div>
      </figure>
    </div>
    <p
      v-if="error"
      class="preview-error"
      role="alert"
    >
      {{ error }}
    </p>
    <template #footer>
      <div class="preview-footer">
        <span>{{ t('preferences.theme.currentTheme') }} · {{ currentName }}</span>
        <div class="preview-controls">
          <el-button
            :disabled="busy"
            @click="close"
          >
            {{ t('dialog.close') }}
          </el-button>
          <el-button
            type="primary"
            :loading="busy"
            :disabled="actionDisabled || candidate === undefined"
            @click="emit('apply')"
          >
            {{ actionLabel }}
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { isOnlineThemeAccessError } from '@shared/stargazer'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { Grid } from '@element-plus/icons-vue'
import PreviewAudio from '@/themeExperience/previewAudio.vue'
import { useSession } from '@/themeExperience/controller'
import { hasFeaturedPack, themeOptionLabel } from 'common/theme'
import { featuredPack } from '@/util/featuredPacks'
import { useI18n } from 'vue-i18n'
import type { CatalogThemeSource, LocalTheme } from '@shared/localTheme'
import type { ThemeChoiceItem } from './config'
import PreviewFrame from './previewFrame.vue'
import { featuredSample } from './featuredSamples'
import { themeSample } from './sample'
import '../common/dropdownAppearance.css'

const props = defineProps<{
  choices: ThemeChoiceItem[]
  choice: ThemeChoiceItem
  current: LocalTheme | string
  currentName: string
  release?: CatalogThemeSource
  actionLabel: string
  actionDisabled: boolean
  busy: boolean
  canCompare: boolean
  error: string
}>()
const emit = defineEmits<{ close: []; select: [key: string]; apply: [] }>()
const { t, locale } = useI18n()
const source = ref(false)
const compare = ref(false)
const pickerOpen = ref(false)
useSession().endPreview()
const comparison = computed(() => compare.value && props.canCompare)
const remoteTheme = shallowRef<LocalTheme>()
const status = ref<'loading' | 'failed' | 'ready'>('ready')
const candidate = computed(() => status.value === 'ready' ? remoteTheme.value ?? props.choice.local ?? props.choice.base : undefined)
const sample = computed(() => featuredSample(candidate.value, locale.value) ?? themeSample(locale.value))
let requestId = 0

watch(() => props.canCompare, available => { if (!available) compare.value = false })
watch([() => props.choice.key, () => props.release?.revision], loadPreview, { immediate: true })
onMounted(() => document.addEventListener('keydown', closeOnSpace, true))
onBeforeUnmount(() => {
  requestId++
  document.removeEventListener('keydown', closeOnSpace, true)
})

async function loadPreview(): Promise<void> {
  const pendingId = ++requestId
  const release = props.release
  remoteTheme.value = undefined
  const base = props.choice.base
  status.value = 'loading'
  try {
    let theme: LocalTheme | undefined
    if (release) theme = await window.electron.ipcRenderer.invoke('mt::theme::preview', release.id, release.revision)
    if (pendingId !== requestId) return
    if (hasFeaturedPack(base)) await featuredPack(base)
    if (pendingId !== requestId) return
    remoteTheme.value = theme
    status.value = 'ready'
  } catch (error) {
    if (isOnlineThemeAccessError(error)) {
      if (pendingId === requestId) close()
      return
    }
    if (pendingId === requestId) status.value = 'failed'
  }
}

function close(): void {
  if (!props.busy) emit('close')
}

function selectWithWheel(event: WheelEvent): void {
  if (props.busy || pickerOpen.value || event.ctrlKey || !event.deltaY ||
    Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
  event.preventDefault()
  const index = props.choices.findIndex(option => option.key === props.choice.key)
  const next = props.choices[index + Math.sign(event.deltaY)]
  if (next) emit('select', next.key)
}

function closeOnSpace(event: KeyboardEvent): void {
  if (event.key !== ' ' || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const target = event.target
  if (target instanceof HTMLElement && (target.isContentEditable ||
    target.closest('textarea, select, input:not([role="combobox"]), [role="combobox"][aria-expanded="true"]'))) return
  event.preventDefault()
  event.stopPropagation()
  close()
}
</script>

<style scoped>
:global(.catalog-theme-preview) {
  --el-dialog-bg-color: var(--floatBgColor);
  --el-text-color-primary: var(--editorColor);
  --el-text-color-regular: var(--editorColor);
  --el-border-color: var(--floatBorderColor);
  --el-fill-color-blank: var(--floatBgColor);
  --el-color-primary: var(--buttonPrimaryBgColor);
  max-height: calc(100vh - 24px);
  overflow-y: auto;
}
.preview-toolbar, .preview-footer {
  display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 12px;
}
.preview-toolbar { margin-bottom: 12px; }
.preview-toolbar > .preview-controls { flex: 1 1 400px; }
.preview-controls { display: flex; flex-wrap: wrap; align-items: center; min-width: 0; gap: 7px; }
.preview-picker { width: 230px; max-width: 100%; }
.preview-modes { display: flex; flex-wrap: wrap; gap: 3px; }
.preview-modes .el-button + .el-button, .preview-controls .el-button + .el-button { margin-left: 0; }
.preview-modes [aria-pressed='true'], .preview-toolbar [aria-pressed='true'] {
  border-color: var(--themeColor);
  background: var(--themeColor10);
}
.preview-boards { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.preview-boards.is-comparing { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.preview-boards figure { min-width: 0; margin: 0; }
.preview-boards figcaption { margin-bottom: 5px; font-size: 12px; color: var(--editorColor80); }
.preview-board { border: 1px solid var(--floatBorderColor); border-radius: 7px; overflow: hidden; }
.preview-message { min-height: clamp(260px, 55vh, 490px); text-align: center; padding: 12px; }
.preview-message img { display: block; max-width: 100%; max-height: 35vh; object-fit: contain; margin: 10px auto 0; }
.preview-footer { font-size: 12px; color: var(--editorColor80); }
.preview-error { color: var(--deleteColor); margin: 7px 0 0; }
@media (max-width: 650px) {
  .preview-boards.is-comparing { grid-template-columns: minmax(0, 1fr); }
}
</style>
