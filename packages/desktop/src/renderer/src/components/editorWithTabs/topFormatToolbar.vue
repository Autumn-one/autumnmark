<template>
  <div
    ref="root"
    class="top-format-toolbar"
    :class="{ 'is-docked': docked, 'is-expanded': expanded }"
    :data-size="toolbarSize"
    @keydown.esc="closePaletteWithKeyboard"
  >
    <button
      v-if="!expanded && !docked"
      ref="foldButton"
      v-tooltip
      class="top-format-fold"
      type="button"
      :aria-label="label('expand')"
      :aria-controls="toolbarId"
      aria-expanded="false"
      @mousedown.prevent
      @click="toggleExpanded"
    >
      <ArrowDown aria-hidden="true" />
    </button>
    <div
      v-show="expanded"
      :id="toolbarId"
      class="top-format-controls"
      role="group"
      :aria-label="t('preferences.editor.layout.topFormatToolbar')"
    >
      <div
        ref="strip"
        class="top-format-commands"
        @mousedown.capture="guardComposition"
        @click.capture="guardComposition"
      >
        <div
          v-for="(group, row) in rows"
          :key="row"
          :class="row ? 'overflow-panel' : 'command-row'"
          :inert="row === 1 && !moreOpen"
          :style="row && !moreOpen ? { visibility: 'hidden' } : undefined"
        >
          <toolbar-command
            v-for="item in group"
            :key="item.id"
            :data-command="item.id"
            :name="item.name"
            :reason="item.reason ? label(item.reason) : ''"
            :tip="item.tip"
            :hide-tip="!expanded || !!palette || (item.id === 'font' && !item.reason)"
          >
            <select
              v-if="item.id === 'blockType'"
              class="top-format-type themed-select"
              :aria-label="label('paragraphType')"
              :value="displayState?.block ?? ''"
              :disabled="!!item.reason"
              @change="setBlock"
            >
              <option
                value=""
                hidden
                disabled
              >
                {{ label('paragraphType') }}
              </option>
              <option
                v-for="[type, name] in toolbarBlockTypes"
                :key="type"
                :value="type"
                :disabled="!displayState?.blockTypes.includes(type)"
              >
                {{ t('menu.paragraph.' + name) }}
              </option>
            </select>
            <button
              v-else-if="item.mark"
              type="button"
              :class="'mark-' + item.mark.type"
              :aria-label="t(item.mark.label)"
              :aria-pressed="['link', 'clear'].includes(item.mark.type) ? undefined : !!displayState?.formats.includes(item.mark.type)"
              :disabled="!!item.reason"
              @mousedown.prevent
              @click="emit('action', { kind: 'format', type: item.mark.type })"
            >
              <Link
                v-if="item.mark.type === 'link'"
                aria-hidden="true"
              />
              <span
                v-else-if="item.mark.type === 'sup'"
                aria-hidden="true"
              >x<sup>2</sup></span>
              <span
                v-else-if="item.mark.type === 'sub'"
                aria-hidden="true"
              >x<sub>2</sub></span>
              <span
                v-else
                aria-hidden="true"
              >{{ item.mark.symbol }}</span>
            </button>
            <button
              v-else-if="item.id === 'symbols'"
              v-prewarm="prepareSymbols"
              type="button"
              class="mark-symbols"
              :aria-label="label('symbols')"
              :aria-expanded="palette === 'symbols'"
              :aria-controls="palette === 'symbols' ? paletteId : undefined"
              :disabled="!!item.reason"
              @mousedown.prevent
              @click="togglePalette('symbols', $event)"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
              >
                <circle
                  cx="8"
                  cy="8"
                  r="7"
                />
                <path
                  stroke-linecap="round"
                  d="M5.5 6.25v.5m5-.5v.5M5 9.5a3.5 3.5 0 0 0 6 0"
                />
              </svg>
            </button>
            <button
              v-else-if="item.id === 'table'"
              type="button"
              class="mark-table"
              :aria-expanded="palette === 'table'"
              :aria-controls="palette === 'table' ? paletteId : undefined"
              :disabled="!!item.reason"
              @mousedown.prevent
              @click="togglePalette('table', $event)"
            >
              <Grid aria-hidden="true" />
              {{ t('menu.paragraph.table') }}
            </button>
            <button
              v-else-if="isInsertMenu(item.id)"
              type="button"
              class="insert-trigger"
              :class="'mark-' + item.id"
              aria-haspopup="menu"
              :aria-expanded="palette === item.id"
              :aria-controls="palette === item.id ? paletteId : undefined"
              :disabled="!!item.reason"
              @mousedown.prevent
              @click="togglePalette(item.id, $event)"
              @keydown.down.prevent="togglePalette(item.id, $event)"
            >
              <component
                :is="item.id === 'diagrams' ? EditPen : Box"
                aria-hidden="true"
              />
              {{ item.name }}
              <ArrowDown aria-hidden="true" />
            </button>
            <button
              v-else-if="item.id === 'footnote'"
              type="button"
              class="mark-footnote"
              :aria-description="item.tip"
              :disabled="!!item.reason"
              @mousedown.prevent
              @click="emit('action', { kind: 'footnote' })"
            >
              <span aria-hidden="true">[1]</span>
              {{ t('preferences.markdown.extensions.footnote') }}
            </button>
            <button
              v-else-if="item.id === 'image'"
              type="button"
              class="mark-image"
              :aria-label="label('image')"
              :disabled="!!item.reason"
              @mousedown.prevent
              @click="emit('action', { kind: 'image' })"
            >
              <Picture aria-hidden="true" />
            </button>
            <button
              v-else-if="item.id === 'hr'"
              type="button"
              class="mark-hr"
              :aria-label="t('menu.paragraph.horizontalRule')"
              :disabled="!!item.reason"
              @mousedown.prevent
              @click="emit('action', { kind: 'hr' })"
            >
              <span aria-hidden="true">―</span>
            </button>
            <button
              v-else-if="item.block"
              :aria-label="t('menu.paragraph.' + item.block[1])"
              type="button"
              :disabled="!!item.reason"
              :aria-pressed="displayState?.block === item.block[0]"
              @mousedown.prevent
              @click="emit('action', { kind: 'block', type: item.block[0] })"
            >
              <span aria-hidden="true">{{ blockIcons[item.id] }}</span>
            </button>
            <button
              v-else-if="item.id === 'color'"
              class="top-format-color"
              type="button"
              :aria-label="label('colors')"
              :aria-expanded="palette === 'color'"
              :aria-controls="palette === 'color' ? paletteId : undefined"
              :disabled="!!item.reason"
              @mousedown.prevent
              @click="togglePalette('color', $event)"
            >
              <span
                aria-hidden="true"
                :style="{ color: displayColor('color'), backgroundColor: displayColor('background-color') }"
              >A</span>
              <ArrowDown aria-hidden="true" />
            </button>
            <toolbar-font-controls
              v-else-if="item.id === 'font' && expanded"
              :document-id="documentId"
              :styles="displayState?.styles"
              :disabled="!!item.reason"
              @close-family="restoreFontSelection"
              @change="(property, value) => emit('action', { kind: 'style', property, value })"
            />
            <template
              v-if="item.id === 'color'"
              #extras
            >
              <button
                v-for="entry in lastColors"
                :key="entry.property"
                v-tooltip="expanded && !palette && !item.reason"
                type="button"
                :aria-label="label(entry.label)"
                :disabled="!!item.reason"
                @mousedown.prevent
                @click="chooseColor(entry.property, entry.value)"
              >
                <span :style="{ [entry.property]: entry.value }">A</span>
              </button>
            </template>
          </toolbar-command>
        </div>
        <button
          v-if="rows[1].length"
          ref="more"
          v-tooltip
          type="button"
          class="toolbar-more"
          :aria-label="label('more')"
          :aria-expanded="moreOpen"
          @mousedown.prevent
          @click="toggleMore"
        >
          ···
        </button>
      </div>
      <div class="top-format-actions">
        <toolbar-customizer compact />
        <button
          ref="collapseButton"
          v-tooltip
          type="button"
          :aria-label="label('collapse')"
          :aria-controls="toolbarId"
          aria-expanded="true"
          @mousedown.prevent
          @click="toggleExpanded"
        >
          <ArrowUp aria-hidden="true" />
        </button>
        <button
          ref="closeButton"
          v-tooltip
          type="button"
          :aria-label="label('close')"
          :aria-disabled="savingVisibility || undefined"
          @mousedown.prevent
          @click="emit('disable', $event.detail === 0)"
        >
          <span
            class="top-format-close-icon"
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
    <div
      v-if="expanded && palette === 'table' && state?.table"
      :id="paletteId"
      class="top-format-palette table-palette"
    >
      <output>{{ grid.rows }} × {{ grid.columns }}</output>
      <div
        class="table-grid"
        @keydown="navigateGrid"
      >
        <button
          v-for="cell in cells"
          :key="cell.rows + '-' + cell.columns"
          type="button"
          :class="{ highlighted: cell.rows <= grid.rows && cell.columns <= grid.columns }"
          :aria-label="cell.rows + ' × ' + cell.columns"
          :tabindex="cell.rows === grid.rows && cell.columns === grid.columns ? 0 : -1"
          @mouseenter="grid = cell"
          @focus="grid = cell"
          @mousedown.prevent
          @click="insertTable(cell)"
        />
      </div>
      <button
        type="button"
        @mousedown.prevent
        @click="insertTable()"
      >
        {{ label('customTable') }}
      </button>
    </div>
    <InsertPalette
      v-if="expanded && isInsertMenu(palette) && state?.[palette]"
      :id="paletteId"
      :key="palette"
      :kind="palette"
      :spoiler="state.spoiler"
      class="top-format-palette"
      :aria-label="titles[palette]"
      @keydown.tab="closePaletteWithKeyboard"
      @choose="chooseInsert"
    />
    <SymbolPalette
      v-if="expanded && state?.symbols && (palette === 'symbols' || stagingSymbols && !palette)"
      :id="palette === 'symbols' ? paletteId : undefined"
      :visible="palette === 'symbols'"
      :inert="palette !== 'symbols'"
      :aria-hidden="palette !== 'symbols' ? true : undefined"
      class="top-format-palette"
      @choose="chooseSymbol"
    />
    <div
      v-if="expanded && palette === 'color' && state?.styles"
      :id="paletteId"
      class="top-format-palette"
    >
      <div
        v-for="section in COLOR_SECTIONS"
        :key="section.type"
      >
        <div class="top-format-palette-label">
          {{ label(section.type === 'color' ? 'textColor' : 'backgroundColor') }}
        </div>
        <div class="top-format-swatches">
          <button
            v-for="swatch in section.swatches"
            :key="swatch.value ?? ''"
            v-tooltip
            class="top-format-swatch"
            type="button"
            :aria-label="swatchLabel(swatch.label, swatch.value)"
            :aria-pressed="state.styles[colorProperty(section.type)] === swatch.value"
            @mousedown.prevent
            @click="chooseColor(colorProperty(section.type), swatch.value)"
          >
            <span
              aria-hidden="true"
              :class="{ 'default-swatch': !swatch.value }"
              :style="{ backgroundColor: swatch.value ?? undefined }"
            />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { ArrowDown, ArrowUp, Box, EditPen, Grid, Link, Picture } from '@element-plus/icons-vue'
