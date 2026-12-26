<template>
  <div
    v-if="visible"
    ref="root"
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
      <div
        class="filters"
        role="group"
        :aria-label="t('preferences.theme.filterLabel')"
      >
        <button
          v-for="option in filters"
          :key="option.id"
          type="button"
          :aria-pressed="filter === option.id"
          @click="browse(option.id)"
        >
          <component
            :is="option.icon"
            aria-hidden="true"
          />
          {{ t('preferences.theme.filter.' + option.id) }}
        </button>
      </div>
      <div
        ref="list"
        class="themes"
      >
        <section
          v-for="group in groups"
          :key="group.label"
          :class="{ featured: group.featured }"
        >
          <h3>
            <span
              v-if="group.featured"
              class="sprig"
            ><ginkgo-leaf /><ginkgo-leaf /></span>
            {{ t(group.label) }}
          </h3>
          <div
            v-for="item in group.items"
            :key="item.id"
            class="theme-row"
            :class="{ previewing: candidate === item.id }"
          >
            <button
              v-tooltip="item.name"
              type="button"
              class="theme-option"
              :data-theme-id="item.id"
              :aria-pressed="selected === item.id"
              :disabled="saving"
              @click="select(item.id)"
            >
              <span
                class="thumbnail"
                :style="item.colors"
                aria-hidden="true"
              >
                <i><ginkgo-leaf v-if="group.featured" /></i><i /><i />
              </span>
              <span class="theme-label">
                <span class="name">{{ item.name }}</span>
                <span
                  v-if="candidate === item.id"
                  class="preview-label"
                >
                  <View /><span>{{ t('preferences.theme.previewing') }}</span>
                </span>
                <span
                  v-else-if="downloads.updates[item.id] && item.id === preferences.theme"
                  class="state current"
                >
                  <Check />{{ t('preferences.theme.active') }}
                </span>
                <span
                  v-else-if="downloads.updates[item.id] && preferences.followSystemTheme && assigned(item.id)"
                  class="state"
                >
                  {{ t('themePicker.slot.' + tone(item.id)) }}
                </span>
                <span
                  v-else-if="item.interactive"
                  v-tooltip="item.capabilities"
                  class="experience-icons"
                  :aria-label="item.capabilities"
                >
                  <Pointer /><Headset /><Microphone v-if="item.hasVoice" />
                </span>
              </span>
              <template v-if="candidate !== item.id && !downloads.updates[item.id]">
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
              v-if="candidate === item.id"
              type="button"
              class="apply-theme"
              :disabled="saving || !!downloading || comparing"
              :aria-expanded="deferred ? decision : undefined"
              @click="requestApply"
            >
              {{ t('preferences.theme.apply') }}
            </button>
            <button
              v-else-if="downloads.updates[item.id]"
              type="button"
              class="update-theme"
              :disabled="saving || !!downloading"
              :aria-busy="downloading === item.id || undefined"
              :aria-label="t('preferences.theme.update') + ' · ' + item.name"
              @click="updateTheme(item.id)"
            >
              <Refresh aria-hidden="true" />
              <span>{{ t(downloading === item.id ? 'featuredDownloads.updating' : 'preferences.theme.update') }}</span>
            </button>
          </div>
        </section>
      </div>
      <div
        v-if="previewUpdate"
        class="update-banner"
      >
        <span class="update-banner-text">
          <strong>{{ name(previewUpdate) }}</strong>
          <span>{{ t('featuredDownloads.available') }}</span>
        </span>
        <button
          type="button"
          class="update-theme"
          :disabled="saving || !!downloading || comparing"
          :aria-busy="downloading === previewUpdate || undefined"
          :aria-label="t('preferences.theme.update') + ' · ' + name(previewUpdate)"
          @click="updateTheme(previewUpdate)"
        >
          <Refresh aria-hidden="true" />
          <span>{{ t(downloading === previewUpdate ? 'featuredDownloads.updating' : 'preferences.theme.update') }}</span>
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
import { computed, inject, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { ArrowDown, ArrowRight, Back, Check, Close, Grid, Headset, Lock, Microphone, Monitor, Moon, Picture, Pointer, Refresh, Sunny, View } from '@element-plus/icons-vue'
import { isDarkThemeId, isFeaturedTheme, themeBaseId, type ThemeFilter } from 'common/theme'
import { useFeaturedDownloads } from '@/prefComponents/theme/featuredDownloads'
import { localThemeList, themeSelectionPatch } from '@shared/localTheme'
import type { UserPreferencesPatch } from '@shared/types/preferences'
import bus from '@/bus'
import { useEditorStore } from '@/store/editor'
import { useLayoutStore } from '@/store/layout'
import { usePreferencesStore } from '@/store/preferences'
import { localThemeChoices, themeLabel } from '@/prefComponents/theme/config'
import GinkgoLeaf from '@/prefComponents/theme/ginkgoLeaf.vue'
import { availableSlots, coverLettering, hasCovers } from '@/themeCovers/library'
import { displayedTheme } from '@/themeMotion/preferences'
import { thumbnailColors } from './palette'
import { rememberReadingPosition } from './readingPosition'

const { t, locale } = useI18n()
const preferences = usePreferencesStore()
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
const modes = ref(false)
const comparing = ref(false)
const saving = ref(false)
const decision = ref(false)
const decisionPanel = ref<HTMLElement>()
const decisionTop = ref(0)
const notice = ref('')
const undo = shallowRef<UserPreferencesPatch>()
const filter = ref<ThemeFilter>('all')
const filters = [{ id: 'all', icon: Grid }, { id: 'light', icon: Sunny }, { id: 'dark', icon: Moon }] as const
const candidate = ref<string>()
const previewCandidate = ref<string>()
let keyboardTimer: number | undefined
const initialTheme = ref(preferences.theme)
const tone = (id: string) => isDarkThemeId(id) ? 'dark' : 'light'
const assigned = (id: string) => id === (isDarkThemeId(id) ? preferences.darkModeTheme : preferences.lightModeTheme)
const deferred = computed(() => preferences.followSystemTheme && !!candidate.value && tone(candidate.value) !== tone(preferences.theme))
const choices = computed(() => localThemeChoices(localThemeList(preferences.localThemes), t))
const original = computed(() => candidate.value ? preferences.theme : initialTheme.value)
const selected = computed(() => candidate.value ?? preferences.theme)
const canCompare = computed(() => selected.value !== original.value && choices.value.some(item => item.id === original.value))
const previewUpdate = computed(() => {
  const id = candidate.value
  return id && downloads.value.updates[id] ? id : undefined
})
const name = (id: string) => choices.value.find(item => item.id === id)?.name ?? themeLabel(id)
const selectedName = computed(() => name(candidate.value ?? preferences.theme))
const displayName = computed(() => preview.value && preview.value !== preferences.theme
  ? t('preferences.theme.previewing') + ' · ' + name(preview.value)
  : name(preferences.theme))
const modeLabel = computed(() => preferences.followSystemTheme
  ? t('preferences.theme.followSystemTheme') + ' · ' + t('themePicker.current.' + tone(preferences.theme))
  : t('preferences.theme.fixed') + ' · ' + name(preferences.theme))
const recordedThemes = computed(() => new Set(preferences.themeExperiences
  .filter(item => item?.tracks?.voice?.key).map(item => item.id)))
const options = computed(() => choices.value.map(({ id, name, base, local }) => {
  const hasVoice = recordedThemes.value.has(id)
  return {
    interactive: isFeaturedTheme(local?.experience ?? base),
    hasVoice,
    capabilities: hasVoice ? t('experience.capabilities') + ' · ' + t('experience.voice') : t('experience.capabilities'),
    id, name, base, colors: thumbnailColors(base, local)
  }
}))
const groups = computed(() => {
  const items = options.value.filter(item => filter.value === 'all' || tone(item.base) === filter.value)
  return [true, false].map(featured => ({
    featured,
    label: featured ? 'themePicker.featured' : 'themePicker.more',
    items: items.filter(item => isFeaturedTheme(item.id) === featured)
  })).filter(group => group.items.length)
})
let timeout: ReturnType<typeof setTimeout> | undefined
let stopMenu: (() => void) | undefined

let restorePosition: (() => void) | undefined
const previewId = computed(() => visible.value ? (comparing.value ? original.value : previewCandidate.value) : undefined)
const displayedBase = inject(displayedTheme)
const galleryOrigin = ref<'sample' | 'document'>()
const headingTitles = computed(() => {
  const theme = displayedBase?.value ?? themeBaseId(previewId.value ?? preferences.theme)
  const chinese = locale.value.startsWith('zh')
  if (hasCovers(theme)) {
    const lettering = chinese ? coverLettering(theme) : undefined
    return availableSlots(theme).map(slot => slot === 1 && lettering ? lettering : t(`covers.${theme}.${slot}`))
  }
  // These samples style the first H1 differently without a configurable cover cycle.
  if (theme === 'itachi') return chinese ? ['月下鸦影', '南贺川的约定'] : ['Crows in the Moonlight', 'A Promise by the Naka']
  if (theme === 'eight-gates' && chinese) return ['八门遁甲', '夕象']
  return []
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
    void check()
    initialTheme.value = preferences.theme
  }
  editor.themeSampleOpen = open
})

