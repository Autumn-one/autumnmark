<template>
  <dialog
    ref="dialog"
    class="effect-gallery"
    :class="base + '-gallery'"
    :aria-label="t('covers.gallery')"
    @close="stop"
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
      :height="base === 'xianni-moon' ? 400 : 460"
      aria-hidden="true"
      @pointerdown="clearTrace"
      @pointermove="drawCircle"
      @pointerleave="clearTrace"
      @pointercancel="clearTrace"
    />
    <p
      v-if="base === 'youji'"
      class="youji-hint"
    >
      {{ t('experience.youjiCircleHint') }}
    </p>
    <div class="playback">
      <button
        v-if="base === 'youji'"
        type="button"
        class="compare-circles"
        :aria-pressed="comparing"
        @click="compare"
      >
        {{ t(compareCircles.label) }}
      </button>
      <button
        v-if="base === 'gear-fourth' || base === 'youji' || base === 'six-paths' || base === 'madara' || base === 'seven-gods' || base === 'xianni-moon'"
        type="button"
        class="play-all"
        :aria-pressed="sequence"
        @click="playAll"
      >
        {{ t(sequence ? 'experience.stop' : 'experience.madaraPlayAll') }}
      </button>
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
        :aria-label="t(current.label)"
        @input="seek"
      >
      <button
        type="button"
        @click="cycle"
      >
        {{ speed }}×
      </button>
    </div>
    <p
      v-if="base === 'xianni-moon'"
      class="moon-hint"
    >
      {{ t('experience.moonHint') }}
    </p>
    <div class="effects">
      <button
        v-for="(effect, index) in effects"
        :key="effect.label"
        type="button"
        :aria-pressed="!comparing && selected === index"
        @click="select(index)"
      >
        {{ t(effect.label) }}
      </button>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Close, VideoPause, VideoPlay } from '@element-plus/icons-vue'
import { effects as tempestEffects, paintMotif } from '../themeInteraction/tempest/motifs'
import { battles, battleGestures, replayTime } from '../themeInteraction/sevenGods'
import { gearPreviews } from '../themeInteraction/gearFourth'
import { prepareHands } from '../themeInteraction/gearFourth/hands'
import { prepareBattle } from '../themeInteraction/sevenGods/art'
import { prepareHuang } from '../themeInteraction/huang/art'
import { moonEffects, moonPreview } from '../themeInteraction/moon'
import { prepareMoonGallery } from '../themeInteraction/moon/textures'
import { prepareDanxin } from '../themeInteraction/danxin/brush'
import { timing } from '../themeInteraction/danxin/gestures'
import { prepareWillow } from '../themeInteraction/willow/art'
import { paintMulberryEffect } from '../themeInteraction/fireMulberry/gallery'
import { prepareMulberry } from '../themeInteraction/fireMulberry/sprites'
import { paintPreview, techniques } from '../themeInteraction/doublePupils'
import { prepareStamps } from '../themeInteraction/doublePupils/stamps'
import { shiYiEffects, technique } from '../themeInteraction/shiYi/techniques'
import { prepareShiYi } from '../themeInteraction/shiYi/ink'
import { prepareWind } from '../themeInteraction/dorothy/magic'
import { duelEffects, paintDuelEffect } from '../themeInteraction/duelGallery'
import { prepareBattlefield } from '../themeInteraction/monv/spells'
import { compareCircles, youjiPreviews } from '../themeInteraction/youji'
import { prepareYouji } from '../themeInteraction/youji/sprites'
import { appendSample, measureCircle, paintTrace, type CircleTrace } from '../themeInteraction/youji/trace'
import type { Sample } from '../themeInteraction/pointerPath'
import { sixPathPreviews } from '../themeInteraction/sixPaths'
import { chargeTime, durations, madaraEffects, prepareMadara, replayMadara } from '../themeInteraction/madara'
import { sandEffects, paintSandEffect } from '../themeInteraction/sandBone/gallery'

const props = defineProps<{ base: 'gear-fourth' | 'seven-gods' | 'dorothy' | 'monv' | 'youji' | 'six-paths' | 'madara' | 'sand-bone' | 'tempest' | 'shi-yi' | 'huo-linger' | 'twin-shi' | 'double-pupils' | 'huang-tiandi' | 'willow-god' | 'xianni-danxin' | 'xianni-moon' | 'berserk' }>()
type Preview = { label: string; duration?: number; paint: (c: CanvasRenderingContext2D, t: number) => void }
const danxinDurations: Partial<Record<typeof duelEffects[number], number>> = {
  ...timing, charge: timing.charge + timing.release, scene: 2120
}

