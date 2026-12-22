<template>
  <div
    v-if="visible"
    aria-hidden="true"
    :style="{ flex: '0 0 ' + (width - leftWidth) + 'px' }"
  />
  <div
    v-if="visible"
    ref="root"
    class="theme-picker"
    role="dialog"
    :aria-label="t('themePicker.title')"
    :style="{ ...palette, '--picker-width': width + 'px' }"
    @mousedown.prevent
  >
    <aside>
      <header>
        <strong>{{ t('themePicker.title') }}</strong>
        <button
          type="button"
          :aria-label="t('common.cancel')"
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
        @scroll="cancelHover"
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
          <button
            v-for="item in group.items"
            :key="item.id"
            type="button"
            class="theme-option"
            :data-theme-id="item.id"
            :title="item.name"
            :aria-pressed="shown === item.id"
            :disabled="saving"
            @pointerenter="schedule($event, item.id)"
            @pointerleave="cancelHover"
            @click="choose(item.id)"
          >
            <span
              class="thumbnail"
              :style="item.colors"
              aria-hidden="true"
            ><i /><i /><i /></span>
            <span class="name">{{ item.name }}</span>
            <ginkgo-leaf v-if="group.featured" />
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
          </button>
        </section>
      </div>
      <footer>
        <span>{{ t(deferred ? 'themePicker.choose' : 'themePicker.hover') }}</span>
        <button
          type="button"
          class="compare"
          :aria-pressed="comparing"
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
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowDown, Check, Close, Grid, Lock, Monitor, Moon, Sunny, View } from '@element-plus/icons-vue'
import { isDarkThemeId, isFeaturedTheme, type ThemeFilter } from 'common/theme'
import { localThemeList, themeSelectionPatch } from '@shared/localTheme'
import type { UserPreferencesPatch } from '@shared/types/preferences'
import bus from '@/bus'
import { useEditorStore } from '@/store/editor'
import { useLayoutStore } from '@/store/layout'
import { usePreferencesStore } from '@/store/preferences'
import { localThemeChoices, themeLabel } from '@/prefComponents/theme/config'
import GinkgoLeaf from '@/prefComponents/theme/ginkgoLeaf.vue'
import { thumbnailColors, pickerPalette } from './palette'
import { rememberReadingPosition } from './readingPosition'

const { t } = useI18n()
const preferences = usePreferencesStore()
const layout = useLayoutStore()
const editor = useEditorStore()
const ipc = window.electron.ipcRenderer
const preview = defineModel<string>('preview')
const root = ref<HTMLElement>()
const list = ref<HTMLElement>()
const visible = ref(false)
const modes = ref(false)
const comparing = ref(false)
const saving = ref(false)
const decision = ref(false)
const decisionPanel = ref<HTMLElement>()
const decisionTop = ref(0)
const palette = ref<Record<string, string>>({})
const leftWidth = computed(() => layout.effectiveLeftVisible ? layout.effectiveLeftWidth : 0)
const width = computed(() => Math.max(254, leftWidth.value || 280))
const notice = ref('')
const undo = shallowRef<UserPreferencesPatch>()
const filter = ref<ThemeFilter>('all')
const filters = [{ id: 'all', icon: Grid }, { id: 'light', icon: Sunny }, { id: 'dark', icon: Moon }] as const
const candidate = ref<string>()
const tone = (id: string) => isDarkThemeId(id) ? 'dark' : 'light'
const assigned = (id: string) => id === (isDarkThemeId(id) ? preferences.darkModeTheme : preferences.lightModeTheme)
const deferred = computed(() => preferences.followSystemTheme && !!candidate.value && tone(candidate.value) !== tone(preferences.theme))
const shown = computed(() => comparing.value ? preferences.theme : candidate.value ?? preferences.theme)
const choices = computed(() => localThemeChoices(localThemeList(preferences.localThemes), t))
const name = (id: string) => choices.value.find(item => item.id === id)?.name ?? themeLabel(id)
const selectedName = computed(() => name(candidate.value ?? preferences.theme))
const displayName = computed(() => preview.value && preview.value !== preferences.theme
  ? t('preferences.theme.previewing') + ' · ' + name(preview.value)
  : name(preferences.theme))
const modeLabel = computed(() => preferences.followSystemTheme
  ? t('preferences.theme.followSystemTheme') + ' · ' + t('themePicker.current.' + tone(preferences.theme))
  : t('preferences.theme.fixed') + ' · ' + name(preferences.theme))
const options = computed(() => choices.value.map(({ id, name, base, local }) => ({
  id, name, base, colors: thumbnailColors(base, local)
})))
const groups = computed(() => {
  const items = options.value.filter(item => filter.value === 'all' || tone(item.base) === filter.value)
  return [true, false].map(featured => ({
    featured,
    label: featured ? 'themePicker.featured' : 'themePicker.more',
    items: items.filter(item => isFeaturedTheme(item.id) === featured)
  })).filter(group => group.items.length)
})
let hover: ReturnType<typeof setTimeout> | undefined
let timeout: ReturnType<typeof setTimeout> | undefined
let stopMenu: (() => void) | undefined

