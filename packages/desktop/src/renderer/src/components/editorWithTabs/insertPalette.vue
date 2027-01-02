<template>
  <div
    ref="menu"
    class="insert-palette"
    :class="kind === 'diagrams' ? 'diagram-palette' : 'extension-palette'"
    role="menu"
    popover="manual"
    @keydown="moveFocus"
  >
    <button
      v-for="item in items"
      :key="item.type"
      type="button"
      role="menuitem"
      tabindex="-1"
      :disabled="item.type === 'inline-spoiler' && !spoiler"
      @mousedown.prevent
      @click="choose(item.type)"
    >
      <span
        v-if="kind === 'extensions'"
        class="extension-icon"
        :style="{ maskImage: 'url(&quot;' + item.icon + '&quot;)' }"
        aria-hidden="true"
      />
      <svg
        v-else
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path :d="item.icon" />
      </svg>
      {{ item.name }}
      <small v-if="item.type === 'excalidraw'">Excalidraw</small>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { MENU_CONFIG } from '@muyajs/core/ui/paragraphQuickInsertMenu/config'
import { isRichBlockName } from '@muyajs/core/utils/richBlocks'
import { getCurrentLanguage, t } from '@/i18n'
import { getMuyaLocale } from '@/util/muyaLocale'
import type { ToolbarDiagram, ToolbarExtension, ToolbarRequest } from './formatToolbarCommands'

const props = defineProps<{ kind: 'diagrams' | 'extensions'; spoiler: boolean }>()
const emit = defineEmits<{ choose: [action: ToolbarRequest] }>()
const menu = ref<HTMLElement>()
onMounted(() => menu.value?.showPopover())

const diagrams = computed(() => [
  {
    type: 'flowchart', name: t('preferences.editor.layout.formatToolbar.flowchart'),
    icon: 'M8 3h8v5H8zM12 8v4M5 16v-4h14v4M2 16h6v5H2zM16 16h6v5h-6z'
  },
  {
    type: 'excalidraw', name: t('preferences.editor.layout.formatToolbar.freehand'),
    icon: 'M4 15 16 3l4 4L8 19l-5 1zM13 6l4 4M12 20q2-3 5-1t5-1'
  },
  {
    type: 'sequence', name: t('preferences.editor.layout.formatToolbar.sequence'),
    icon: 'M3 3v18M21 3v18M3 8h14l-3-3m3 3-3 3M21 16H7l3-3m-3 3 3 3'
  },
  {
    type: 'mermaid', name: 'Mermaid',
    icon: 'M12 2l6 5-6 5-6-5zM6 7H3v9h4M18 7h3v9h-4M7 14h10v6H7z'
  },
  {
    type: 'plantuml', name: 'PlantUML',
    icon: 'M4 3h16v18H4zM4 9h16M4 15h16M8 6h8M7 12h4M7 18h6'
  },
  {
    type: 'vega-lite', name: 'Vega-Lite',
    icon: 'M3 20h18M4 20V10h4v10M10 20V4h4v16M16 20v-7h4v7'
  }
] as const)

function isExtension(label: string): label is ToolbarExtension {
  return label === 'inline-spoiler' || isRichBlockName(label)
}

const items = computed(() => {
  if (props.kind === 'diagrams') return diagrams.value
  const { resource } = getMuyaLocale(getCurrentLanguage())
  return MENU_CONFIG.flatMap(group => group.children.flatMap(({ label, title, icon }) =>
    isExtension(label) ? [{ type: label, name: resource[title] || title, icon }] : []
  ))
})

function choose(type: ToolbarDiagram | ToolbarExtension) {
  if (isExtension(type)) emit('choose', { kind: 'extension', type })
  else if (type === 'excalidraw') emit('choose', { kind: 'drawing' })
  else emit('choose', { kind: 'diagram', type })
}

function moveFocus(event: KeyboardEvent) {
  if (!(event.currentTarget instanceof HTMLElement) || !(event.target instanceof HTMLButtonElement)) return
  const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled'))
  const index = buttons.indexOf(event.target)
  const next: Record<string, number> = {
    ArrowDown: (index + 1) % buttons.length,
    ArrowUp: (index + buttons.length - 1) % buttons.length,
    Home: 0,
    End: buttons.length - 1
  }
  if (next[event.key] === undefined) return
  event.preventDefault()
  buttons[next[event.key]].focus()
}
</script>

<style scoped>
.top-format-palette.insert-palette {
  --menu-width: min(232px, 100% - 16px);
  position: fixed;
  position-anchor: --insert-trigger;
  inset: auto;
  top: calc(anchor(bottom, 100%) + 7px);
  left: clamp(8px, anchor(left, 50%), 100% - var(--menu-width) - 8px);
  transform: none;
  margin: 0;
  width: var(--menu-width);
  max-height: 45vh;
  overflow: auto;
  overscroll-behavior: contain;
  gap: 2px;
  padding: 5px;
  color: var(--editorColor);
  font-size: 13px;
}
button {
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 32px;
  padding: 5px 9px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
button:disabled {
  opacity: 0.48;
  cursor: default;
}
button:enabled:is(:hover, :focus-visible) {
  background: var(--floatHoverColor);
}
svg, .extension-icon {
  flex: 0 0 16px;
  height: 16px;
}
.extension-icon {
  background: currentColor;
  mask: center / contain no-repeat;
}
small {
  margin-inline-start: auto;
  color: var(--editorColor60);
}
</style>
