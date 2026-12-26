<template>
  <Teleport to="body">
    <div ref="panel" class="heading-link-picker" :style="position" @mousedown.prevent>
      <ul v-if="matches.length" role="listbox" :aria-label="t('sideBar.toc.title')">
        <li
          v-for="(item, index) in matches" :key="item.anchor"
          role="option" :aria-selected="index === active"
          @mouseenter="active = index" @click="choose(index)"
        >
          <span>{{ item.content || item.anchor }}</span>
          <small>#{{ item.anchor }}</small>
        </li>
      </ul>
      <div
        v-else
        role="status"
      >
        {{ loading || loadingLocal ? t('commandPalette.loadingHeadings') : t('commandPalette.noResults') }}
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { getMarkdownOutline } from '@muyajs/core'
import { getMarkdownToStateOptions } from '@muyajs/core/state/markdownToState'
import { BufferedOutlineReader } from '@/services/bufferedOutline'
import { LARGE_FILE_SCAN_PAGES, type LargeFileDraft } from '@shared/largeFile'
import { headingLinkFile, type HeadingLinkRequest } from '@/util/headingLinks'
import { useEditorStore } from '@/store/editor'
import { usePreferencesStore } from '@/store/preferences'

const props = defineProps<{ request: HeadingLinkRequest }>()
const emit = defineEmits<{ close: [] }>()
const editor = useEditorStore()
const preferences = usePreferencesStore()
const { t } = useI18n()
const panel = ref<HTMLElement>()
const active = ref(0)
const loading = ref(false)
const remote = shallowRef<{ content: string; anchor: string }[]>([])
const filename = computed(() => props.request.file)
const target = computed(() => headingLinkFile(filename.value, editor.currentFile?.pathname))
const openTab = computed(() => {
  const path = target.value?.pathname
  return path && editor.tabs.find(tab => tab.pathname && window.fileUtils.isSamePathSync(tab.pathname, path))
})
const localIndex = computed(() => {
  const index = editor.bufferedOutline
  return index?.fileId === editor.currentFile?.id ? index : undefined
})
const loadingLocal = computed(() => !filename.value && !!editor.currentFile?.bufferedViewportPartial &&
  (!localIndex.value || !localIndex.value.failed && localIndex.value.scannedPages < localIndex.value.pageCount))

const draftTab = computed(() => openTab.value || undefined)
watch([target, draftTab, () => draftTab.value?.markdown, () => draftTab.value?.largeFileEdits,
  () => draftTab.value?.largeFileVersion, () => draftTab.value?.bufferedDocumentComplete] as const,
async([file, tab, draft, edits, version, complete], _, onCleanup) => {
  const controller = new AbortController()
  const { signal } = controller
  let reader: BufferedOutlineReader | undefined
  onCleanup(() => {
    controller.abort()
    reader?.close()
  })
  remote.value = []
  loading.value = false
  if (!file) return
  loading.value = true
  try {
    if (tab && edits !== undefined && !complete) {
      const pending: LargeFileDraft | undefined = edits ? JSON.parse(edits) : undefined
      const changes = new Map(pending?.pages)
      const read = (index: number) => window.electron.ipcRenderer.invoke(
        'mt::large-file::pages', tab.id, index, LARGE_FILE_SCAN_PAGES, pending?.snapshot
      )
      const first = await read(0)
      if (signal.aborted || !first.length) return
      const base = first[0]
      if (!pending?.snapshot && version && base.version !== version) return
      const { cjkEmphasis, superSubScript, highlightSyntax, inlineDiff } = preferences
      const options = { ...getMarkdownToStateOptions(preferences), cjkEmphasis, superSubScript, highlightSyntax, inlineDiff }
      const headings: typeof remote.value = []
      reader = new BufferedOutlineReader()
      await reader.scan(base.count, 0, undefined, undefined, options, signal, async index => {
        const pages = index === 0 ? first : await read(index)
        if (!pages.length || pages.some(page => page.version !== base.version || page.count !== base.count))
          throw new Error('Heading target changed')
        return pages.map(page => ({ text: page.text, edit: changes.get(page.index) }))
      }, update => {
        headings.length = update.start
        for (const item of update.items) headings.push(item)
      })
      if (!signal.aborted) remote.value = headings
      return
    }
    const markdown = typeof draft === 'string' ? draft : await window.electron.ipcRenderer.invoke(
      'mt::read-heading-link-document', file.pathname, preferences.autoGuessEncoding
    )
    if (!signal.aborted && markdown != null) remote.value = getMarkdownOutline(markdown, preferences).headings
  } catch {
    if (!signal.aborted) remote.value = []
  } finally {
    reader?.close()
    reader = undefined
    if (!signal.aborted) loading.value = false
  }
}, { immediate: true })

