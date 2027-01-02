<template>
  <div
    v-if="visible || staged"
    ref="root"
    :inert="!visible"
    :aria-hidden="!visible ? true : undefined"
    class="theme-picker"
    :class="{ 'on-right': layout.themePickerSide === 'right' }"
    role="region"
    tabindex="-1"
    :aria-label="t('themePicker.title')"
    :style="{ width: layout.themePickerWidth + 'px' }"
    @mousedown.prevent="focusPicker"
    @keydown="keydown"
    @keyup="keyup"
    @focusout="releaseOriginal"
  >
    <aside class="theme-sidebar">
      <header>
        <strong>{{ t('themePicker.title') }}</strong>
        <button
          v-tooltip="t(editor.themeSampleOpen ? 'themePicker.closeSample' : 'themePicker.openSample')"
          type="button"
          class="sample-toggle"
          role="switch"
          :aria-checked="editor.themeSampleOpen"
          @click="toggleSample"
        >
          <span>{{ t('themePicker.sample') }}</span>
          <span
            class="switch-track"
            aria-hidden="true"
          />
        </button>
        <button
          class="close-picker"
          type="button"
          :aria-label="t('dialog.close')"
          @click="close"
        >
          <Close />
        </button>
      </header>
      <div
        class="theme-sources"
        role="group"
        :aria-label="t('preferences.theme.source')"
      >
        <button
          v-for="tab in sources"
          :key="tab"
          type="button"
          :aria-pressed="source === tab"
          :disabled="saving"
          @click="chooseSource(tab)"
        >
          {{ t('preferences.theme.' + tab) }}
        </button>
      </div>
      <button
        type="button"
        class="mode"
        :aria-expanded="modes"
        @click="toggleModes"
      >
        <Monitor />
        <span>{{ modeLabel }}</span>
        <ArrowDown />
      </button>
      <div
        v-if="modes"
        class="modes"
      >
        <button
          v-for="follow in [true, false]"
          :key="String(follow)"
          type="button"
          :aria-pressed="preferences.followSystemTheme === follow"
          @click="changeMode(follow)"
        >
          <Check v-if="preferences.followSystemTheme === follow" />
          {{ t(follow ? 'preferences.theme.followSystemTheme' : 'themePicker.fixed') }}
        </button>
      </div>
      <online-theme-access v-if="online && canDownload" />
      <div
        v-if="!online || canDownload || entries.length"
        class="filters"
        role="group"
        :aria-label="t('preferences.theme.filterLabel')"
      >
        <button
          v-for="option in filters"
          :key="option.id"
          type="button"
          :aria-pressed="filter === option.id"
          @click="browse(option.id, source)"
        >
          <component
            :is="option.icon"
            aria-hidden="true"
          />
          {{ t('preferences.theme.filter.' + option.id) }}
        </button>
      </div>
      <div
        v-if="online && (canDownload || entries.length)"
        class="theme-search"
      >
        <Search aria-hidden="true" />
        <input
          v-model="query"
          type="search"
          :aria-label="t('preferences.theme.searchThemes')"
          :placeholder="t('preferences.theme.searchThemes')"
          @mousedown.stop
          @keydown.stop
          @keyup.stop
        >
        <button
          v-if="canDownload"
          v-tooltip="t('preferences.theme.refresh')"
          class="refresh-themes"
          type="button"
          :aria-label="t('preferences.theme.refresh')"
          :aria-busy="loading"
          :disabled="loading || running"
          @click="transfers.refresh"
        >
          <Refresh />
        </button>
      </div>
      <download-bar
        :online="online"
        :downloads="transfers"
      />
      <div
        ref="list"
        class="themes"
      >
        <template v-if="online && canDownload">
          <p
            v-for="status in catalogMessages"
            :key="status"
            role="status"
          >
            {{ status }}
          </p>
        </template>
        <section
          v-for="group in groups"
          :key="group.label"
          :class="{ featured: group.featured }"
        >
          <h3 v-if="group.label">
            <span
              v-if="group.featured"
              class="sprig"
            ><ginkgo-leaf /><ginkgo-leaf /></span>
            {{ t(group.label) }}
          </h3>
          <div
            v-for="item in group.items"
            :key="item.key"
            :data-theme-key="item.key"
            class="theme-row"
            :class="{ previewing: item.id && candidate === item.id }"
          >
            <button
              v-tooltip="item.tooltip"
              type="button"
              class="theme-option"
              :data-theme-id="item.id"
              :aria-pressed="item.id && !item.starLocked ? selected === item.id : undefined"
              :aria-label="item.starLocked ? item.name + ' · ' + t('stargazer.unlockTheme') : undefined"
              :aria-haspopup="item.starLocked ? 'dialog' : undefined"
              :disabled="saving"
              @click="chooseItem(item.id, $event)"
            >
              <preview-image
                class="thumbnail"
                :style="item.colors"
                :image="visible ? item.image : undefined"
                :plugin="visible ? item.pluginPreview : undefined"
              >
                <i><ginkgo-leaf v-if="group.featured" /></i><i /><i />
              </preview-image>
              <span class="theme-label">
                <span class="name">{{ item.name }}</span>
                <star-badge
                  v-if="item.glass"
                  :locked="item.starLocked"
                />
                <span
                  v-if="item.id && candidate === item.id"
                  class="preview-label"
                >
                  <View /><span>{{ t('preferences.theme.previewing') }}</span>
                </span>
                <span
                  v-else-if="(online || item.hasUpdate) && item.id === preferences.theme"
                  class="state current"
                >
                  <Check />{{ t('preferences.theme.active') }}
                </span>
                <span
                  v-else-if="(online || item.hasUpdate) && item.id && preferences.followSystemTheme && assigned(item.id)"
                  class="state"
                >
                  {{ t('themePicker.slot.' + tone(item.id)) }}
                </span>
                <span
                  v-else-if="online"
                  class="online-detail"
                >{{ item.detail }}</span>
                <span
                  v-else-if="item.interactive"
                  v-tooltip="item.capabilities"
                  class="experience-icons"
                  :aria-label="item.capabilities"
                >
                  <Pointer /><Headset /><Microphone v-if="item.hasVoice" />
                </span>
              </span>
              <template v-if="!online && item.id && candidate !== item.id && !item.hasUpdate">
                <span
                  v-if="item.id === preferences.theme"
                  class="state current"
                >
                  <Check />{{ t('preferences.theme.active') }}
                </span>
                <span
                  v-else-if="preferences.followSystemTheme && assigned(item.id)"
                  class="state"
                >
                  {{ t('themePicker.slot.' + tone(item.id)) }}
                </span>
              </template>
            </button>
            <button
              v-if="item.id && candidate === item.id"
              type="button"
              class="apply-theme"
              :disabled="saving || !!downloading || comparing"
              :aria-expanded="deferred ? decision : undefined"
              @click="requestApply"
            >
              {{ t('preferences.theme.apply') }}
            </button>
            <span
              v-else-if="item.busy || item.queued"
              class="transfer-status"
              role="status"
              :aria-busy="item.busy || undefined"
              :aria-label="item.action + ' · ' + item.name"
            >
              <component
                :is="item.busy ? Refresh : Clock"
                aria-hidden="true"
              />
              <span>{{ item.action }}</span>
            </span>
            <button
              v-else-if="item.hasUpdate || (!item.id && item.compatible)"
              type="button"
              class="update-theme"
              :class="{ 'download-theme': !item.id }"
              :disabled="saving || !!downloading || item.locked"
              :aria-label="item.action + ' · ' + item.name"
              @click="transfer(item.key, item.id)"
            >
              <component
                :is="item.id ? Refresh : Download"
                aria-hidden="true"
              />
              <span>{{ item.action }}</span>
            </button>
          </div>
        </section>
        <online-theme-access v-if="online && !canDownload" />
      </div>
      <div
        v-if="previewUpdate"
        class="update-banner"
      >
        <span class="update-banner-text">
          <strong>{{ previewUpdate.name }}</strong>
          <span>{{ t('featuredDownloads.available') }}</span>
        </span>
        <button
          type="button"
          class="update-theme"
          :disabled="saving || !!downloading || comparing || previewUpdate.locked"
          :aria-busy="previewUpdate.busy || undefined"
          :aria-label="previewUpdate.action + ' · ' + previewUpdate.name"
          @click="transfer(previewUpdate.key, previewUpdate.id)"
        >
          <Refresh aria-hidden="true" />
          <span>{{ previewUpdate.action }}</span>
        </button>
      </div>
      <button
        v-if="headingTitles.length"
        type="button"
        class="heading-gallery"
        :aria-expanded="!!galleryOrigin"
        @click="toggleGallery"
      >
        <component
          :is="galleryOrigin ? Back : Picture"
          aria-hidden="true"
        />
        <span>{{ galleryLabel }}</span>
        <kbd
          v-if="galleryOrigin"
          aria-hidden="true"
        >Esc</kbd>
        <template v-else>
          <small>{{ headingTitles.length }}</small>
          <ArrowRight aria-hidden="true" />
        </template>
      </button>
      <footer>
        <span
          v-if="downloading"
          role="status"
        >{{ t('featuredDownloads.downloading') }}</span>
        <button
          v-else-if="candidate && !decision"
          type="button"
          class="exit-preview"
          @click="reset"
        >
          {{ t('themePicker.exitPreview') }}<kbd v-if="!galleryOrigin">Esc</kbd>
        </button>
        <span v-else-if="online && !decision && missing.length">
          {{ t('themePicker.downloadToPreview') }}
        </span>
        <span v-else>{{ t(decision ? 'themePicker.choose' : 'themePicker.controls') }}</span>
        <button
          type="button"
          class="compare"
          :aria-pressed="comparing"
          :disabled="!canCompare"
          @pointerdown="holdOriginal"
          @lostpointercapture="releaseOriginal"
          @pointercancel="releaseOriginal"
          @pointerup="releaseOriginal"
        >
          <View />{{ t('themePicker.compare') }}
        </button>
      </footer>
    </aside>
    <section
      v-if="decision && candidate"
      ref="decisionPanel"
      class="decision"
      :style="{ top: decisionTop + 'px' }"
    >
      <header>
        <strong>{{ selectedName }}</strong>
        <button
          type="button"
          :aria-label="t('common.cancel')"
          @click="reset"
        >
          <Close />
        </button>
      </header>
      <p>{{ modeLabel }}</p>
      <button
        class="assign"
        type="button"
        :disabled="saving || assigned(candidate)"
        @click="apply(candidate)"
      >
        <component :is="isDarkThemeId(candidate) ? Moon : Sunny" />
        <span>
          <strong>{{ t('preferences.theme.' + (assigned(candidate) ? 'assigned.' : 'setFor.') + tone(candidate)) }}</strong>
          <small>{{ t('preferences.theme.deferred.' + tone(candidate), { name: selectedName }) }}</small>
        </span>
      </button>
      <button
        class="fix"
        type="button"
        :disabled="saving"
        @click="apply(candidate, true)"
      >
        <Lock />
        <span><strong>{{ t('themePicker.fix') }}</strong><small>{{ t('themePicker.stop') }}</small></span>
      </button>
    </section>
  </div>
  <div
    v-if="notice"
    class="theme-picker-notice"
    role="status"
    @mousedown.prevent
  >
    <span>{{ notice }}</span>
    <button
      v-if="undo"
      type="button"
      :disabled="saving"
      @click="restore"
    >
      {{ t('menu.edit.undo') }}
    </button>
    <button
      type="button"
      :aria-label="t('common.cancel')"
      @click="dismiss"
    >
      <Close />
    </button>
  </div>