function previews(): Preview[] {
  const { base } = props
  if (base === 'gear-fourth') return gearPreviews
  if (base === 'xianni-moon') return moonEffects.map(moonPreview)
  if (base === 'seven-gods') {
    return battles.map(kind => ({
      label: 'experience.sevenGodsEffects.' + kind,
      duration: replayTime[kind],
      paint: (c, t) => {
        c.scale(0.76, 0.76)
        battleGestures[kind](c, { t, i: 1, a: 0, power: 1, accent: '#ffd989' })
      }
    }))
  }
  if (base === 'shi-yi') {
    return shiYiEffects.map(kind => ({
      label: 'experience.shiYiEffects.' + kind,
      paint: (c, t) => {
        if (kind === 'flick') c.rotate(-0.4)
        technique(c, kind, t, 298)
      }
    }))
  }
  if (base === 'double-pupils') {
    return techniques.map(kind => ({
      label: 'experience.doublePupilsEffects.' + kind,
      paint: (c, t) => paintPreview(c, kind, t)
    }))
  }
  if (base === 'youji') return youjiPreviews
  if (base === 'six-paths') return sixPathPreviews
  if (base === 'madara') {
    return madaraEffects.map(kind => ({
      label: 'experience.madaraEffects.' + kind,
      duration: durations[kind] + (kind === 'release' ? chargeTime : 0),
      paint: (c, t) => replayMadara(c, kind, t)
    }))
  }
  if (base === 'huo-linger') {
    return duelEffects.map(kind => ({
      label: 'experience.huoLingerEffects.' + kind,
      paint: (c, t) => paintMulberryEffect(c, kind, t)
    }))
  }
  if (base === 'xianni-danxin' || base === 'dorothy' || base === 'huang-tiandi' || base === 'monv' || base === 'twin-shi' || base === 'willow-god' || base === 'berserk') {
    const group = { 'xianni-danxin': 'danxinEffects', dorothy: 'dorothyEffects', 'huang-tiandi': 'huangEffects', monv: 'monvEffects', berserk: 'berserkEffects', 'willow-god': 'willowEffects', 'twin-shi': 'twinShiEffects' }[base]
    return duelEffects.map(kind => ({
      duration: base === 'xianni-danxin' ? danxinDurations[kind] : undefined,
      label: 'experience.' + group + '.' + kind,
      paint: (c, t) => paintDuelEffect(c, base, kind, t)
    }))
  }
  if (props.base === 'sand-bone') {
    return sandEffects.map(kind => ({
      label: 'experience.sandBoneEffects.' + kind,
      paint: (c, t) => paintSandEffect(c, kind, t)
    }))
  }
  return tempestEffects.map(kind => ({
    label: 'experience.tempestEffects.' + kind,
    paint: (c, t) => {
      c.scale(3.35, 3.35)
      paintMotif(c, kind, t)
    }
  }))
}

const effects = previews()
const { t } = useI18n()
const dialog = ref<HTMLDialogElement>()
const stage = ref<HTMLCanvasElement>()
const selected = ref(0)
const comparing = ref(props.base === 'youji')
const current = computed(() => comparing.value ? compareCircles : effects[selected.value])
const path: Sample[] = []
let trace: CircleTrace | undefined
let clearTimer = 0
const speed = ref(1)
const progress = ref(0)
const playing = ref(false)
const sequence = ref(false)
let frame = 0
let last = 0

function paint() {
  const c = stage.value?.getContext('2d')
  if (!c) return
  const { width, height } = c.canvas
  c.clearRect(0, 0, width, height)
  c.save()
  c.translate(width / 2, height / 2)
  current.value.paint(c, progress.value)
  c.restore()
  if (trace) {
    c.save()
    paintTrace(c, trace, 1)
    c.restore()
  }
}

function clearTrace() {
  if (props.base !== 'youji') return
  window.clearTimeout(clearTimer)
  path.length = 0
  if (trace) {
    trace = undefined
    paint()
  }
}

