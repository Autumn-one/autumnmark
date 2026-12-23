<template>
  <button
    v-if="sceneFor(scene)"
    type="button"
    class="audition"
    :aria-pressed="listening"
    @click="toggle"
  >
    <VideoPause v-if="listening" />
    <Headset v-else />
    {{ t(listening ? 'experience.stop' : 'experience.listen') }}
  </button>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Headset, VideoPause } from '@element-plus/icons-vue'
import { experienceId } from '@shared/themeExperience'
import type { LocalTheme } from '@shared/localTheme'
import { useExperience } from './controller'
import { sceneFor } from './registry'
import { audioError, mix, narrate, playing, silence } from '../themeAudio/mixer'

const props = defineProps<{ theme: string | LocalTheme }>()
const { t, locale } = useI18n()
const settings = useExperience(() => props.theme)
const scene = computed(() => experienceId(props.theme))
const listening = ref(false)
let timer = 0

function stop() {
  window.clearTimeout(timer)
  if (listening.value) silence()
  listening.value = false
}

async function toggle() {
  if (listening.value) {
    stop()
    return
  }
  listening.value = true
  timer = window.setTimeout(stop, 20000)
  try {
    await mix({ scene: scene.value, options: { ...settings.value, sound: true }, focus: false,
      preview: true, locale: locale.value })
    if (listening.value && playing.value === settings.value.id) narrate()
  } catch {
    stop()
    audioError.value = true
  }
}

watch([scene, () => settings.value.id], stop)
function checkFocus() {
  if (!document.hasFocus()) stop()
}
window.addEventListener('blur', checkFocus)
onBeforeUnmount(() => {
  window.removeEventListener('blur', checkFocus)
  stop()
})
</script>

<style scoped>
.audition {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px solid var(--themeColor20);
  border-radius: 6px;
  color: var(--themeColor);
  background: var(--themeColor10);
  font: inherit;
  font-size: 12px;
  padding: 5px 9px;
  cursor: pointer;
}
.audition svg { width: 15px; height: 15px; }
</style>
