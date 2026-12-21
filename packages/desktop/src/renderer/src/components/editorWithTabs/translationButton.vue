<template>
  <Teleport to="body">
    <button
      v-if="position"
      ref="button"
      class="translation-button"
      :style="position"
      :title="t('translation.title')"
      @pointerdown.prevent
      @click="translate"
    >
      {{ t('translation.title') }}
    </button>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ root: HTMLElement | null }>()
const emit = defineEmits<{ translate: [] }>()
const { t } = useI18n()
const button = ref<HTMLElement>()
const position = ref<{ left: string; top: string }>()
let frame = 0

function hide(event?: Event) {
  if (event?.target === button.value) return
  cancelAnimationFrame(frame)
  position.value = undefined
}

function show(event: PointerEvent) {
  if (event.button !== 0 || !(event.target instanceof Node) || !props.root?.contains(event.target)) return
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    const selection = document.getSelection()
    if (!selection?.rangeCount || selection.isCollapsed || !selection.anchorNode || !selection.focusNode ||
      !props.root?.contains(selection.anchorNode) || !props.root.contains(selection.focusNode)) return
    if (!selection.toString().trim()) return
    const rect = selection.getRangeAt(0).getBoundingClientRect()
    if (!rect.width && !rect.height) return
    const left = Math.max(8, Math.min(innerWidth - 180, rect.right + 10))
    const top = rect.bottom + 44 < innerHeight ? rect.bottom + 10 : Math.max(8, rect.top - 72)
    position.value = { left: left + 'px', top: top + 'px' }
  })
}

function translate() {
  hide()
  emit('translate')
}

const events = ['pointerdown', 'keydown', 'contextmenu', 'scroll', 'resize', 'blur']
for (const name of events) window.addEventListener(name, hide, true)
window.addEventListener('pointerup', show, true)
onBeforeUnmount(() => {
  hide()
  for (const name of events) window.removeEventListener(name, hide, true)
  window.removeEventListener('pointerup', show, true)
})
</script>

<style scoped>
.translation-button {
  position: fixed;
  z-index: 4900;
  color: var(--editorColor);
  background: var(--editorBgColor);
  border: 1px solid var(--editorColor20);
  box-shadow: 0 3px 12px #0002;
  border-radius: 8px;
  padding: 5px 10px;
  max-width: 172px;
  font-size: 12px;
  cursor: pointer;
}
.translation-button:hover { border-color: var(--themeColor); }
</style>
