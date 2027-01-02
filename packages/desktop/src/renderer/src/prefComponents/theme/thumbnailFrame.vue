<template>
  <span
    ref="host"
    class="thumbnail-frame"
    :style="{ backgroundColor: background }"
  />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import {
  claimParkedFrame,
  createHydratedFrame,
  hasParkedFrame,
  parkFrame,
  scheduleThumbnailHydration,
  writeFrameDocument
} from './thumbnailFrames'

const props = defineProps<{
  cacheKey: string
  renderHtml: () => string
  background: string
  cacheable: boolean
  eager: boolean
}>()

const host = ref<HTMLElement>()
let frame: HTMLIFrameElement | undefined
let renderedHtml = ''
let cancelHydration: (() => void) | undefined
let stopWatching: (() => void) | undefined

function attachWatch(): void {
  if (stopWatching) return
  // Start tracking reactive HTML inputs (e.g. glass tint, locale, local edits) only once hydrated.
  stopWatching = watchEffect(() => {
    const nextHtml = props.renderHtml()
    if (!frame || nextHtml === renderedHtml) return
    renderedHtml = nextHtml
    writeFrameDocument(frame, nextHtml)
  })
}

function hydrate(): void {
  const container = host.value
  if (!container || frame) return
  const html = props.renderHtml()
  renderedHtml = html
  const claimed = claimParkedFrame(props.cacheKey, html, container)
  if (claimed) {
    frame = claimed
  } else {
    frame = createHydratedFrame(container, html)
  }
  attachWatch()
}

onMounted(() => {
  const container = host.value
  if (!container) return
  if (props.eager && props.cacheable && hasParkedFrame(props.cacheKey)) {
    const html = props.renderHtml()
    const claimed = claimParkedFrame(props.cacheKey, html, container)
    if (claimed) {
      renderedHtml = html
      frame = claimed
      attachWatch()
      return
    }
  }
  cancelHydration = scheduleThumbnailHydration(container, hydrate)
})

onBeforeUnmount(() => {
  cancelHydration?.()
  cancelHydration = undefined
  stopWatching?.()
  stopWatching = undefined
  if (!frame) return
  const current = frame
  frame = undefined
  if (props.cacheable) {
    parkFrame(props.cacheKey, current, renderedHtml)
  } else {
    current.remove()
  }
})
</script>

<style scoped>
.thumbnail-frame {
  position: absolute;
  inset: 0;
  display: block;
}
.thumbnail-frame :deep(iframe) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
  pointer-events: none;
}
</style>
