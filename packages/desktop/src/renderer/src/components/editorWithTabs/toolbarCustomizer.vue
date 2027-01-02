<template>
  <button
    :id="compact ? undefined : 'setting-topFormatToolbarItems'"
    v-tooltip
    type="button"
    class="customize-toolbar"
    :class="{ 'is-compact': compact }"
    :aria-label="label('customize')"
    @mousedown.prevent
    @click="dialog?.showModal()"
  >
    <Setting aria-hidden="true" />
    <span v-if="!compact">{{ label('customize') }}</span>
  </button>
  <teleport to="body">
    <dialog
      ref="dialog"
      class="toolbar-settings"
      :aria-label="label('customize')"
    >
      <header>
        <strong>{{ label('customize') }}</strong>
        <button
          type="button"
          @click="applyPreset(defaultToolbarItems)"
        >
          {{ label('reset') }}
        </button>
      </header>
      <nav>
        <button
          v-for="(preset, name) in presets"
          :key="name"
          type="button"
          @click="applyPreset(preset)"
        >
          {{ label(name) }}
        </button>
        <button
          v-if="snapshot"
          type="button"
          @click="undoPreset"
        >
          {{ label('undoPreset') }}
        </button>
      </nav>
      <section>
        <div
          v-for="(item, index) in items"
          :key="item"
          draggable="true"
          @dragstart="dragged = item"
          @dragend="dragged = null"
          @dragover.prevent
          @drop.prevent="drop(index)"
        >
          <label>
            <input
              type="checkbox"
              :checked="items.includes(item)"
              @change="toggle(item)"
            >
            {{ title(item) }}
          </label>
          <button
            v-for="direction in [-1, 1]"
            :key="direction"
            type="button"
            :aria-label="label(direction < 0 ? 'up' : 'down') + ' ' + title(item)"
            :disabled="!items[index + direction]"
            @click="move(index, direction)"
          >
            {{ direction < 0 ? '↑' : '↓' }}
          </button>
        </div>
        <fieldset
          v-for="(group, name) in available"
          v-show="group.length"
          :key="name"
        >
          <legend>{{ label(name) }}</legend>
          <label
            v-for="item in group"
            :key="item"
          >
            <input
              type="checkbox"
              :checked="false"
              @change="toggle(item)"
            >
            {{ title(item) }}
          </label>
        </fieldset>
      </section>
      <fieldset class="toolbar-size-picker">
        <legend>{{ label('size') }}</legend>
        <div class="toolbar-size-options">
          <label
            v-for="option in toolbarSizeOptions"
            :key="option.value"
            :class="{ active: size === option.value }"
          >
            <input
              type="radio"
              :name="sizeFieldName"
              :value="option.value"
              :checked="size === option.value"
              @change="setSize(option.value)"
            >
            <span>{{ t(option.label) }}</span>
          </label>
        </div>
      </fieldset>
      <footer>
        <button
          type="button"
          @click="dialog?.close()"
        >
          {{ label('done') }}
        </button>
      </footer>
    </dialog>
  </teleport>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { Setting } from '@element-plus/icons-vue'
import {
  defaultToolbarItems,
  normalizeToolbarItems,
  normalizeToolbarSize,
  toolbarItems,
  toolbarSizeOptions,
  type TopFormatToolbarSize
} from '@shared/preferences/toolbar'
import { usePreferencesStore } from '@/store/preferences'
import { t } from '@/i18n'
import { toolbarBlockTypes } from './formatToolbarCommands'

defineProps<{ compact?: boolean }>()
const preferences = usePreferencesStore()
const dialog = ref<HTMLDialogElement>()
const sizeFieldName = useId()
const items = computed(() => normalizeToolbarItems(preferences.topFormatToolbarItems))
const size = computed(() => normalizeToolbarSize(preferences.topFormatToolbarSize))
const presets = {
  minimal: ['strong', 'em', 'link'],
  technical: ['blockType', 'strong', 'inline_code', 'pre', 'inline_math', 'sup', 'sub', 'link', 'table', 'diagrams', 'extensions', 'footnote'],
  allCommands: toolbarItems
}
const dragged = ref<string | null>(null)
const snapshot = ref<string[] | null>(null)
const available = computed(() => {
  const groups: Record<string, string[]> = { inlineGroup: [], blocks: [], insert: [], styles: [] }
  for (const id of toolbarItems) {
    if (items.value.includes(id)) continue
    if (id === 'blockType' || toolbarBlockTypes.some(([type]) => type === id)) groups.blocks.push(id)
    else if (['font', 'color'].includes(id)) groups.styles.push(id)
    else if (['image', 'link', 'symbols', 'table', 'diagrams', 'extensions', 'footnote', 'hr'].includes(id)) groups.insert.push(id)
    else groups.inlineGroup.push(id)
  }
  return groups
})

function applyPreset(order: string[]) {
  snapshot.value = [...items.value]
  save(order)
}

function undoPreset() {
  if (snapshot.value) save(snapshot.value)
  snapshot.value = null
}

