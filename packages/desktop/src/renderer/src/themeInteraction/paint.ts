import { shisuiWriting, writingTimes } from './shisui/reactions'
import { writing as crowWriting } from './itachi'
import { beastIndex, durations as bijuuDurations, effects as bijuuEffects, techniques as bijuuTechniques } from './bijuu'
import { addGlow, renderEffect } from './bijuu/stage'
import { youjiTimes, youjiResponse } from './youji'
import { sixPathTimes, sixPathResponse } from './sixPaths'
import { paintMadara } from './madara'
import { paintWriting, type Writing } from './doublePupils'
import { tempestWriting } from './tempest'
import { turnPage, writeEmbers } from './eren/scenes'
import { marChapter, marGate } from './mar/scenes'
import { quill, turnBoard } from './geass'
import { ironTransition, forgeSpark } from './berserk/scenes'
import { jietianGate, writingPetal } from './monv'
import { huangPage, rune } from './huang/scenes'
import { cinnabar } from './danxin/scenes'
import { timing, mistGate } from './danxin/gestures'
import { willowBud, willowTransition } from './willow/scenes'
import { shiYiPage, shiYiLetter } from './shiYi'
import { mulberryPage, mulberryWriting } from './fireMulberry/scenes'
import { arenaTransition, boneGlyph } from './twinShi/scenes'
import { sandPage, sandSeal } from './sandBone/scenes'
import { writing, type WritingEffect } from './parasyte/scenes'
import { drawStorm, isStorm } from '../themeMotion/storm'
import type { Scene } from '../themeExperience/registry'
import { positionCanvas, responseCanvas, type Point } from './canvas'
import { boneResponse, type BoneEffect } from './kimimaro'
import { coverTechnique, isTechnique, techniqueResponse, type Technique } from './jujutsu'
import { backdrop } from './moonLions/art'
import { timings as shanksTimings } from './shanks/effects'
import { shanksWriting } from './shanks/reactions'
import { moonWriting } from './moonLions/ink'
import { twinLions } from './hinata'
import { paintFujihana, type FujihanaEffect } from './fujihana'
import { arcFor, type Reaction } from './arcs'
import { surgeDuration } from './namek/cover'
import { gearWriting, coverMove, pageTimes } from './gearFourth'
import { moves } from './gearFourth/moves'
import { gateDurations, gateTransition } from './eightGates'
import { isAnimeTheme } from '@shared/themeExperience'
import type { Gesture } from './anime/actions'
import { portal } from './dorothy/magic'
import { quillWind, writeWind } from './dorothy/scenes'
import { animeResponse } from './anime/response'

type Pen = CanvasRenderingContext2D
type ResponseKind = 'memory' | 'sand-bind' | Reaction | Writing | 'twin-lions' | BoneEffect | Technique | FujihanaEffect | WritingEffect
const youjiTimings: Partial<Record<ResponseKind, number>> = {
  click: youjiTimes.click, scene: youjiTimes.click, context: youjiTimes.context, double: youjiTimes.dwell,
  open: youjiTimes.arrival, leave: youjiTimes.departure, type: youjiTimes.type, save: 700, reward: 950
}
const sixPathTimings: Partial<Record<ResponseKind, number>> = {
  click: sixPathTimes.click, scene: sixPathTimes.click, context: sixPathTimes.context, double: sixPathTimes.dwell,
  open: sixPathTimes.arrival, leave: sixPathTimes.departure, type: sixPathTimes.type, memory: sixPathTimes.selection
}
const pupilSizes: Partial<Record<ResponseKind, number>> = { context: 620, double: 476, allDone: 476, focus: 476, type: 82, click: 340 }
const huangDurations: Partial<Record<ResponseKind, number>> = {
  click: 800, context: 1580, type: 410, double: 1630, open: 2160, leave: 1590, save: 1320, reward: 1060
}
const danxinDurations: Partial<Record<ResponseKind, number>> = {
  ...timing, open: timing.arrival, leave: timing.departure
}
const willowDurations: Partial<Record<ResponseKind, number>> = {
  click: 480, context: 620, type: 260, open: 1200, leave: 900, save: 680, reward: 1100
}
const windDurations: Partial<Record<ResponseKind, number>> = {
  click: 320, double: 460, context: 460, save: 560, reward: 520, chapter: 540, open: 840, leave: 540
}
const heavenDurations: Partial<Record<ResponseKind, number>> = { click: 480, double: 700, context: 780 }

