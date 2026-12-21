<template>
  <Teleport to="body">
    <section
      ref="card"
      class="translation-card"
      role="dialog"
      :aria-label="t('translation.title')"
      :style="position"
      @mousedown.left="preserveSelection"
      @click="restoreSelection"
    >
      <header @pointerdown="drag">
        <svg
          class="grip"
          viewBox="0 0 24 24"
          aria-hidden="true"
        ><path d="M8 5h.1M16 5h.1M8 12h.1M16 12h.1M8 19h.1M16 19h.1" /></svg>
        <div class="select-pill">
          <select
            v-model="sourceChoice"
            :aria-label="t('translation.auto')"
          >
            <option value="auto">
              {{ t('translation.smartShort') }} · {{ translationLanguages[detected] }}
            </option>
            <option
              v-for="(name, key) in translationLanguages"
              :key="key"
              :value="key"
            >
              {{ name }}
            </option>
          </select>
        </div>
        <svg
          class="direction"
          viewBox="0 0 24 24"
          aria-hidden="true"
        ><path d="M3 12h18m-7-7 7 7-7 7" /></svg>
        <div class="select-pill">
          <select
            v-model="choice"
            :aria-label="t('translation.target')"
          >
            <option value="auto">
              {{ t('translation.smartShort') }} · {{ translationLanguages[automatic] }}
            </option>
            <option
              v-for="(name, key) in translationLanguages"
              :key="key"
              :value="key"
            >
              {{ name }}
            </option>
          </select>
        </div>
        <button
          :title="t('translation.pin')"
          :aria-label="t('translation.pin')"
          :aria-pressed="pinned"
          @click="pinned = !pinned"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
          ><path d="M14 3l7 7-2 2-2-1-5 5v4l-8-8h4l5-5-1-2zM8 16l-6 6" /></svg>
        </button>
        <button
          :title="t('translation.close')"
          :aria-label="t('translation.close')"
          @click="close"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
          ><path d="M5 5l14 14M5 19 19 5" /></svg>
        </button>
      </header>
      <div class="tools">
        <div class="select-pill service">
          <svg
            class="spark"
            viewBox="0 0 24 24"
            aria-hidden="true"
          ><path d="M10 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM19 2v6m-3-3h6" /></svg>
          <select
            v-model="service"
            :aria-label="t('translation.service')"
          >
            <option value="ai">
              {{ t('translation.model') }}
            </option>
            <option value="memory">
              MyMemory
            </option>
            <option value="system">
              {{ t('translation.system') }}
            </option>
          </select>
        </div>
        <div
          v-if="service === 'ai' && models.length"
          class="select-pill model"
        >
          <select
            v-model="profile"
            :aria-label="t('translation.model')"
          >
            <option
              v-for="model in models"
              :key="model.id"
              :value="model.id"
            >
              {{ model.displayName || model.model }}
            </option>
          </select>
        </div>
        <div class="status">
          <span v-if="busy && plan.count > 1">{{ progress }}/{{ plan.count }}</span>
          <button
            v-if="busy"
            class="stop"
            @click="stop"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
            ><path d="M5 5h14v14H5z" /></svg> {{ t('translation.stop') }}
          </button>
          <button
            v-else-if="done || error"
            :title="t('translation.retry')"
            :aria-label="t('translation.retry')"
            @click="prepare"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
            ><path d="M21 11a9 9 0 1 0-2 7M21 4v7h-7" /></svg>
          </button>
        </div>
      </div>
      <div
        v-if="error"
        role="alert"
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
        ><path d="M12 3 2 21h20L12 3ZM12 10v4m0 3v.2" /></svg>
        <span>{{ t('translation.' + error, { limit: selectionLimit(service) }) }}</span>
        <button
          v-if="service === 'ai'"
          @click="settings"
        >
          {{ t('translation.settings') }}
        </button>
      </div>
      <div
        v-if="pending"
        class="confirm"
      >
        <p v-if="service === 'memory'">
          {{ t('translation.privacy') }}
        </p>
        <p v-if="needsConsent">
          {{ t('translation.consent', { endpoint: selected?.baseUrl }) }}
        </p>
        <p v-if="needsDownload">
          {{ t('translation.download') }}
        </p>
        <p v-if="plan.count > 1">
          {{ t('translation.segments', { count: plan.count }) }}
        </p>
        <button @click="run(false)">
          {{ t('translation.start') }}
        </button>
      </div>
      <div
        v-if="busy || result"
        class="result"
        dir="auto"
        :aria-busy="busy && !lookup"
      >
        {{ result || t('translation.loading') }}
      </div>
      <div
        v-if="definition || lookup"
        class="definition-panel"
      >
        <div
          class="definition"
          dir="auto"
        >
          {{ definition || t('translation.loading') }}
        </div>
      </div>
      <footer v-if="done">
        <button
          v-if="canLookup"
          class="lookup"
          :disabled="busy"
          @click="run(true)"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
          ><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14" /></svg>
          <span>{{ t('translation.lookup') }}</span>
        </button>
        <button
          :class="{ copied }"
          @click="copy"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
          ><path
            v-if="copied"
            d="M3 12l6 6L21 6"
          /><path
            v-else
            d="M9 9h12v12H9zM15 6V3H3v12h3"
          /></svg>
          <span>{{ copied ? t('translation.copied') : t('menu.edit.copy') }}</span>
        </button>
        <template v-if="target.write && error !== 'stale'">
          <button @click="apply(true)">
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
            ><path d="M4 21h16M12 3v13m-5-5 5 5 5-5" /></svg>
            <span>{{ t('translation.insert') }}</span>
          </button>
          <button
            class="primary"
            @click="apply(false)"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
            ><path d="M3 7h18l-4-4m4 14H3l4 4" /></svg>
            <span>{{ t('translation.replace') }}</span>
          </button>
        </template>
      </footer>
    </section>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AiModelProfile } from '@shared/aiModel'
