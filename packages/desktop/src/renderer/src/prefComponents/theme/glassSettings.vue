<template>
  <section
    class="glass-settings"
    aria-labelledby="glass-title"
  >
    <div class="glass-header">
      <div>
        <h5
          id="glass-title"
          aria-live="polite"
        >
          {{ t('glass.' + status.surface) }}
        </h5>
        <p
          v-if="status.reason"
          class="notes"
        >
          {{ t('glass.' + status.reason) }}
        </p>
      </div>
      <button
        v-if="store.glassRefractionEnabled && status.reason === 'failed'"
        type="button"
        class="theme-button"
        :disabled="busy"
        @click="toggle(true)"
      >
        {{ t('glass.retry') }}
      </button>
      <button
        v-if="store.glassRefractionEnabled || ((status.surface === 'acrylic' || status.surface === 'host') && status.reason !== 'unavailable')"
        id="setting-glassRefractionEnabled"
        type="button"
        class="theme-button"
        :disabled="busy"
        @click="toggle(!store.glassRefractionEnabled)"
      >
        {{ t(store.glassRefractionEnabled ? 'glass.disable' : 'glass.enable') }}
      </button>
    </div>
    <div
      v-if="status.recovery"
      class="glass-header recovery"
      role="status"
    >
      <p class="notes">
        {{ t('glass.' + status.recovery) }}
      </p>
      <button
        v-if="status.recovery !== 'reconnecting'"
        type="button"
        class="theme-button"
        :disabled="busy"
        @click="toggle(true)"
      >
        {{ t('glass.retry') }}
      </button>
    </div>
    <label
      v-if="status.surface !== 'solid'"
      id="setting-glassDensity"
    >
      {{ t('glass.density') }}
      <input
        v-model.number="density"
        type="range"
        min="0"
        max="88"
        :aria-label="t('glass.density')"
        @change="emit('change', { glassDensity: density })"
      >
      <output>{{ density }}%</output>
    </label>
    <label
      v-if="status.adjustableFrost"
      id="setting-glassFrost"
    >
      {{ t('glass.frost') }}
      <input
        :value="frost"
        type="range"
        min="0"
        max="100"
        :aria-label="t('glass.frost')"
        @input="previewFrost"
        @change="saveFrost"
        @pointercancel="cancelFrost"
      >
      <output>{{ frost }}%</output>
    </label>
    <label
      v-if="status.enabled"
      id="setting-glassRefraction"
    >
      {{ t('glass.refractionStrength') }}
      <input
        v-model.number="strength"
        type="range"
        min="0"
        max="100"
        :aria-label="t('glass.refractionStrength')"
        @change="emit('change', { glassRefraction: strength })"
      >
      <output>{{ strength }}%</output>
    </label>
    <div class="glass-colors">
      <div
        v-for="preset in glassThemes"
        :id="'setting-' + preset.colorKey"
        :key="preset.id"
        class="glass-color"
      >
        <label :for="preset.colorKey">{{ colorLabel(preset) }}</label>
        <div class="color-controls">
          <input
            type="color"
            :aria-label="colorLabel(preset)"
            :value="store[preset.colorKey] || preset.background"
            @change="changeColor(preset, $event)"
          >
          <input
            :id="preset.colorKey"
            type="text"
            pattern="#[0-9a-fA-F]{6}"
            placeholder="#RRGGBB"
            spellcheck="false"
            autocomplete="off"
            :value="store[preset.colorKey] || preset.background"
            @change="changeColor(preset, $event)"
            @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
            @keydown.esc.prevent.stop="restoreInput(preset, $event)"
          >
          <button
            type="button"
            :disabled="!store[preset.colorKey]"
            :aria-label="t('glass.resetColor') + ' · ' + colorLabel(preset)"
            @click="emit('change', { [preset.colorKey]: '' })"
          >
            {{ t('glass.resetColor') }}
          </button>
        </div>
      </div>
    </div>
    <p
      v-if="error"
      role="alert"
    >
      {{ t('glass.saveFailed') }}
    </p>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { glassThemes, isHexColor } from 'common/theme'
import type { UserPreferencesPatch } from '@shared/types/preferences'
import { usePreferencesStore } from '@/store/preferences'
import { glassStatus as status } from '@/util/glass'