const matches = computed(() => {
  if (loadingLocal.value) return []
  const headings = props.request.file ? remote.value : (localIndex.value?.items ?? editor.listToc)
  const query = props.request.query.trim().toLowerCase()
  const matches: Array<{ anchor: string; content: string }> = []
  for (const item of headings) {
    const anchor = item.anchor
    const content = item.content ?? ''
    if (anchor && (anchor.includes(query) || content.toLowerCase().includes(query))) matches.push({ anchor, content })
    if (localIndex.value && matches.length === 100) break
  }
  return matches
})
watch(matches, () => { active.value = 0 })

const position = computed(() => {
  const { left, top, bottom } = props.request.rect
  return {
    left: Math.max(4, Math.min(left, window.innerWidth - 324)) + 'px',
    ...(window.innerHeight - bottom < 200 && top > 200
      ? { bottom: window.innerHeight - top + 4 + 'px' } : { top: bottom + 4 + 'px' })
  }
})
function choose(index: number) {
  const item = matches.value[index]
  if (item) props.request.apply((target.value?.href ?? '') + '#' + item.anchor, item.content || item.anchor)
  emit('close')
}
function keydown(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (!['Escape', 'ArrowUp', 'ArrowDown', 'Enter'].includes(event.key)) return
  if (event.key !== 'Escape' && !matches.value.length) return
  event.preventDefault()
  event.stopImmediatePropagation()
  if (event.key === 'Escape') emit('close')
  else if (event.key === 'Enter') choose(active.value)
  else {
    const count = matches.value.length
    active.value = (active.value + (event.key === 'ArrowDown' ? 1 : -1) + count) % count
    nextTick(() => panel.value?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }))
  }
}
function dismissOutside(event: Event) {
  if (!(event.target instanceof Node && panel.value?.contains(event.target))) emit('close')
}
onMounted(() => {
  window.addEventListener('keydown', keydown, true)
  document.addEventListener('pointerdown', dismissOutside, true)
  document.addEventListener('focusin', dismissOutside, true)
  window.addEventListener('blur', dismissOutside)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', keydown, true)
  document.removeEventListener('pointerdown', dismissOutside, true)
  document.removeEventListener('focusin', dismissOutside, true)
  window.removeEventListener('blur', dismissOutside)
})
</script>

<style scoped>
.heading-link-picker {
  position: fixed;
  z-index: 2100;
  width: min(320px, calc(100vw - 8px));
  max-height: min(240px, 42vh);
  overflow: auto;
  background: var(--floatBgColor);
  color: var(--editorColor);
  border: 1px solid var(--editorColor10);
  border-radius: 6px;
  box-shadow: 0 4px 16px #0002;
  font-size: 13px;
}
ul { margin: 0; padding: 4px; list-style: none; }
li, [role="status"] { padding: 6px 9px; }
li { cursor: pointer; overflow-wrap: anywhere; }
li[aria-selected="true"] { background: var(--floatHoverColor); }
small { display: block; opacity: 0.7; }
</style>
