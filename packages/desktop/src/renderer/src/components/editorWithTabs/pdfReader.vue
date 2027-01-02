<template>
  <section
    class="pdf-reader"
    :class="{ 'pdf-inactive': !active }"
    :aria-label="file.filename"
    :aria-busy="!ready && !error"
  >
    <iframe
      v-if="source"
      ref="frame"
      :key="frameKey"
      :src="source"
      :title="file.filename"
      :tabindex="active ? 0 : -1"
      :class="{ ready }"
      referrerpolicy="no-referrer"
      @load="frameLoaded"
    />
    <div
      v-if="!ready"
      class="pdf-state"
      role="status"
    >
      <div class="pdf-message">
        <pdf-icon />
        <strong>{{ file.filename }}</strong>
        <p>{{ error ? t('pdfReader.' + error) : t('pdfReader.opening') }}</p>
        <div
          v-if="error"
          class="pdf-actions"
        >
          <button
            type="button"
            @click="reload"
          >
            {{ t('largeFile.retry') }}
          </button>
          <button
            type="button"
            @click="reveal"
          >
            {{ t('contextMenu.tabs.showInFolder') }}
          </button>
        </div>
      </div>
    </div>
    <div
      v-if="searchOpen"
      class="pdf-find"
      role="search"
      @keydown.esc.stop.prevent="closeSearch(true)"
    >
      <el-icon><Search /></el-icon>
      <input
        ref="input"
        v-model="query"
        maxlength="1024"
        :placeholder="t('menu.edit.find')"
        :aria-label="t('menu.edit.find')"
        @compositionstart="startComposition"
        @compositionend="endComposition"
        @keydown.enter="onEnter"
      >
      <span aria-live="polite">{{ matches }}</span>
      <button
        type="button"
        :aria-label="t('menu.edit.findPrevious')"
        :disabled="!query"
        @click="search(false, true)"
      >
        <el-icon><ArrowUp /></el-icon>
      </button>
      <button
        type="button"
        :aria-label="t('menu.edit.findNext')"
        :disabled="!query"
        @click="search(true, true)"
      >
        <el-icon><ArrowDown /></el-icon>
      </button>
      <button
        type="button"
        :aria-label="t('titleBar.close')"
        @click="closeSearch(true)"
      >
        <el-icon><Close /></el-icon>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowDown, ArrowUp, Close, Search } from '@element-plus/icons-vue'
import type { IFileState } from '@shared/types/files'
import PdfIcon from '../pdfIcon.vue'
import bus from '@/bus'

const props = defineProps<{ file: IFileState; active: boolean }>()
const { t } = useI18n()
const ipc = window.electron.ipcRenderer
const source = ref('')
const error = ref<'missing' | 'invalid'>()
const ready = ref(false)
const frameKey = ref(0)
const frame = ref<HTMLIFrameElement>()
const input = ref<HTMLInputElement>()
const searchOpen = ref(false)
const query = ref('')
const matches = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
let generation = 0
let composing = false
let focusAfterSearch = false
let exclusion: ReturnType<typeof setTimeout> | undefined
let dispatch = 0
let lastQuery = ''

function frameLoaded(event: Event) {
  if (event.target !== frame.value) return
  // CSP can replace a blocked navigation with an error page before Electron
  // sees will-frame-navigate. Only the initial document belongs in this frame.
  if (ready.value) {
    ready.value = false
    frameKey.value++
    return
  }
  ready.value = true
}

function reveal() {
  window.electron.shell.showItemInFolder(props.file.pathname)
}

async function reload() {
  const request = ++generation
  closeSearch()
  source.value = ''
  error.value = undefined
  ready.value = false
  try {
    const result = await ipc.invoke('mt::pdf::open', props.file.id)
    if (generation !== request) return
    if ('error' in result) error.value = result.error
    else source.value = result.url + (props.file.pdfPage ? '#page=' + props.file.pdfPage : '')
  } catch {
    if (generation === request) error.value = 'invalid'
  }
}

function finishDispatch() {
  if (exclusion !== undefined) {
    clearTimeout(exclusion)
    exclusion = undefined
    document.body.inert = false
  }
  if (focusAfterSearch && props.active && searchOpen.value && !composing &&
    (document.activeElement === document.body || document.activeElement === frame.value))
    input.value?.focus({ preventScroll: true })
}

function stopSearch() {
  clearTimeout(timer)
  dispatch++
  finishDispatch()
  focusAfterSearch = false
  matches.value = ''
  if (lastQuery) void ipc.invoke('mt::pdf::find', props.file.id, '', true, false)
  lastQuery = ''
}

function startComposition() {
  composing = true
  clearTimeout(timer)
  finishDispatch()
}

function endComposition() {
  composing = false
  scheduleSearch()
}

function onEnter(event: KeyboardEvent) {
  if (event.isComposing || composing) return
  event.preventDefault()
  search(!event.shiftKey, true)
}

