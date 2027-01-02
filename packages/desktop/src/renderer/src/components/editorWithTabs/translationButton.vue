<template>
  <Teleport to="body">
    <button
      v-if="position"
      ref="button"
      v-tooltip="t('translation.title')"
      class="translation-button mt-floating-surface"
      :style="position"
      @pointerdown.prevent
      @click="translate"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
      ><path d="M2 5h13M8 2v3m4 0C11 11 7 15 2 17m2-9c1 3 4 6 7 7m1 7 5-13 5 13m-8-4h6" /></svg>
      <span>{{ t('translation.title') }}</span>
    </button>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ root: HTMLElement | null }>()
const emit = defineEmits<{ translate: [] }>()
const { t } = useI18n()
const button = ref<HTMLElement>()
const position = ref<{ left: string; top: string }>()
let frame = 0

// Muya may flip the formatting toolbar below the selection after pointerup.
watch(button, (trigger, _previous, onCleanup) => {
  if (!trigger) return
  const toolbars = document.querySelectorAll('.mu-format-picker-container')
  if (!toolbars.length) return
  const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = trigger
  const place = () => {
    for (const toolbar of toolbars) {
      const box = toolbar.getBoundingClientRect()
      if (box.right <= left || box.left >= left + width || box.bottom <= top || box.top >= top + height) continue
      const after = box.right + 8
      const before = box.left - width - 8
      if (after + width <= innerWidth - 8 || before >= 8) {
        position.value = { left: (after + width <= innerWidth - 8 ? after : before) + 'px', top: box.top + 'px' }
      } else {
        const below = box.bottom + 8
        const above = Math.max(8, box.top - height - 8)
        position.value = { left: left + 'px', top: (below + height <= innerHeight - 8 ? below : above) + 'px' }
      }
      return
    }
  }
  const observer = new MutationObserver(place)
  for (const toolbar of toolbars) observer.observe(toolbar, { attributeFilter: ['style'] })
  onCleanup(() => observer.disconnect())
  place()
}, { flush: 'post' })

function hide(event?: Event) {
  if (event?.target instanceof Node && button.value?.contains(event.target)) return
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
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px 5px 9px;
  max-width: 172px;
  color: var(--editorColor);
  background: color-mix(in srgb, var(--editorBgColor) 88%, transparent);
  backdrop-filter: blur(12px);
  border: 1px solid color-mix(in srgb, var(--editorColor) 16%, transparent);
  box-shadow: 0 4px 14px -2px #00000024, 0 1px 3px #00000014;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.2;
  cursor: pointer;
}

svg {
  width: 14px;
  height: 14px;
  flex: none;
  color: var(--themeColor);
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.translation-button:hover {
  border-color: var(--themeColor);
  box-shadow: 0 4px 14px color-mix(in srgb, var(--themeColor) 22%, transparent);
}

@media (prefers-reduced-motion: no-preference) {
  .translation-button {
    animation: appear 140ms ease-out;
    transition: transform 120ms, box-shadow 120ms, border-color 120ms;
  }
  .translation-button:hover:not(:active) { transform: translateY(-1px); }
}

@keyframes appear {
  from { opacity: 0; transform: translateY(3px); }
}
</style>