import { COLOR_SECTIONS, type InlineStyleProperty } from '@muyajs/core'
import { useCommandCenterStore } from '@/store/commandCenter'
import { createMuyaShortcutResolvers } from '@/util/muyaShortcuts'
import { isMac } from '@/util'
import { t } from '@/i18n'
import { toolbarBlockTypes, type ToolbarRequest, type ToolbarState } from './formatToolbarCommands'
import { normalizeToolbarItems, normalizeToolbarSize } from '@shared/preferences/toolbar'
import { usePreferencesStore } from '@/store/preferences'
import '@/assets/styles/themedSelect.css'
import InsertPalette from './insertPalette.vue'
import ToolbarCommand from './toolbarCommand.vue'
import ToolbarCustomizer from './toolbarCustomizer.vue'
import ToolbarFontControls from './toolbarFontControls.vue'

import { loadSymbols } from '@/services/panelLoaders'
import { vPrewarm } from '@/services/intentPrewarm'

const SymbolPalette = defineAsyncComponent(loadSymbols)

const props = defineProps<{
  documentId?: string
  expanded: boolean
  composing?: boolean
  docked?: boolean
  source?: boolean
  readOnly?: boolean
  htmlEnabled: boolean
  footnoteEnabled: boolean
  savingVisibility: boolean
  state: ToolbarState | null
}>()
const emit = defineEmits<{
  'update:expanded': [expanded: boolean]
  action: [action: ToolbarRequest]
  insertTable: []
  disable: [moveFocus: boolean]
}>()

