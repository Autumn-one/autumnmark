<template>
  <div class="versions">
    <div
      v-if="issue || !preferences.documentHistoryEnabled || error"
      class="notice"
      role="status"
    >
      <div v-if="!preferences.documentHistoryEnabled">
        {{ t('versions.disabled') }}
      </div>
      <div v-if="issue">
        {{ t('versions.' + issue) }}
      </div>
      <div v-if="error">
        {{ error }}
      </div>
    </div>
    <p
      v-if="!entries.length"
      class="notice"
    >
      {{ t(loading ? 'themeHistory.loading' : 'versions.empty') }}
    </p>
    <div
      v-else
      class="layout"
    >
      <nav :aria-label="t('versions.versions')">
        <template
          v-for="(entry, index) in entries"
          :key="index"
        >
          <h3 v-if="index === 0 || day(entry) !== day(entries[index - 1])">
            {{ day(entry) }}
          </h3>
          <button
            type="button"
            :aria-pressed="entry === selected"
            @click="choose(entry)"
          >
            <strong>{{ t('versions.' + entry.kind) }}</strong>
            <time :datetime="new Date(entry.time).toISOString()">{{ new Date(entry.time).toLocaleTimeString(locale) }}</time>
            <small v-if="entry === selected && matches">{{ t('versions.matches') }}</small>
          </button>
        </template>
      </nav>
      <section v-if="text !== undefined">
        <header>
          <button
            v-for="mode in modes"
            :key="mode"
            type="button"
            :aria-pressed="view === mode"
            :disabled="(mode === 'previous' && !previous) || (mode === 'compare' && currentText === undefined)"
            @click="preference = mode"
          >
            {{ t('versions.' + mode) }}
          </button>
        </header>
        <version-diff
          v-if="base !== undefined"
          :key="view"
          :base="base"
          :text="text"
          :previous="view === 'previous'"
        />
        <p
          v-else-if="view === 'previous'"
          class="notice"
          role="status"
        >
          {{ t(previousFailed ? 'versions.storage' : 'themeHistory.loading') }}
        </p>
        <pre v-if="view === 'original' || (view === 'previous' && previousFailed)">{{ text }}</pre>
        <footer v-if="confirming">
          <span>{{ t('versions.confirm') }} {{ preferences.autoSave ? t('versions.autoNote') : '' }}</span>
          <button
            type="button"
            :disabled="busy"
            @click="confirming = false"
          >
            {{ t('dialog.cancel') }}
          </button>
          <button
            type="button"
            class="primary"
            :disabled="busy || !canRestore"
            @click="restore"
          >
            {{ t('themeHistory.confirmRestore') }}
          </button>
        </footer>
        <footer v-else>
          <button
            type="button"
            @click="copy"
          >
            {{ t(copied ? 'versions.copied' : 'versions.copy') }}
          </button>
          <button
            type="button"
            @click="openCopy"
          >
            {{ t('versions.openCopy') }}
          </button>
          <button
            type="button"
            class="primary"
            :disabled="!canRestore"
            @click="confirming = true"
          >
            {{ t('versions.restore') }}
          </button>
        </footer>
      </section>
      <p
        v-else-if="!error"
        class="notice"
      >
        {{ t('themeHistory.loading') }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { isPdfPath } from '@shared/pdf'
import { isImageViewerPath } from '@shared/imageViewer'
import { isDrawingPath } from '@shared/drawing'
import { versionIssue, type DocumentVersion, type VersionIssue } from '@shared/documentVersions'
import type { EditMarkdown } from '@shared/markdownEdits'
import { getSessionActions, useEditorStore } from '@/store/editor'
import { usePreferencesStore } from '@/store/preferences'
import VersionDiff from './versionDiff.vue'
import { versionView, restoreVersion, type VersionView } from './versionActions'

const props = defineProps<{ read: (id: string) => string | undefined; edit: EditMarkdown }>()
const emit = defineEmits<{ close: [] }>()
const { t, locale } = useI18n()
const editor = useEditorStore()
const preferences = usePreferencesStore()
const ipc = window.electron.ipcRenderer
const file = computed(() => editor.currentFile)
const target = computed(() => {
  const tab = file.value
  if (tab?.pathname && !isPdfPath(tab.pathname) && !isImageViewerPath(tab.pathname) && !tab.isPendingCreation && !tab.isReleaseNotice) return { id: tab.id, pathname: tab.pathname }
  return undefined
})
const entries = shallowRef<DocumentVersion[]>([])
const selected = shallowRef<DocumentVersion>()
const text = ref<string>()
const error = ref('')
const savedIssue = ref<VersionIssue>()
const loading = ref(false)
const day = (entry: DocumentVersion) => new Date(entry.time).toLocaleDateString(locale.value, { dateStyle: 'medium' })
const modes = ['previous', 'compare', 'original'] as const
const preference = ref<VersionView>('previous')
const currentText = ref<string>()
const previousText = ref<string>()
const previousFailed = ref(false)
const previous = computed(() => selected.value ? entries.value[entries.value.indexOf(selected.value) + 1] : undefined)
const view = computed(() => versionView(preference.value, !!previous.value, currentText.value !== undefined))
const base = computed(() => {
  if (view.value === 'previous') return previousText.value
  if (view.value === 'compare') return currentText.value
  return undefined
})
const matches = computed(() => text.value !== undefined && currentText.value === text.value)
const copied = ref(false)
const busy = ref(false)
const confirming = ref(false)
const partial = computed(() => file.value?.largeFileEdits !== undefined && file.value.bufferedViewportPartial !== false)
const drawing = computed(() => isDrawingPath(file.value?.pathname ?? ''))
const currentIssue = computed(() => {
  if (!target.value || !file.value) return 'untitled'
  if (drawing.value) return 'drawing'
  if (partial.value) return 'unsupported'
  return versionIssue(file.value.markdown.replace(/\r\n?/g, '\n'))
})
const issue = computed(() => currentIssue.value ?? savedIssue.value)
const canRestore = computed(() => {
  const tab = file.value
  return currentText.value !== undefined && !matches.value && preferences.documentHistoryEnabled && !currentIssue.value && tab && !tab.readOnly &&
    !tab.modeChanging && !tab.diskConflict && !tab.diskMissing && text.value !== undefined
})

let request = 0
let revision = 0
watch([file, target, () => file.value?.markdown, () => file.value?.bufferedContentRevision,
  () => file.value?.largeFileVersion, () => file.value?.largeFileEdits, canRestore, () => preferences.isSourceMode, () => preferences.autoSave], () => {
  revision++
  confirming.value = false
}, { flush: 'sync' })
watch([target, partial, drawing, () => file.value?.markdown, () => file.value?.bufferedContentRevision,
  () => file.value?.largeFileVersion, () => file.value?.modeChanging, () => preferences.isSourceMode], refreshCurrent,
{ flush: 'post' })

function refreshCurrent() {
  const resource = target.value
  currentText.value = resource && !partial.value && !drawing.value
    ? props.read(resource.id)?.replace(/\r\n?/g, '\n')
    : undefined
}

watch([view, previous, text], async([mode, entry, snapshot], _, onCleanup) => {
  const resource = target.value
  if (mode !== 'previous' || !resource || !entry || snapshot === undefined || previousText.value !== undefined) return
  let stale = false
  onCleanup(() => { stale = true })
  previousFailed.value = false
  try {
    const content = await ipc.invoke('mt::versions::read', resource, entry.hash)
    if (!stale) previousText.value = content
  } catch {
    if (!stale) previousFailed.value = true
  }
})

onBeforeUnmount(() => {
  request++
  revision++
})

async function load() {
  editor.flushActiveEditor()
  const id = ++request
  const resource = target.value
  entries.value = []
  selected.value = undefined
  savedIssue.value = undefined
  text.value = undefined
  loading.value = !!resource
  if (!resource) return
  try {
    const result = await ipc.invoke('mt::versions::list', resource)
    if (id !== request) return
    loading.value = false
    savedIssue.value = result.issue
    entries.value = result.entries
    if (result.entries.length) await choose(result.entries[0])
  } catch {
    if (id !== request) return
    loading.value = false
    savedIssue.value = 'storage'
  }
}

async function choose(entry: DocumentVersion) {
  const resource = target.value
  if (!resource) return
  const id = ++request
  previousText.value = undefined
  previousFailed.value = false
  selected.value = entry
  text.value = undefined
  copied.value = false
  error.value = ''
  confirming.value = false
  try {
    const snapshot = await ipc.invoke('mt::versions::read', resource, entry.hash)
    if (id !== request) return
    editor.flushActiveEditor()
    refreshCurrent()
    if (id === request) text.value = snapshot
  } catch {
    if (id === request) error.value = t('versions.storage')
  }
}

async function restore() {
  const resource = target.value
  const snapshot = text.value
  if (!resource || snapshot === undefined || !canRestore.value || busy.value) return
  busy.value = true
  const id = request
  try {
    editor.flushActiveEditor()
    const before = props.read(resource.id)
    if (before === undefined || !canRestore.value || versionIssue(before.replace(/\r\n?/g, '\n')))
      throw new Error('Incomplete document')
    const beforeRevision = revision
    const current = () => id === request && revision === beforeRevision && !!canRestore.value &&
      editor.currentFile?.id === resource.id && editor.currentFile.pathname === resource.pathname
    await restoreVersion(resource, before, snapshot, current,
      (target, markdown) => ipc.invoke('mt::versions::protect', target, markdown.replace(/\r\n?/g, '\n')), props.edit)
    editor.flushActiveEditor()
    emit('close')
  } catch {
    if (id !== request) return
    confirming.value = false
    await load()
    error.value = t('versions.restoreFailed')
  } finally { busy.value = false }
}

async function copy() {
  if (text.value === undefined) return
  try {
    await window.electron.clipboard.writeText(text.value)
    copied.value = true
  } catch { error.value = t('versions.copyFailed') }
}

async function openCopy() {
  const session = getSessionActions()
  if (!session || text.value === undefined) return
  try {
    await session.create(text.value, true)
    emit('close')
  } catch { error.value = t('versions.copyFailed') }
}

watch(target, () => {
  error.value = ''
  void load()
}, { immediate: true, flush: 'sync' })
</script>

<style scoped>
.versions, section { display: flex; flex-direction: column; min-height: 0; min-width: 0; }
.layout { display: grid; grid-template-columns: minmax(140px, 24%) minmax(0, 1fr); min-height: 0; height: min(660px, calc(100dvh - 150px)); grid-template-rows: minmax(0, 1fr); }
nav { overflow: auto; padding: 8px; background: var(--studio-toolbar); border-inline-end: 1px solid var(--studio-divider); }
button { padding: 6px 10px; border: 1px solid var(--studio-outline); border-radius: 6px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
section { overflow: auto; }
nav h3 { margin: 10px 8px 4px; color: var(--studio-muted); font-size: 12px; }
nav small { color: var(--themeColor); }
button:focus-visible { outline: 2px solid var(--themeColor); }
nav button { display: grid; gap: 3px; width: 100%; padding: 8px; text-align: start; border-color: transparent; }
button:enabled:hover { background: var(--studio-hover); }
button[aria-pressed=true] { background: var(--studio-tint); border-color: var(--themeColor); }
button:disabled { opacity: .5; cursor: default; }
button.primary:enabled { background: var(--buttonPrimaryBgColor); color: var(--buttonPrimaryFontColor); }
time, small, .notice { font-size: 12px; color: var(--studio-muted); }
.notice { margin: 0; padding: 8px 14px; }
header, footer { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; padding: 10px 14px; }
footer { justify-content: flex-end; border-top: 1px solid var(--studio-divider); }
footer span { flex: 1 1 220px; }
pre { flex: 1; min-height: 90px; margin: 0; padding: 8px 14px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; font: 13px/1.6 monospace; color: inherit; }
</style>
