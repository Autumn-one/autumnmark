<template>
  <side-bar-pane
    ref="leftPane"
    side="left"
    @open-history="emit('open-history')"
  />
  <slot />
  <side-bar-pane
    ref="rightPane"
    side="right"
    @open-history="emit('open-history')"
  />

  <template v-if="leftTarget && rightTarget">
    <Teleport :to="filesTarget">
      <div
        v-show="filesActive"
        id="sidebar-panel-files"
        class="sidebar-panel"
        role="tabpanel"
        aria-labelledby="sidebar-tab-files"
      >
        <tree :tabs="tabs">
          <template #search>
            <button
              ref="searchButton"
              v-tooltip
              type="button"
              class="plain-button sidebar-panel-action search-button"
              :aria-label="t('sideBar.icons.search')"
              @click="openSearch"
            >
              <Search aria-hidden="true" />
            </button>
          </template>
        </tree>
      </div>
      <side-bar-search
        v-if="searchActive"
        @back="returnToFiles"
      />
    </Teleport>

    <Teleport :to="outlineTarget">
      <div
        v-show="outlineActive"
        id="sidebar-panel-outline"
        class="sidebar-panel outline-panel"
        role="tabpanel"
        aria-labelledby="sidebar-tab-outline"
        :tabindex="tocRef?.canToggleAll ? -1 : 0"
      >
        <div class="outline-heading">
          <h2>{{ t('sideBar.toc.title') }}</h2>
          <button
            v-if="tocRef?.hasHeadings"
            v-tooltip
            type="button"
            class="plain-button sidebar-panel-action outline-bulk-toggle"
            :aria-label="bulkLabel"
            :disabled="!tocRef?.canToggleAll"
            @click="tocRef?.toggleAll()"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              aria-hidden="true"
            >
              <path d="M8 4h12v12M4 8h12v12H4z" />
              <path :d="tocRef?.allCollapsed ? 'M7 14h6m-3-3v6' : 'M7 14h6'" />
            </svg>
          </button>
        </div>
        <toc
          ref="tocRef"
          :visible="outlineVisible"
        />
      </div>
    </Teleport>

    <Teleport :to="targetFor('flashcards')">
      <div
        v-if="layoutStore.isPanelVisible('flashcards')"
        id="sidebar-panel-flashcards"
        class="sidebar-panel"
        role="tabpanel"
        aria-labelledby="sidebar-tab-flashcards"
      >
        <CardsPanel />
      </div>
    </Teleport>
    <Teleport :to="chatTarget">
      <div
        v-show="chatActive"
        id="sidebar-panel-documentChat"
        class="sidebar-panel"
        role="tabpanel"
        aria-labelledby="sidebar-tab-documentChat"
      >
        <component
          :is="chatPanel"
          v-if="chatPanel"
          ref="documentChat"
          :read-markdown="readMarkdown"
          :edit-markdown="editMarkdown"
          :chat-editor="chatEditor"
          :chat-document-loading="chatDocumentLoading"
          :visible="chatVisible"
          @theme-preview="previewTheme"
        />
      </div>
    </Teleport>
  </template>
</template>

<script setup lang="ts">
import { loadCardsPanel } from '@pro/renderer'
import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Search } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import { useLayoutStore } from '@/store/layout'
import { useEditorStore } from '@/store/editor'
import SideBarPane from './pane.vue'
import { loadChatPanel } from '@/services/panelLoaders'
import Tree from './tree.vue'
import Toc from './toc.vue'
import SideBarSearch from './search.vue'
import type { LocalTheme } from '@shared/localTheme'
import type { EditMarkdown } from '@shared/markdownEdits'
import type { SidebarPanelId } from '@shared/types/applicationState'
import bus from '@/bus'

const { t } = useI18n()

defineProps<{
  chatEditor: import('@shared/documentChat').DocumentChatEditor
  chatDocumentLoading: boolean
  readMarkdown: (id: string) => string | undefined
  editMarkdown: EditMarkdown
}>()

const emit = defineEmits<{
  'theme-preview': [theme: LocalTheme | null, documentId?: string]
  'open-history': []
}>()

function previewTheme(theme: LocalTheme | null, documentId?: string) {
  emit('theme-preview', theme, documentId)
}

