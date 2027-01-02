<template>
  <div class="animation-preview">
    <div
      ref="canvas"
      class="preview-art"
      aria-hidden="true"
    >
      <div class="mu-container">
        <h1 class="mu-atx-heading">
          <span class="mu-content" />
        </h1>
      </div>
    </div>
    <div class="preview-label">
      <button
        type="button"
        class="theme-slot"
        @click="emit('choose')"
      >
        <span>{{ t('preferences.theme.currentTheme') }} <ArrowRight aria-hidden="true" /></span>
        <span>
          <strong>{{ name }}</strong>
          <featured-badge v-if="featured" />
        </span>
      </button>
      <span
        v-if="interactive"
        class="preview-hint"
      ><Pointer aria-hidden="true" />{{ t('experience.previewHint') }}</span>
    </div>
    <button
      v-if="motion?.themeMotion !== 'off' && !reduced"
      v-tooltip
      class="preview-toggle"
      type="button"
      :aria-label="t(paused ? 'experience.playPreview' : 'experience.pausePreview')"
      @click="paused = !paused"
    >
      <VideoPlay v-if="paused" />
      <VideoPause v-else />
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, watchPostEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowRight, Pointer, VideoPause, VideoPlay } from '@element-plus/icons-vue'
import { isFeaturedTheme, themeBaseId } from 'common/theme'
import type { LocalTheme } from '@shared/localTheme'
import { interactionSettings, useSession } from '@/themeExperience/controller'
import { soundCue } from '@/themeAudio/mixer'
import { attachInteraction } from '@/themeInteraction'
import { attachThemeMotion } from '@/themeMotion'
import { useMotionPreferences } from '@/themeMotion/preferences'
import FeaturedBadge from './featuredBadge.vue'

const props = defineProps<{ theme: LocalTheme | string; name: string }>()
const emit = defineEmits<{ choose: [] }>()
const { t } = useI18n()
const { scene, options } = useSession()
const motion = useMotionPreferences()
const base = computed(() => typeof props.theme === 'string' ? themeBaseId(props.theme) : props.theme.base)
const featured = computed(() => typeof props.theme === 'string' && isFeaturedTheme(props.theme))
const canvas = ref<HTMLElement>()
const paused = ref(false)
const visible = ref(false)
const focused = ref(document.hasFocus())
const media = window.matchMedia('(prefers-reduced-motion: reduce)')
const reduce = ref(media.matches)
const reduced = computed(() => motion?.value.themeMotionReduce && reduce.value)
const interaction = computed<ReturnType<typeof interactionSettings>>(previous => interactionSettings(options.value, previous))
const interactive = computed(() => !reduced.value && options.value.level !== 'off' &&
  (options.value.click || options.value.scene || options.value.hover))
const events = new AbortController()
const observer = new IntersectionObserver(([entry]) => { visible.value = entry.isIntersecting })

onMounted(() => {
  const { signal } = events
  if (canvas.value) observer.observe(canvas.value)
  window.addEventListener('focus', () => { focused.value = true }, { signal })
  window.addEventListener('blur', () => { focused.value = false }, { signal })
  media.addEventListener('change', () => { reduce.value = media.matches }, { signal })
})
onBeforeUnmount(() => {
  events.abort()
  observer.disconnect()
})

watchPostEffect(cleanup => {
  const host = canvas.value
  if (!host || !motion || !visible.value) return
  const catalog = typeof props.theme === 'string' ? undefined : props.theme.catalog?.id
  const effect = attachThemeMotion(host, base.value, motion.value, undefined, false, catalog)
  if (!effect) return
  const stop = watch([paused, focused], ([pause, active]) => effect.setActive(pause ? 'hidden' : active), { immediate: true })
  cleanup(() => {
    stop()
    effect.dispose()
  })
})
watchPostEffect(cleanup => {
  const host = canvas.value
  if (!host || !motion || !visible.value || !focused.value) return
  const id = scene.value
  // The preview only owns the illustration. Window crossings and text selection belong to the editor.
  const settings = { ...interaction.value, arrival: false, departure: false, selection: false }
  const effects = attachInteraction(host, id, settings, cue => soundCue(id, cue), motion.value.themeMotionReduce, false)
  cleanup(() => effects?.dispose())
})
</script>

<style scoped>
.animation-preview {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  border-radius: 12px;
  border: 1px solid var(--editorColor10);
  display: flex;
  align-items: center;
  min-height: clamp(124px, 21cqi, 152px);
  margin-top: 12px;
}
.preview-art { position: absolute; inset: 0; isolation: isolate; overflow: hidden; }
.preview-art .mu-container {
  container-type: inline-size;
  width: 100%;
  height: 100%;
  max-width: none;
  padding: 0;
  margin: 0;
}
.preview-art .mu-container > h1.mu-atx-heading {
  --am-height: 100%;
  position: relative;
  height: 100%;
  width: 100%;
  box-sizing: border-box;
  padding: 0;
  margin: 0;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}
.preview-art :deep(.am-air) { z-index: 1; }
.animation-preview::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(90deg, var(--editorBgColor) 4%, color-mix(in srgb, var(--editorBgColor) 95%, transparent) 31%, transparent 75%);
  pointer-events: none;
}
.preview-label {
  position: relative;
  z-index: 2;
  pointer-events: none;
  max-width: 56%;
  padding: 16px clamp(12px, 3cqi, 24px);
  font-size: 12px;
  line-height: 1.55;
  color: var(--editorColor80);
}
button { font: inherit; color: inherit; cursor: pointer; border: none; padding: 0; background: none; }
.theme-slot { display: grid; gap: 2px; text-align: start; pointer-events: auto; max-width: 100%; }
.theme-slot > span, .preview-hint { display: flex; align-items: center; gap: 5px; }
.theme-slot > span:last-child { flex-wrap: wrap; gap: 3px 9px; }
.theme-slot strong { font: 650 24px/1.55 Georgia, 'Songti SC', SimSun, serif; color: var(--editorColor); overflow-wrap: anywhere; }
.theme-slot:hover strong { color: var(--themeColor); }
.theme-slot svg, .preview-hint svg { height: 14px; width: 14px; flex: none; }
.preview-hint { margin-top: 7px; }
.preview-toggle {
  position: absolute;
  z-index: 2;
  right: 12px;
  bottom: 10px;
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--editorBgColor);
  color: var(--editorColor);
}
.preview-toggle svg { width: 20px; height: 20px; }
.preview-toggle:hover { color: var(--themeColor); }
@media (max-height: 740px) {
  .animation-preview { min-height: 108px; margin-top: 8px; }
  .preview-label { padding-block: 10px; }
}
@container (max-width: 510px) {
  .preview-label { max-width: 72%; }
  .theme-slot strong { font-size: 19px; }
  .animation-preview::before { background: linear-gradient(90deg, var(--editorBgColor) 24%, transparent 97%); }
}
</style>
