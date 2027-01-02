<template>
  <div class="toolbar-font-size">
    <input
      ref="sizeInput"
      v-model="sizeText"
      v-tooltip="!disabled && label('fontSizeHint')"
      type="text"
      autocomplete="off"
      :spellcheck="false"
      :aria-label="sizeLabel"
      :aria-description="disabled ? undefined : label('fontSizeHint')"
      :placeholder="sizeLabel + ' · ' + (currentSize === 'mixed' ? label('mixed') : 'px')"
      :disabled="disabled"
      @input="clearSizeError"
      @change="commitSize"
      @keydown.enter="submitSize"
      @keydown.esc.stop="discardSize"
      @blur="discardSize"
    >
    <button
      v-tooltip="!disabled"
      class="toolbar-size-presets"
      type="button"
      :popovertarget="panelId"
      :aria-label="label('fontSizePresets')"
      :disabled="disabled"
      @mousedown.prevent
      @keydown.esc.stop
    >
      <ArrowDown aria-hidden="true" />
    </button>
    <div
      :id="panelId"
      ref="panel"
      class="size-panel"
      popover="auto"
      role="group"
      :aria-label="label('fontSizePresets')"
      @mousedown.prevent
      @keydown.esc.stop
    >
      <div class="relative-sizes">
        <button
          v-for="option in relativeSizes"
          :key="option.value"
          :disabled="disabled"
          type="button"
          :aria-pressed="(currentSize ?? '') === option.value"
          @click="pickSize(option.value)"
        >
          {{ option.label }}
        </button>
      </div>
      <div class="size-caption">
        {{ label('fixedSize') }}
      </div>
      <div class="pixel-sizes">
        <button
          v-for="size in pixelSizes"
          :key="size"
          :disabled="disabled"
          type="button"
          :aria-label="size + 'px'"
          :aria-pressed="currentSize === size + 'px'"
          @click="pickSize(size + 'px')"
        >
          {{ size }}
        </button>
      </div>
    </div>
  </div>
  <el-select-v2
    ref="family"
    v-tooltip="!disabled && label('fontFamily')"
    class="toolbar-font-family"
    size="small"
    filterable
    default-first-option
    popper-class="pref-dropdown toolbar-font-family-menu"
    :model-value="familyValue"
    :options="familyOptions"
    :aria-label="label('fontFamily')"
    :placeholder="familyPlaceholder"
    :no-match-text="t('preferences.fontStack.noMatches')"
    :disabled="disabled"
    @change="setFamily"
    @visible-change="onFamilyVisibilityChange"
  />
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useId, watch } from 'vue'
import { ArrowDown } from '@element-plus/icons-vue'
import { validInlineStyleValue, type TInlineStyleSelection } from '@muyajs/core'
import { t } from '@/i18n'
import '@/prefComponents/common/dropdownAppearance.css'
import { loadSystemFontFamilies, parseFontFamilies } from '@/util/fontFamilies'

const props = defineProps<{
  documentId?: string
  styles?: TInlineStyleSelection | null
  disabled: boolean
}>()
const emit = defineEmits<{
  change: [property: 'font-size' | 'font-family', value: string | null]
  'close-family': []
}>()
const label = (key: string) => t('preferences.editor.layout.formatToolbar.' + key)
const sizeLabel = computed(() => t('preferences.editor.textEditor.fontSize'))
const panelId = useId()
const panel = ref<HTMLElement>()
const sizeInput = ref<HTMLInputElement>()
const family = ref<{ blur: () => void }>()
const pixelSizes = [10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72]
const relativeSizes = computed(() => [
  { value: '0.875em', label: label('small') },
  { value: '', label: label('default') },
  { value: '1.125em', label: label('large') }
])
const currentSize = computed(() => props.styles?.['font-size'] ?? null)
const sizeDraft = ref<string | null>(null)
const sizeText = computed({
  get: () => sizeDraft.value ?? (currentSize.value === 'mixed' ? '' : currentSize.value ?? ''),
  set: (value: string) => { sizeDraft.value = value }
})

