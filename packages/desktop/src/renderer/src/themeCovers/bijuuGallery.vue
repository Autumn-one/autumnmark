<template>
  <dialog
    ref="dialog"
    class="bijuu-gallery"
    :style="{ '--tone': colors[beast], '--tint': tints[beast] + 'deg' }"
    :aria-label="heading"
    @close="stop"
    @keydown.stop
  >
    <header>
      <strong>{{ heading }}</strong>
      <button
        type="button"
        @click="switchMode"
      >
        {{ compare ? t('covers.gallery') : t('experience.bijuu.compare') }}
      </button>
      <button
        type="button"
        :aria-label="t('dialog.close')"
        @click="dialog?.close()"
      >
        <Close />
      </button>
    </header>
    <div class="body">
      <section>
        <div class="stage">
          <canvas
            ref="canvas"
            width="1080"
            height="600"
            aria-hidden="true"
          />
          <div>
            {{ name(beast) }}
            <h2>{{ technique(active, beast) }}</h2>
          </div>
        </div>
        <div class="controls">
          <button
            type="button"
            :aria-label="t('covers.replay')"
            :aria-pressed="playing"
            @click="toggle"
          >
            <VideoPause v-if="playing" />
            <VideoPlay v-else />
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.001"
            :value="progress"
            :aria-label="technique(active, beast)"
            @input="seek"
          >
          <span>{{ ((progress * durations[active]) / 1000).toFixed(2) }} s</span>
          <button
            type="button"
            @click="rate = (rate + 1) % rates.length"
          >
            {{ rates[rate] }}×
          </button>
          <button
            type="button"
            class="play-all"
            :aria-pressed="sequence"
            @click="playAll"
          >
            {{
              sequence
                ? t('experience.stop')
                : compare
                  ? t('experience.bijuu.playNine')
                  : t('experience.madaraPlayAll')
            }}
          </button>
        </div>
        <p>{{ action(active) }} · {{ t('experience.bijuuHint') }}</p>
      </section>
      <div
        ref="list"
        class="list"
      >
        <div
          v-if="compare"
          class="kinds"
        >
          <button
            v-for="kind in chapterGestures"
            :key="kind"
            type="button"
            :data-kind="kind"
            :aria-pressed="kind === active"
            @click="select(kind, beast)"
          >
            {{ action(kind) }}
          </button>
        </div>
        <div class="entries">
          <button
            v-for="(row, index) of rows"
            :key="index"
            type="button"
            :aria-pressed="selected === index"
            @click="select(row.kind, row.beast)"
          >
            <i :style="{ backgroundImage: 'var(--bijuu-face-' + coverSlot(row.beast) + ')' }" />
            {{ compare ? name(row.beast) : technique(row.kind, row.beast) }}
            <span>{{ compare ? technique(row.kind, row.beast) : action(row.kind) }}</span>
          </button>
        </div>
      </div>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Close, VideoPause, VideoPlay } from '@element-plus/icons-vue'
import {
  beastIndex,
  chapterGestures,
  coverSlot,
  durations,
  effects,
  techniques,
  type Effect
} from '../themeInteraction/bijuu'
import { addGlow, renderEffect } from '../themeInteraction/bijuu/stage'

const { t } = useI18n()
const dialog = ref<HTMLDialogElement>()
const canvas = ref<HTMLCanvasElement>()
const list = ref<HTMLDivElement>()
const compare = ref(false)
const playing = ref(false)
const sequence = ref(false)
const active = ref<Effect>('release')
const beast = ref(8)
const chapter = ref(8)
const rate = ref(0)
const rates = [1, 0.5, 0.25, 1.5]
const progress = ref(0)
const colors = [
  '#f2ba69',
  '#61c8ff',
  '#69d8d1',
  '#ff7550',
  '#d9e4ff',
  '#d9afff',
  '#c4df74',
  '#ff9189',
  '#ff8044'
]
const tints = [25, 200, 162, 345, 210, 257, 61, 337, 0]
const peaks = [
  0.51, 0.42, 0.48, 0.41, 0.42, 0.52, 0.55, 0.43, 0.49, 0.46, 0.41, 0.44, 0.42, 0.43, 0.35, 0.53,
  0.4
]
const heading = computed(() => t(compare.value ? 'experience.bijuu.compare' : 'covers.gallery'))
const name = (index: number) => t('covers.bijuu.' + coverSlot(index))
const action = (kind: Effect) => t('experience.bijuu.actions.' + kind)
const owners = [0, 1, 2, 3, 4, 5, 6, 7, 8, 8, 8, 2, 7, 6, 8, 0, 7]
const rows = computed(() =>
  compare.value
    ? colors.map((_, index) => ({ kind: active.value, beast: index }))
    : techniques.map((kind) => ({
        kind,
        beast: chapterGestures.includes(kind) ? chapter.value : owners[effects[kind]]
      }))
)
const selected = computed(() => (compare.value ? beast.value : effects[active.value]))

function technique(kind: Effect, index: number) {
  if (kind === 'open' || kind === 'leave')
    return name(index) + ' · ' + t('experience.bijuu.' + kind)
  if (chapterGestures.includes(kind)) return t('experience.bijuu.' + kind + '.' + (index + 1))
  return t('experience.bijuu.moves.' + kind)
}