const toolbarId = useId()
const paletteId = useId()
const root = ref<HTMLElement | null>(null)
const foldButton = ref<HTMLButtonElement | null>(null)
const collapseButton = ref<HTMLButtonElement | null>(null)
const closeButton = ref<HTMLButtonElement | null>(null)
type InsertMenu = 'diagrams' | 'extensions'
type Palette = 'color' | 'symbols' | 'table' | InsertMenu
const isInsertMenu = (name: string | null): name is InsertMenu => name === 'diagrams' || name === 'extensions'
const palette = ref<Palette | null>(null)
const stagingSymbols = ref(false)
let symbolExpiry: number | undefined
function releaseSymbols() {
  window.clearTimeout(symbolExpiry)
  stagingSymbols.value = false
}
function prepareSymbols() {
  if (palette.value || !props.expanded || !props.state?.symbols) return
  window.clearTimeout(symbolExpiry)
  stagingSymbols.value = true
  symbolExpiry = window.setTimeout(releaseSymbols, 3000)
}
watch([palette, () => props.expanded, () => props.documentId, () => props.state?.symbols], releaseSymbols, { flush: 'sync' })
onBeforeUnmount(releaseSymbols)
const cells = Array.from({ length: 64 }, (_, i) => ({ rows: Math.floor(i / 8) + 1, columns: i % 8 + 1 }))
const grid = ref(cells[0])
function navigateGrid(event: KeyboardEvent) {
  const offsets: Record<string, number> = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 }
  const offset = offsets[event.key]
  if (!offset || !(event.currentTarget instanceof HTMLElement)) return
  event.preventDefault()
  const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
  const index = buttons.findIndex(button => button === event.target)
  buttons[index + offset]?.focus()
}

function insertTable(cell?: typeof grid.value) {
  palette.value = null
  moreOpen.value = false
  if (!props.state?.table) return
  if (cell) emit('action', { kind: 'table', ...cell })
  else emit('insertTable')
}

async function togglePalette(name: Palette, event: MouseEvent | KeyboardEvent) {
  grid.value = cells[0]
  if (palette.value === name) {
    palette.value = null
    if (isInsertMenu(name)) restoreEditorSelection()
    return
  }
  palette.value = name
  if (isInsertMenu(name) || (event.detail === 0 && name !== 'symbols')) {
    await nextTick()
    root.value?.querySelector<HTMLButtonElement>('.top-format-palette:not([inert]) button')?.focus()
  }
}

function chooseInsert(action: ToolbarRequest) {
  if (!isInsertMenu(palette.value) || !props.state?.[palette.value]) return
  restoreEditorSelection()
  moreOpen.value = false
  palette.value = null
  emit('action', action)
}

function chooseSymbol(value: string) {
  restoreEditorSelection()
  moreOpen.value = false
  palette.value = null
  emit('action', { kind: 'symbol', value })
}

