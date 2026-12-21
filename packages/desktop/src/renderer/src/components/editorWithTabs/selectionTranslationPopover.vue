<template>
  <Teleport to="body">
    <section
      ref="card"
      class="translation-card"
      role="dialog"
      :aria-label="t('translation.title')"
      :style="position"
    >
      <header @pointerdown="drag">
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
        <span>→</span>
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
        <button
          :title="t('translation.pin')"
          :aria-label="t('translation.pin')"
          :aria-pressed="pinned"
          @click="pinned = !pinned"
        >
          <el-icon><Location /></el-icon>
        </button>
        <button
          :title="t('translation.close')"
          @click="close"
        >
          ×
        </button>
      </header>
      <div class="tools">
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
        <select
          v-if="service === 'ai' && models.length"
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
        <span v-if="busy && plan.count > 1">{{ progress }}/{{ plan.count }}</span>
        <button
          v-if="busy"
          @click="stop"
        >
          {{ t('translation.stop') }}
        </button>
        <button
          v-else-if="done || error"
          :title="t('translation.retry')"
          @click="prepare"
        >
          ↻
        </button>
      </div>
      <div
        v-if="error"
        role="alert"
      >
        {{ t('translation.' + error, { limit: selectionLimit(service) }) }}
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
        class="definition"
        dir="auto"
      >
        {{ definition || t('translation.loading') }}
      </div>
      <footer v-if="done">
        <button
          v-if="canLookup"
          :disabled="busy"
          @click="run(true)"
        >
          {{ t('translation.lookup') }}
        </button>
        <button @click="copy">
          {{ copied ? t('translation.copied') : t('menu.edit.copy') }}
        </button>
        <template v-if="target.write && error !== 'stale'">
          <button @click="apply(true)">
            {{ t('translation.insert') }}
          </button>
          <button @click="apply(false)">
            {{ t('translation.replace') }}
          </button>
        </template>
      </footer>
    </section>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Location } from '@element-plus/icons-vue'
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

const props = defineProps<{ target: TranslationTarget }>()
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

function outside(event: Event) {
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
  position: fixed;
  z-index: 5000;
  display: grid;
  gap: 10px;
  box-sizing: border-box;
  width: min(470px, 100vw - 16px);
  max-height: calc(100vh - 16px);
  overflow: auto;
  overscroll-behavior: contain;
  padding: 14px;
  color: var(--editorColor);
  background: var(--editorBgColor);
  border: 1px solid var(--editorColor20);
  border-radius: 12px;
  box-shadow: 0 8px 32px #0002;
  font-size: 13px;
  line-height: 1.6;
  -webkit-app-region: no-drag;
}
header, .tools, footer { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
header { cursor: move; user-select: none; padding: 4px 0 8px; border-bottom: 1px solid var(--editorColor20); }
header select, .tools select { flex: 1; text-overflow: ellipsis; }
header button[aria-pressed="true"], .confirm button { color: white; background: var(--themeColor); }
.confirm p { overflow-wrap: anywhere; margin: 0 0 8px; }
.definition { white-space: pre-wrap; user-select: text; overflow-wrap: anywhere; }
footer { justify-content: flex-end; }
footer button:first-child { margin-right: auto; }
button, select {
  min-width: 0;
  max-width: 100%;
  padding: 4px 8px;
  color: inherit;
  background: var(--editorBgColor);
  border: 1px solid var(--editorColor20);
  border-radius: 6px;
  font: inherit;
  cursor: pointer;
}
header button { font-size: 18px; line-height: 1; border-color: transparent; }
button:hover, select:hover { border-color: var(--themeColor); }
.result { white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; max-height: 240px; overflow: auto; overscroll-behavior: contain; font-size: 15px; }
.result[aria-busy="true"]::after { content: '▍'; color: var(--themeColor); }
</style>