import {
  translationLanguages, selectionLimit, detectSource, resolveTarget, translationPlan, wordPattern,
  type TranslationChoice, type TranslationService
} from '@shared/selectionTranslation'
import { getCurrentLanguage } from '@/i18n'
import { usePreferencesStore } from '@/store/preferences'
import { systemAvailability, systemTranslation } from './systemTranslation'
import { translationPosition, type TranslationTarget } from './translationTarget'

const props = defineProps<{ target: TranslationTarget; root: HTMLElement | null }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const prefs = usePreferencesStore()
const ipc = window.electron.ipcRenderer
const card = ref<HTMLElement>()
const position = ref({ left: '8px', top: '8px' })
const pinned = ref(false)
const models = ref<AiModelProfile[]>([])
const profile = ref('')
const selected = computed(() => models.value.find(model => model.id === profile.value))
const service = ref<TranslationService>(prefs.translationService)
const choice = ref<TranslationChoice>(prefs.translationLanguage)
const sourceChoice = ref<TranslationChoice>('auto')
const text = props.target.text
const detected = detectSource(text.slice(0, 24000))
const source = computed(() => sourceChoice.value === 'auto' ? detected : sourceChoice.value)
const automatic = computed(() => resolveTarget(source.value, 'auto', getCurrentLanguage()))
const language = computed(() => choice.value === 'auto' ? automatic.value : choice.value)
const plan = computed(() => translationPlan(text, service.value))
const canLookup = computed(() => service.value === 'ai' && source.value === 'en' && wordPattern.test(text.trim()))
const result = ref('')
const definition = ref('')
const done = ref(false)
const copied = ref(false)
const error = ref('')
const pending = ref(false)
const needsConsent = ref(false)
const needsDownload = ref(false)
const canRead = () => pinned.value ? props.target.active() : props.target.valid()
const busy = ref(false)
const lookup = ref(false)
const progress = ref(1)
let request = ''
let generation = 0
let controller: AbortController | undefined
let copyTimer: number | undefined
let ready = false

function stop() {
  generation++
  if (request) void ipc.invoke('mt::translation::cancel', request)
  request = ''
  controller?.abort()
  controller = undefined
  busy.value = lookup.value = false
  if (!done.value) error.value = 'stopped'
}

function close() {
  stop()
  emit('close')
}

function consentKey() {
  const model = selected.value
  return JSON.stringify([model?.id, model?.baseUrl, model?.model])
}