watch(() => editor.currentFile?.id, () => {
  restorePosition = undefined
  editor.themeSampleOpen = false
})

function browse(value: ThemeFilter): void {
  if (saving.value) return
  dismiss()
  reset()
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

async function updateTheme(id: string): Promise<void> {
  if (saving.value || downloading.value) return
  modes.value = false
  decision.value = false
  focusPicker()
  await update(id)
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
  if (!visible.value || candidate.value !== id) return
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
    const index = items.findIndex(item => item.id === selected.value)
    const delta = key === 'ArrowDown' ? 1 : -1
    const next = index < 0 ? (delta > 0 ? 0 : items.length - 1) : (index + delta + items.length) % items.length
    select(items[next]?.id, true)
    void nextTick(() => {
      const option = list.value?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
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
  () => preferences.darkModeTheme,
  () => preferences.localThemes
], () => {
  if (!saving.value) {
    reset()
    dismiss()
  }
})
onMounted(() => {
  stopMenu = ipc.on('mt::theme::open-picker', (_event, value) => browse(value))
  bus.on('theme::open-picker', open)
  window.addEventListener('pointerdown', outside, true)
  window.addEventListener('blur', releaseOriginal)
})
onUnmounted(() => {
  window.clearTimeout(keyboardTimer)
  stopMenu?.()
  bus.off('theme::open-picker', open)
  window.removeEventListener('pointerdown', outside, true)
  window.removeEventListener('blur', releaseOriginal)
  visible.value = false
  dismiss()
})
</script>

<style scoped src="./style.css"></style>
