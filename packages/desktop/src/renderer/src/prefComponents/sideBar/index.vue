<template>
  <div class="pref-sidebar">
    <h3 class="title">
      <img
        :src="ginkgo"
        width="29"
        height="29"
        alt=""
        draggable="false"
      >
      {{ t('preferences.title') }}
    </h3>
    <section
      class="search-wrapper"
      @keydown.capture="handleSearchKey"
    >
      <el-autocomplete
        ref="search"
        v-model="state"
        autocomplete="off"
        :show-arrow="false"
        clearable
        value-key="preference"
        :debounce="0"
        popper-class="pref-dropdown pref-autocomplete"
        :fetch-suggestions="querySearch"
        :placeholder="t('preferences.search.placeholder')"
        :trigger-on-focus="false"
        :aria-label="t('preferences.search.placeholder')"
        @focus="keybindings.ensureLoaded()"
        @select="handleSelect"
      >
        <template #prefix>
          <Search
            width="16"
            height="16"
          />
        </template>
        <template #default="{ item }">
          <div class="name">
            {{ item.category }}<span v-if="item.accelerator"> · {{ item.accelerator }}</span>
          </div>
          <span class="addr">{{ item.preference }}</span>
        </template>
      </el-autocomplete>
    </section>
    <section
      ref="categories"
      class="category"
    >
      <button
        v-for="c of getCategory()"
        :key="c.name"
        v-prewarm="c.label !== currentCategory ? categoryPrewarm[c.label] : undefined"
        type="button"
        class="item"
        :class="{ active: c.label === currentCategory, 'group-start': c.label === 'editor' || c.label === 'ai' }"
        :aria-current="c.label === currentCategory ? 'page' : undefined"
        @click="handleCategoryItemClick(c)"
      >
        <component :is="c.icon" />
        <span>{{ c.name }}</span>
      </button>
    </section>
    <div class="pref-sidebar-footer">
      <button
        v-if="experiments.showEntry"
        class="labs-entry"
        type="button"
        @click="openLabs"
      >
        <ginkgo-leaf />
        {{ t('labs.title') }}
      </button>
      <stargazer-entry-card variant="sidebar" />
    </div>
    <labs-dialog
      v-if="labsOpen"
      @closed="labsOpen = false"
    />
  </div>
</template>
<script setup lang="ts">
import { getCategory, getTranslatedSearchContent, matchesSearch, type SearchEntry } from './config'
import { vPrewarm } from '@/services/intentPrewarm'
import { categoryPrewarm } from '../panels'
import { computed, defineAsyncComponent, ref, onMounted, onUnmounted } from 'vue'
import type { AutocompleteInstance } from 'element-plus'
import { useRouter, useRoute } from 'vue-router'
import { Search } from '@element-plus/icons-vue'
import { experiments } from '@/services/experiments'
import { useI18n } from 'vue-i18n'
import { useKeybindingsStore } from '@/store/keybindings'
import { getKeybindingSearchContent } from './keybindingSearch'
import { openSetting } from '../settingLocation'
import GinkgoLeaf from '../theme/ginkgoLeaf.vue'
import StargazerEntryCard from '@/components/stargazer/stargazerEntryCard.vue'
import ginkgo from './ginkgo.svg?url'
import '../common/dropdownAppearance.css'

const { t } = useI18n()
const emit = defineEmits<{ navigate: [] }>()
const router = useRouter()
const route = useRoute()
const currentCategory = computed(() => String(route.name || 'general'))
const LabsDialog = defineAsyncComponent(() => import('../labsDialog.vue'))
const labsOpen = ref(false)
const labsCommand = ':ginkgo'
const search = ref<AutocompleteInstance>()
const state = ref('')
const keybindings = useKeybindingsStore()
const entries = computed(() => [...getTranslatedSearchContent(), ...getKeybindingSearchContent(keybindings.commands)])
const categories = ref<HTMLElement>()

function focusSearch(): void {
  categories.value?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' })
  search.value?.focus()
}

defineExpose({ focusSearch })

function handleSearchKey(event: KeyboardEvent): void {
  if (event.key !== 'Enter' || event.repeat || event.isComposing || event.keyCode === 229 ||
    event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
    !(event.target instanceof HTMLInputElement) || event.target.value !== labsCommand) return
  event.preventDefault()
  event.stopPropagation()
  openLabs()
}

function openLabs(): void {
  state.value = ''
  if (search.value) {
    search.value.close()
    search.value.blur()
    search.value.suggestions = []
  }
  labsOpen.value = true
}

