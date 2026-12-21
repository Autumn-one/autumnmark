<template>
  <Teleport to="body">
    <section
      ref="card"
      class="translation-card"
      role="dialog"
      :aria-label="t('translation.title')"
      :style="position"
    >
      <header>
        <span>{{ t('translation.auto') }} →</span>
        <select
          v-model="language"
          :aria-label="t('translation.title')"
          @change="start"
        >
          <option
            v-for="(name, key) in translationLanguages"
            :key="key"
            :value="key"
          >
            {{ name }}
          </option>
        </select>
        <button
          :title="t('translation.retry')"
          @click="load"
        >
          ↻
        </button>
        <button
          :title="t('translation.close')"
          @click="close"
        >
          ×
        </button>
      </header>
      <select
        v-if="models.length"
        v-model="profile"
        :aria-label="t('translation.model')"
        @change="start"
      >
        <option
          v-for="model in models"
          :key="model.id"
          :value="model.id"
        >
          {{ model.displayName || model.model }}
        </option>
      </select>
      <div
        v-if="error"
        role="alert"
      >
        {{ t('translation.' + error) }}
        <button
          v-if="error === 'configure'"
          @click="settings"
        >
          {{ t('translation.settings') }}
        </button>
      </div>
      <div
        v-else
        class="result"
        dir="auto"
        :aria-busy="!done"
      >
        {{ result || t('translation.loading') }}
      </div>
      <footer v-if="done">
        <button @click="copy">
          {{ copied ? t('translation.copied') : t('menu.edit.copy') }}
        </button>
        <template v-if="target.write">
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
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AiModelProfile } from '@shared/aiModel'
import { translationLanguages, translationLimit, type TranslationLanguage } from '@shared/selectionTranslation'
import { getCurrentLanguage } from '@/i18n'
import { translationPosition, type TranslationTarget } from './translationTarget'

const props = defineProps<{ target: TranslationTarget }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const ipc = window.electron.ipcRenderer
const card = ref<HTMLElement>()
const position = ref({ left: '8px', top: '8px' })
const models = ref<AiModelProfile[]>([])
const profile = ref(localStorage.getItem('translation.model') || '')
const initial = localStorage.getItem('translation.language') || getCurrentLanguage()
const language = ref<TranslationLanguage>(Object.hasOwn(translationLanguages, initial) ? initial as TranslationLanguage : 'zh-CN')
const result = ref('')
const done = ref(false)
const copied = ref(false)
const error = ref('')
let request = ''
let generation = 0

function cancel() {
  generation++
  if (request) void ipc.invoke('mt::translation::cancel', request)
  request = ''
}

function close() {
  cancel()
  emit('close')
}

function start() {
  cancel()
  result.value = ''
  done.value = copied.value = false
  error.value = ''
  if (!props.target.valid()) return close()
  if (props.target.text.length > translationLimit) {
    error.value = 'tooLong'
    return
  }
  if (!profile.value) {
    error.value = 'configure'
    return
  }
  localStorage.setItem('translation.language', language.value)
  localStorage.setItem('translation.model', profile.value)
  const id = crypto.randomUUID()
  request = id
  void ipc.invoke('mt::translation::start', { id, text: props.target.text, language: language.value, profile: profile.value })
    .catch(() => {
      if (request === id) error.value = 'failed'
    })
}

async function load() {
  cancel()
  done.value = false
  error.value = result.value = ''
  const token = generation
  try {
    const list = await ipc.invoke('mt::ai::list')
    if (generation !== token) return
    models.value = list
    if (!list.some(model => model.id === profile.value)) profile.value = list[0]?.id || ''
    start()
  } catch {
    if (generation === token) error.value = 'failed'
  }
}

const unsubscribe = ipc.on('mt::translation::event', (_event, data) => {
  if (request !== data.id) return
  if (data.type === 'delta') result.value += data.text
  else {
    request = ''
    if (data.type === 'error') error.value = data.code
    else done.value = !!result.value.trim()
  }
})

function settings() {
  ipc.send('mt::open-setting-window', 'ai')
  close()
}

async function copy() {
  copied.value = await window.electron.clipboard.writeText(result.value).catch(() => false)
}

async function apply(below: boolean) {
  if (!done.value || !props.target.write) return
  done.value = false
  try {
    if (!props.target.valid()) throw new Error('stale')
    await props.target.write(result.value, below)
    close()
  } catch {
    error.value = 'stale'
  }
}

function outside(event: Event) {
  if (event.target instanceof Node && card.value?.contains(event.target)) return
  close()
}

function escape(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  close()
}

function updatePosition() {
  const element = card.value
  if (element) position.value = translationPosition(props.target.rect, element.offsetWidth, element.offsetHeight, innerWidth, innerHeight)
}

const observer = new ResizeObserver(updatePosition)
watch(() => props.target.valid(), valid => {
  if (!valid) close()
})
onMounted(() => {
  if (card.value) observer.observe(card.value)
  window.addEventListener('keydown', escape, true)
  window.addEventListener('pointerdown', outside, true)
  window.addEventListener('resize', updatePosition)
  void load()
})
onBeforeUnmount(() => {
  cancel()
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
  width: min(370px, 100vw - 16px);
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
header, footer { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
header select, footer button:first-child { margin-right: auto; }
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