async function prepare() {
  if (!ready) return
  stop()
  pending.value = done.value = copied.value = false
  result.value = definition.value = error.value = ''
  const token = generation
  if (!canRead()) return close()
  if (plan.value.tooLong) {
    error.value = plan.value.count > 40 ? 'tooMany' : 'tooLong'
    return
  }
  if (service.value === 'ai' && !selected.value) {
    error.value = 'configure'
    return
  }
  if (service.value !== 'ai' && source.value === language.value) {
    error.value = 'unsupported'
    return
  }
  needsDownload.value = false
  if (service.value === 'system') {
    const availability = await systemAvailability(source.value, language.value)
    if (token !== generation) return
    if (availability === 'unavailable') {
      error.value = 'unsupported'
      return
    }
    needsDownload.value = availability !== 'available'
  }
  needsConsent.value = service.value === 'ai' && localStorage.getItem('translation.consent') !== consentKey()
  if (needsConsent.value || needsDownload.value || service.value === 'memory' || plan.value.count > 1) pending.value = true
  else void run(false)
}

async function run(dictionary: boolean) {
  if (busy.value) return
  if (!canRead()) {
    pending.value = false
    error.value = 'stale'
    return
  }
  const token = ++generation
  busy.value = true
  lookup.value = dictionary
  pending.value = false
  error.value = definition.value = ''
  progress.value = 1
  if (service.value === 'system') {
    controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(90000)])
    try {
      await systemTranslation(source.value, language.value, plan.value, signal, (value, current) => {
        if (token !== generation) return
        result.value += value
        progress.value = Math.max(current, 1)
      })
      if (token === generation) done.value = !!result.value.trim()
    } catch (err) {
      if (token === generation) error.value = signal.aborted ? 'timeout'
        : err instanceof Error && err.message === 'invalidReply' ? 'invalidReply' : 'failed'
    } finally {
      if (token === generation) busy.value = false
    }
    return
  }
  if (service.value === 'ai') localStorage.setItem('translation.consent', consentKey())
  const id = crypto.randomUUID()
  request = id
  try {
    await ipc.invoke('mt::translation::start', {
      id, text: dictionary ? text.trim() : text, language: language.value, source: source.value, service: service.value, profile: profile.value,
      model: selected.value?.model, endpoint: selected.value?.baseUrl, lookup: dictionary, confirmed: true
    })
  } catch {
    if (request === id) {
      busy.value = lookup.value = false
      error.value = 'failed'
    }
  }
}

const unsubscribe = ipc.on('mt::translation::event', (_event, data) => {
  if (request !== data.id) return
  if (data.type === 'progress') progress.value = data.current
  else if (data.type === 'delta') {
    if (lookup.value) definition.value += data.text
    else result.value += data.text
  } else {
    request = ''
    busy.value = lookup.value = false
    if (data.type === 'error') error.value = data.code
    else done.value = !!result.value.trim()
  }
})

function updateModels(list: AiModelProfile[]) {
  models.value = list
  const legacy = localStorage.getItem('translation.model')
  const preferred = profile.value || prefs.translationModel || legacy
  profile.value = list.find(item => item.id === preferred)?.id ?? list[0]?.id ?? ''
  if (legacy && list.length) {
    if (!prefs.translationModel && profile.value === legacy) prefs.SET_SINGLE_PREFERENCE({ type: 'translationModel', value: legacy })
    localStorage.removeItem('translation.model')
  }
}

const unsubscribeModels = ipc.on('mt::ai::changed', (_event, list) => {
  ready = false
  updateModels(list)
  ready = true
  if (service.value === 'ai') {
    stop()
    pending.value = done.value = false
    result.value = definition.value = ''
    error.value = selected.value ? 'stopped' : 'configure'
  }
})
watch([service, choice, source, profile], prepare, { flush: 'sync' })
watch(() => prefs.translationEnabled, enabled => {
  if (!enabled) close()
})

function settings() {
  ipc.send('mt::open-setting-window', 'ai')
  close()
}

async function copy() {
  copied.value = await window.electron.clipboard.writeText(result.value).catch(() => false)
  window.clearTimeout(copyTimer)
  copyTimer = window.setTimeout(() => { copied.value = false }, 1500)
}

async function apply(below: boolean) {
  if (!done.value || !props.target.write) return
  done.value = false
  try {
    if (!props.target.valid()) throw new Error('stale')
    await props.target.write(result.value, below)
    close()
  } catch {
    done.value = true
    error.value = 'stale'
  }
}

let restore: (() => void) | undefined