let frame = 0
let last = 0
let ended = false
function draw() {
  const pen = canvas.value?.getContext('2d')
  if (!pen) return
  const { width, height } = pen.canvas
  pen.clearRect(0, 0, width, height)
  pen.lineJoin = 'round'
  pen.lineCap = 'round'
  renderEffect(pen, effects[active.value], progress.value, width / 2, height * 0.48, height / 524, {
    beast: beast.value
  })
  addGlow(pen)
}
function pause() {
  cancelAnimationFrame(frame)
  playing.value = false
}
function stop() {
  pause()
  sequence.value = false
}
function showPeak() {
  progress.value = peaks[effects[active.value]]
  ended = true
  draw()
}
function advance(time: number) {
  const elapsed = Math.max(0, time - last)
  last = time
  progress.value = Math.min(
    1,
    progress.value + (elapsed * rates[rate.value]) / durations[active.value]
  )
  if (progress.value < 1) {
    draw()
    frame = requestAnimationFrame(advance)
    return
  }
  const next = rows.value[selected.value + 1]
  if (sequence.value && next) select(next.kind, next.beast, true)
  else {
    stop()
    showPeak()
  }
}
function toggle() {
  if (playing.value) {
    pause()
    return
  }
  if (ended || progress.value >= 1) progress.value = 0
  ended = false
  playing.value = true
  last = performance.now()
  frame = requestAnimationFrame(advance)
}
function reveal() {
  void nextTick(() =>
    list.value
      ?.querySelector('.entries [aria-pressed="true"]')
      ?.scrollIntoView({ block: 'nearest' })
  )
}
function select(kind: Effect, index: number, all = false) {
  pause()
  sequence.value = all
  active.value = kind
  beast.value = index
  progress.value = 0
  reveal()
  toggle()
}
function switchMode() {
  compare.value = !compare.value
  const kind = chapterGestures.includes(active.value) ? active.value : 'flick'
  select(kind, chapter.value)
}
function playAll() {
  if (sequence.value) {
    stop()
    return
  }
  const first = rows.value[0]
  select(first.kind, first.beast, true)
}
function seek(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  stop()
  ended = false
  progress.value = event.target.valueAsNumber
  draw()
}
function open(slot: number, comparison: boolean) {
  stop()
  compare.value = comparison
  beast.value = chapter.value = beastIndex(slot)
  active.value = comparison ? 'flick' : techniques[beast.value]
  dialog.value?.showModal()
  showPeak()
  reveal()
}
onBeforeUnmount(stop)
defineExpose({ open })
</script>

<style scoped>
.bijuu-gallery {
  width: min(1240px, 94vw);
  max-height: 92vh;
  padding: 0;
  color: #f7ead9;
  background: #171615;
  border: 1px solid #fff1dc25;
  border-radius: 13px;
  box-shadow: 0 20px 100px #000c;
  font-size: 13px;
}
.bijuu-gallery::backdrop {
  background: #060403b3;
  backdrop-filter: blur(8px);
}
header,
.controls,
button {
  display: flex;
  align-items: center;
  gap: 10px;
}
button {
  background: none;
  color: inherit;
  font: inherit;
  border: 1px solid transparent;
  padding: 7px;
  cursor: pointer;
  border-radius: 6px;
  justify-content: center;
}
button:hover {
  background: #ffffff0e;
}
button[aria-pressed='true'],
.play-all {
  color: var(--tone);
  background: color-mix(in srgb, var(--tone) 10%, transparent);
  border-color: color-mix(in srgb, var(--tone) 36%, transparent);
}
svg {
  width: 18px;
  height: 18px;
}
header {
  padding: 10px 16px;
  border-bottom: 1px solid #ffffff12;
}
header strong {
  font-size: 16px;
  margin-right: auto;
}
header button {
  border-color: #ffffff21;
}
.body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(265px, 25vw, 325px);
}
.stage {
  position: relative;
  isolation: isolate;
  height: min(52vh, 40vw, 570px);
}
.stage::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background:
    linear-gradient(transparent 40%, #080707cc),
    var(--bijuu-land) center/cover;
  filter: hue-rotate(var(--tint)) saturate(0.84);
}
.stage div {
  position: absolute;
  left: 5%;
  bottom: 5%;
  color: var(--tone);
  letter-spacing: 0.08em;
  text-shadow: 0 2px 6px #000;
}
.stage h2 {
  margin: 6px 0 0;
  font:
    400 clamp(24px, 2.5vw, 42px)/1.15 BijuuBrush,
    KaiTi,
    serif;
  color: #ffedcd;
}
canvas {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.controls {
  padding: 11px 16px;
}
.controls input {
  flex: 1;
  min-width: 40px;
  accent-color: var(--tone);
}
.controls span {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
p {
  padding: 14px 20px;
  margin: 0;
  line-height: 1.62;
  border-top: 1px solid #ffffff12;
  color: #d5cabe;
}
.list {
  background: #131211;
  border-left: 1px solid #ffffff12;
  height: 0;
  min-height: 100%;
  overflow: auto;
  scrollbar-width: thin;
  scrollbar-color: #ffffff30 transparent;
  scroll-padding-top: var(--kinds-height, 0);
}
.list:has(.kinds) {
  --kinds-height: 132px;
}
.kinds {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
  position: sticky;
  top: 0;
  background: #131211;
  padding: 10px;
}
.kinds button {
  border-color: #ffffff15;
}
.kinds button:first-child {
  grid-column: span 2;
}
.entries {
  padding: 6px;
}
.entries button {
  width: 100%;
  justify-content: flex-start;
  padding-block: 4px;
  min-height: 40px;
  text-align: left;
}
.entries i {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background-size: cover;
  flex-shrink: 0;
}
.entries span {
  margin-left: auto;
  font-size: 12px;
  color: #bfb6aa;
  text-align: right;
}
@media (max-width: 780px) {
  .body {
    display: block;
  }
  .stage {
    height: 34vh;
  }
  .list {
    height: 29vh;
    min-height: 0;
  }
  .controls {
    gap: 3px;
    padding: 6px;
  }
  .controls span {
    display: none;
  }
  .kinds {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
  }
  .kinds button {
    padding: 4px;
  }
}
</style>