const shisuiTimings: Partial<Record<ResponseKind, number>> = writingTimes
const shisuiSizes: Partial<Record<ResponseKind, number>> = { click: 396, double: 292, context: 278, reward: 448 }
const redHairTimings: Partial<Record<ResponseKind, number>> = {
  click: 690, double: 820, context: 1380, type: 450, open: shanksTimings.arrival, leave: shanksTimings.departure
}
const lionTimings: Partial<Record<ResponseKind, number>> = {
  click: 260, double: 405, context: 360, type: 220, open: 720, leave: 560, save: 680, reward: 540
}
const gearTimings: Partial<Record<ResponseKind, number>> = {
  ...pageTimes, click: moves.click.duration, double: moves.double.duration, context: moves.context.duration,
  save: moves.save.duration, reward: moves.reward.duration, chapter: moves.chapter.duration
}
const gateTimings: Partial<Record<ResponseKind, number>> = {
  click: 990, double: 990, context: 1630, open: gateDurations.arrival, leave: gateDurations.departure
}

function isGesture(kind: ResponseKind): kind is Gesture {
  return kind === 'click' || kind === 'double' || kind === 'context' ||
    kind === 'hover' || kind === 'save' || kind === 'reward'
}

function besideMenu(point: Point, bounds: DOMRect, radius: number): Point {
  // Chromium opens the menu to the left near the window's right edge.
  const right = point.x > window.innerWidth - 260
  const x = point.x + (right ? radius : -radius)
  const y = point.y - (point.x < bounds.left + 2 * radius && !right ? radius : 0)
  return {
    x: Math.max(bounds.left + radius, Math.min(x, bounds.right - radius)),
    y: Math.max(bounds.top + radius, Math.min(y, bounds.bottom - radius, window.innerHeight - radius))
  }
}

function durationMs(kind: ResponseKind, full: boolean, sceneDuration?: number) {
  if (kind === 'open' || kind === 'leave') return 1180
  if (kind === 'type') return 450
  if (kind === 'context') return full ? 1580 : 1200
  if (kind === 'double') return full ? 1690 : 1310
  if (kind === 'cut') return 660
  if (kind === 'scene') return sceneDuration ?? 3000
  return full ? 1080 : 730
}