const selectionHighlight = 'format-toolbar-selection'
let editorSelection: { editor: HTMLElement; range?: Range; backward: boolean } | undefined
const label = (key: string) => t('preferences.editor.layout.formatToolbar.' + key)
const marks = [
  { type: 'strong', symbol: 'B', label: 'menu.format.bold' },
  { type: 'em', symbol: 'I', label: 'menu.format.italic' },
  { type: 'del', symbol: 'S', label: 'menu.format.strikethrough' },
  { type: 'sup', label: 'menu.format.superscript' },
  { type: 'sub', label: 'menu.format.subscript' },
  { type: 'inline_code', symbol: '<>', label: 'menu.format.inlineCode' },
  { type: 'inline_math', symbol: '∑', label: 'menu.format.inlineMath' },
  { type: 'u', symbol: 'U', label: 'menu.format.underline' },
  { type: 'mark', symbol: '▰', label: 'menu.format.highlight' },
  { type: 'clear', symbol: 'T×', label: 'menu.format.clearFormat' },
  { type: 'link', label: 'menu.format.hyperlink' }
] as const
const preferences = usePreferencesStore()
const toolbarSize = computed(() => normalizeToolbarSize(preferences.topFormatToolbarSize))
const shortcuts = createMuyaShortcutResolvers(useCommandCenterStore().getAccelerator, isMac)
const blockIcons: Record<string, string> = { blockquote: '❝', pre: '{ }', 'ul-bullet': '•☰', 'ol-order': '1☰', 'ul-task': '☑' }
const paragraphKeys: Record<string, string> = {
  blockquote: 'block-quote', pre: 'code-block', 'ul-bullet': 'bullet-list', 'ol-order': 'order-list',
  'ul-task': 'task-list', hr: 'thematic-break', table: 'table'
}
const colors = ref({ color: localStorage.getItem('toolbar.color'), 'background-color': localStorage.getItem('toolbar.background-color') })
const lastColors = computed(() => COLOR_SECTIONS.flatMap(section => {
  const property = colorProperty(section.type)
  const value = colors.value[property]
  if (!value || !section.swatches.some(swatch => swatch.value === value)) return []
  return [{ property, value, label: property === 'color' ? 'reuseText' : 'reuseBackground' }]
}))

// The IME owns the selection. Only the visuals may use the previous selection's formatting.
const formatting = computed<{ id?: string; state: ToolbarState | null }>(previous => ({
  id: props.documentId,
  state: props.composing ? (previous?.id === props.documentId ? previous?.state ?? null : null) : props.state
}))
const displayState = computed(() => formatting.value.state)

function guardComposition(event: MouseEvent) {
  if (!props.composing) return
  event.preventDefault()
  event.stopPropagation()
}

function disabledReason(id: string, block?: typeof toolbarBlockTypes[number]) {
  const state = displayState.value
  if (props.readOnly) return 'readOnly'
  if (['color', 'font', 'u', 'mark', 'sup', 'sub'].includes(id) && !props.htmlEnabled) return 'htmlDisabled'
  if (!state) return 'unavailable'
  if (id === 'clear' && !state.explicit) return 'selectText'
  if (['link', 'clear', 'image', 'symbols', 'table', 'diagrams', 'extensions', 'footnote', 'hr'].includes(id) && !state.single) return 'singleBlock'
  if (block) return state.blockTypes.includes(block[0]) ? '' : 'unavailable'
  if (id === 'blockType') return state.blockTypes.length ? '' : 'unavailable'
  if (id === 'font' || id === 'color') return state.styles ? '' : 'unavailable'
  if (id === 'sup' || id === 'sub') return state.script ? '' : 'unavailable'
  if (id === 'link' || id === 'symbols' || id === 'table' || isInsertMenu(id) || id === 'footnote' || id === 'image' || id === 'hr')
    return state[id] ? '' : 'unavailable'
  return state.inline ? '' : 'unavailable'
}

const titles = computed<Record<string, string>>(() => ({
  blockType: label('paragraphType'), color: label('colors'), table: t('editor.insertTable.title'),
  diagrams: label('diagrams'), extensions: t('preferences.markdown.extensions.title'),
  footnote: label(props.footnoteEnabled ? 'insertFootnote' : 'enableAndInsertFootnote'), hr: t('menu.paragraph.horizontalRule')
}))
const commands = computed(() => normalizeToolbarItems(preferences.topFormatToolbarItems).map(id => {
  const mark = marks.find(mark => mark.type === id)
  const block = toolbarBlockTypes.find(([type]) => type === id)
  const name = mark ? t(mark.label) : block ? t('menu.paragraph.' + block[1]) : titles.value[id] ?? label(id)
  const reason = disabledReason(id, block)
  const shortcut = props.source || id === 'clear' || (mark && !displayState.value?.explicit) ? ''
    : paragraphKeys[id] ? shortcuts.paragraph(paragraphKeys[id]) : shortcuts.format(id)
  const tip = reason ? name + ' · ' + label(reason) : shortcut ? name + ' (' + shortcut + ')' : name
  return { id, mark, block, reason, tip, name }
}))