let restorePosition: (() => void) | undefined
watch([visible, candidate, comparing], () => {
  restorePosition ??= rememberReadingPosition()
  preview.value = visible.value && candidate.value ? shown.value : undefined
}, { flush: 'sync' })

watch([visible, candidate, comparing], () => {
  restorePosition?.()
  restorePosition = undefined
}, { flush: 'post' })

function cancelHover(): void {
  clearTimeout(hover)
}

function reset(): void {
  cancelHover()
  candidate.value = undefined
  comparing.value = false
  modes.value = false
  decision.value = false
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

function browse(value: ThemeFilter): void {
  if (saving.value) return
  dismiss()
  reset()
  filter.value = value
  if (!visible.value) {
    palette.value = pickerPalette()
    visible.value = true
  }
  if (list.value) list.value.scrollTop = 0
}

function open(): void {
  browse('all')
}

function toggle(): void {
  if (visible.value) close()
  else open()
}

defineExpose({ visible, displayName, toggle })

function toggleModes(): void {
  const next = !modes.value
  reset()
  modes.value = next
}

function schedule(event: PointerEvent, id: string): void {
  cancelHover()
  if (event.pointerType !== 'mouse' || decision.value || modes.value || comparing.value || saving.value) return
  hover = setTimeout(() => { candidate.value = id }, 140)
}

function holdOriginal(event: PointerEvent): void {
  if (event.button !== 0) return
  cancelHover()
  const button = event.currentTarget as HTMLElement
  button.setPointerCapture(event.pointerId)
  comparing.value = true
}

function releaseOriginal(): void {
  comparing.value = false
}

function choose(id: string): void {
  if (saving.value) return
  cancelHover()
  modes.value = false
  candidate.value = id
  if (id === preferences.theme) {
    close()
  } else if (deferred.value) {
    decision.value = true
    void nextTick(() => {
      const bounds = root.value?.getBoundingClientRect()
      const item = list.value?.querySelector('[aria-pressed="true"]')
      if (!bounds || !item || !decisionPanel.value) return
      const top = item.getBoundingClientRect().top - bounds.top
      decisionTop.value = Math.max(6, Math.min(top, bounds.height - decisionPanel.value.offsetHeight - 6))
    })
  } else {
    void apply(id)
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
      close()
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

async function apply(id: string, fixed = false): Promise<void> {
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
  const inside = event.target instanceof Node && root.value?.contains(event.target)
  if (key === 'Tab' || (key === 'Enter' && inside)) return
  if (key === ' ' && inside && event.target instanceof Element && !event.target.closest('.compare, .theme-option')) return
  if (!['ArrowUp', 'ArrowDown', 'Escape', 'Enter', ' '].includes(key)) {
    if (!inside && key.length === 1) close()
    return
  }
  event.preventDefault()
  event.stopPropagation()
  cancelHover()
  if (key === 'Escape') {
    if (decision.value || modes.value) reset()
    else close()
  } else if (key === ' ') {
    comparing.value = true
  } else if (decision.value) {
    const actions = root.value?.querySelectorAll<HTMLButtonElement>('.decision > button:enabled')
    if (actions?.length) {
      const index = key === 'ArrowDown' ? actions.length - 1 : 0
      actions[index].focus({ preventScroll: true })
    }
  } else if (key === 'Enter') {
    if (candidate.value) {
      choose(candidate.value)
      if (decision.value) {
        void nextTick(() => root.value?.querySelector<HTMLButtonElement>('.decision > button:enabled')?.focus({ preventScroll: true }))
      }
    }
  } else {
    modes.value = false
    const items = groups.value.flatMap(group => group.items)
    const index = items.findIndex(item => item.id === shown.value)
    const delta = key === 'ArrowDown' ? 1 : -1
    const next = index < 0 ? (delta > 0 ? 0 : items.length - 1) : (index + delta + items.length) % items.length
    candidate.value = items[next]?.id
    void nextTick(() => {
      const selected = list.value?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
      selected?.scrollIntoView({ block: 'nearest' })
      if (inside) selected?.focus({ preventScroll: true })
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
  if (visible.value && event.target instanceof Element && !event.target.closest('.theme-picker, .theme-picker-trigger, .theme-picker-notice')) close()
}

watch(() => editor.currentFile?.id, close)
watch(() => [preferences.theme, preferences.followSystemTheme, preferences.lightModeTheme, preferences.darkModeTheme, preferences.localThemes], () => {
  if (!saving.value) {
    close()
    dismiss()
  }
})
onMounted(() => {
  stopMenu = ipc.on('mt::theme::open-picker', (_event, value) => browse(value))
  bus.on('theme::open-picker', open)
  window.addEventListener('keydown', keydown, true)
  window.addEventListener('keyup', keyup, true)
  window.addEventListener('pointerdown', outside, true)
  window.addEventListener('blur', releaseOriginal)
})
onUnmounted(() => {
  stopMenu?.()
  bus.off('theme::open-picker', open)
  window.removeEventListener('keydown', keydown, true)
  window.removeEventListener('keyup', keyup, true)
  window.removeEventListener('pointerdown', outside, true)
  window.removeEventListener('blur', releaseOriginal)
  cancelHover()
  dismiss()
})
</script>

<style scoped src="./style.css"></style>