const leftPane = ref<InstanceType<typeof SideBarPane> | null>(null)
const rightPane = ref<InstanceType<typeof SideBarPane> | null>(null)
const leftTarget = computed(() => leftPane.value?.contentEl ?? null)
const rightTarget = computed(() => rightPane.value?.contentEl ?? null)

type ChatPanel = typeof import('./documentChat.vue').default
const chatPanel = shallowRef<ChatPanel>()
const documentChat = ref<InstanceType<ChatPanel>>()
let chatLoading: Promise<void> | undefined
function loadChat() {
  if (chatPanel.value) return
  chatLoading ??= loadChatPanel().then(module => {
    chatPanel.value = module.default
  }).finally(() => { chatLoading = undefined })
  return chatLoading
}
defineExpose({
  async showHistoryTurn(chatId: string, turnId: string) {
    // History can open the sidebar for the first time before its component has mounted.
    await loadChat()
    await nextTick()
    await documentChat.value?.showHistoryTurn(chatId, turnId)
  }
})

const searchButton = ref<HTMLButtonElement | null>(null)
const tocRef = ref<InstanceType<typeof Toc> | null>(null)

const CardsPanel = defineAsyncComponent(loadCardsPanel)
const layoutStore = useLayoutStore()
const editorStore = useEditorStore()
const { tabs } = storeToRefs(editorStore)

const targetFor = (panel: SidebarPanelId): HTMLElement =>
  (layoutStore.panelSide(panel) === 'right' ? rightTarget.value : leftTarget.value) as HTMLElement

const paneViewFor = (panel: SidebarPanelId) =>
  layoutStore.panelSide(panel) === 'right' ? layoutStore.rightActiveView : layoutStore.leftActiveView

const filesTarget = computed(() => targetFor('files'))
const outlineTarget = computed(() => targetFor('outline'))
const chatTarget = computed(() => targetFor('documentChat'))

const filesActive = computed(() => paneViewFor('files') === 'files')
const searchActive = computed(() => paneViewFor('files') === 'search')
const outlineActive = computed(() => paneViewFor('outline') === 'outline')
const chatActive = computed(() => paneViewFor('documentChat') === 'documentChat')

const outlineVisible = computed(() => layoutStore.isPanelVisible('outline'))
const chatVisible = computed(() => layoutStore.isPanelVisible('documentChat'))

const bulkLabel = computed(() =>
  t(tocRef.value?.allCollapsed ? 'sideBar.toc.expandAll' : 'sideBar.toc.collapseAll')
)

watch(
  chatVisible,
  async visible => {
    if (visible) await loadChat()
  },
  { immediate: true, flush: 'sync' }
)

const setAllExpanded = (expanded: unknown): void => {
  const outline = tocRef.value
  if (typeof expanded !== 'boolean' || !outline?.canToggleAll) return
  layoutStore.revealPanel('outline')
  outline.setAllExpanded(expanded)
}

const openSearch = (): void => {
  layoutStore.selectPaneView(layoutStore.panelSide('files'), 'search')
}

const returnToFiles = (restoreFocus = true): void => {
  layoutStore.selectPaneView(layoutStore.panelSide('files'), 'files')
  if (restoreFocus) nextTick(() => searchButton.value?.focus())
}

onMounted(() => {
  bus.on('outline:set-all-expanded', setAllExpanded)
})

onUnmounted(() => {
  bus.off('outline:set-all-expanded', setAllExpanded)
})
</script>

<style scoped>
.sidebar-panel {
  height: 100%;
}

.outline-panel {
  display: flex;
  flex-direction: column;
  padding-inline: 8px;
}

.outline-heading {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  min-height: 32px;
  padding-inline: 4px;
}

.outline-heading h2 {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
}

.outline-panel .side-bar-toc {
  flex: 1;
  min-height: 0;
}

.sidebar-panel-action {
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  border-radius: 4px;
  color: var(--sideBarIconColor);
}

.sidebar-panel-action:hover:not(:disabled) {
  background: var(--sideBarItemHoverBgColor);
}

.sidebar-panel-action svg {
  width: 18px;
  height: 18px;
}

.outline-bulk-toggle:disabled {
  opacity: 0.4;
}

.outline-panel:focus-visible {
  outline: 1px solid var(--focusColor);
  outline-offset: -1px;
}
</style>
