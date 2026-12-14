<template>
  <div class="side-bar-search">
    <div class="search-header">
      <icon-tooltip :content="t('sideBar.search.backToFiles')">
        <button
          type="button"
          class="plain-button back-button"
          :aria-label="t('sideBar.search.backToFiles')"
          @click="emit('back')"
        >
          <el-icon
            :size="18"
            aria-hidden="true"
          >
            <BackIcon />
          </el-icon>
        </button>
      </icon-tooltip>
      <div class="search-wrapper input-focus-border">
        <input
          ref="searchEl"
          v-model="keyword"
          type="text"
          class="search-input"
          :placeholder="t('sideBar.search.searchInFolders')"
          @keydown="handleSearchKeydown"
          @input="handleSearchInput"
          @compositionstart="startComposition"
          @compositionend="finishComposition"
        >
        <div class="controls">
          <icon-tooltip :content="t('search.caseSensitive')">
            <button
              type="button"
              class="plain-button is-case-sensitive"
              :class="{ active: isCaseSensitive }"
              :aria-label="t('search.caseSensitive')"
              :aria-pressed="isCaseSensitive"
              @click.stop="caseSensitiveClicked()"
            >
              <FindCaseIcon aria-hidden="true" />
            </button>
          </icon-tooltip>
          <icon-tooltip :content="t('search.wholeWord')">
            <button
              type="button"
              class="plain-button is-whole-word"
              :class="{ active: isWholeWord }"
              :aria-label="t('search.wholeWord')"
              :aria-pressed="isWholeWord"
              @click.stop="wholeWordClicked()"
            >
              <FindWordIcon aria-hidden="true" />
            </button>
          </icon-tooltip>
          <icon-tooltip :content="t('search.useRegex')">
            <button
              type="button"
              class="plain-button is-regex"
              :class="{ active: isRegexp }"
              :aria-label="t('search.useRegex')"
              :aria-pressed="isRegexp"
              @click.stop="regexpClicked()"
            >
              <FindRegexIcon aria-hidden="true" />
            </button>
          </icon-tooltip>
        </div>
      </div>
    </div>

    <div
      v-if="showNoFolderOpenedMessage"
      class="search-message-section"
    >
      <span>{{ t(roots.length ? 'sideBar.search.noSearchableFolders' : 'sideBar.search.noFolderOpen') }}</span>
    </div>
    <div
      v-if="roots.some(root => root.status === 'unavailable')"
      class="search-message-section"
      role="status"
    >
      {{ t('sideBar.search.partialSearch') }}
    </div>
    <div
      v-if="showNoResultFoundMessage"
      class="search-message-section"
    >
      {{ t('sideBar.search.noResultsFound') }}
    </div>
    <div
      v-if="searchErrorString"
      class="search-message-section"
    >
      {{ searchErrorString }}
    </div>

    <div
      v-show="showSearchCancelArea"
      class="cancel-area"
    >
      <el-button
        type="primary"
        size="mini"
        @click="cancelSearcher"
      >
        {{ t('sideBar.search.cancel') }} <VideoPause />
      </el-button>
    </div>
    <div
      v-if="searchResult.length"
      class="search-result-info"
    >
      {{ searchResultInfo }}
    </div>
    <div
      v-if="searchResult.length"
      class="search-result"
    >
      <search-result-item
        v-for="item of searchResult"
        :key="item.filePath"
        :search-result="item"
        @select="openMatch(item.filePath, $event)"
      />
    </div>
    <div
      v-else
      class="empty"
    >
      <div class="no-data">
        <EmptyStateButton
          v-if="showNoFolderOpenedMessage"
          :label="t('sideBar.search.openFolder')"
          @click="openFolder"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useLayoutStore } from '@/store/layout'