const strip = ref<HTMLElement>()
const more = ref<HTMLButtonElement>()
const moreOpen = ref(false)
const limit = ref(Infinity)
const rows = computed(() => [commands.value.slice(0, limit.value), commands.value.slice(limit.value)])
const observer = new ResizeObserver(measure)
// Measure each command's unwrapped single-row width so wrapped overflow items (e.g. font controls
// in narrow panes) do not shrink below the fit threshold and oscillate back into the main row.
function naturalItemWidth(item: HTMLElement, gap: number): number {
  const parts: HTMLElement[] = []
  for (const child of Array.from(item.children)) {
    if (!(child instanceof HTMLElement)) continue
    if (child.classList.contains('command-trigger')) {
      for (const control of Array.from(child.children)) {
        if (control instanceof HTMLElement) parts.push(control)
      }
    } else {
      parts.push(child)
    }
  }
  if (!parts.length) return item.getBoundingClientRect().width
  return parts.reduce((total, part, index) =>
    total + part.getBoundingClientRect().width + (index ? gap : 0), 0)
}

function measure() {
  if (!strip.value || !props.expanded) return
  const items = Array.from(strip.value.querySelectorAll<HTMLElement>('.command-item'))
  const width = strip.value.clientWidth
  const style = getComputedStyle(strip.value)
  const gap = parseFloat(style.columnGap)
  const widths = items.map(item => naturalItemWidth(item, gap) + gap)
  let used = widths.reduce((total, size) => total + size, -gap)
  let count = widths.length
  if (used > width) {
    used += parseFloat(style.getPropertyValue('--more-width')) + gap
    while (count && used > width) {
      count--
      used -= widths[count]
    }
  }
  if (count === limit.value) return
  const focused = items.findIndex(item => item.matches(':focus-within'))
  const wasMore = more.value && document.activeElement === more.value
  limit.value = count
  if (count === items.length) moreOpen.value = false
  if (focused >= 0 || wasMore) {
    void nextTick(() => {
      if (wasMore || focused >= count && !moreOpen.value) {
        (more.value ?? collapseButton.value)?.focus()
      } else if (!strip.value?.contains(document.activeElement)) {
        strip.value?.querySelectorAll('.command-item')[focused]?.querySelector<HTMLElement>('button, select, input')?.focus()
      }
    })
  }
}
watch([limit, () => preferences.topFormatToolbarItems, toolbarSize, () => props.expanded], () => {
  observer.disconnect()
  if (!strip.value || !props.expanded) return
  observer.observe(strip.value)
  for (const item of strip.value.querySelectorAll('.command-item')) observer.observe(item)
  measure()
}, { flush: 'post' })
async function toggleMore(event: MouseEvent) {
  palette.value = null
  moreOpen.value = !moreOpen.value
  if (moreOpen.value && !event.detail) {
    await nextTick()
    strip.value?.querySelector<HTMLElement>('.overflow-panel :is([tabindex="0"],button:enabled,input:enabled,select:enabled)')?.focus()
  }
}
watch([() => preferences.topFormatToolbarItems, () => props.expanded, () => props.source, () => props.documentId], () => {
  palette.value = null
  moreOpen.value = false
  grid.value = cells[0]
  clearEditorSelection()
})
const readValue = (event: Event) => (event.target as HTMLSelectElement).value
const colorProperty = (type: 'color' | 'bg_color'): 'color' | 'background-color' => type === 'color' ? 'color' : 'background-color'

async function toggleExpanded(event: MouseEvent): Promise<void> {
  const expanded = !props.expanded
  emit('update:expanded', expanded)
  if (event.detail === 0) {
    await nextTick()
    const button = expanded ? collapseButton.value : foldButton.value
    button?.focus({ preventScroll: true })
  }
}

defineExpose({
  focusCloseButton: () => closeButton.value?.focus({ preventScroll: true })
})

function setBlock(event: Event) {
  const choice = toolbarBlockTypes.find(([value]) => value === readValue(event))
  if (choice) emit('action', { kind: 'block', type: choice[0] })
}

function chooseColor(property: InlineStyleProperty, value: string | null) {
  palette.value = null
  if (value && (property === 'color' || property === 'background-color')) {
    colors.value[property] = value
    localStorage.setItem('toolbar.' + property, value)
  }
  emit('action', { kind: 'style', property, value })
}

function displayColor(property: InlineStyleProperty) {
  const value = displayState.value?.styles?.[property]
  return value === 'mixed' ? undefined : value ?? undefined
}

function swatchLabel(name: string, value: string | null) {
  return value ? `${label(name)} (${value})` : label('default')
}

function closePaletteWithKeyboard(event: KeyboardEvent) {
  if (event.defaultPrevented) return
  if (!palette.value) {
    if (moreOpen.value) {
      event.stopPropagation()
      moreOpen.value = false
      more.value?.focus()
    }
    return
  }
  event.stopPropagation()
  const trigger = palette.value === 'color' ? '.top-format-color' : '.mark-' + palette.value
  palette.value = null
  root.value?.querySelector<HTMLButtonElement>(trigger)?.focus()
}

