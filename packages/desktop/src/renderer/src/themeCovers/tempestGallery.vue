<template>
  <dialog
    ref="dialog"
    class="tempest-gallery"
    :aria-label="t('covers.gallery')"
    @close="pause"
    @keydown.stop
  >
    <header>
      <strong>{{ t('covers.gallery') }}</strong>
      <button
        type="button"
        :aria-label="t('dialog.close')"
        @click="dialog?.close()"
      >
        <Close />
      </button>
    </header>
    <canvas
      ref="stage"
      width="960"
      height="460"
      aria-hidden="true"
    />
    <div class="playback">
      <button
        type="button"
        :aria-label="t('covers.replay')"
        @click="toggle"
      >
        <VideoPause v-if="playing" />
        <VideoPlay v-else />
      </button>
      <input
        type="range"
        :value="progress"
        min="0"
        max="1"
        step="0.001"
        :aria-label="label(selected)"
        @input="seek"
      >
      <button
        type="button"
        @click="cycle"
      >
        {{ speed }}×
      </button>
    </div>
    <div class="effects">
      <button
        v-for="kind in effects"
        :key="kind"
        type="button"
        :aria-pressed="selected === kind"
        @click="select(kind)"
      >
        {{ label(kind) }}
      </button>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Close, VideoPause, VideoPlay } from '@element-plus/icons-vue'
import { effects, paintMotif, type TempestEffect } from '../themeInteraction/tempest/motifs'

const { t } = useI18n()
const dialog = ref<HTMLDialogElement>()
const stage = ref<HTMLCanvasElement>()
const selected = ref<TempestEffect>('click')
const speed = ref(1)
const progress = ref(0)
const playing = ref(false)
const label = (kind: TempestEffect) => t('experience.tempestEffects.' + kind)
let frame = 0
let last = 0

function paint() {
  const c = stage.value?.getContext('2d')
  if (!c) return
  const { width, height } = c.canvas
  c.clearRect(0, 0, width, height)
  c.save()
  c.translate(width / 2, height / 2)
  c.scale(3.35, 3.35)
  paintMotif(c, selected.value, progress.value)
  c.restore()
}

function pause() {
  cancelAnimationFrame(frame)
  playing.value = false
}

function advance(now: number) {
  progress.value = Math.min(1, progress.value + Math.max(0, now - last) * speed.value / 1600)
  last = now
  paint()
  if (progress.value < 1) frame = requestAnimationFrame(advance)
  else pause()
}

function toggle() {
  if (playing.value) {
    pause()
    return
  }
  if (progress.value >= 1) progress.value = 0
  playing.value = true
  last = performance.now()
  frame = requestAnimationFrame(advance)
}

function cycle() {
  speed.value = speed.value === 1 ? 0.5 : speed.value === 0.5 ? 0.25 : 1
}

function select(kind: TempestEffect) {
  pause()
  selected.value = kind
  progress.value = 0
  toggle()
}

function seek(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  pause()
  progress.value = event.target.valueAsNumber
  paint()
}

function open() {
  dialog.value?.showModal()
  progress.value = 0.45
  paint()
}

defineExpose({ open })
onBeforeUnmount(pause)
</script>

<style scoped>
.tempest-gallery {
  width: min(680px, 92vw);
  max-height: 88vh;
  padding: 18px;
  border: 1px solid #85694f;
  border-radius: 8px;
  background: radial-gradient(ellipse at top, #193744, #081721);
  color: #f8e5c7;
  color-scheme: dark;
  font-size: 13px;
}
.tempest-gallery::backdrop { background: #00101ad1; }
header, .playback { display: flex; align-items: center; gap: 10px; }
header { justify-content: space-between; font-size: 16px; }
canvas { display: block; width: 100%; max-height: 32vh; object-fit: contain; }
input { flex: 1; accent-color: #ff896e; }
button {
  background: transparent;
  border: 1px solid #75919a42;
  border-radius: 5px;
  font: inherit;
  color: inherit;
  padding: 6px;
  cursor: pointer;
}
button:hover, button[aria-pressed=true] { background: #ff80611a; border-color: #dc926d; }
svg { width: 16px; height: 16px; display: block; }
.effects { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 6px; margin-top: 14px; }
</style>