import { useProjectStore } from '@/store/project'
import { useEditorStore } from '@/store/editor'
import { usePreferencesStore } from '@/store/preferences'
import { storeToRefs } from 'pinia'
import bus from '../../bus'
import log from 'electron-log'
import SearchResultItem from './searchResultItem.vue'
import RipgrepDirectorySearcher from '../../node/ripgrepSearcher'
import FindCaseIcon from '@/assets/icons/searchIcons/iconCase.svg'
import FindWordIcon from '@/assets/icons/searchIcons/iconWord.svg'
import FindRegexIcon from '@/assets/icons/searchIcons/iconRegex.svg'
import { Back as BackIcon, VideoPause } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import EmptyStateButton from '@/components/emptyStateButton.vue'
import IconTooltip from '@/components/iconTooltip/index.vue'
import type { SearchMatch, SearchResult } from './types'

const emit = defineEmits<{ back: [restoreFocus?: boolean] }>()

const { t } = useI18n()
const layoutStore = useLayoutStore()
const projectStore = useProjectStore()
const editorStore = useEditorStore()
const preferencesStore = usePreferencesStore()

let searcherCancelCallback: (() => void) | null = null
const ripgrepDirectorySearcher = new RipgrepDirectorySearcher()

const keyword = ref('')
const searchResult = ref<SearchResult[]>([])
const searcherRunning = ref(false)
const showSearchCancelArea = ref(false)
const searchErrorString = ref('')
const isCaseSensitive = ref(false)
const isWholeWord = ref(false)
const isRegexp = ref(false)
const searchEl = ref<HTMLInputElement | null>(null)

const searchVisible = computed(() => layoutStore.isViewVisible('search'))
const { currentFile } = storeToRefs(editorStore)
const { roots, availableRoots } = storeToRefs(projectStore)
let searchSequence = 0
let searchInputTimer: ReturnType<typeof setTimeout> | undefined
const composing = ref(false)
const {
  searchExclusions,
  searchMaxFileSize,
  searchIncludeHidden,
  searchNoIgnore,
  searchFollowSymlinks
} = storeToRefs(preferencesStore)

const searchMatches = computed(() => currentFile.value?.searchMatches)

let pendingMatch: { pathname: string; range: SearchMatch['range'] } | undefined

function revealMatch() {
  const file = currentFile.value
  const match = pendingMatch
  if (!file || !match || !window.fileUtils.isSamePathSync(file.pathname, match.pathname)) return
  pendingMatch = undefined
  bus.emit('reveal-folder-match', { id: file.id, range: match.range })
}

function openMatch(pathname: string, range: SearchMatch['range']) {
  pendingMatch = { pathname, range }
  const tab = editorStore.tabs.find(file => window.fileUtils.isSamePathSync(file.pathname, pathname))
  if (tab) {
    editorStore.CANCEL_PENDING_SIDEBAR_OPEN()
    if (currentFile.value?.id === tab.id) revealMatch()
    else editorStore.UPDATE_CURRENT_FILE(tab)
  } else {
    const requestId = editorStore.BEGIN_SIDEBAR_OPEN(pathname, false)
    if (requestId !== null) window.electron.ipcRenderer.send('mt::open-file', pathname, { requestId, preview: false })
  }
}

// Cold opens complete through the session store after the menu request returns.
watch(currentFile, revealMatch, { flush: 'post' })

const searchResultInfo = computed(() => {
  const fileCount = searchResult.value.length
  const matchCount = searchResult.value.reduce((acc, item) => {
    return acc + item.matches.length
  }, 0)

  return t('search.searchResultInfo', { matchCount, fileCount })
})

const showNoFolderOpenedMessage = computed(() => {
  return !availableRoots.value.length
})

const showNoResultFoundMessage = computed(() => {
  return (
    !showNoFolderOpenedMessage.value && !searchErrorString.value && searchResult.value.length === 0 && searcherRunning.value === false && keyword.value.length > 0
  )
})