function drawCircle(event: PointerEvent) {
  if (props.base !== 'youji' || !stage.value || !event.isPrimary || event.buttons > 1) return
  const canvas = stage.value
  const rect = canvas.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const samples = event.getCoalescedEvents?.() ?? []
  for (const sample of [...samples, event]) {
    appendSample(path, {
      x: (sample.clientX - rect.left) * canvas.width / rect.width,
      y: (sample.clientY - rect.top) * canvas.height / rect.height,
      time: sample.timeStamp
    })
  }
  const loop = measureCircle(path)
  if (!loop) return
  window.clearTimeout(clearTimer)
  if (loop.progress === 1) {
    const key = loop.spin > 0 ? 'circle' : 'reverseCircle'
    const index = effects.findIndex(item => item.label === 'experience.youjiEffects.' + key)
    if (index >= 0) select(index)
  } else {
    trace = loop
    if (!playing.value) paint()
    clearTimer = window.setTimeout(clearTrace, 550)
  }
}

function pause() {
  cancelAnimationFrame(frame)
  playing.value = false
}

function advance(now: number) {
  const duration = current.value.duration ?? 1600
  progress.value = Math.min(1, progress.value + Math.max(0, now - last) * speed.value / duration)
  last = now
  paint()
  if (progress.value < 1) frame = requestAnimationFrame(advance)
  else if (sequence.value && selected.value + 1 < effects.length) {
    selected.value++
    progress.value = 0
    frame = requestAnimationFrame(advance)
  } else stop()
}

function stop() {
  pause()
  sequence.value = false
  clearTrace()
}

function compare() {
  stop()
  comparing.value = true
  progress.value = 0
  toggle()
}