watch(currentSize, () => { sizeDraft.value = null })
watch(() => props.documentId, () => {
  sizeDraft.value = null
  sizeInput.value?.setCustomValidity('')
  if (panel.value?.matches(':popover-open')) panel.value.hidePopover()
  if (document.activeElement?.closest('.toolbar-font-family')) family.value?.blur()
})

function clearSizeError(event: Event) {
  const input = event.currentTarget as HTMLInputElement
  input.setCustomValidity('')
}

function discardSize(event: Event) {
  sizeDraft.value = null
  clearSizeError(event)
}

function commitSize(event: Event) {
  if (props.disabled || sizeDraft.value === null) return
  const input = event.currentTarget as HTMLInputElement
  const raw = sizeDraft.value.trim().toLowerCase()
  const value = /\d$/.test(raw) ? raw + 'px' : raw
  if (value && (!validInlineStyleValue('font-size', value) || Number.parseFloat(value) <= 0)) {
    input.setCustomValidity(label('fontSizeHint'))
    input.reportValidity()
    return
  }
  sizeDraft.value = null
  if ((value || null) !== currentSize.value) emit('change', 'font-size', value || null)
}

function submitSize(event: KeyboardEvent) {
  if (event.isComposing) return
  event.preventDefault()
  if (currentSize.value === 'mixed' && sizeDraft.value === null) sizeDraft.value = ''
  commitSize(event)
}

watch(() => props.disabled, value => {
  if (value) panel.value?.hidePopover()
})

function pickSize(value: string) {
  panel.value?.hidePopover()
  sizeDraft.value = null
  emit('change', 'font-size', value || null)
}

const genericFamilies = [['sans-serif', 'sansSerif'], ['serif', 'serif'], ['monospace', 'monospace']] as const
const installedFonts = shallowRef<string[]>([])
const currentFamily = computed(() => props.styles?.['font-family'])
const familyPlaceholder = computed(() => label('fontFamily') + ' · ' + label(currentFamily.value === 'mixed' ? 'mixed' : 'default'))
const familyValue = computed(() => {
  const value = currentFamily.value
  if (value === 'mixed') return undefined
  if (!value) return ''
  if (genericFamilies.some(([family]) => family === value)) return value
  const names = parseFontFamilies(value)
  return names.length === 1 && installedFonts.value.includes(names[0]) ? JSON.stringify(names[0]) : value
})
const familyOptions = computed(() => {
  const options = [
    { value: '', label: label('default') },
    ...genericFamilies.map(([value, name]) => ({ value, label: label(name) })),
    ...installedFonts.value.map(font => ({ value: JSON.stringify(font), label: font }))
  ]
  const value = familyValue.value
  if (value && !options.some(option => option.value === value))
    options.push({ value, label: parseFontFamilies(value).join(', ') })
  return options
})

async function setFamily(value: string) {
  const id = props.documentId
  // The picker refocuses its search field after change. Return focus to the formatted selection afterwards.
  await nextTick()
  if (id === props.documentId) emit('change', 'font-family', value || null)
}

function onFamilyVisibilityChange(open: boolean) {
  if (!open) emit('close-family')
}

onMounted(async() => {
  installedFonts.value = await loadSystemFontFamilies()
})
</script>