const handleSearchKeydown = (event: KeyboardEvent): void => {
  if (event.key !== 'Escape' || event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  event.stopPropagation()
  emit('back', false)
}

const scheduleSearch = (): void => {
  clearTimeout(searchInputTimer)
  searchSequence++
  searcherCancelCallback?.()
  searcherRunning.value = true
  searchInputTimer = setTimeout(search, 180)
}

const handleSearchInput = (event: Event): void => {
  if (composing.value || (event as InputEvent).isComposing) return
  scheduleSearch()
}

const finishComposition = (): void => {
  composing.value = false
  scheduleSearch()
}

const startComposition = (): void => {
  composing.value = true
  clearTimeout(searchInputTimer)
  searchSequence++
  searcherCancelCallback?.()
  searcherRunning.value = false
}

const search = (): void => {
  clearTimeout(searchInputTimer)
  searchInputTimer = undefined
  const sequence = ++searchSequence
  searcherCancelCallback?.()
  const directories = availableRoots.value.map(root => root.pathname)
  searchResult.value = []
  searcherRunning.value = false
  stopShowSearchCancelAreaTimer()
  searchErrorString.value = ''
  searcherCancelCallback = null

  if (!keyword.value || !directories.length) {
    searchResult.value = []
    searcherRunning.value = false
    return
  }

  let canceled = false
  searcherRunning.value = true
  startShowSearchCancelAreaTimer()

  const newSearchResult: SearchResult[] = []
  // Keep a handle on the cancellable thenable separately from the chained
  // `.then().catch()` (which is a plain `Promise<void>` and loses `cancel`).
  const cancellable = ripgrepDirectorySearcher.search(directories, keyword.value, {
    didMatch: (res: unknown) => {
      if (canceled || sequence !== searchSequence) return
      const result = res as SearchResult
      if (!newSearchResult.some(item => window.fileUtils.isSamePathSync(item.filePath, result.filePath))) newSearchResult.push(result)
    },
    didComplete: status => {
      if (sequence !== searchSequence || canceled) return
      for (let index = newSearchResult.length - 1; index >= 0; index--) {
        if (status.invalidatedPaths?.includes(newSearchResult[index].filePath)) newSearchResult.splice(index, 1)
      }
      if (status.limited) searchErrorString.value = t('search.resultsIncomplete')
    },

    isCaseSensitive: isCaseSensitive.value,
    isWholeWord: isWholeWord.value,
    isRegexp: isRegexp.value,

    exclusions: searchExclusions.value,
    maxFileSize: searchMaxFileSize.value || null,
    includeHidden: searchIncludeHidden.value,
    noIgnore: searchNoIgnore.value,
    followSymlinks: searchFollowSymlinks.value,

    inclusions: window.fileUtils.MARKDOWN_INCLUSIONS
  })

  cancellable
    .then(() => {
      if (sequence !== searchSequence) return
      searchResult.value = newSearchResult
      searcherRunning.value = false
      searcherCancelCallback = null
      stopShowSearchCancelAreaTimer()
    })
    .catch((err) => {
      if (sequence !== searchSequence) return
      canceled = true
      cancellable.cancel()
      log.error('Error while searching in directory:', err)
      searchResult.value = newSearchResult
      searchErrorString.value = newSearchResult.length ? t('sideBar.search.partialSearch') : String(err.message || err)
      searcherRunning.value = false
      searcherCancelCallback = null
      stopShowSearchCancelAreaTimer()
    })

  searcherCancelCallback = cancellable.cancel.bind(cancellable)
}

const handleFindInFolder = (executeSearch: boolean | unknown = true): void => {
  nextTick(() => {
    if (searchEl.value) {
      searchEl.value.focus()
      // `searchMatches.value` may carry a `selectedText` populated elsewhere
      // (legacy contract from CodeMirror / find-in-page). Narrow defensively.
      const selectedText = (searchMatches.value as { selectedText?: string } | undefined)
        ?.selectedText
      if (selectedText) {
        keyword.value = selectedText
        if (executeSearch) {
          search()
        }
      }
    }
  })
}

const openFolder = (): void => {
  projectStore.ASK_FOR_OPEN_PROJECT()
}

const caseSensitiveClicked = (): void => {
  isCaseSensitive.value = !isCaseSensitive.value
  search()
}

const wholeWordClicked = (): void => {
  isWholeWord.value = !isWholeWord.value
  search()
}

const regexpClicked = (): void => {
  isRegexp.value = !isRegexp.value
  search()
}

let searchCancelTimer: ReturnType<typeof setTimeout> | null = null
const startShowSearchCancelAreaTimer = (): void => {
  if (searchCancelTimer) {
    clearTimeout(searchCancelTimer)
    searchCancelTimer = null
  }
  searchCancelTimer = setTimeout(() => {
    showSearchCancelArea.value = true
  }, 500)
}

const stopShowSearchCancelAreaTimer = (): void => {
  if (searchCancelTimer) {
    clearTimeout(searchCancelTimer)
    searchCancelTimer = null
  }
  showSearchCancelArea.value = false
}

const cancelSearcher = (): void => {
  clearTimeout(searchInputTimer)
  searchInputTimer = undefined
  searcherCancelCallback?.()
  searcherRunning.value = false
  stopShowSearchCancelAreaTimer()
}

watch(() => roots.value.map(root => `${root.key}:${root.status}`).join('|'), () => search())

watch(searchVisible, (value, oldValue) => {
  if (value && !oldValue) {
    handleFindInFolder(false)
  } else if (!value && oldValue) {
    bus.emit('search-blur')
  }
})

onMounted(() => {
  handleFindInFolder()
  bus.on('findInFolder', handleFindInFolder)
})
onUnmounted(() => {
  clearTimeout(searchInputTimer)
  searchSequence++
  bus.off('findInFolder', handleFindInFolder)
  cancelSearcher()
  stopShowSearchCancelAreaTimer()
})
</script>

<style scoped>
.side-bar-search {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.search-header {
  display: flex;
  align-items: center;
  gap: 4px;
  height: var(--editorToolbarHeight);
  margin-bottom: 10px;
  padding: 0 8px;
  flex-shrink: 0;
  -webkit-app-region: no-drag;
}
.back-button {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 24px;
  height: 28px;
  border-radius: 4px;
  color: var(--sideBarIconColor);
}
.back-button:hover {
  background: var(--sideBarItemHoverBgColor);
}
.search-wrapper {
  display: flex;
  margin: 0;
  flex: 1;
  min-width: 0;
  padding: 0 6px;
  border-radius: 4px;
  height: 28px;
  border: 1px solid var(--floatBorderColor);
  background: var(--inputBgColor);
  box-sizing: border-box;
  align-items: center;
  & > input {
    color: var(--sideBarColor);
    background: transparent;
    height: 100%;
    flex: 1;
    border: none;
    outline: none;
    padding: 0;
    font-size: 13px;
    min-width: 0;
    width: 0;
  }
  & > .controls {
    display: flex;
    flex-shrink: 0;
    & > button {
      width: 20px;
      height: 24px;
      display: flex;
      align-items: center;
      justify-content: center;
      &:hover {
        color: var(--sideBarIconColor);
      }
      & > svg {
        width: 14px;
        height: 14px;
        fill: var(--sideBarIconColor);
        &:hover {
          fill: var(--highlightThemeColor);
        }
      }
      &.active svg {
        fill: var(--highlightThemeColor);
      }
    }
  }

}
.cancel-area {
  text-align: center;
  margin-bottom: 16px;
}
.search-message-section {
  overflow-wrap: break-word;
}
.search-result-info,
.search-message-section {
  padding-left: 15px;
  margin-bottom: 5px;
  font-size: 12px;
  color: var(--sideBarColor);
}
.empty,
.search-result {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  &::-webkit-scrollbar:vertical {
    width: 8px;
  }
}
.empty {
  font-size: 14px;
  text-align: center;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  padding-bottom: 100px;
  & .no-data {
    display: flex;
    align-items: center;
    flex-direction: column;
  }
  & .no-data .el-button {
    margin-top: 20px;
  }
}
</style>