function preserveSelection(event: MouseEvent) {
  const element = event.target as Element
  if (element.closest('select')) return
  if (!element.closest('.result, .definition')) {
    event.preventDefault()
    return
  }

  const selection = document.getSelection()
  const root = props.root
  if (!root || !selection || selection.isCollapsed || !props.target.valid()) return
  const { anchorNode, anchorOffset, focusNode, focusOffset } = selection
  if (!anchorNode || !focusNode || !root.contains(anchorNode) || !root.contains(focusNode)) return
  if (event.detail > 1) {
    // Chromium otherwise keeps the range restored by the first click instead of selecting the word.
    selection.removeAllRanges()
    return
  }
  const focused = document.activeElement
  restore = () => {
    if (!selection.isCollapsed || !props.target.valid() || !root.contains(anchorNode) || !root.contains(focusNode)) return
    if (focused instanceof HTMLElement && root.contains(focused)) focused.focus({ preventScroll: true })
    selection.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset)
  }
}

function restoreSelection(event: MouseEvent) {
  if (event.detail === 1) restore?.()
  restore = undefined
}

function outside(event: Event) {
  restore = undefined
  if (pinned.value) return
  if (event.target instanceof Node && card.value?.contains(event.target)) return
  close()
}

function escape(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  close()
}

let below: boolean | undefined
let moved: { left: number; top: number } | undefined
let dragging: { x: number; y: number } | undefined

function drag(event: PointerEvent) {
  if (event.button || (event.target as Element).closest('button, select') || !card.value) return
  event.preventDefault()
  dragging = { x: event.clientX - card.value.offsetLeft, y: event.clientY - card.value.offsetTop }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', release)
  window.addEventListener('pointercancel', release)
}

function move(event: PointerEvent) {
  if (!dragging) return
  moved = { left: event.clientX - dragging.x, top: event.clientY - dragging.y }
  pinned.value = true
  updatePosition()
}

function release() {
  dragging = undefined
  window.removeEventListener('pointermove', move)
  window.removeEventListener('pointerup', release)
  window.removeEventListener('pointercancel', release)
}

function updatePosition() {
  const element = card.value
  if (!element) return
  const rect = props.target.rect
  below ??= rect.bottom + 16 + Math.max(180, element.offsetHeight) <= innerHeight
  const anchor = moved ? { ...moved, bottom: moved.top - 8 } : rect
  position.value = translationPosition(anchor, element.offsetWidth, element.offsetHeight, innerWidth, innerHeight, !!moved || below)
}

const observer = new ResizeObserver(updatePosition)
watch(canRead, valid => {
  if (!valid) close()
})
onMounted(() => {
  if (card.value) observer.observe(card.value)
  window.addEventListener('keydown', escape, true)
  window.addEventListener('pointerdown', outside, true)
  window.addEventListener('resize', updatePosition)
  void ipc.invoke('mt::ai::list').catch(() => []).then(list => {
    if (!card.value || ready) return
    updateModels(list)
    ready = true
    void prepare()
  })
})
onBeforeUnmount(() => {
  ready = false
  stop()
  release()
  window.clearTimeout(copyTimer)
  unsubscribeModels()
  unsubscribe()
  observer.disconnect()
  window.removeEventListener('keydown', escape, true)
  window.removeEventListener('pointerdown', outside, true)
  window.removeEventListener('resize', updatePosition)
})
</script>