function rememberEditorSelection(event: FocusEvent) {
  if (!props.expanded || !props.state || !(event.target instanceof HTMLElement) ||
      !(event.relatedTarget instanceof Node) || !root.value?.contains(event.relatedTarget)) return
  const editor = event.target.closest<HTMLElement>('.editor-component[contenteditable="true"], .source-code .CodeMirror .cm-content')
  if (!editor) return
  // Blink still exposes the editor range on focusout. A toolbar search input owns the native selection after that.
  const selection = document.getSelection()
  const nativeRange = selection?.rangeCount ? selection.getRangeAt(0) : undefined
  const range = nativeRange && editor.contains(nativeRange.commonAncestorContainer) ? nativeRange.cloneRange() : undefined
  editorSelection = { editor, range, backward: selection?.direction === 'backward' }
  if (range && !range.collapsed) CSS.highlights.set(selectionHighlight, new Highlight(range))
}

function clearEditorSelection() {
  if (!editorSelection) return
  editorSelection = undefined
  CSS.highlights.delete(selectionHighlight)
}

function restoreFontSelection() {
  if (moreOpen.value && document.activeElement?.closest('.toolbar-font-family')) {
    more.value?.focus({ preventScroll: true })
    return
  }
  if (!document.activeElement?.closest('.toolbar-font-family')) return
  restoreEditorSelection()
}

function restoreEditorSelection() {
  const saved = editorSelection
  if (!saved) return
  clearEditorSelection()
  const { editor, range, backward } = saved
  if (!editor.isConnected || !editor.checkVisibility() || editor.closest('[inert]')) return
  if (range && !editor.contains(range.commonAncestorContainer)) return
  editor.focus({ preventScroll: true })
  if (range) {
    const { startContainer, startOffset, endContainer, endOffset } = range
    const selection = document.getSelection()
    if (backward) selection?.setBaseAndExtent(endContainer, endOffset, startContainer, startOffset)
    else selection?.setBaseAndExtent(startContainer, startOffset, endContainer, endOffset)
  }
}

function closeOutside(event: Event) {
  const target = event.target
  if (!(target instanceof Element)) return
  if (root.value?.contains(target)) {
    if (isInsertMenu(palette.value) && !target.closest('.insert-trigger, .insert-palette')) palette.value = null
    return
  }
  if (target.closest('.toolbar-font-family-menu')) return
  clearEditorSelection()
  moreOpen.value = false
  palette.value = null
}

watch(() => props.expanded && props.htmlEnabled && !!props.state?.styles, canSetStyle => {
  if (!canSetStyle) {
    clearEditorSelection()
    if (palette.value === 'color') palette.value = null
  }
})
watch(() => props.state?.table, enabled => {
  if (!enabled && palette.value === 'table') palette.value = null
})
watch(() => isInsertMenu(palette.value) && props.state?.[palette.value], enabled => {
  if (!enabled && isInsertMenu(palette.value)) palette.value = null
})
watch(() => props.expanded && props.state?.symbols, enabled => {
  if (!enabled && palette.value === 'symbols') palette.value = null
})
function escapeOutside(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.isComposing || !(event.target instanceof Element) ||
      root.value?.contains(event.target) || event.target.closest('.toolbar-font-family-menu')) return
  if (moreOpen.value || palette.value) closePaletteWithKeyboard(event)
}

onMounted(() => {
  document.addEventListener('keydown', escapeOutside)
  if (strip.value) {
    observer.observe(strip.value)
    measure()
  }
  root.value?.parentElement?.addEventListener('focusout', rememberEditorSelection)
  document.addEventListener('pointerdown', closeOutside, true)
  document.addEventListener('focusin', closeOutside)
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', escapeOutside)
  observer.disconnect()
  root.value?.parentElement?.removeEventListener('focusout', rememberEditorSelection)
  clearEditorSelection()
  document.removeEventListener('pointerdown', closeOutside, true)
  document.removeEventListener('focusin', closeOutside)
})
</script>