function drop(index: number) {
  const from = items.value.indexOf(dragged.value ?? '')
  if (from >= 0 && from !== index) move(from, index - from)
  dragged.value = null
}
const label = (key: string) => t('preferences.editor.layout.formatToolbar.' + key)
const names: Record<string, string> = {
  inline_code: 'menu.format.inlineCode', inline_math: 'menu.format.inlineMath', clear: 'menu.format.clearFormat',
  u: 'menu.format.underline', mark: 'menu.format.highlight', hr: 'menu.paragraph.horizontalRule',
  strong: 'menu.format.bold', em: 'menu.format.italic', del: 'menu.format.strikethrough',
  sup: 'menu.format.superscript', sub: 'menu.format.subscript',
  link: 'menu.format.hyperlink', table: 'menu.paragraph.table', footnote: 'preferences.markdown.extensions.footnote',
  extensions: 'preferences.markdown.extensions.title'
}

function title(id: string) {
  const block = toolbarBlockTypes.find(([type]) => type === id)
  if (block) return t('menu.paragraph.' + block[1])
  if (names[id]) return t(names[id])
  return label(id === 'blockType' ? 'paragraphType' : id === 'color' ? 'colors' : id)
}

function save(value: string[]) {
  preferences.SET_SINGLE_PREFERENCE({ type: 'topFormatToolbarItems', value: [...value] })
}

function setSize(value: TopFormatToolbarSize) {
  preferences.SET_SINGLE_PREFERENCE({ type: 'topFormatToolbarSize', value })
}

function toggle(id: string) {
  save(items.value.includes(id) ? items.value.filter(item => item !== id) : [...items.value, id])
}

function move(index: number, direction: number) {
  const order = [...items.value]
  const [item] = order.splice(index, 1)
  order.splice(index + direction, 0, item)
  save(order)
}
</script>

<style scoped>
.customize-toolbar,
.toolbar-settings button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 0;
  border-radius: 4px;
  padding: 5px 8px;
  color: inherit;
  background: transparent;
  cursor: pointer;
}
.customize-toolbar svg { width: 15px; height: 15px; }
.customize-toolbar.is-compact {
  width: var(--action-size, 26px);
  min-width: var(--action-size, 26px);
  height: var(--action-size, 26px);
  padding: 0;
  justify-content: center;
  color: color-mix(in srgb, var(--editorColor) 68%, var(--editorBgColor));
}
.customize-toolbar.is-compact:is(:hover, :focus-visible) {
  color: var(--editorColor);
}
.customize-toolbar.is-compact svg {
  width: var(--toolbar-icon-size, 15px);
  height: var(--toolbar-icon-size, 15px);
}
.toolbar-settings {
  width: min(430px, 85vw);
  max-height: 80vh;
  padding: 16px;
  margin: auto;
  border: 1px solid var(--floatBorderColor);
  border-radius: 10px;
  background: var(--editorBgColor);
  color: var(--editorColor);
  font-size: 14px;
  box-shadow: 0 8px 32px rgb(0 0 0 / 18%);
}
.toolbar-settings::backdrop { background: rgb(0 0 0 / 25%); }
.toolbar-settings :is(header, footer, section > div, label) {
  display: flex;
  align-items: center;
  gap: 6px;
}
.toolbar-settings nav { display: flex; flex-wrap: wrap; color: var(--themeColor); }
.toolbar-settings fieldset { border: 0; margin: 10px 0; padding: 0; }
.toolbar-settings legend { opacity: .72; font-weight: 600; }
.toolbar-settings [draggable] { cursor: grab; }
.toolbar-settings [draggable]:hover { background: var(--floatHoverColor); }
.toolbar-settings header { justify-content: space-between; }
.toolbar-settings footer { justify-content: end; }
.toolbar-settings section {
  margin: 10px 0;
  padding: 6px 0;
  max-height: 46vh;
  overflow-y: auto;
  border-block: 1px solid var(--floatBorderColor);
}
.toolbar-settings .toolbar-size-picker {
  margin: 0 0 10px;
  padding: 0 0 10px;
  border-bottom: 1px solid var(--floatBorderColor);
}
.toolbar-settings .toolbar-size-picker legend {
  margin-bottom: 6px;
  font-size: 13px;
}
.toolbar-size-options {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
  padding: 3px;
  border: 1px solid var(--floatBorderColor);
  border-radius: 6px;
  background: var(--editorColor04);
}
.toolbar-settings .toolbar-size-options label {
  position: relative;
  justify-content: center;
  min-height: 28px;
  padding: 4px 6px;
  border: 1px solid transparent;
  border-radius: 4px;
  font-size: 13px;
  line-height: 1.2;
  text-align: center;
}
.toolbar-settings .toolbar-size-options label:hover {
  background: var(--floatHoverColor);
}
.toolbar-settings .toolbar-size-options label.active {
  border-color: var(--themeColor);
  background: var(--themeColor10);
  color: var(--themeColor);
  font-weight: 600;
}
.toolbar-settings .toolbar-size-options label:has(:focus-visible) {
  outline: 2px solid var(--themeColor);
  outline-offset: -1px;
}
.toolbar-settings .toolbar-size-options input {
  position: absolute;
  inset: 0;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}
.toolbar-settings label { flex: 1; min-height: 32px; cursor: pointer; }
.toolbar-settings input { accent-color: var(--themeColor); }
.toolbar-settings button:disabled { opacity: .35; cursor: default; }
.customize-toolbar:hover,
.toolbar-settings button:enabled:hover { background: var(--floatHoverColor); }
</style>