function playAll() {
  const wasRunning = sequence.value
  stop()
  if (wasRunning) return
  comparing.value = false
  sequence.value = true
  selected.value = 0
  progress.value = 0
  toggle()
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

function select(index: number) {
  stop()
  comparing.value = false
  selected.value = index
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
  if (props.base === 'shi-yi') prepareShiYi()
  dialog.value?.showModal()
  if (props.base === 'youji') {
    comparing.value = true
    void prepareYouji().then(paint)
  }
  if (props.base === 'gear-fourth') void prepareHands().then(paint)
  if (props.base === 'madara') void prepareMadara().then(() => {
    if (dialog.value?.open && !playing.value) paint()
  })
  if (props.base === 'huo-linger') void prepareMulberry().then(paint)
  if (props.base === 'dorothy') void prepareWind().then(paint)
  if (props.base === 'double-pupils') void prepareStamps().then(paint)
  progress.value = props.base === 'seven-gods' ? [0.38, 0.37, 0.485][selected.value] : 0.45
  paint()
  if (props.base === 'monv') {
    void prepareBattlefield().then(() => {
      if (dialog.value?.open && !playing.value) paint()
    })
  }
  if (props.base === 'seven-gods') void prepareBattle().then(paint)
  if (props.base === 'huang-tiandi') void prepareHuang().then(paint)
  if (props.base === 'xianni-moon') void prepareMoonGallery().then(paint)
  if (props.base === 'xianni-danxin') {
    void prepareDanxin().then(() => {
      if (dialog.value?.open && !playing.value) paint()
    })
  }
  if (props.base === 'willow-god') void prepareWillow().then(paint)
}

defineExpose({ open })
onBeforeUnmount(stop)
</script>

<style scoped>
.effect-gallery {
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
.monv-gallery { background: #101320; border-color: #a57253; }
.monv-gallery canvas { background: linear-gradient(#0d0c1922, #0d0c1955), var(--monv-lake) center / cover; }
.seven-gods-gallery { background: radial-gradient(ellipse at top, #163539, #061114); }
.seven-gods-gallery input { accent-color: #edbc79; }
.seven-gods-gallery .effects { grid-template-columns: repeat(auto-fit, minmax(165px, 1fr)); }
.seven-gods-gallery button:is(:hover, [aria-pressed=true]) { color: #ffe4ad; border-color: #edbc79; background: #edbc791a; }
.huang-tiandi-gallery { background: radial-gradient(ellipse at top, #172b42, #070d16); }
.huang-tiandi-gallery canvas { mix-blend-mode: screen; }
.huang-tiandi-gallery input { accent-color: #efc781; }
.huang-tiandi-gallery button:is(:hover, [aria-pressed=true]) { color: #ffe3a4; border-color: #efc781; background: #efc7811c; }
.xianni-moon-gallery {
  width: min(910px, 94vw);
  background: #101628;
  border-color: #486082;
}
.xianni-moon-gallery canvas {
  width: min(100%, 105vh);
  height: auto;
  max-height: none;
  margin: 14px auto;
  background: #080d1c;
}
.moon-hint { margin: 12px 0 0; color: #b7cbe4; line-height: 1.6; }
.xianni-moon-gallery .effects { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.xianni-moon-gallery .effects button { overflow-wrap: anywhere; }
.xianni-moon-gallery input { accent-color: #91defd; }
.xianni-moon-gallery button:is(:hover, [aria-pressed=true]) { color: #c3eeff; border-color: #91defd; background: #203451; }
.xianni-danxin-gallery {
  background:
    linear-gradient(90deg, #071a24 48%, transparent 85%),
    linear-gradient(#071a2480, #071a24ed),
    var(--danxin-sea) right center / 52% 100% no-repeat #071a24;
  border-color: #9b8155;
}
.xianni-danxin-gallery canvas { mix-blend-mode: screen; }
.xianni-danxin-gallery input { accent-color: #87e2ce; }
.xianni-danxin-gallery button:is(:hover, [aria-pressed=true]) { color: #f4d7a4; border-color: #87e2ce; background: #154048; }
.willow-god-gallery {
  background: radial-gradient(ellipse at top, #193d30, #051411);
  border-color: #897445;
}
.willow-god-gallery input { accent-color: #90dfbe; }
.willow-god-gallery button:is(:hover, [aria-pressed=true]) { color: #ffe29c; border-color: #d6b574; background: #84dfb21c; }
.shi-yi-gallery { background: linear-gradient(#03161c99, #03161cdd), var(--scene-side) center / cover; }
.shi-yi-gallery canvas { mix-blend-mode: screen; }
.shi-yi-gallery button[aria-pressed=true] { border-color: #75e5ce; color: #ffe5b2; }
.youji-gallery {
  width: min(920px, 94vw);
  background: #130f1d;
  border-color: #65445d;
}
.youji-gallery canvas {
  touch-action: none;
  cursor: crosshair;
  width: min(100%, 89vh);
  height: auto;
  max-height: none;
  margin: 12px auto;
  background: var(--youji-valley) center / cover no-repeat;
}
.youji-hint { margin: 6px 0 12px; color: #e2cde5; line-height: 1.5; }
.youji-gallery .effects { grid-template-columns: repeat(auto-fit, minmax(min(100%, 143px), 1fr)); }
.youji-gallery .effects button { overflow-wrap: anywhere; }
.youji-gallery .playback { flex-wrap: wrap; }
.youji-gallery button:is(:hover, [aria-pressed=true]) { color: #ffd9ca; border-color: #bc656c; background: #422234; }
.youji-gallery input { accent-color: #ff958e; }
.six-paths-gallery {
  background: #100e1c;
  border-color: #59466b;
  width: min(920px, 94vw);
}
.six-paths-gallery canvas {
  width: min(100%, 89vh);
  height: auto;
  max-height: none;
  margin: 12px auto;
  background: var(--cover-art) center / cover #100e1c;
}
.six-paths-gallery .effects { grid-template-columns: repeat(auto-fit, minmax(155px, 1fr)); }
.six-paths-gallery button:is(:hover, [aria-pressed=true]) { color: #f1e7ff; border-color: #a476dd; background: #332648; }
.six-paths-gallery input { accent-color: #c296ff; }
.madara-gallery {
  background: #151315;
  border-color: #80393a;
}
.madara-gallery canvas {
  width: min(100%, 80vh);
  max-height: none;
  height: auto;
  background: var(--am-art-3, none) center / cover #100e10;
  margin: 14px auto 6px;
}
.madara-gallery .play-all {
  background: #ae3734;
  color: #fff1de;
  padding-inline: 12px;
}
.madara-gallery .effects {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.madara-gallery .effects button {
  padding-block: 10px;
  overflow-wrap: anywhere;
}
.gear-fourth-gallery { background: radial-gradient(ellipse at top, #59201c, #130d10); }
.gear-fourth-gallery input { accent-color: #ff593b; }
.gear-fourth-gallery button[aria-pressed=true] { background: #69261b; border-color: #ff7458; color: #fff2da; }
.huo-linger-gallery canvas { mix-blend-mode: screen; }
.huo-linger-gallery { background: radial-gradient(ellipse at top, #43202b, #151019); }
.dorothy-gallery { background: radial-gradient(ellipse at top, #272344, #101228); }
.dorothy-gallery canvas { mix-blend-mode: screen; }
.effect-gallery::backdrop { background: #00101ad1; }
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
.double-pupils-gallery {
  border-color: #47626d;
  background: radial-gradient(ellipse at top, #113443, #08111b 68%);
  color: #ebcf9d;
}
.double-pupils-gallery input { accent-color: #7ce3df; }
.double-pupils-gallery button:is(:hover, [aria-pressed=true]) {
  background: #12343e;
  color: #9aede4;
  border-color: #59b7b4;
}
</style>