export function painter(host: HTMLElement, scene: Scene, full: boolean) {
  const wind = scene.effect === 'westWind'
  const arc = arcFor(scene.effect)
  const shisui = scene.effect === 'shisui'
  const shanks = scene.effect === 'shanks'
  const bijuu = scene.effect === 'bijuu'
  const lions = scene.effect === 'moonLions'
  const youji = scene.effect === 'youji'
  const sixPaths = scene.effect === 'sixPaths'
  const gates = scene.effect === 'eightGates'
  const gear = scene.effect === 'gearFourth'
  const anime = isAnimeTheme(scene.effect) ? scene.effect : undefined
  const danxin = scene.effect === 'danxin'
  const willow = scene.effect === 'willow'
  const pupils = scene.effect === 'doublePupils'
  const mulberry = scene.effect === 'fireMulberry'
  const jietian = scene.effect === 'jietian'
  const huang = scene.effect === 'huang'
  const duel = huang || pupils || mulberry || jietian || scene.effect === 'shiYi' || scene.effect === 'twinShi' || scene.effect === 'berserk'
  const active = new Map<HTMLCanvasElement, number>()
  function clear(canvas: HTMLCanvasElement) {
    cancelAnimationFrame(active.get(canvas) ?? 0)
    active.delete(canvas)
    canvas.remove()
  }
  function draw(point: Point & { angle?: number }, kind: ResponseKind, rect?: DOMRect, step = 0, side = 1, artwork = scene) {
    if (scene.effect === 'frost' && host.closest('[data-haku-wind-only]')) return
    if (active.size >= 6) {
      const canvases = Array.from(active.keys())
      const transient = canvases.find(canvas => canvas.dataset.response === 'type')
      clear(transient ?? canvases[0])
    }
    const bounds = host.getBoundingClientRect()
    const crow = scene.effect === 'crowMoon'
    const largeContext = (lions || wind || danxin || scene.effect === 'madara' || scene.effect === 'sandBone' || scene.effect === 'fireOath' || duel || willow) && kind === 'context'
    let size = full ? 174 : 110
    if (sixPaths) {
      const diameter = kind === 'context' ? 670 : kind === 'click' ? 540 : kind === 'double' ? 440 : kind === 'type' ? 92 : 170
      size = diameter * (full ? 1 : 0.66)
    } else if (shisui && shisuiSizes[kind]) size = (full ? 1 : 0.67) * shisuiSizes[kind]
    else if (bijuu) {
      const diameter = kind === 'context' ? 490 : kind === 'double' ? 440 : kind === 'type' ? 86 : kind === 'click' ? 292 : 224
      size = full ? diameter : diameter * .71
    } else if (pupils) size = (full ? 1 : 0.7) * (pupilSizes[kind] ?? 220)
    else if (crow && kind === 'context') size = full ? 720 : 436
    else if (danxin && kind === 'click') size = full ? 310 : 190
    else if (crow && kind === 'click') size = full ? 274 : 192
    else if (mulberry && kind === 'click') size = full ? 320 : 156
    else if (largeContext) size = full ? 366 : 238
    else if (kind === 'type') size = 72
    else if (kind === 'double') size = full ? 248 : 164
    if (shanks && kind === 'click') size = full ? 540 : 366
    if (shanks && kind === 'type') size = 96
    if (gates && (kind === 'click' || kind === 'double')) {
      const radius = full ? 255 : 168
      rect = new DOMRect(point.x - radius, point.y - radius, radius * 2, radius * 2)
    }
    if (gear && (kind === 'save' || kind === 'reward')) size = kind === 'save' ? 170 : 420
    const gearStrike = gear && (kind === 'click' || kind === 'double' || kind === 'scene' || kind === 'context')
    if ((youji && kind === 'context') || gearStrike || (gates && kind === 'scene') || ((shanks || gates) && kind === 'context')) {
      const left = Math.max(bounds.left, 0)
      const top = Math.max(bounds.top, 0)
      rect = new DOMRect(left, top, Math.min(bounds.right, window.innerWidth) - left, Math.min(bounds.bottom, window.innerHeight) - top)
    }
    if (kind === 'context' && shisui) {
      point = besideMenu(point, bounds, full ? 61 : 41)
    } else if (kind === 'context' && !youji && !anime && !lions && !shanks) {
      const radius = gear || gates ? Math.min(bounds.width * .27, 240) : scene.effect === 'void' ? (full ? 140 : 92) : size / 2
      point = besideMenu(point, bounds, pupils ? Math.min(radius, bounds.width / 3, bounds.height / 3) : radius)
    }
    let response: {
      rect: DOMRect
      duration: number
      paint(pen: Pen, progress: number): void
    } | undefined
    if (kind === 'twin-lions') {
      response = twinLions(point, bounds, full, artwork.primary, rect)
    } else if (kind === 'spikes' || kind === 'forest' || kind === 'seal') {
      response = boneResponse(kind, point, bounds, full)
    } else if (kind === 'scene') {
      if (anime) response = animeResponse(anime, 'hover', point, bounds, full, rect)
      else if (scene.effect === 'void') response = techniqueResponse(coverTechnique(artwork.effect), point, full, rect)
    } else if (anime && isGesture(kind)) {
      response = animeResponse(anime, kind, point, bounds, full, rect)
    } else if (scene.effect === 'void' && (kind === 'context' || kind === 'double')) {
      response = techniqueResponse(kind === 'context' ? 'shadow' : 'purple', point, full)
    } else if (scene.effect === 'void' && isTechnique(kind)) {
      response = techniqueResponse(kind, point, full)
    }
    const slash = scene.effect === 'madara' && kind === 'double'
    const area = response?.rect ?? rect ?? (slash ? new DOMRect(bounds.left, point.y - size / 2, bounds.width, size) : undefined)
    const width = Math.min(area?.width ?? size, window.innerWidth)
    const height = Math.min(area?.height ?? size, window.innerHeight)
    if (width <= 0 || height <= 0) return
    const left = area?.left ?? point.x - width / 2
    const top = area?.top ?? point.y - height / 2
    const origin = { x: point.x - left, y: point.y - top }
    const c = responseCanvas(width, height, anime ? anime + '-' + kind : kind, youji || sixPaths || gear || shanks || bijuu || gates || lions || shisui ? 1600000 : Infinity)
    if (!c) return
    const { canvas } = c
    if (shisui && (kind === 'click' || kind === 'reward' || kind === 'scene' || kind === 'open')) {
      canvas.style.mixBlendMode = 'screen'
    }
    if (shanks && kind === 'open') canvas.style.mixBlendMode = 'screen'
    if (lions) {
      if (kind === 'open' || kind === 'leave') backdrop(canvas, kind === 'open' ? 'sight' : 'return')
      else canvas.style.mixBlendMode = 'screen'
    }
    if (youji || scene.effect === 'soulPearl' || wind || danxin || huang || scene.effect === 'shiYi') canvas.style.mixBlendMode = 'screen'
    if (arc) {
      canvas.dataset.arc = scene.effect
      canvas.dataset.slot = String(artwork.slot ?? 1)
    }
    if (kind === 'scene' && scene.effect === 'void') canvas.dataset.technique = artwork.effect
    positionCanvas(c, bounds, new DOMRect(left, top, width, height))
    let start = wind || danxin || scene.effect === 'paths' || scene.effect === 'requiem' || duel || willow || scene.effect === 'sandBone' ? undefined : performance.now()
    const storm = scene.effect === 'clash' && kind === 'scene' && isStorm(artwork.effect) ? artwork.effect : undefined
    const heavenDuration = scene.effect === 'heavenWheel' ? heavenDurations[kind] : undefined
    const namekDuration = scene.effect === 'kiSurge' && kind === 'scene' ? surgeDuration(artwork.slot) : undefined
    const gearTiming = gear ? (kind === 'scene' ? moves[coverMove(artwork.slot)].duration : gearTimings[kind]) : undefined
    const bijuuTiming = kind === 'sand-bind' ? bijuuDurations.selection : bijuu && kind === 'scene'
      ? bijuuDurations[bijuuTechniques[beastIndex(artwork.slot ?? 1)]]
      : bijuu && (kind === 'open' || kind === 'leave') ? (kind === 'open' ? 1540 : 870) : undefined
    const gateTiming = shisui ? shisuiTimings[kind] : shanks ? redHairTimings[kind] : lions ? lionTimings[kind] : gates ? gateTimings[kind] : undefined
    const flowerDuration = jietian && kind === 'context' ? 2120 : undefined
    const themeDuration = youji ? youjiTimings[kind] : sixPaths ? sixPathTimings[kind] : danxin ? danxinDurations[kind] : willow ? willowDurations[kind] : undefined
    const windDuration = wind ? windDurations[kind] : undefined
    const themedDuration = huang ? huangDurations[kind] : themeDuration
    const duration = response?.duration ?? gearTiming ?? bijuuTiming ?? gateTiming ?? windDuration ?? flowerDuration ?? themedDuration ?? heavenDuration ?? namekDuration ?? durationMs(kind, full, arc?.duration)
    function frame(now: number) {
      start ??= now
      const t = Math.max(0, (now - start) / duration)
      if (t >= 1 || !c) {
        clear(canvas)
        return
      }
      c.clearRect(0, 0, width, height)
      c.save()
      c.globalAlpha = Math.min(1, t * 14, (1 - t) * 3) * (full ? 1 : 0.81)
      if (response) {
        response.paint(c, t)
      } else if (youji && (kind === 'open' || kind === 'leave' || kind === 'type')) {
        youjiResponse(c, { kind, origin, t, width, height, full })
      } else if (sixPaths && (kind === 'memory' || kind === 'open' || kind === 'leave' || kind === 'type')) {
        sixPathResponse(c, { kind, origin, t, width, height, full })
      } else if (shisui && (kind === 'open' || kind === 'leave' || kind === 'type')) {
        shisuiWriting(c, kind, t, width, height)
      } else if (shanks && (kind === 'open' || kind === 'leave' || kind === 'type')) {
        shanksWriting(c, kind, t, width, height)
      } else if (gear && (kind === 'open' || kind === 'leave' || kind === 'type' || kind === 'chapter')) {
        gearWriting(c, kind, t, width, height)
      } else if (kind === 'sand-bind') {
        renderEffect(c, bijuuEffects.selection, t, width / 2, height / 2, Math.min(width / 540, height / 295))
      } else if (bijuu && (kind === 'open' || kind === 'leave' || kind === 'type')) {
        const scale = Math.min(width / 750, height / 525) * (full ? 1 : .71)
        renderEffect(c, bijuuEffects[kind], t, width / 2, height / 2, scale, { beast: beastIndex(artwork.slot ?? 1) })
      } else if (lions && (kind === 'open' || kind === 'leave' || kind === 'type')) {
        moonWriting(c, kind, t, width, height)
      } else if (crow && (kind === 'type' || kind === 'open' || kind === 'leave')) {
        crowWriting(c, kind, t, width, height)
      } else if (scene.effect === 'madara' && (kind === 'open' || kind === 'leave' || kind === 'type')) {
        const response = kind === 'open' ? 'arrival' : kind === 'leave' ? 'departure' : 'click'
        if (kind === 'type') {
          c.translate(width * 0.36, height * 0.36)
          c.scale(0.28, 0.28)
        }
        paintMadara(c, response, t, width, height)
      } else if (pupils && (kind === 'open' || kind === 'leave' || kind === 'chapter' || kind === 'quote' ||
          kind === 'type' || kind === 'allDone' || kind === 'focus')) {
        paintWriting(c, kind, t, width, height)
      } else if (scene.effect === 'tempest' && (kind === 'type' || kind === 'chapter' || kind === 'milestone' || kind === 'open' || kind === 'leave')) {
        tempestWriting(c, kind, t, width, height)
      } else if (kind === 'open' || kind === 'leave') {
        if (wind) portal(c, kind === 'open', width, height, t)
        else if (jietian) jietianGate(c, kind === 'open', width, height, t)
        else if (gates) gateTransition(c, kind === 'open', width, height, t)
        else if (scene.effect === 'magicStones') marGate(c, t, width, height, kind === 'leave')
        else if (scene.effect === 'requiem') turnBoard(c, kind === 'open', width, height, t)
        else if (scene.effect === 'berserk') ironTransition(c, kind === 'open', width, height, t)
        else if (huang) huangPage(c, kind === 'open', width, height, t)
        else if (danxin) mistGate(c, kind === 'open', width, height, t)
        else if (willow) willowTransition(c, kind === 'open', width, height, t)
        else if (scene.effect === 'shiYi') shiYiPage(c, kind === 'open', width, height, t)
        else if (mulberry) mulberryPage(c, kind === 'open', width, height, t)
        else if (scene.effect === 'twinShi') arenaTransition(c, kind === 'open', width, height, t)
        else if (scene.effect === 'sandBone') sandPage(c, kind === 'open', width, height, t)
        else turnPage(c, kind === 'open', width, height, t)
      } else if (jietian && kind === 'type') {
        writingPetal(c, width, height, t)
      } else if (scene.effect === 'requiem' && kind === 'type') {
        quill(c, t, width, height)
      } else if (scene.effect === 'paths' && kind === 'type') {
        writeEmbers(c, width, height, t)
      } else if (kind === 'chapter') {
        if (wind) quillWind(c, width, height, t)
        else marChapter(c, t, width, height)
      } else if (wind && kind === 'type') {
        writeWind(c, width, height, t)
      } else if (scene.effect === 'berserk' && kind === 'type') {
        forgeSpark(c, width, height, t)
      } else if (huang && kind === 'type') {
        rune(c, width, height, t)
      } else if (danxin && kind === 'type') {
        cinnabar(c, width, height, t)
      } else if (willow && kind === 'type') {
        willowBud(c, width, height, t)
      } else if (scene.effect === 'shiYi' && kind === 'type') {
        shiYiLetter(c, width, height, t)
      } else if (mulberry && kind === 'type') {
        mulberryWriting(c, width, height, t)
      } else if (scene.effect === 'twinShi' && kind === 'type') {
        boneGlyph(c, width, height, t)
      } else if (scene.effect === 'sandBone' && kind === 'type') {
        sandSeal(c, t, width, height)
      } else if (scene.effect === 'symbiosis' && (kind === 'nerve' || kind === 'type' || kind === 'milestone')) {
        writing(c, kind, t, width, height, full)
      } else if (scene.effect === 'water') {
        paintFujihana(c, artwork, kind, origin, width, height, full, t)
      } else if (storm) {
        drawStorm(c, storm, width, height, t * duration / 1000, full)
      } else if (arc && (kind === 'scene' || isGesture(kind))) {
        arc.draw(c, { kind, t, full, origin, width, height, slot: artwork.slot ?? 1, step, side })
      }
      c.restore()
      if (bijuu && full && kind !== 'type') addGlow(c)
      active.set(canvas, requestAnimationFrame(frame))
    }
    active.set(canvas, requestAnimationFrame(frame))
  }
  function respond(point: Point, kind: 'click' | FujihanaEffect, artwork: Scene, rect?: DOMRect) {
    draw(point, kind, rect, 0, 1, artwork)
  }
  function clearTrails() {
    for (const canvas of active.keys()) {
      if (canvas.dataset.response === 'dust') clear(canvas)
    }
  }
  function reset(keepGate = false) {
    for (const canvas of active.keys()) {
      const kind = canvas.dataset.response
      if (keepGate && (kind === 'open' || kind === 'leave')) continue
      clear(canvas)
    }
  }
  return { draw, respond, clearTrails, reset }
}
