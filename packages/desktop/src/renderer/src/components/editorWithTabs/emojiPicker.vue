<template>
  <Teleport to="body">
    <div
      ref="panel"
      class="emoji-picker"
      role="dialog"
      :aria-label="label"
      :style="position"
      @keydown.stop="keydown"
    >
      <input
        ref="search"
        v-model="query"
        :placeholder="t('search.searchPlaceholder') + ' · ' + label"
        :aria-label="label"
        :aria-activedescendant="matches.length ? id + active : undefined"
        :aria-controls="id"
        role="combobox"
        aria-expanded="true"
        autocomplete="off"
        spellcheck="false"
      >
      <div
        :id="id"
        ref="grid"
        class="emoji-results"
        role="listbox"
        :aria-label="label"
        @scroll="loadMore"
        @mousedown.prevent
      >
        <button
          v-for="(item, index) in matches.slice(0, limit)"
          :id="id + index"
          :key="item.emoji"
          v-tooltip
          type="button"
          role="option"
          tabindex="-1"
          :aria-selected="index === active"
          :aria-label="item.title"
          @click="finish(item.emoji)"
        >
          {{ item.emoji }}
        </button>
      </div>
      <div role="status">
        {{ matches[active]?.title ?? t('commandPalette.noResults') }}
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { t } from '@/i18n'
import { searchEmoji } from './emojiSearch'
import type { EmojiRequest } from './emojiTrigger'

const props = defineProps<{ request: EmojiRequest }>()
const emit = defineEmits<{ close: [] }>()
const panel = ref<HTMLElement>()
const search = ref<HTMLInputElement>()
const grid = ref<HTMLElement>()
const query = ref('')
const active = ref(0)
const limit = ref(80)
function loadMore() {
  const list = grid.value
  if (list && list.scrollTop + list.clientHeight >= list.scrollHeight - 68 && limit.value < matches.value.length) {
    limit.value += 80
  }
}
const id = useId()
const label = t('preferences.editor.layout.formatToolbar.emoji')
const matches = computed(() => searchEmoji(query.value))
const position = computed(() => {
  const { left, top, bottom } = props.request.rect
  return {
    left: Math.max(6, Math.min(left, window.innerWidth - 318)) + 'px',
    ...(window.innerHeight - bottom < 300 && top > window.innerHeight - bottom
      ? { bottom: window.innerHeight - top + 5 + 'px' } : { top: bottom + 5 + 'px' }),
    maxHeight: Math.max(top, window.innerHeight - bottom) - 12 + 'px'
  }
})

watch(query, () => {
  active.value = 0
  limit.value = 80
  if (grid.value) grid.value.scrollTop = 0
})

function finish(value?: string) {
  emit('close')
  props.request.finish(value)
}

function keydown(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229) return
  if (event.key === 'Escape') {
    finish()
  } else if (event.key === 'Enter') {
    const match = matches.value[active.value]
    if (match) finish(match.emoji)
  } else {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }
    const step = steps[event.key]
    if (!step || !matches.value.length) return
    active.value = Math.max(0, Math.min(matches.value.length - 1, active.value + step))
    grid.value?.children[active.value]?.scrollIntoView({ block: 'nearest' })
  }
  event.preventDefault()
}

function outside(event: Event) {
  if (event.target instanceof Node && !panel.value?.contains(event.target)) emit('close')
}
onMounted(() => {
  search.value?.focus({ preventScroll: true })
  document.addEventListener('pointerdown', outside, true)
  document.addEventListener('focusin', outside)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside, true)
  document.removeEventListener('focusin', outside)
})
</script>

<style scoped>
.emoji-picker {
  position: fixed;
  z-index: 3000;
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-sizing: border-box;
  width: min(312px, calc(100vw - 12px));
  padding: 10px;
  border: 1px solid var(--floatBorderColor);
  border-radius: 10px;
  background: var(--floatBgColor);
  color: var(--editorColor);
  box-shadow: 0 4px 18px var(--editorColor20);
  font-size: 13px;
}
.emoji-picker input {
  padding: 6px 9px;
  border: 1px solid var(--floatBorderColor);
  border-radius: 6px;
  background: var(--editorBgColor);
  color: inherit;
}
.emoji-results {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  max-height: 204px;
  overflow-y: auto;
}
.emoji-results button {
  height: 34px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  font-size: 21px;
  cursor: pointer;
}
.emoji-results button:is(:hover, [aria-selected=true]) {
  background: var(--floatHoverColor);
}
.emoji-picker [role=status] {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--editorColor80);
}
</style>