</template>

<script setup lang="ts">
import { pluginLabels, themePlugin } from '@shared/themePlugin'
import isEqual from 'lodash/isEqual'
import { computed, inject, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { ArrowDown, ArrowRight, Back, Check, Clock, Close, Download, Grid, Headset, Lock, Microphone, Monitor, Moon, Picture, Pointer, Refresh, Search, Sunny, View } from '@element-plus/icons-vue'
import { hasFeaturedPack, isDarkThemeId, isFeaturedTheme, themeBaseId, usesGlassTheme, type ThemeFilter } from 'common/theme'
import { useFeaturedDownloads } from '@/prefComponents/theme/featuredDownloads'
import { localThemeList, themeSelectionPatch } from '@shared/localTheme'
import type { UserPreferencesPatch } from '@shared/types/preferences'
import bus from '@/bus'
import { useEditorStore } from '@/store/editor'
import { useLayoutStore } from '@/store/layout'
import { usePreferencesStore } from '@/store/preferences'
import { themeLabel } from '@/prefComponents/theme/config'
import { matchesTheme } from '@/prefComponents/theme/useThemeCatalog'
import PreviewImage from '@/prefComponents/theme/previewImage.vue'
import GinkgoLeaf from '@/prefComponents/theme/ginkgoLeaf.vue'
import { availableSlots, coverLettering, hasCovers } from '@/themeCovers/library'
import { displayedTheme } from '@/themeMotion/preferences'
import { thumbnailColors } from './palette'
import { rememberReadingPosition } from './readingPosition'
import { useOnlineThemes } from './useOnlineThemes'
import OnlineThemeAccess from '@/components/stargazer/onlineThemeAccess.vue'
import { useStargazerStore } from '@/store/stargazer'
import StarBadge from '@/prefComponents/theme/starBadge.vue'
import DownloadBar from './downloadBar.vue'

const { t, locale } = useI18n()
const preferences = usePreferencesStore()
const stars = useStargazerStore()
const starLocked = (id?: string) => !stars.isVerified && usesGlassTheme(id)
const editor = useEditorStore()
const layout = useLayoutStore()
const ipc = window.electron.ipcRenderer
const { status: downloads, downloading, message, check, ensure, update } = useFeaturedDownloads()
watch(message, value => {
  if (value && visible.value) notify(value)
})
const preview = defineModel<string>('preview')
const root = ref<HTMLElement>()
const list = ref<HTMLElement>()
const { themePickerOpen: visible } = storeToRefs(layout)
const staged = ref(false)
let stageExpiry: number | undefined
function releaseStage() {
  window.clearTimeout(stageExpiry)
  staged.value = false
}

// Keep layout, samples, network checks and focus tied to the actual open.
// Only local rows and their thumbnail colours may be built ahead of time.
function preparePicker() {
  if (visible.value || saving.value) return
  staged.value = true
  window.clearTimeout(stageExpiry)
  stageExpiry = window.setTimeout(releaseStage, 3000)
}
const modes = ref(false)
const comparing = ref(false)
const saving = ref(false)
const decision = ref(false)
const decisionPanel = ref<HTMLElement>()
const decisionTop = ref(0)
const notice = ref('')
const undo = shallowRef<UserPreferencesPatch>()
const sources = ['local', 'online'] as const
type Source = typeof sources[number]
const source = ref<Source>('local')
const online = computed(() => !staged.value && source.value === 'online')
let checkedOnline = false
const query = ref('')
const filter = ref<ThemeFilter>('all')
const filters = [{ id: 'all', icon: Grid }, { id: 'light', icon: Sunny }, { id: 'dark', icon: Moon }] as const
const candidate = ref<string>()
const previewCandidate = ref<string>()
let keyboardTimer: number | undefined
const initialTheme = ref(preferences.theme)
const tone = (id: string) => isDarkThemeId(id) ? 'dark' : 'light'
const assigned = (id: string) => id === (isDarkThemeId(id) ? preferences.darkModeTheme : preferences.lightModeTheme)
const deferred = computed(() => preferences.followSystemTheme && !!candidate.value && tone(candidate.value) !== tone(preferences.theme))
const library = computed(() => localThemeList(preferences.localThemes))
const transfers = useOnlineThemes(library, t)
const { choices, localChoices, canDownload, catalog, pluginCatalog, entries, loading, running, missing, updates, queue, current, stopped, failed } = transfers
const original = computed(() => candidate.value ? preferences.theme : initialTheme.value)
const selected = computed(() => candidate.value ?? preferences.theme)
const canCompare = computed(() => selected.value !== original.value && !starLocked(original.value) && choices.value.some(item => item.id === original.value))
const name = (id: string) => choices.value.find(item => item.id === id)?.name ?? themeLabel(id, t)
const selectedName = computed(() => name(candidate.value ?? preferences.theme))
const displayName = computed(() => preview.value && preview.value !== preferences.theme
  ? t('preferences.theme.previewing') + ' · ' + name(preview.value)
  : name(preferences.theme))
const modeLabel = computed(() => preferences.followSystemTheme
  ? t('preferences.theme.followSystemTheme') + ' · ' + t('themePicker.current.' + tone(preferences.theme))
  : t('preferences.theme.fixed') + ' · ' + name(preferences.theme))
const recordedThemes = computed(() => new Set(preferences.themeExperiences
  .filter(item => item?.tracks?.voice?.key).map(item => item.id)))
const options = computed(() => {
  const normalized = query.value.trim().toLocaleLowerCase()
  const items = online.value
    ? entries.value.filter(item => matchesTheme(item, normalized, t('preferences.theme.featured')))
    : localChoices.value
  return items.filter(item => filter.value === 'all' || tone(item.base) === filter.value).map(item => {
    const { id, key, name, base, local, plugin, remote } = item
    const release = id ? updates.value.get(id) : 'ready' in item ? item : undefined
    const hasUpdate = !!id && (!!release || !!downloads.value.updates[id])
    const busy = release ? current.value?.key === release.key : downloading.value === id
    const queued = !!release && queue.value.includes(release.key)
    const needsRetry = !!release && failed.value.includes(release.key)
    const locked = !!release && (loading.value || !release.ready || busy || queued ||
      (running.value && (stopped.value || needsRetry)))
    const entry = plugin ?? remote
    const compatible = 'compatible' in item ? item.compatible : undefined
    let detail = id ? t('preferences.theme.installed') : entry?.author
    if (entry && !compatible) detail = t('preferences.theme.incompatible', { version: entry.minAppVersion })
    let action = t(id ? 'preferences.theme.update' : 'themePicker.download')
    if (queued) action = t('themePicker.queued')
    else if (busy) action = t(id ? 'featuredDownloads.updating' : 'themePicker.downloading')
    else if (needsRetry) action = t('themePicker.retry')
    const colors = thumbnailColors(base, local, preferences)
    if (plugin) colors['--editorBgColor'] = plugin.background
    const hasVoice = !!id && recordedThemes.value.has(id)
    const glass = usesGlassTheme(id)
    const requiresStar = glass && !stars.isVerified
    return {
      id, key, name, base, colors, compatible, detail, hasUpdate, busy, queued, locked, action,
      glass, starLocked: requiresStar,
      tooltip: [name, online.value ? item.meta : '', online.value && !compatible ? detail : '',
        requiresStar ? t('stargazer.themeHint') : ''].filter(Boolean).join(' · '),
      image: catalog.value?.status === 'ready' ? item.image : undefined,
      pluginPreview: themePlugin(id) ?? (pluginCatalog.value?.status === 'ready' ? plugin : undefined),
      interactive: hasFeaturedPack(local?.experience ?? base),
      hasVoice,
      capabilities: hasVoice ? t('experience.capabilities') + ' · ' + t('experience.voice') : t('experience.capabilities')
    }
  })
})
const previewUpdate = computed(() => options.value.find(item => item.hasUpdate && item.id === candidate.value))
const groups = computed(() => {
  if (online.value) {
    const installed = options.value.filter(item => item.id)
    const available = options.value.filter(item => !item.id)
    return [
      { featured: false, label: 'preferences.theme.installed', items: installed },
      { featured: false, label: installed.length ? 'themePicker.more' : '', items: available }
    ].filter(group => group.items.length)
  }
  return [true, false].map(featured => ({
    featured,
    label: featured ? 'themePicker.featured' : 'themePicker.more',
    items: options.value.filter(item => isFeaturedTheme(item.id) === featured)
  })).filter(group => group.items.length)
})
const catalogMessages = computed(() => {
  if (loading.value) return [t('preferences.theme.loading')]
  const messages: string[] = []
  if (pluginCatalog.value?.status !== 'ready') messages.push(t('themePlugins.offline'))
  if (catalog.value?.status !== 'ready') messages.push(t(catalog.value?.status === 'cached' ? 'preferences.theme.cached' : 'preferences.theme.unavailable'))
  if (!options.value.length && (entries.value.length || !messages.length)) {
    messages.push(t(entries.value.length ? 'preferences.theme.noResults' : 'preferences.theme.emptyCatalog'))
  }
  return messages
})
let timeout: ReturnType<typeof setTimeout> | undefined
let stopMenu: (() => void) | undefined

let restorePosition: (() => void) | undefined
const previewId = computed(() => {
  const id = comparing.value ? original.value : previewCandidate.value
  return visible.value && !starLocked(id) ? id : undefined
})
const displayedBase = inject(displayedTheme)
const galleryOrigin = ref<'sample' | 'document'>()
const headingTitles = computed(() => {
  const theme = displayedBase?.value ?? themeBaseId(previewId.value ?? preferences.theme)
  const chinese = locale.value.startsWith('zh')
  if (hasCovers(theme)) {
    const lettering = chinese ? coverLettering(theme) : undefined
    return availableSlots(theme).map(slot => slot === 1 && lettering ? lettering : pluginLabels(theme, locale.value)?.names?.[slot] ?? String(slot))
  }
  return themePlugin(theme)?.options.samples?.[chinese ? 'zh' : 'en'].match(/^# .+$/gm)?.map(line => line.slice(2)).slice(0, 2) ?? []
})
const gallery = computed(() => galleryOrigin.value && headingTitles.value.length ? headingTitles.value : undefined)
const galleryLabel = computed(() => {
  if (!galleryOrigin.value) return t('themePicker.allHeadings')
  return t(galleryOrigin.value === 'sample' ? 'themePicker.backToSample' : 'themePicker.backToDocument')
})
const previewChanges = [visible, () => editor.themeSampleOpen, () => visible.value ? previewId.value ?? preferences.theme : undefined] as const
watch(previewId, id => { preview.value = id }, { flush: 'sync' })
watch(previewChanges, () => {
  restorePosition ??= rememberReadingPosition()
}, { flush: 'sync' })

watch(previewChanges, () => {
  // Keep the pre-sample anchor across the whole session without forcing layout under the iframe.
  if (editor.themeSampleOpen) return
  restorePosition?.()
  restorePosition = undefined
}, { flush: 'post' })

function select(id?: string, keyboard = false): void {
  window.clearTimeout(keyboardTimer)
  comparing.value = false
  modes.value = false
  decision.value = false
  const next = id === preferences.theme ? undefined : id
  candidate.value = next
  if (keyboard) {
    // Move focus on every key, but avoid rebuilding the document between key repeats.
    keyboardTimer = window.setTimeout(() => { previewCandidate.value = next }, 60)
  } else {
    previewCandidate.value = next
  }
}

function chooseItem(id: string | undefined, event: MouseEvent): void {
  if (starLocked(id)) {
    reset()
    stars.openDialog()
    return
  }
  if (id) select(id)
  else if (event.currentTarget instanceof HTMLElement) {
    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>('.download-theme')?.focus({ preventScroll: true })
  }
}

function reset(): void {
  closeGallery()
  select()
}

function dismiss(): void {
  clearTimeout(timeout)
  notice.value = ''
  undo.value = undefined
}

function close(): void {
  visible.value = false
  reset()
}

function toggleSample(): void {
  modes.value = false
  decision.value = false
  editor.themeSampleOpen = !editor.themeSampleOpen
}

function closeGallery(): void {
  if (galleryOrigin.value === 'document') editor.themeSampleOpen = false
  galleryOrigin.value = undefined
}

function toggleGallery(): void {
  modes.value = false
  decision.value = false
  if (galleryOrigin.value) {
    closeGallery()
    return
  }
  galleryOrigin.value = editor.themeSampleOpen ? 'sample' : 'document'
  editor.themeSampleOpen = true
}

function dismissSample(): void {
  if (galleryOrigin.value) closeGallery()
  else editor.themeSampleOpen = false
}

watch(() => editor.themeSampleOpen, open => {
  if (!open) galleryOrigin.value = undefined
})
watch([headingTitles, comparing], ([titles, held]) => {
  if (!held && !titles.length) closeGallery()
})
watch(() => headingTitles.value.length > 0, shown => {
  if (shown && !comparing.value) list.value?.querySelector('.previewing')?.scrollIntoView({ block: 'nearest' })
}, { flush: 'post' })

watch(visible, open => {
  if (open) {
    releaseStage()
    checkedOnline = false
    void check()
    initialTheme.value = preferences.theme
  }
  editor.themeSampleOpen = open
})

watch(() => editor.currentFile?.id, () => {
  restorePosition = undefined
  editor.themeSampleOpen = false
})

function chooseSource(tab: Source): void {
  if (source.value === tab || saving.value) return
  browse('all', tab)
  if (tab === 'online' && canDownload.value && !checkedOnline && !running.value) {
    checkedOnline = true
    void transfers.refresh()
  }
}

watch(() => stars.isVerified, verified => {
  if (verified) return
  if ([initialTheme.value, candidate.value, previewCandidate.value, preferences.theme].some(usesGlassTheme)) {
    initialTheme.value = preferences.theme
    reset()
  }
  const previous = undo.value
  if (previous && [previous.theme, previous.lightModeTheme, previous.darkModeTheme].some(usesGlassTheme)) dismiss()
})

watch(canDownload, enabled => {
  checkedOnline = false
  if (!enabled) {
    if (online.value) reset()
    dismiss()
  } else if (online.value && visible.value) {
    checkedOnline = true
    void transfers.refresh()
  }
})

watch(query, () => {
  if (!online.value) return
  reset()
  if (list.value) list.value.scrollTop = 0
})

function browse(value: ThemeFilter, tab: Source = 'local'): void {
  if (saving.value) return
  dismiss()
  reset()
  if (source.value !== tab) query.value = ''
  source.value = tab
  filter.value = value
  visible.value = true
  if (list.value) list.value.scrollTop = 0
  void nextTick(focusPicker)
}

function focusPicker(): void {
  root.value?.focus({ preventScroll: true })
}

function open(): void {
  if (visible.value) focusPicker()
  else browse('all')
}

function toggle(): void {
  if (visible.value) close()
  else open()
}

defineExpose({ displayName, toggle, gallery, dismissSample })

function toggleModes(): void {
  const next = !modes.value
  reset()
  modes.value = next
}

function holdOriginal(event: PointerEvent): void {
  if (event.button !== 0 || !canCompare.value) return
  const button = event.currentTarget as HTMLElement
  button.setPointerCapture(event.pointerId)
  comparing.value = true
}

function releaseOriginal(): void {
  comparing.value = false
}

async function requestApply(event: MouseEvent): Promise<void> {
  // The button can appear under the pointer between clicks of a double-click.
  if (event.detail > 1 || !candidate.value || saving.value || comparing.value) return
  if (!deferred.value) {
    await apply(candidate.value)
    return
  }
  decision.value = true
  await nextTick()
  const bounds = root.value?.getBoundingClientRect()
  const item = list.value?.querySelector('.previewing')
  if (!bounds || !item || !decisionPanel.value) return
  const top = item.getBoundingClientRect().top - bounds.top
  decisionTop.value = Math.max(6, Math.min(top, bounds.height - decisionPanel.value.offsetHeight - 6))
  if (event.detail === 0) {
    decisionPanel.value.querySelector<HTMLButtonElement>(':scope > button:enabled')?.focus({ preventScroll: true })
  }
}

function notify(text: string, previous?: UserPreferencesPatch): void {
  dismiss()
  notice.value = text
  undo.value = previous
  timeout = setTimeout(dismiss, 6000)
}

async function save(patch: UserPreferencesPatch, text: string, allowUndo = true): Promise<void> {
  if (saving.value) return
  saving.value = true
  const previous = {
    theme: preferences.theme, followSystemTheme: preferences.followSystemTheme,
    lightModeTheme: preferences.lightModeTheme, darkModeTheme: preferences.darkModeTheme
  }
  try {
    const result = await ipc.invoke('mt::preferences::update', patch)
    if (result.status === 'persisted') {
      reset()
      notify(text, allowUndo ? previous : undefined)
    } else {
      notify(t('preferences.theme.changeFailed'))
    }
  } catch {
    notify(t('preferences.theme.changeFailed'))
  } finally {
    saving.value = false
  }
}

async function transfer(key: string, id?: string): Promise<void> {
  if (saving.value || downloading.value) return
  modes.value = false
  decision.value = false
  focusPicker()
  const release = id ? updates.value.get(id) : undefined
  if (release || !id) await transfers.enqueue([release?.key ?? key])
  else await update(id)
}

async function apply(id: string, fixed = false): Promise<void> {
  if (saving.value || downloading.value) return
  focusPicker()
  saving.value = true
  try {
    await ensure(themeBaseId(id))
  } catch {
    reset()
    notify(t('preferences.theme.installFailed'))
    return
  } finally {
    saving.value = false
  }
  if (!visible.value || candidate.value !== id || starLocked(id)) return
  const patch = fixed ? { theme: id, followSystemTheme: false }
    : themeSelectionPatch(preferences, id, isDarkThemeId(preferences.theme))
  const key = fixed ? 'themePicker.fixedNotice' : deferred.value ? 'preferences.theme.deferred.' + tone(id) : 'preferences.theme.applied'
  await save(patch, t(key, { name: name(id) }))
}

async function changeMode(follow: boolean): Promise<void> {
  if (follow === preferences.followSystemTheme) {
    modes.value = false
    return
  }
  await save({ followSystemTheme: follow }, t(follow ? 'preferences.theme.followSystemTheme' : 'themePicker.fixedNotice', { name: name(preferences.theme) }))
}

async function restore(): Promise<void> {
  if (undo.value) await save(undo.value, t('menu.edit.undo'), false)
}

function keydown(event: KeyboardEvent): void {
  if (!visible.value || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
  const { key } = event
  const button = event.target instanceof Element ? event.target.closest('button') : null
  if (key === ' ' && button && !button.matches('.compare, .theme-option')) return
  if (!['ArrowUp', 'ArrowDown', 'Escape', ' '].includes(key)) return
  event.preventDefault()
  event.stopPropagation()
  if (key === 'Escape') {
    if (galleryOrigin.value && !decision.value) closeGallery()
    else reset()
  } else if (key === ' ') {
    comparing.value = canCompare.value
  } else if (decision.value) {
    const actions = root.value?.querySelectorAll<HTMLButtonElement>('.decision > button:enabled')
    if (actions?.length) {
      const index = key === 'ArrowDown' ? actions.length - 1 : 0
      actions[index].focus({ preventScroll: true })
    }
  } else if (!saving.value) {
    const items = groups.value.flatMap(group => group.items)
    if (!items.length) return
    const focused = button?.closest<HTMLElement>('.theme-row')?.dataset.themeKey
    const index = items.findIndex(item => focused ? item.key === focused : item.id === selected.value)
    const delta = key === 'ArrowDown' ? 1 : -1
    const next = index < 0 ? (delta > 0 ? 0 : items.length - 1) : (index + delta + items.length) % items.length
    const item = items[next]
    if (item.starLocked) reset()
    else if (item.id) select(item.id, true)
    void nextTick(() => {
      const option = list.value?.querySelectorAll<HTMLButtonElement>('.theme-option')[next]
      option?.scrollIntoView({ block: 'nearest' })
      option?.focus({ preventScroll: true })
    })
  }
}

function keyup(event: KeyboardEvent): void {
  if (event.key === ' ' && comparing.value) {
    event.preventDefault()
    event.stopPropagation()
    releaseOriginal()
  }
}

function outside(event: PointerEvent): void {
  if (!visible.value || !(event.target instanceof Node) || root.value?.contains(event.target)) return
  modes.value = false
  decision.value = false
  releaseOriginal()
}

watch([
  () => preferences.theme,
  () => preferences.followSystemTheme,
  () => preferences.lightModeTheme,
  () => preferences.darkModeTheme
], () => {
  if (!saving.value) {
    if (usesGlassTheme(initialTheme.value)) initialTheme.value = preferences.theme
    reset()
    dismiss()
  }
})
watch(choices, (next, before) => {
  const changed = [candidate.value, previewCandidate.value].some(id => {
    if (!id) return false
    const item = next.find(choice => choice.id === id)
    return !item || (!saving.value && !isEqual(item.local, before.find(choice => choice.id === id)?.local))
  })
  if (changed) reset()
})
onMounted(() => {
  stopMenu = ipc.on('mt::theme::open-picker', (_event, value) => browse(value))
  bus.on('theme::open-picker', open)
  bus.on('theme::prepare-picker', preparePicker)
  window.addEventListener('pointerdown', outside, true)
  window.addEventListener('blur', releaseOriginal)
})
onUnmounted(() => {
  releaseStage()
  window.clearTimeout(keyboardTimer)
  stopMenu?.()
  bus.off('theme::open-picker', open)
  bus.off('theme::prepare-picker', preparePicker)
  window.removeEventListener('pointerdown', outside, true)
  window.removeEventListener('blur', releaseOriginal)
  visible.value = false
  dismiss()
})
</script>

<style scoped src="./style.css"></style>