<style scoped>
.toolbar-font-size,
.toolbar-font-family {
  box-sizing: border-box;
  max-width: 100%;
  font: inherit;
}
.toolbar-font-size {
  display: flex;
  anchor-scope: --size-field;
  anchor-name: --size-field;
  width: 10em;
  height: var(--toolbar-control-height, 27px);
  border: 1px solid var(--floatBorderColor);
  border-radius: 4px;
}
.toolbar-font-size input {
  flex: 1;
  min-width: 0;
  padding: 0 var(--toolbar-control-padding-inline, 5px);
  border: 0;
  background-color: transparent;
  color: inherit;
  font: inherit;
}
.toolbar-font-size input::placeholder {
  color: var(--editorColor80);
}
.toolbar-font-size:has(:popover-open),
.toolbar-font-size:focus-within {
  outline: 1px solid var(--themeColor);
}
.toolbar-font-size:has(input:disabled),
.toolbar-font-family :deep(.el-select__wrapper.is-disabled) {
  opacity: 0.48;
}
.toolbar-size-presets, .size-panel button {
  appearance: none;
  border: 0;
  padding: 0;
  background: transparent;
  font: inherit;
  color: inherit;
  cursor: pointer;
}
.toolbar-size-presets {
  display: grid;
  place-items: center;
  width: var(--toolbar-presets-width, 24px);
  height: 100%;
  align-self: center;
}
.toolbar-size-presets svg {
  width: var(--toolbar-presets-icon-size, 12px);
  height: var(--toolbar-presets-icon-size, 12px);
  color: var(--editorColor80);
}
.toolbar-font-size:has(:popover-open) svg {
  transform: rotate(180deg);
  color: var(--themeColor);
}
.size-panel {
  position: fixed;
  position-anchor: --size-field;
  inset: auto;
  top: anchor(bottom);
  left: clamp(6px, anchor(left), 100vw - 246px);
  position-try-fallbacks: flip-block;
  position-visibility: anchors-visible;
  box-sizing: border-box;
  width: 240px;
  max-width: calc(100vw - 12px);
  max-height: calc(100vh - 12px);
  margin: 6px 0;
  padding: 13px;
  overflow: auto;
  overscroll-behavior: contain;
  color: var(--editorColor);
  background: color-mix(in srgb, var(--floatBgColor) 65%, var(--editorBgColor));
  border: 1px solid var(--floatBorderColor);
  border-radius: 12px;
  box-shadow: 0 10px 26px rgb(0 0 0 / 12%), 0 2px 6px rgb(0 0 0 / 5%);
}
.relative-sizes, .pixel-sizes {
  display: grid;
  gap: 6px;
  grid-template-columns: repeat(4, 1fr);
}
.relative-sizes {
  grid-template-columns: repeat(3, 1fr);
  padding-bottom: 13px;
  border-bottom: 1px solid var(--floatBorderColor);
}
.size-caption {
  margin: 12px 2px 9px;
  color: var(--editorColor80);
  font-size: 12px;
}
.size-panel button {
  height: 34px;
  border-radius: 6px;
  font-size: 15px;
  font-weight: 500;
  background: color-mix(in srgb, var(--editorColor) 4%, transparent);
}
.relative-sizes button {
  background: transparent;
  border: 1px solid var(--floatBorderColor);
  font-size: 14px;
}
.relative-sizes button:first-child { font-size: 12px; }
.relative-sizes button:last-child { font-size: 16px; }
.size-panel button:not(:disabled):hover {
  background: color-mix(in srgb, var(--themeColor) 14%, var(--floatBgColor));
}
.size-panel button[aria-pressed="true"],
.size-panel button[aria-pressed="true"]:hover {
  background: var(--themeColor);
  border-color: transparent;
  color: contrast-color(var(--themeColor));
}
.size-panel button:focus-visible {
  outline: 2px solid var(--themeColor);
  outline-offset: 1px;
}
.toolbar-font-family {
  width: 12em;
  --el-fill-color-blank: var(--editorBgColor);
  --el-fill-color-light: var(--editorBgColor);
  --el-border-color: var(--floatBorderColor);
  --el-disabled-border-color: var(--floatBorderColor);
  --el-disabled-text-color: var(--editorColor80);
  --el-text-color-regular: var(--editorColor);
  --el-text-color-placeholder: var(--editorColor80);
  --el-font-size-small: var(--toolbar-font-size, 13px);
}
.toolbar-font-family :deep(.el-select__wrapper) {
  height: var(--toolbar-control-height, 27px);
  min-height: var(--toolbar-control-height, 27px);
  padding-block: 0;
  padding-inline: calc(var(--toolbar-control-padding-inline, 5px) + 3px);
  font: inherit;
  line-height: 1;
}
.toolbar-font-family :deep(.el-select__selection),
.toolbar-font-family :deep(.el-select__placeholder) {
  font: inherit;
  line-height: 1.2;
}
.toolbar-font-family :deep(.el-select__input) {
  height: auto;
  font: inherit;
  line-height: 1.2;
}
.toolbar-font-family :deep(.el-select__caret) {
  font-size: var(--toolbar-presets-icon-size, 12px);
}
</style>