<style scoped>
.translation-card {
  --line: color-mix(in srgb, var(--editorColor) 10%, transparent);
  --surface: color-mix(in srgb, var(--editorColor) 6%, transparent);
  --danger: var(--deleteColor, #e05252);
  position: fixed;
  z-index: 5000;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  box-sizing: border-box;
  width: min(460px, 100vw - 16px);
  max-height: calc(100vh - 16px);
  overflow: auto;
  overscroll-behavior: contain;
  padding: 14px 16px;
  color: var(--editorColor);
  background: color-mix(in srgb, var(--editorBgColor) 90%, transparent);
  backdrop-filter: blur(18px);
  border: 1px solid color-mix(in srgb, var(--editorColor) 15%, transparent);
  border-radius: 16px;
  box-shadow: 0 16px 40px -8px #0003, 0 4px 12px -2px #00000014;
  font-size: 13px;
  line-height: 1.6;
  -webkit-app-region: no-drag;
}

svg {
  width: 14px;
  height: 14px;
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
  pointer-events: none;
}

header, .tools, .status, footer, [role="alert"] {
  display: flex;
  align-items: center;
  gap: 6px;
}

header {
  cursor: move;
  user-select: none;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
}

.grip { opacity: .4; stroke-width: 4; }
.direction { opacity: .6; }

.select-pill {
  position: relative;
  min-width: 0;
  border-radius: 8px;
}

header .select-pill { flex: 1; }

.select-pill::after {
  content: '';
  position: absolute;
  right: 9px;
  top: calc(50% - 4px);
  width: 5px;
  height: 5px;
  border: solid currentColor;
  border-width: 0 1.5px 1.5px 0;
  transform: rotate(45deg);
  opacity: .7;
  pointer-events: none;
}

button, select {
  box-sizing: border-box;
  max-width: 100%;
  color: inherit;
  background: transparent;
  border: none;
  font: inherit;
  cursor: pointer;
}

select {
  display: block;
  appearance: none;
  width: 100%;
  padding: 4px 20px 4px 8px;
  text-overflow: ellipsis;
  border-radius: inherit;
  font-weight: 500;
}

header select { font-size: 12.5px; }
select:hover { background: color-mix(in srgb, var(--editorColor) 7%, transparent); }
option { background: var(--editorBgColor); color: var(--editorColor); }

button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 999px;
  background: var(--surface);
  font-size: 12px;
  line-height: 1.4;
}

header button, :where(.status) button:not(.stop) {
  flex: none;
  width: 28px;
  height: 28px;
  padding: 0;
  background: transparent;
}

button:disabled { opacity: .5; cursor: default; }
button:enabled:hover { background: var(--line); }

header button[aria-pressed="true"], button.copied {
  color: var(--themeColor);
  background: color-mix(in srgb, var(--themeColor) 16%, transparent);
}

.tools { font-size: 12px; }
.tools .select-pill { border-radius: 999px; }

.service {
  color: var(--themeColor);
  background: color-mix(in srgb, var(--themeColor) 10%, transparent);
}

.spark { position: absolute; top: calc(50% - 7px); left: 8px; }
.service select { padding-left: 26px; }

.model {
  flex: 1;
  background: var(--surface);
  border: 1px solid var(--line);
}

.status { margin-left: auto; font-variant-numeric: tabular-nums; }
.stop, [role="alert"] { background: color-mix(in srgb, var(--danger) 10%, transparent); }
.stop, [role="alert"] svg { color: var(--danger); }
.stop svg { fill: currentColor; }

.confirm, [role="alert"] {
  padding: 10px 12px;
  border-radius: 10px;
  overflow-wrap: anywhere;
}

[role="alert"] button { margin-left: auto; flex: none; }
.confirm { background: var(--surface); border: 1px solid var(--line); }
.confirm p { margin: 0 0 8px; }
.confirm button { display: flex; margin-left: auto; }

.confirm button, .primary {
  background: var(--themeColor);
  color: #fff;
  font-weight: 500;
}

.confirm button:enabled:hover, .primary:enabled:hover {
  background: color-mix(in srgb, var(--themeColor) 88%, var(--editorColor));
}

.definition-panel {
  border-left: 2.5px solid var(--themeColor);
  background: color-mix(in srgb, var(--editorColor) 5%, transparent);
  border-radius: 0 10px 10px 0;
  padding: 9px 12px;
}

.definition, .result {
  white-space: pre-wrap;
  user-select: text;
  overflow-wrap: anywhere;
}

.result {
  max-height: 240px;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  font-size: 14.5px;
  line-height: 1.72;
}

.result[aria-busy="true"]::after {
  content: '';
  display: inline-block;
  width: 2px;
  height: 1em;
  margin-inline-start: 3px;
  vertical-align: text-bottom;
  border-radius: 2px;
  background: var(--themeColor);
}

footer {
  flex-wrap: wrap;
  justify-content: flex-end;
  padding-top: 10px;
  border-top: 1px solid var(--line);
}

.lookup { margin-right: auto; }

@media (prefers-reduced-motion: no-preference) {
  .translation-card { animation: appear 150ms ease-out; }
  .result[aria-busy="true"]::after { animation: blink .65s ease-in-out infinite alternate; }
}

@keyframes appear {
  from { opacity: 0; transform: translateY(4px); }
}

@keyframes blink {
  to { opacity: .15; }
}
</style>