const querySearch = async (query: string, callback: (results: SearchEntry[]) => void): Promise<void> => {
  if (!query || query === labsCommand) {
    callback([])
    return
  }
  await keybindings.ensureLoaded()
  callback(query === state.value ? entries.value.filter(entry => matchesSearch(entry, query)) : [])
}
const handleSelect = (item: SearchEntry | undefined): void => {
  if (!item) return
  emit('navigate')
  void openSetting(router, item.routeCategory, item.key)
}
const handleCategoryItemClick = (item: { path: string }): void => {
  emit('navigate')
  void router.push({ path: item.path })
}
const onIpcCategoryChange = (_event: unknown, category: unknown, setting?: string): void => {
  if (typeof category !== 'string') return
  const target = getCategory().find(item => item.label === category)
  if (!target) return
  emit('navigate')
  if (setting) void openSetting(router, target.label, setting)
  else void router.push({ path: target.path })
}
onMounted(() => {
  window.electron.ipcRenderer.on('settings::change-tab', onIpcCategoryChange)
  window.electron.ipcRenderer.send('mt::settings-ready')
})
onUnmounted(() => {
  window.electron.ipcRenderer.removeAllListeners('settings::change-tab')
})
</script>

<style>
.pref-sidebar {
  -webkit-app-region: drag;
  display: flex;
  flex-direction: column;
  background: color-mix(in srgb, var(--sideBarBgColor) 74%, var(--pref-surface));
  border-right: 1px solid var(--pref-edge);
  width: var(--prefSideBarWidth);
  flex: none;
  height: 100vh;
  box-sizing: border-box;
  --nav-inset: clamp(9px, 1.44vw, 14px);
  & h3.title {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 20px calc(var(--nav-inset) + 8px) 14px;
    margin: 0;
    font-size: 19px;
    line-height: 27px;
    font-weight: 600;
    color: var(--sideBarTitleColor);
    overflow-wrap: anywhere;
    & img { flex: none; }
  }
}
.is-mac .pref-sidebar h3.title { padding-top: 0; }
.pref-sidebar .search-wrapper {
  -webkit-app-region: no-drag;
  padding-inline: calc(var(--nav-inset) + 2px);
  margin-bottom: 11px;
}
.pref-sidebar .el-autocomplete {
  width: 100%;
  --pref-control-height: 35px;
  --el-text-color-placeholder: color-mix(in srgb, var(--sideBarColor) 70%, transparent);
  --el-text-color-regular: var(--sideBarColor);
  --el-border-color: var(--pref-edge);
  --el-color-primary: var(--themeColor);

  & .el-input__wrapper {
    border-radius: 9px;
    background: var(--pref-surface);
  }

  & input.el-input__inner {
    font-size: 13px;
    text-overflow: ellipsis;
    border: none;
    background: transparent;
  }
}
.pref-autocomplete {
  & li {
    line-height: normal;
    padding: 7px;
    opacity: 0.8;

    & .name {
      text-overflow: ellipsis;
      overflow: hidden;
      font-weight: 600;
      color: var(--editorColor80);
    }
    & .addr {
      font-size: 12px;
      color: var(--editorColor);
    }

    & .highlighted .addr {
      color: var(--editorColor);
    }
  }
}
.pref-sidebar .category {
  -webkit-app-region: no-drag;
  flex: 1;
  min-height: 0;
  padding-inline: var(--nav-inset);
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--editorColor30) transparent;
  & .item {
    border: 0;
    background: transparent;
    text-align: left;
    font-family: inherit;
    width: 100%;
    min-height: 32px;
    margin-bottom: 1px;
    border-radius: 8px;
    font-size: 14px;
    line-height: 20px;
    color: var(--sideBarColor);
    padding: 5px 9px 5px 12px;
    overflow-wrap: anywhere;
    box-sizing: border-box;
    display: flex;
    flex-direction: row;
    align-items: center;
    cursor: pointer;
    position: relative;
    user-select: none;
    & > svg {
      width: 18px;
      height: 18px;
      flex: none;
      margin-right: 12px;
    }
    &:focus-visible {
      outline: 2px solid var(--sideBarTitleColor);
      outline-offset: -2px;
    }
    &:hover {
      background: var(--themeColor10);
    }
    &.group-start { margin-top: 11px; }
    &.group-start::before {
      content: '';
      height: 1px;
      background: color-mix(in srgb, var(--sideBarColor) 12%, transparent);
      position: absolute;
      inset: -6px 9px auto;
    }
    &.active {
      color: var(--pref-accent);
      font-weight: 600;
      background: color-mix(in srgb, var(--themeColor) 13%, transparent);
      & svg { stroke-width: 2; }
    }
  }
}

.pref-sidebar-footer {
  -webkit-app-region: no-drag;
  flex: none;
  padding: 10px var(--nav-inset) 16px;
}
@media (width <= 820px) or (height < 540px) {
  .pref-sidebar {
    --nav-inset: 9px;
    & h3.title { padding-inline: 4px; font-size: 17px; gap: 7px; }
    & .category .item { gap: 8px; padding-inline: 8px; }
    & .category .item > svg { margin: 0; }
  }
}
.labs-entry {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px;
  margin-bottom: 8px;
  color: var(--sideBarColor);
  font: inherit;
  background: transparent;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
}
.labs-entry:hover { background: var(--sideBarItemHoverBgColor); }
</style>