<style scoped>
:global(.editor-component :not(.mu-hide)::highlight(format-toolbar-selection)) {
  color: var(--editor-color);
  background-color: var(--selection-color, var(--selectionColor));
}
.top-format-toolbar {
  anchor-scope: --insert-trigger;
  position: relative;
  z-index: 5;
  flex: none;
  color: var(--editorColor);
  --toolbar-control-height: 27px;
  --toolbar-action-size: 26px;
  --toolbar-font-size: 13px;
  --toolbar-icon-size: 15px;
  --toolbar-chevron-size: 10px;
  --toolbar-padding-block: 4px;
  --toolbar-padding-inline: 8px;
  --toolbar-control-padding-inline: 5px;
  --toolbar-gap: 3px;
  --toolbar-controls-gap: 8px;
  /* Keep --more-width as a literal px length because measure() parses it with parseFloat(). */
  --more-width: 33px;
  --toolbar-presets-width: 24px;
  --toolbar-presets-icon-size: 12px;
  --toolbar-close-width: 14px;
  --toolbar-close-height: 12px;
  --toolbar-close-line-top: 3px;
  --toolbar-divider-height: 12px;
  --toolbar-actions-padding-start: 6px;
}
.top-format-toolbar[data-size='compact'] {
  --toolbar-control-height: 23px;
  --toolbar-action-size: 22px;
  --toolbar-font-size: 12px;
  --toolbar-icon-size: 13px;
  --toolbar-chevron-size: 9px;
  --toolbar-padding-block: 3px;
  --toolbar-padding-inline: 6px;
  --toolbar-control-padding-inline: 4px;
  --toolbar-gap: 2px;
  --toolbar-controls-gap: 6px;
  --more-width: 28px;
  --toolbar-presets-width: 20px;
  --toolbar-presets-icon-size: 10px;
  --toolbar-close-width: 12px;
  --toolbar-close-height: 10px;
  --toolbar-close-line-top: 2px;
  --toolbar-divider-height: 10px;
  --toolbar-actions-padding-start: 5px;
}
.top-format-toolbar[data-size='large'] {
  --toolbar-control-height: 33px;
  --toolbar-action-size: 32px;
  --toolbar-font-size: 15px;
  --toolbar-icon-size: 18px;
  --toolbar-chevron-size: 12px;
  --toolbar-padding-block: 5px;
  --toolbar-padding-inline: 10px;
  --toolbar-control-padding-inline: 7px;
  --toolbar-gap: 4px;
  --toolbar-controls-gap: 10px;
  --more-width: 40px;
  --toolbar-presets-width: 28px;
  --toolbar-presets-icon-size: 14px;
  --toolbar-close-width: 17px;
  --toolbar-close-height: 14px;
  --toolbar-close-line-top: 4px;
  --toolbar-divider-height: 16px;
  --toolbar-actions-padding-start: 8px;
}
.top-format-toolbar[data-size='extraLarge'] {
  --toolbar-control-height: 39px;
  --toolbar-action-size: 38px;
  --toolbar-font-size: 17px;
  --toolbar-icon-size: 21px;
  --toolbar-chevron-size: 14px;
  --toolbar-padding-block: 6px;
  --toolbar-padding-inline: 12px;
  --toolbar-control-padding-inline: 9px;
  --toolbar-gap: 5px;
  --toolbar-controls-gap: 12px;
  --more-width: 48px;
  --toolbar-presets-width: 34px;
  --toolbar-presets-icon-size: 16px;
  --toolbar-close-width: 20px;
  --toolbar-close-height: 16px;
  --toolbar-close-line-top: 4px;
  --toolbar-divider-height: 20px;
  --toolbar-actions-padding-start: 10px;
}
.top-format-toolbar::before {
  position: absolute;
  inset-block-start: 100%;
  inset-inline: 0;
  height: 15px;
  background: linear-gradient(color-mix(in srgb, var(--themeColor) 7%, transparent), transparent);
  pointer-events: none;
  content: '';
}
.top-format-fold {
  position: absolute;
  top: 100%;
  left: 50%;
  display: grid;
  place-items: center;
  width: 30px;
  height: 18px;
  padding: 0;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: color-mix(in srgb, var(--editorColor) 63%, var(--editorBgColor));
  transform: translateX(-50%);
  cursor: pointer;
}
.top-format-fold svg {
  width: 13px;
  height: 13px;
  stroke: currentColor;
  stroke-width: 24;
  transform: scale(1.12, 0.66);
}
.top-format-fold:is(:hover, :focus-visible) {
  color: var(--themeColor);
}
.top-format-toolbar.is-docked {
  z-index: 8;
}
.top-format-toolbar.is-docked.is-expanded {
  border-bottom: 1px solid var(--editorColor10);
}
.top-format-toolbar.is-docked::before {
  display: none;
}
.top-format-controls {
  --action-size: var(--toolbar-action-size);
  --action-group-width: calc(3 * var(--action-size) + 12px);
  display: grid;
  grid-template-columns: minmax(0, 1fr) max-content;
  align-items: center;
  gap: var(--toolbar-controls-gap);
  padding: var(--toolbar-padding-block) var(--toolbar-padding-inline);
  background: var(--editorBgColor);
  font-size: var(--toolbar-font-size);
}
.top-format-commands {
  display: flex;
  height: var(--toolbar-control-height);
  justify-content: center;
  align-items: center;
  gap: var(--toolbar-gap);
  min-width: 0;
}
.command-row, .overflow-panel {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--toolbar-gap);
}
.mark-u { text-decoration: underline; }
.top-format-controls .toolbar-more {
  width: var(--more-width);
  min-width: var(--more-width);
  flex: none;
}
.overflow-panel {
  position: absolute;
  top: calc(100% + 4px);
  right: 8px;
  flex-wrap: wrap;
  width: max-content;
  max-width: calc(100% - 16px);
  max-height: 45vh;
  overflow: auto;
  box-sizing: border-box;
  padding: 8px;
  background: var(--floatBgColor);
  border: 1px solid var(--floatBorderColor);
  border-radius: 8px;
  box-shadow: 0 3px 12px var(--editorColor20);
}
.overflow-panel :deep(.command-item),
.overflow-panel :deep(.command-trigger) {
  max-width: 100%;
  flex-wrap: wrap;
}
.table-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 3px;
}
.table-palette button {
  color: inherit;
  background: transparent;
  border: 1px solid var(--floatBorderColor);
  border-radius: 3px;
  height: 24px;
}
.table-palette button.highlighted {
  border-color: var(--themeColor);
  background: var(--floatHoverColor);
}
.top-format-controls button,
.top-format-controls select {
  height: var(--toolbar-control-height);
  padding: 0 var(--toolbar-control-padding-inline);
  border: 1px solid transparent;
  border-radius: 4px;
  background-color: transparent;
  color: inherit;
  font: inherit;
}
.top-format-swatch {
  height: 27px;
  padding: 0 5px;
  border: 1px solid transparent;
  border-radius: 4px;
  background-color: transparent;
  color: inherit;
  font: inherit;
}
.top-format-controls button {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 2px;
  min-width: var(--toolbar-control-height);
}
.top-format-actions {
  position: relative;
  grid-column: 2;
  justify-self: end;
  display: flex;
  align-items: center;
  gap: var(--toolbar-gap);
  padding-inline-start: var(--toolbar-actions-padding-start);
}
.top-format-actions::before {
  position: absolute;
  inset-inline-start: 0;
  top: 50%;
  width: 1px;
  height: var(--toolbar-divider-height);
  background: var(--floatBorderColor);
  transform: translateY(-50%);
  content: '';
}
.top-format-actions button {
  width: var(--action-size);
  min-width: var(--action-size);
  height: var(--action-size);
  padding: 0;
  color: color-mix(in srgb, var(--editorColor) 68%, var(--editorBgColor));
  cursor: pointer;
}
.top-format-actions button:is(:hover, :focus-visible) {
  color: var(--editorColor);
}
.top-format-actions svg {
  transform: scaleY(0.8);
}
.top-format-close-icon {
  position: relative;
  box-sizing: border-box;
  width: var(--toolbar-close-width);
  height: var(--toolbar-close-height);
  border: 1px solid currentColor;
  border-radius: 2px;
}
.top-format-close-icon::before {
  position: absolute;
  inset: var(--toolbar-close-line-top) 0 auto;
  border-top: 1px dashed currentColor;
  content: '';
}
.top-format-type {
  width: 7em;
}
.top-format-type:open {
  background: var(--floatHoverColor);
}
.top-format-controls :is(button, select):not(:disabled):hover,
.top-format-controls button[aria-pressed="true"],
.top-format-controls :is(.top-format-color, .mark-symbols, .insert-trigger)[aria-expanded="true"],
.top-format-swatch:hover {
  background-color: var(--floatHoverColor);
}
.top-format-controls button[aria-pressed="true"],
.top-format-swatch[aria-pressed="true"] {
  border-color: var(--themeColor);
}
.top-format-controls button:disabled,
.top-format-type:disabled {
  opacity: 0.48;
}
.top-format-controls svg {
  width: var(--toolbar-icon-size);
  height: var(--toolbar-icon-size);
}
.top-format-controls .top-format-color svg,
.top-format-controls .insert-trigger svg:last-child {
  width: var(--toolbar-chevron-size);
}
.insert-trigger {
  white-space: nowrap;
}
.insert-trigger[aria-expanded="true"] {
  anchor-name: --insert-trigger;
}
.top-format-controls .mark-table,
.top-format-controls .mark-footnote {
  gap: calc(var(--toolbar-gap) + 1px);
  white-space: nowrap;
}
.mark-footnote span {
  color: var(--themeColor);
  font-weight: 600;
}
.top-format-controls .mark-strong {
  font-weight: 700;
}
.top-format-controls .mark-em {
  font-style: italic;
}
.mark-del {
  text-decoration: line-through;
}
.mark-sup span,
.mark-sub span {
  line-height: 1;
}
.mark-sup sup,
.mark-sub sub {
  position: relative;
  font-size: 0.72em;
  line-height: 0;
  vertical-align: baseline;
}
.mark-sup sup {
  top: -0.45em;
}
.mark-sub sub {
  bottom: -0.25em;
}
.top-format-color span {
  padding: 0 2px;
  border-bottom: 2px solid currentColor;
  line-height: 1.2;
}
.top-format-palette {
  position: absolute;
  top: calc(100% + 7px);
  left: 50%;
  display: grid;
  gap: 8px;
  box-sizing: border-box;
  width: min(252px, calc(100% - 16px));
  padding: 8px;
  border: 1px solid var(--floatBorderColor);
  border-radius: 8px;
  background: var(--floatBgColor);
  box-shadow: 0 3px 12px var(--editorColor20);
  transform: translateX(-50%);
}
.top-format-palette-label {
  margin: 0 0 3px 3px;
  color: var(--editorColor80);
  font-size: 12px;
}
.top-format-swatches {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 2px;
}
.top-format-swatch {
  display: grid;
  place-items: center;
  min-width: 0;
  padding: 0;
}
.top-format-swatch span {
  position: relative;
  width: 15px;
  height: 15px;
  border: 1px solid var(--editorColor20);
  border-radius: 3px;
}
.default-swatch::before {
  position: absolute;
  inset-inline-start: 1px;
  top: 6px;
  width: 12px;
  height: 1px;
  background-color: currentColor;
  transform: rotate(-45deg);
  content: '';
}
@container (max-width: 460px) {
  .top-format-controls {
    grid-template-columns: minmax(0, 1fr) auto;
    row-gap: 4px;
  }
  .top-format-commands {
    grid-area: 1 / 1;
  }
  .top-format-actions {
    grid-area: 1 / 2;
  }
}
@media (pointer: coarse) {
  .top-format-fold {
    align-items: start;
    width: 44px;
    height: 44px;
    padding-block-start: 2.5px;
  }
  .top-format-controls {
    --action-size: max(var(--toolbar-action-size), 44px);
  }
}
</style>
