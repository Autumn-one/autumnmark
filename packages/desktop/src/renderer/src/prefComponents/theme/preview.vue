<template>
  <preview-image
    class="theme-preview"
    :image="image"
    :plugin="plugin"
  >
    <thumbnail-frame
      :cache-key="cacheKey ?? local?.id ?? name"
      :render-html="renderThumbnail"
      :background="backdrop"
      :cacheable="!image && !plugin"
      :eager="eager ?? false"
    />
  </preview-image>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PluginEntry } from '@shared/themePlugin'
import type { LocalTheme } from '@shared/localTheme'
import { useGlassColors } from '@/util/glass'
import { themeThumbnailBackdrop, themeThumbnailDocument, themeThumbnailSample } from './previews'
import PreviewImage from './previewImage.vue'
import ThumbnailFrame from './thumbnailFrame.vue'

const props = defineProps<{ cacheKey?: string; name: string; local?: LocalTheme; image?: string; plugin?: PluginEntry; eager?: boolean }>()
const { t, locale } = useI18n()
const readColors = useGlassColors()
const backdrop = computed(() => themeThumbnailBackdrop(props.name, props.local, readColors()))
const thumbnail = computed(() => themeThumbnailDocument(
  props.name,
  props.local,
  themeThumbnailSample(t, locale.value),
  readColors()
))
const renderThumbnail = (): string => thumbnail.value
</script>

<style scoped>
.theme-preview {
  height: 144px;
  min-width: 0;
  border: 1px solid var(--editorColor10);
  border-radius: 5px;
}
</style>