const emit = defineEmits<{ change: [patch: UserPreferencesPatch] }>()
const { t } = useI18n()
const store = usePreferencesStore()
const density = ref(store.glassDensity)
const frost = ref(store.glassFrost)
const strength = ref(store.glassRefraction)
const busy = ref(false)
const error = ref(false)
type Preset = (typeof glassThemes)[number]

function previewFrost(event: Event): void {
  frost.value = (event.target as HTMLInputElement).valueAsNumber
  window.electron.ipcRenderer.send('mt::glass::preview-frost', frost.value)
}

function saveFrost(): void {
  emit('change', { glassFrost: frost.value })
  window.electron.ipcRenderer.send('mt::glass::preview-frost', null)
}

function cancelFrost(): void {
  frost.value = store.glassFrost
  window.electron.ipcRenderer.send('mt::glass::preview-frost', null)
}

onBeforeUnmount(cancelFrost)
watch(() => status.value.adjustableFrost, available => {
  if (!available) cancelFrost()
})

function colorLabel(preset: Preset): string {
  return t(preset.dark ? 'glass.darkColor' : 'glass.lightColor')
}

function restoreInput(preset: Preset, event: Event): void {
  const input = event.target as HTMLInputElement
  input.value = store[preset.colorKey] || preset.background
}

function changeColor(preset: Preset, event: Event): void {
  const input = event.target as HTMLInputElement
  const color = input.value.trim().toLowerCase()
  restoreInput(preset, event)
  if (color && !isHexColor(color)) return
  const next = color === preset.background ? '' : color
  if (next !== store[preset.colorKey]) emit('change', { [preset.colorKey]: next })
}

watch(() => store.glassDensity, value => { density.value = value })
watch(() => store.glassFrost, value => { frost.value = value })
watch(() => store.glassRefraction, value => { strength.value = value })

async function toggle(enabled: boolean): Promise<void> {
  busy.value = true
  error.value = false
  try {
    await window.electron.ipcRenderer.invoke('mt::glass::refraction', enabled)
  } catch {
    error.value = true
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.glass-settings {
  margin-block: 14px;
  padding: 16px 18px;
  border-radius: 14px;
  border: 1px solid var(--sideBarBorderColor);
  background: var(--glass-panel);
  box-shadow: var(--glass-bevel);
}
.glass-header, .glass-settings > label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}
.theme-button {
  color: var(--glass-bright);
  font: inherit;
  font-size: 13px;
  padding: 7px 13px;
  border: 1px solid var(--themeColor40);
  border-radius: 9px;
  background: linear-gradient(120deg, var(--glass-rim), transparent 60%), var(--themeColor10);
  box-shadow: var(--glass-bevel);
  cursor: pointer;
}
.theme-button:hover { background-color: var(--themeColor20); }
.theme-button:focus-visible { outline: 2px solid var(--focusColor); outline-offset: 3px; }
.theme-button:disabled { cursor: wait; }
.recovery { margin-top: 10px; }
.glass-header > div, .recovery p { flex: 1 1 180px; }
.glass-header h5 { margin: 0; }
.glass-settings > label { margin-top: 14px; font-size: 13px; }
input[type=range] { flex: 1; max-width: 280px; min-width: 80px; accent-color: var(--themeColor); }
output { min-width: 4ch; text-align: end; font-variant-numeric: tabular-nums; }
.glass-colors {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr));
  gap: 14px 24px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--glass-edge);
  font-size: 13px;
}
.color-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 6px; }
.color-controls input { border: 1px solid var(--glass-edge); border-radius: 7px; padding: 0; height: 30px; }
.color-controls input[type=color] { width: 36px; cursor: pointer; background: transparent; }
.color-controls input::-webkit-color-swatch-wrapper { padding: 2px; }
.color-controls input::-webkit-color-swatch { border: 0; border-radius: 5px; }
.color-controls input[type=text] {
  width: 9ch;
  padding-inline: 8px;
  font: 13px monospace;
  background: var(--glass-panel);
  color: var(--glass-ink);
}
.color-controls input:invalid { border-color: var(--deleteColor); }
.color-controls button { border: 0; background: none; color: var(--themeColor); cursor: pointer; font: inherit; padding: 4px; }
.color-controls button:disabled { color: var(--glass-muted); cursor: default; }
.color-controls :focus-visible { outline: 2px solid var(--focusColor); outline-offset: 2px; }
</style>