function search(forward = true, next = false) {
  clearTimeout(timer)
  if (composing || !props.active || !searchOpen.value) return
  const text = query.value
  if (!text) {
    stopSearch()
    return
  }
  const request = ++dispatch
  const advance = next && lastQuery === text
  lastQuery = text
  // Chromium searches the host and its out-of-process PDFs together. Exclude the
  // host during dispatch to avoid matching the query itself or the adjacent note.
  if (exclusion !== undefined || !document.body.inert) {
    if (exclusion === undefined) focusAfterSearch = document.activeElement === input.value
    clearTimeout(exclusion)
    document.body.inert = true
    exclusion = setTimeout(finishDispatch, 100)
  }
  void ipc.invoke('mt::pdf::find', props.file.id, text, forward, advance).then(() => {
    requestAnimationFrame(() => {
      if (request === dispatch && exclusion !== undefined) finishDispatch()
    })
  }).catch(() => {
    if (request === dispatch) stopSearch()
  })
}

function scheduleSearch() {
  clearTimeout(timer)
  if (composing || !searchOpen.value) return
  if (!query.value) stopSearch()
  else timer = setTimeout(search, 180)
}

watch(query, scheduleSearch)

function closeSearch(focus = false) {
  searchOpen.value = false
  composing = false
  stopSearch()
  if (focus) frame.value?.focus()
}

async function find(action: unknown) {
  if (!props.active || !ready.value) return
  if (action !== 'find' && searchOpen.value && query.value) {
    search(action === 'findNext', true)
    return
  }
  searchOpen.value = true
  await nextTick()
  input.value?.select()
  if (query.value) search()
}

const stop = ipc.on('mt::pdf::matches', (_, id, active, total) => {
  if (!searchOpen.value || props.file.id !== id || composing || !lastQuery || lastQuery !== query.value) return
  matches.value = `${Math.max(0, active)} / ${total}`
  finishDispatch()
})
bus.on('pdf-find', find)
watch([() => props.file.pathname, () => props.file.pdfRevision], reload, { immediate: true })
watch(() => props.active, active => {
  if (!active) closeSearch()
})
onBeforeUnmount(() => {
  generation++
  closeSearch()
  bus.off('pdf-find', find)
  stop()
})
</script>

<style scoped>
.pdf-reader {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  border-top: 1px solid var(--editorColor10);
  background: #28292a;
  color: var(--editorColor);
  -webkit-app-region: no-drag;
}
iframe, .pdf-state {
  position: absolute;
  inset: 0;
  height: 100%;
  width: 100%;
  border: 0;
}
iframe {
  opacity: 0;
  color-scheme: dark;
}
iframe.ready { opacity: 1; }
.pdf-inactive iframe,
:global(.is-resizing-panes .pdf-reader iframe),
:global(.dragging-tab .pdf-reader iframe),
:global(.resizing-sidebar .pdf-reader iframe),
:global(.dropping-document .pdf-reader iframe) {
  pointer-events: none;
}
.pdf-state {
  display: grid;
  place-items: center;
  background: var(--editorBgColor);
  overflow: auto;
}
.pdf-message {
  width: min(340px, 86%);
  text-align: center;
  padding: 24px 0;
  font-size: 14px;
}
.pdf-message .pdf-icon { width: 44px; height: 44px; margin: 0; }
.pdf-message strong { display: block; overflow-wrap: anywhere; margin: 12px 0 6px; font-weight: 600; }
.pdf-message p { margin: 0; font-size: 13px; opacity: 0.72; line-height: 1.6; }
.pdf-actions { display: flex; justify-content: center; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
button {
  background: transparent;
  color: inherit;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font: inherit;
  cursor: pointer;
  border: none;
  border-radius: 5px;
}
button:hover { background: var(--floatHoverColor); }
button:disabled { opacity: 0.4; cursor: default; }
.pdf-actions button {
  font-size: 13px;
  padding: 7px 14px;
  border: 1px solid var(--editorColor10);
}
.pdf-actions button:first-child {
  color: var(--themeColor);
  background: color-mix(in srgb, var(--themeColor) 10%, transparent);
}
.pdf-find {
  position: absolute;
  top: 10px;
  inset-inline-end: 12px;
  width: min(300px, calc(100% - 24px));
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 5px 6px 5px 12px;
  border: 1px solid var(--floatBorderColor);
  border-radius: 9px;
  background: var(--floatBgColor);
  box-shadow: 0 4px 18px #0003;
  font-size: 14px;
}
.pdf-find input {
  flex: 1;
  min-width: 0;
  padding: 4px;
  font: inherit;
  color: inherit;
  background: transparent;
  border: none;
  outline: none;
}
.pdf-find:focus-within { border-color: var(--themeColor); }
.pdf-find span { font-size: 12px; font-variant-numeric: tabular-nums; opacity: 0.7; }
.pdf-find button { width: 26px; height: 26px; }
</style>
