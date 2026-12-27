<template>
  <span
    ref="element"
    class="preview-image"
    aria-hidden="true"
  >
    <slot v-if="!hasImage" />
    <img
      v-if="previewImage"
      :key="previewImage"
      :src="previewImage"
      :class="{ 'is-loaded': hasImage }"
      loading="lazy"
      referrerpolicy="no-referrer"
      alt=""
      @load="loadedImage = previewImage"
      @error="loadedImage = undefined"
    >
  </span>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { PluginEntry } from '@shared/themePlugin'

const props = defineProps<{ image?: string; plugin?: PluginEntry }>()
const loadedImage = ref<string>()
const element = ref<HTMLElement>()
const previewImage = ref<string>()
const hasImage = computed(() => !!previewImage.value && loadedImage.value === previewImage.value)
watch([element, () => props.plugin?.id, () => props.plugin?.revision, () => props.image], ([node, id, revision, source], _, cleanup) => {
  previewImage.value = source
  if (!node || !id || !revision) return
  let live = true
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return
    observer.disconnect()
    void window.electron.ipcRenderer.invoke('mt::theme::plugin-preview', id, revision)
      .then(uri => { if (live) previewImage.value = uri })
      .catch(() => {})
  })
  observer.observe(node)
  cleanup(() => {
    live = false
    observer.disconnect()
  })
}, { immediate: true })
</script>

<style scoped>
.preview-image {
  display: block;
  position: relative;
  overflow: hidden;
}
img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: var(--theme-preview-fit, contain);
  visibility: hidden;
  pointer-events: none;
}
img.is-loaded { visibility: visible; }
</style>
