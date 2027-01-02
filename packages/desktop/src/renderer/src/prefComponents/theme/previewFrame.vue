<template>
  <iframe
    ref="frame"
    src="./theme-preview.html"
    sandbox="allow-scripts allow-same-origin"
    :title="title"
    :class="{ pending: !presented }"
  />
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, toRaw, watch } from 'vue'
import type { LocalTheme } from '@shared/localTheme'
import { glassTheme } from 'common/theme'
import { useGlassColors } from '@/util/glass'
import { experienceId } from '@shared/themeExperience'
import { interactionSettings, useExperience } from '@/themeExperience/controller'
import { isCue } from '@/themeExperience/registry'
import { soundCue } from '@/themeAudio/mixer'
import { usePreviewMotion } from '@/themeMotion/preferences'

const props = withDefaults(defineProps<{
  title: string
  theme: LocalTheme | string
  markdown: string
  filename: string
  sidebar: string
  source: boolean
  demo?: boolean
  picker?: boolean
  gallery?: boolean
  active?: boolean
}>(), { demo: true, active: true })
const emit = defineEmits<{ dismiss: [] }>()
const presented = defineModel<boolean>('presented', { default: false })
const frame = ref<HTMLIFrameElement>()
const motion = usePreviewMotion(frame, () => props.active)
const settings = useExperience(() => props.theme)
const interaction = computed<ReturnType<typeof interactionSettings>>(previous =>
  interactionSettings(settings.value, previous))
const readColors = useGlassColors()
const glassColors = computed(() => {
  const glass = glassTheme(props.theme, readColors())
  return glass ? { [glass.colorKey]: glass.background } : undefined
})
const preview = computed(() => ({
  glassColors: glassColors.value,
  interaction: interaction.value,
  type: 'theme-preview',
  theme: toRaw(props.theme),
  motion: motion?.value,
  markdown: props.markdown,
  sidebar: props.sidebar,
  filename: props.filename,
  picker: props.picker,
  gallery: props.gallery,
  demo: props.demo,
  source: props.source
}))
let ready = false
let sent: typeof preview.value | undefined
let revision = 0
let rendered = 0

function syncPreview(): void {
  if (!props.active) {
    presented.value = false
    return
  }
  if (!ready) return
  // Both windows share a renderer. Leave the latest picker choice in Vue until the iframe can paint it.
  if (props.picker && sent && rendered !== revision) return
  if (sent === preview.value) {
    presented.value = rendered === revision
    return
  }
  // Keep a visible document in place during live updates. A hidden one must catch up before it can cover the editor.
  sent = preview.value
  revision++
  frame.value?.contentWindow?.postMessage({ ...sent, revision, active: document.hasFocus() }, '*')
}

function onMessage(event: MessageEvent): void {
  if (event.source !== frame.value?.contentWindow) return
  const data = event.data
  if (data?.type === 'theme-preview-cue' && props.active && presented.value && isCue(data.cue)) {
    soundCue(experienceId(props.theme), data.cue)
  } else if (data?.type === 'theme-preview-ready') {
    ready = true
    sent = undefined
    syncPreview()
  } else if (data?.type === 'theme-preview-rendered' && data.revision === revision) {
    rendered = revision
    syncPreview()
  } else if (data?.type === 'theme-preview-dismiss' && props.active) {
    emit('dismiss')
  }
}

watch([preview, () => props.active], syncPreview)
onMounted(() => window.addEventListener('message', onMessage))
onBeforeUnmount(() => window.removeEventListener('message', onMessage))
</script>

<style scoped>
iframe { display: block; width: 100%; height: clamp(260px, 55vh, 490px); border: 0; }
iframe.pending { visibility: hidden; }
</style>
