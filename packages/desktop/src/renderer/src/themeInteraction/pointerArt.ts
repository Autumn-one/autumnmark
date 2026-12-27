import type { Cue, Scene } from '../themeExperience/registry'
import { addGlow, beastIndex, chapterSlot, durations as bijuuDuration } from './bijuu'
import { battleLayout, castTime, FireVolley, type Battle } from './sevenGods'
import { timings as shanksTimings } from './shanks/effects'
import { backdrop } from './moonLions/art'
import { prepareBattle } from './sevenGods/art'
import { circleDuration, turn, unit, type Design, type Phase } from './designs/motion'
import { beginTrailFrame, positionCanvas, responseCanvas, trailCanvas, type Point } from './canvas'
import { distance, type Loop } from './pointerPath'
import { BoneWave } from './boneSpurs/wheel'
import type { Pen } from './arcs/ink'
import { lifetime, type TengEffect } from './teng'
import { spellTiming } from './monv'
import { chargeTime, durations } from './madara'
import { moonCast } from './moon'
import { timing } from './danxin/gestures'
import { prepareTeng } from './teng/sprites'
import { prepareForest } from './pineInk/paint'
import { sunwardBurst } from './designs/sunward'
import { duration as mulberryDuration } from './fireMulberry/gestures'
import { eruptionDuration } from './marineford/sun'
import { duration as shisuiDuration, radius as shisuiRadius } from './shisui'
import { duration as crowDuration } from './itachi'
import { circleDuration as novaDuration } from './namek/nova'
import { gearDurations, leoBazooka } from './gearFourth'
import { youjiTimes } from './youji'
import { sixPathTimes } from './sixPaths'
import { gateDurations, type GateGesture } from './eightGates'
import { flightDuration, SwordFlight, swordTrail, tianyaCast } from './tianya/gestures'

type Effect = Exclude<keyof Design, 'selection'>
const crowRadius: Partial<Record<keyof typeof crowDuration, number>> = { charge: 274, dwell: 100, combo: 385, wheel: 250, flick: 325 }
type Paint = (c: Pen, elapsed: number, remaining: number, box: DOMRect) => void

// Each player owns its current surface, including during continuous wheel or drag gestures.
export function pointerArt(host: HTMLElement, design: Design, scene: Scene, full: boolean, play?: (cue: Cue) => void) {
  let active: { kind: Effect; canvas: HTMLCanvasElement; center: Point; frame: number; until: number } | undefined
  let fading: { animation: Animation; canvas: HTMLCanvasElement } | undefined
  const scale = full ? 1 : 0.72
  const youji = scene.effect === 'youji'
  const tempest = scene.effect === 'tempest'
  const requiem = scene.effect === 'requiem'
  const paths = scene.effect === 'paths'
  const wind = scene.effect === 'westWind'
  const gems = scene.effect === 'magicStones'
  const fire = scene.effect === 'fireOath'
  const shisui = scene.effect === 'shisui'
  const sharingan = shisui || scene.effect === 'crowMoon'
  const madara = scene.effect === 'madara'
  const mulberry = scene.effect === 'fireMulberry'
  const namek = scene.effect === 'kiSurge'
  const jietian = scene.effect === 'jietian'
  const danxin = scene.effect === 'danxin'
  const willow = scene.effect === 'willow'
  const pupils = scene.effect === 'doublePupils'
  const paneStage = scene.effect === 'youji' || scene.effect === 'sixPaths' || scene.effect === 'eightGates' || scene.effect === 'gearFourth'
  const paneTimings = scene.effect === 'youji' ? youjiTimes : scene.effect === 'gearFourth' ? gearDurations : scene.effect === 'sixPaths' ? sixPathTimes : gateDurations
  const shiYi = scene.effect === 'shiYi'
  const huang = scene.effect === 'huang'
  const duel = huang || pupils || shiYi || scene.effect === 'twinShi' || scene.effect === 'berserk'
  const sand = scene.effect === 'sandBone'
  const moon = scene.effect === 'soulPearl'
  const heaven = scene.effect === 'heavenWheel'
  const shanks = scene.effect === 'shanks'
  const bijuu = scene.effect === 'bijuu'
  const lions = scene.effect === 'moonLions'
  const kimimaro = scene.effect === 'ivoryDance'
  const seven = scene.effect === 'dragonSeal'
  let volley: FireVolley | undefined
  const tianya = scene.effect === 'moonBlade'
  let flight: SwordFlight | undefined
  let wave: BoneWave | undefined
  const count = full ? 24 : 14
  const gusts = new Set<Animation>()
  const teng = scene.effect === 'bloodMoon'
  const pine = scene.effect === 'pineMoon'
  if (teng) void prepareTeng()

  function clearFade() {
    if (!fading) return
    fading.animation.onfinish = null
    fading.animation.cancel()
    fading.canvas.remove()
    fading = undefined
  }

  function stop() {
    clearFade()
    if (!active) return
    cancelAnimationFrame(active.frame)
    for (const gust of gusts) gust.cancel()
    gusts.clear()
    active.canvas.remove()
    active = undefined
    volley = undefined
    wave = undefined
    flight = undefined
  }

  function animate(kind: Effect, center: Point, radius: number, duration: number, paint: Paint, translucentInk = false) {
    // A reversal should cross-fade the last frame without running two particle systems.
    if (youji && active && ((kind === 'circle' && active.kind === 'circle') ||
      (kind === 'arrival' && active.kind === 'departure'))) {
      const { canvas, frame } = active
      cancelAnimationFrame(frame)
      active = undefined
      clearFade()
      const animation = canvas.animate([{ opacity: canvas.style.opacity || '1' }, { opacity: 0 }], { duration: 340, fill: 'forwards' })
      fading = { canvas, animation }
      animation.onfinish = clearFade
    } else stop()
    const box = host.getBoundingClientRect()
    const followsPointer = (kimimaro || tianya || namek || paneStage) && kind === 'wheel'
    const left = Math.max(0, box.left, center.x - radius)
    const top = Math.max(0, box.top, center.y - radius)
    const width = Math.min(window.innerWidth, box.right, center.x + radius) - left
    const height = Math.min(window.innerHeight, box.bottom, center.y + radius) - top
    if (width <= 0 || height <= 0) return
    // Directional wheel gestures can reverse and move across the pane. Keep a fixed local surface.
    const pen = followsPointer
      ? trailCanvas(2 * radius, kind)
      : responseCanvas(width, height, kind, 1600000)
    if (!pen) return
    pen.canvas.dataset.design = scene.effect
    const brightEdge = (shanks || madara) && kind === 'arrival'
    if (youji || brightEdge || (shanks && kind === 'wheel') || lions || moon || wind || danxin || huang || shiYi) {
      pen.canvas.style.mixBlendMode = 'screen'
    }
    if (translucentInk) {
      // Composite the ink once so overlapping petals cannot obscure the writing underneath.
      pen.canvas.style.mixBlendMode = 'multiply'
      pen.canvas.style.opacity = full ? '0.85' : '0.68'
    }
    if (teng && kind === 'dwell') pen.canvas.style.mixBlendMode = 'lighten'
    if (!followsPointer) positionCanvas(pen, box, new DOMRect(left, top, width, height), { center, radius })
    pen.lineCap = 'round'
    pen.lineJoin = 'round'
    const start = performance.now()
    const layer = { kind, center, canvas: pen.canvas, frame: 0, until: start + duration }
    active = layer
    let lastTick = -1
    const frame = (now: number) => {
      const age = Math.max(0, now - start)
      const remaining = layer.until - now
      if (remaining <= 0) {
        stop()
        return
      }
      // A resting pointer can stay here for minutes, even on high refresh rate displays.
      if (kind === 'dwell' || (bijuu && kind === 'charge') || (huang && kind === 'wheel') || ((shisui || shanks || lions || moon || danxin || jietian || madara || namek || paneStage || mulberry) && (kind === 'circle' || kind === 'charge'))) {
        const tick = Math.floor(age / (1000 / (namek && !full ? 24 : 30)))
        if (tick === lastTick) {
          layer.frame = requestAnimationFrame(frame)
          return
        }
        lastTick = tick
      }
      if (followsPointer) {
        beginTrailFrame(pen, host, center, radius * 2)
      } else {
        pen.clearRect(0, 0, width, height)
        pen.save()
        pen.translate(center.x - left, center.y - top)
      }
      // Composite dense effects once so overlapping needles and plasma fade together.
      if (shanks || moon || namek || paneStage || madara || sharingan || jietian) {
        pen.canvas.style.opacity = String((full ? 1 : 0.76) * Math.min(1, age / 48, remaining / Math.min(300, duration * 0.31)))
      } else if (pine && kind === 'circle') {
        pen.canvas.style.opacity = String((full ? 1 : 0.8) * Math.min(1, age / 48, remaining / 390))
      } else if (translucentInk) {
        pen.globalAlpha = 0.94
      } else {
        pen.globalAlpha =
          (full ? 1 : 0.8) * Math.min(1, age / 55, remaining / Math.min(300, duration * 0.48))
      }
      paint(pen, age, remaining, box)
      pen.restore()
      if (bijuu && full && kind !== 'stroke') addGlow(pen)
      layer.frame = requestAnimationFrame(frame)
    }
    layer.frame = requestAnimationFrame(frame)
  }

  function shanksStage(kind: keyof typeof shanksTimings, point: Point, power = 1, direction = 1, angle = 0) {
    const duration = shanksTimings[kind]
    animate(kind, point, Infinity, kind === 'charge' ? Infinity : duration, (c, age, _, box) => {
      const left = Math.max(0, box.left)
      const top = Math.max(0, box.top)
      const width = Math.min(window.innerWidth, box.right) - left
      const height = Math.min(window.innerHeight, box.bottom) - top
      const t = unit(age / duration)
      design[kind](c, {
        viewport: { x: point.x - left, y: point.y - top, width, height, scale },
        t, a: kind === 'flick' ? angle : age / 1000, power, i: direction, accent: scene.primary
      })
    })
  }

  function stage(
    kind: Exclude<Effect, 'stroke' | 'wheel' | 'flick'>,
    point: Point,
    radius: number,
    duration: number,
    artwork = scene,
    power = 1,
    angle = 0,
    spin = 1
  ) {
    const resting = kind === 'dwell' && !bijuu && !moon && !paths && !tempest && !wind && !danxin && !gems && !duel && scene.effect !== 'symbiosis'
    const lifetime = kind === 'charge' || resting ? Infinity : duration
    const held = danxin && kind === 'release' ? performance.now() - chargeStart : 0
    const padding = pupils ? 2.25 : danxin && (kind === 'middle' || kind === 'release' || kind === 'circle') ? 2.4 : heaven && kind === 'middle' ? 1.48 : 1.2
    animate(kind, point, radius * padding, lifetime, (c, age) => {
      const t = unit(age / duration)
      let size = radius / 50
      if (kind === 'charge') size *= 0.5 + t * 0.5
      if (kind === 'dwell') size *= 1 + 0.04 * t * Math.sin(age / 520)
      c.rotate(angle)
      c.scale(size, size)
      const phase = {
        t,
        a: (spin * (age + held)) / 260,
        power: kind === 'charge' ? t : power,
        i: bijuu ? beastIndex(artwork.slot ?? 1) : 0,
        accent: artwork.primary
      }
      if (kind === 'combo' && power === 1 && t > 0.22 && !bijuu && !lions && !madara && !fire && !requiem && !paths && !tempest && !wind && !danxin && !gems && !duel && !willow && scene.effect !== 'symbiosis') {
        c.save()
        c.globalAlpha *= 0.58
        design.release(c, { ...phase, t: (t - 0.22) / 0.78 })
        c.restore()
      }
      design[kind](c, phase)
    })
    if (bijuu && active?.kind === kind) active.canvas.dataset.slot = String(artwork.slot ?? 1)
  }

  let chargeStart = 0
  let wheelDirection = 0

  function tengStage(kind: TengEffect, point: Point, power = 1) {
    void prepareTeng()
    const radius = kind === 'middle' ? Infinity : kind === 'dwell' ? 170 : 450 * scale
    const duration = lifetime[kind]
    const held = kind === 'release' ? performance.now() - chargeStart : 0
    animate(kind, point, radius, duration, (c, age, remaining, box) => {
      const left = Math.max(box.left, 0)
      const top = Math.max(box.top, 0)
      const width = Math.min(window.innerWidth, box.right) - left
      const height = Math.min(window.innerHeight, box.bottom) - top
      const size = Math.min(1.1 * scale, height / 456, width / 520)
      // Repeated ticks keep the struggle moving in the middle of its cycle.
      const elapsed = kind === 'wheel' ? Math.min(age, duration - remaining) : age
      design[kind](c, {
        viewport: { x: point.x - left, y: point.y - top, width, height, scale: size },
        t: unit(elapsed / duration),
        a: (held + age) / 260,
        power: kind === 'charge' ? unit(age / 1100) : power,
        i: kind === 'wheel' ? wheelDirection : 0,
        accent: scene.primary
      })
    })
  }

  function cast(kind: 'circle' | 'middle' | 'arrival' | 'departure', point: Point | Loop) {
    const spell = tianyaCast(host, kind, point, scale)
    if (spell) animate(kind, spell.center, spell.radius, spell.duration, spell.paint)
  }

  function spell(kind: keyof typeof spellTiming, point: Point, power = 1, angle = 0, direction = 1) {
    const box = host.getBoundingClientRect()
    const left = Math.max(0, box.left)
    const top = Math.max(0, box.top)
    const width = Math.min(window.innerWidth, box.right) - left
    const height = Math.min(window.innerHeight, box.bottom) - top
    if (width <= 0 || height <= 0) return
    const acrossPane = kind === 'arrival' || kind === 'departure' || kind === 'wheel'
    const duration = spellTiming[kind]
    const radius = { middle: 400, release: 455, charge: 208, circle: 308, combo: 244, dwell: 95, flick: 232,
      arrival: 0, departure: 0, wheel: 0 }[kind]
    const size = Math.min(radius * scale, width * 0.5, height * 0.5)
    const inset = kind === 'circle' || kind === 'middle' || kind === 'combo' ? size * 0.88 : 0
    const center = acrossPane ? { x: left + width / 2, y: top + height / 2 } : {
      x: Math.max(left + inset, Math.min(left + width - inset, point.x)),
      y: Math.max(top + inset, Math.min(top + height - inset, point.y))
    }
    const lifetime = kind === 'charge' ? Infinity : duration
    animate(kind, center, acrossPane ? Infinity : size * 1.24, lifetime, (c, age) => {
      if (!acrossPane) {
        c.rotate(angle)
        c.scale(size / 50, size / 50)
      }
      const t = unit(age / duration)
      design[kind](c, {
        viewport: { x: center.x - left, y: center.y - top, width, height, scale },
        t, a: age / 260, i: direction, power: kind === 'charge' ? t : power, accent: scene.primary
      })
    })
  }

  function namekStage(kind: Exclude<Effect, 'wheel' | 'circle' | 'stroke'>, point: Point, power = 1, angle = 0) {
    const duration = {
      charge: 1150, dwell: 2380, release: 1210, middle: 1270, combo: 2190, flick: 850, arrival: 970, departure: 970
    }[kind]
    const lifetime = kind === 'charge' || kind === 'dwell' ? Infinity : duration
    const radius = kind === 'dwell' ? 86 : kind === 'charge' ? 154 : 258
    animate(kind, point, radius * scale, lifetime, (c, age) => {
      c.scale(scale, scale)
      c.rotate(angle)
      design[kind](c, { t: unit(age / duration), a: age / 260, power, i: 0, accent: scene.primary })
    })
  }

  function sharinganStage(kind: keyof typeof crowDuration, point: Point, power = 1, direction = 1, angle = 0) {
    const timings = shisui ? shisuiDuration : crowDuration
    let duration = timings[kind]
    if (shisui && kind === 'middle' && direction < 0) duration = 1750
    if (shisui && kind === 'combo' && power < 1) duration = 740
    const lifetime = kind === 'charge' ? Infinity : duration
    const radius = (shisui ? shisuiRadius : crowRadius)[kind] ?? Infinity
    animate(kind, point, radius * scale, lifetime, (c, age, _, box) => {
      const left = Math.max(box.left, 0)
      const top = Math.max(box.top, 0)
      const width = Math.min(window.innerWidth, box.right) - left
      const height = Math.min(window.innerHeight, box.bottom) - top
      design[kind](c, {
        viewport: { x: point.x - left, y: point.y - top, width, height, scale },
        t: unit(age / duration), a: kind === 'charge' ? age / 1000 : angle,
        i: direction, power, accent: scene.primary
      })
    })
    // Preserve the iris's black ink while letting the luminous slashes shine through the text.
    if (shisui && active?.kind === kind && (kind === 'middle' || kind === 'combo' || kind === 'flick' ||
      kind === 'wheel' || kind === 'arrival' || (kind === 'release' && power < 1))) {
      active.canvas.style.mixBlendMode = 'screen'
    }
  }

  function mulberryStage(kind: keyof typeof mulberryDuration, point: Point, strength = 1, angle = 0, direction = 1) {
    const duration = mulberryDuration[kind]
    const lifetime = kind === 'charge' ? Infinity : duration
    const box = host.getBoundingClientRect()
    const left = Math.max(0, box.left)
    const top = Math.max(0, box.top)
    const width = Math.min(window.innerWidth, box.right) - left
    const height = Math.min(window.innerHeight, box.bottom) - top
    if (width <= 0 || height <= 0) return
    const pane = kind === 'wheel' || kind === 'arrival' || kind === 'departure'
    const size = Math.min(width / 1080, height / 770, 1.25) * scale
    const zoom = pane || kind === 'circle' ? size : Math.min(1, Math.max(0.54, size))
    let center = point
    if (pane) {
      center = { x: left + width / 2, y: top + height / 2 }
    } else if (kind === 'circle') {
      // Leave room for both wingtips when the loop grazes the edge of a split pane.
      center = {
        x: Math.min(left + width - 475 * zoom, Math.max(left + 475 * zoom, point.x)),
        y: Math.min(top + height - 320 * zoom, Math.max(top + 365 * zoom, point.y))
      }
    }
    const radius = kind === 'charge' ? 280 * zoom : kind === 'dwell' ? 255 * zoom
      : kind === 'combo' ? 320 * zoom : Infinity
    animate(kind, center, radius, lifetime, (c, age) => {
      const t = unit(age / duration)
      if (kind === 'circle') {
        c.fillStyle = full ? '#10081699' : '#10081652'
        c.fillRect(left - center.x, top - center.y, width, height)
      }
      c.scale(zoom, zoom)
      c.globalCompositeOperation = 'lighter'
      design[kind](c, {
        viewport: { width: width / zoom, height: height / zoom, x: (center.x - left) / zoom, y: (center.y - top) / zoom, scale: zoom },
        t, a: kind === 'charge' ? age / 1000 : angle, i: direction,
        power: kind === 'charge' ? t : strength, accent: scene.primary
      })
    })
  }

  function drawInPane(kind: GateGesture | 'bazooka', point: Point | Loop, power = 1, angle = 0, spin = 1) {
    const circle = youji && kind === 'circle'
    const duration = kind === 'bazooka' ? leoBazooka.duration : circle && spin < 0 ? youjiTimes.reverseCircle : paneTimings[kind]
    const draw = kind === 'bazooka' ? leoBazooka.draw : design[kind]
    const radius = kind === 'wheel' ? 258 * scale : Infinity
    let last = 0
    let flow = 0
    let swirl = 0
    let envelope = 0
    animate(kind === 'bazooka' ? 'middle' : kind, point, radius, kind === 'charge' ? Infinity : duration, (c, age, remaining, box) => {
      const left = Math.max(box.left, 0)
      const top = Math.max(box.top, 0)
      let viewport = {
        x: point.x - left, y: point.y - top, width: Math.min(window.innerWidth, box.right) - left,
        height: Math.min(window.innerHeight, box.bottom) - top, scale
      }
      if (kind === 'wheel') {
        // Keep vertical rise and signed rotation advancing while the envelope holds during sustained scrolling.
        const dt = Math.min(50, Math.max(0, age - last))
        last = age
        flow += dt / duration
        swirl += wheelDirection * (dt / duration)
        const target = unit(Math.min(age, Math.max(duration * 0.35, duration - remaining)) / duration)
        envelope = target < envelope ? Math.max(target, envelope - (dt / duration) * 3) : target
        c.translate(point.x, point.y)
        viewport = { x: radius, y: radius, width: radius * 2, height: radius * 2, scale: 1 }
        design.wheel(c, {
          viewport, t: envelope, a: swirl, flow, power, i: wheelDirection, accent: scene.primary
        })
        return
      }
      draw(c, {
        viewport, t: unit(age / duration), a: circle || kind === 'flick' ? angle : age / 260,
        loopRadius: 'radius' in point ? point.radius : undefined,
        power, i: spin, accent: scene.primary
      })
    })
    if (circle && active) active.canvas.dataset.direction = spin < 0 ? 'counterclockwise' : 'clockwise'
  }

  function danxinStage(kind: 'charge' | 'release' | 'middle' | 'circle' | 'combo', point: Point, power = 1, spin = 1) {
    const box = host.getBoundingClientRect()
    const left = Math.max(0, box.left)
    const right = Math.min(window.innerWidth, box.right)
    const top = Math.max(0, box.top)
    const bottom = Math.min(window.innerHeight, box.bottom)
    const radius = Math.min(320, (right - left) / 2.35, (bottom - top) / 2.35) * scale
    if (radius <= 0) return
    const center = {
      x: Math.max(left + radius, Math.min(right - radius, point.x)),
      y: Math.max(top + radius, Math.min(bottom - radius, point.y))
    }
    stage(kind, center, radius, timing[kind], scene, power, 0, spin)
  }

  function moonStage(kind: Parameters<typeof moonCast>[1], point: Point, strength = 1, direction = 1) {
    const cast = moonCast(host, kind, point, scale, strength, direction)
    if (cast) animate(kind, cast.center, cast.radius, cast.duration, cast.paint)
  }

  function charge(point: Point, art: Scene) {
    if (shanks) {
      shanksStage('charge', point)
      return
    }
    if (bijuu) {
      stage('charge', point, 327 * scale, 1100, art)
      return
    }
    if (lions) {
      stage('charge', point, 215 * scale, 1100, art)
      return
    }
    if (moon) {
      moonStage('charge', point)
      return
    }
    if (jietian) {
      spell('charge', point)
      return
    }
    if (sharingan) {
      sharinganStage('charge', point)
      return
    }
    if (mulberry) {
      mulberryStage('charge', point)
      return
    }
    if (paneStage) {
      drawInPane('charge', point)
      return
    }
    if (namek) {
      namekStage('charge', point)
      return
    }
    if (teng) {
      chargeStart = performance.now()
      tengStage('charge', point)
      return
    }
    if (danxin) {
      chargeStart = performance.now()
      danxinStage('charge', point)
      return
    }
    stage('charge', point, (pupils ? 194 : wind ? 124 : 100) * scale, madara ? chargeTime : 1100, art)
  }

  function madaraCast(kind: 'release' | 'middle' | 'circle', point: Point | Loop, power = 1) {
    const duration = durations[kind]
    const loop = 'spin' in point ? point : undefined
    const path = loop?.trace?.map(p => ({ x: p.x - point.x, y: p.y - point.y }))
    const radius = full ? Infinity : kind === 'middle' ? 420 : Math.max(310, (loop?.radius ?? 0) * 1.65)
    animate(kind, point, radius, duration, (c, age, remaining, box) => {
      const left = Math.max(box.left, 0, point.x - radius)
      const top = Math.max(box.top, 0, point.y - radius)
      const width = Math.min(box.right, window.innerWidth, point.x + radius) - left
      const height = Math.min(box.bottom, window.innerHeight, point.y + radius) - top
      design[kind](c, {
        t: age / duration, a: loop?.origin ?? age / 260, power, i: loop?.spin ?? 0, path, accent: scene.primary,
        viewport: { x: point.x - left, y: point.y - top, width, height, scale }
      })
    })
  }

  function battle(kind: Battle, point: Point, direction: number, radius = 0) {
    const layout = battleLayout(host.getBoundingClientRect(), kind, full, radius)
    if (!layout) return
    void prepareBattle()
    const now = performance.now()
    const nextVolley = kind === 'wheel' ? new FireVolley(now, direction) : undefined
    const duration = castTime[kind]
    animate(kind, layout.center, Infinity, duration, (c, age) => {
      layout.place(c, point)
      const t = nextVolley ? nextVolley.progress(now + age) : unit(age / duration)
      design[kind](c, { t, i: direction, power: scale, a: 0, accent: scene.primary })
    })
    if (active) {
      volley = nextVolley
      play?.(kind)
    }
  }

  function burst(kind: 'release' | 'middle' | 'combo', point: Point, strength: number, art: Scene, angle = 0, alternate = false) {
    if (shanks) {
      shanksStage(kind, point, strength)
      return
    }
    if (bijuu) {
      const radius = kind === 'release' ? 196 + strength * 236 : kind === 'combo' ? 376 : 310
      stage(kind, point, radius * scale, kind === 'release' ? 1386 : bijuuDuration[kind], art, strength)
      return
    }
    if (lions) {
      if (kind === 'release' && strength === 1) {
        const box = host.getBoundingClientRect()
        const center = { x: box.left + box.width / 2, y: box.top + box.height / 2 }
        animate(kind, center, Infinity, 1040, (c, age) => {
          const t = age / 1040
          const size = Math.min(box.width / 100, box.height / 60)
          c.scale(size, size)
          design.release(c, { t, a: age / 260, power: 1, i: 0, accent: art.primary })
        })
        if (active?.kind === 'release') {
          active.canvas.style.mixBlendMode = 'normal'
          backdrop(active.canvas, 'portrait')
        }
      } else if (kind === 'middle') {
        const reach = 302 * scale
        const anchor = { x: point.x + Math.cos(angle) * reach * 0.68, y: point.y + Math.sin(angle) * reach * 0.68 }
        stage(kind, anchor, reach, 540, art, 1, angle)
      } else {
        stage(kind, point, (kind === 'combo' ? 136 : 240 + 208 * strength) * scale, 680, art, strength)
      }
      return
    }
    if (moon) {
      moonStage(kind, point, strength)
      return
    }
    if (seven && kind === 'middle') {
      battle(kind, point, 1)
      return
    }
    if (jietian) {
      spell(kind, point, strength)
      return
    }
    if (sharingan) {
      sharinganStage(kind, point, strength, alternate ? -1 : 1)
      return
    }
    if (mulberry) {
      mulberryStage(kind, point, strength)
      return
    }
    if (paneStage) {
      const bazooka = scene.effect === 'gearFourth' && kind === 'middle' && alternate
      drawInPane(bazooka ? 'bazooka' : kind, point, strength)
      return
    }
    if (namek) {
      namekStage(kind, point, strength)
      return
    }
    if (madara && kind !== 'combo') {
      madaraCast(kind, point, strength)
      return
    }
    if (danxin) {
      danxinStage(kind, point, strength)
      return
    }
    if (tianya && kind === 'middle') {
      cast(kind, point)
      return
    }
    if (scene.effect === 'lionGuard' && kind !== 'release') {
      const previous = active?.kind === 'combo' ? active : undefined
      const { radius, duration, paint } = sunwardBurst(kind, strength, full, point, previous)
      animate(kind, point, radius, duration, paint, true)
      return
    }
    if (teng && kind !== 'combo') {
      tengStage(kind, point, strength)
      return
    }
    if (huang) {
      const reach = kind === 'release' ? 224 + strength * 239 : kind === 'middle' ? 277 : 235
      stage(kind, point, scale * reach, kind === 'middle' ? 1410 : 1630, art, strength)
      return
    }
    if (willow) {
      const reach = kind === 'release' ? 215 + strength * 245 : kind === 'middle' ? 135 : 157
      const duration = kind === 'release' ? 880 : kind === 'middle' ? 960 : 810
      stage(kind, point, scale * reach, duration, art, strength)
      return
    }
    if (shiYi) {
      const reach = kind === 'release' ? 159 + strength * 163 : kind === 'middle' ? 278 : 196
      stage(kind, point, scale * reach, kind === 'middle' ? 2550 : 1610, art, strength)
      return
    }
    if (wind) {
      const radius = kind === 'release' ? 190 + 160 * strength : kind === 'middle' ? 244 : 160
      const duration = { release: 920, middle: 620, combo: 720 }[kind]
      stage(kind, point, scale * radius, duration, art, strength)
      return
    }
    if (pupils) {
      const radius = kind === 'release' ? 135 + 176 * strength : kind === 'middle' ? 273 : 196
      const duration = kind === 'middle' ? 2380 : kind === 'release' ? 1920 : 1550
      stage(kind, point, radius * scale, duration, art, strength)
      return
    }
    if (sand) {
      const reach = kind === 'release' ? 160 + strength * 145 : kind === 'middle' ? 242 : 216
      stage(kind, point, scale * reach, 1680, art, strength)
      return
    }
    const radius = scale * (kind === 'middle' ? 171 : 74 + 78 * strength)
    stage(kind, point, radius, 850 + strength * 550, art, strength)
  }

  function circle(point: Loop) {
    if (shanks) {
      shanksStage('circle', point, point.radius / 140, point.spin)
      return
    }
    if (bijuu) {
      const radius = Math.min(328, Math.max(186, point.radius * 2.5))
      stage('circle', point, radius * scale, bijuuDuration.circle, scene, 1, 0, point.spin)
      return
    }
    if (lions) {
      const box = host.getBoundingClientRect()
      const radius = Math.min(box.width * 0.49, box.height * 0.72, 460, Math.max(135, point.radius * 2.1))
      stage('circle', point, radius * scale, 960, scene, 1, 0, point.spin)
      return
    }
    if (moon) {
      moonStage('circle', point, 1, point.spin)
      return
    }
    if (seven) {
      battle('circle', point, point.spin, point.radius)
      return
    }
    if (jietian) {
      spell('circle', point, 1, 0, point.spin)
      return
    }
    if (sharingan) {
      sharinganStage('circle', point, point.radius, point.spin)
      return
    }
    if (madara) {
      madaraCast('circle', point)
      return
    }
    if (mulberry) {
      mulberryStage('circle', point, unit(point.radius / 150), point.origin, point.spin)
      return
    }
    if (pupils) {
      const radius = Math.min(312, Math.max(176, point.radius * 1.6)) * scale
      stage('circle', point, radius, 2950, scene, 1, 0, point.spin)
      return
    }
    if (paneStage) {
      drawInPane('circle', point, 1, point.origin, point.spin)
      return
    }
    if (danxin) {
      danxinStage('circle', point, 1, point.spin)
      return
    }
    if (namek || fire) {
      const duration = namek ? novaDuration : eruptionDuration
      const path = point.trace?.map(p => ({ x: p.x - point.x, y: p.y - point.y }))
      animate('circle', point, Infinity, duration, (c, age, _, box) => {
        const left = Math.max(box.left, 0)
        const top = Math.max(box.top, 0)
        const width = Math.min(window.innerWidth, box.right) - left
        const height = Math.min(window.innerHeight, box.bottom) - top
        const size = namek ? point.radius * scale : Math.min(width, height) / 360 * scale * (0.86 + 0.14 * unit(point.radius / 110))
        design.circle(c, {
          path, viewport: { x: point.x - left, y: point.y - top, width, height, scale: size },
          t: age / duration, a: point.origin, i: point.spin, power: full ? 1 : 0.42, accent: scene.primary
        })
      })
      return
    }
    if (tianya) {
      cast('circle', point)
      return
    }
    if (kimimaro) {
      // Fit the tilted forest in the visible pane while keeping the traced direction and starting angle.
      const box = host.getBoundingClientRect()
      const left = Math.max(0, box.left)
      const top = Math.max(0, box.top)
      const right = Math.min(window.innerWidth, box.right)
      const bottom = Math.min(window.innerHeight, box.bottom)
      const size = Math.min((right - left) / 506, (bottom - top) / 506, Math.max(0.56, point.radius / 145)) * scale
      if (size <= 0) return
      const radius = 245 * size
      const center = {
        x: Math.max(left + radius, Math.min(right - radius, point.x)),
        y: Math.max(top + radius, Math.min(bottom - radius, point.y))
      }
      const duration = 2610
      animate('circle', center, radius, duration, (c, age) => {
        c.scale(size, size)
        design.circle(c, { t: age / duration, a: point.origin, i: point.spin, power: 1, accent: scene.primary })
      })
      return
    }
    if (huang) {
      const box = host.getBoundingClientRect()
      const radius = Math.min(404, box.width * 0.47, box.height * 0.7, Math.max(222, point.radius * 2.4))
      stage('circle', point, radius * scale, 2380, scene, 1, 0, point.spin)
      return
    }
    if (willow) {
      const box = host.getBoundingClientRect()
      const radius = Math.min(285, box.width * 0.46, box.height * 0.46, Math.max(146, point.radius * 2.1))
      stage('circle', point, radius * scale, circleDuration, scene, 1, 0, point.spin)
      return
    }
    if (wind) {
      const radius = scale * Math.min(298, Math.max(158, point.radius * 1.64))
      stage('circle', point, radius, 1180, scene, 1, 0, point.spin)
      return
    }
    if (pine) void prepareForest()
    if (shiYi) {
      stage('circle', point, Math.min(330, Math.max(200, point.radius * 1.75)) * scale, 2650, scene, 1, 0, point.spin)
      return
    }
    const radius = pine
      ? Math.min(226, Math.max(89, point.radius * 1.76))
      : Math.min(195, Math.max(60, point.radius * 1.18))
    stage('circle', point, radius, circleDuration, scene, 1, 0, point.spin)
  }

  function flick(landing: Point, angle: number) {
    if (shanks) {
      shanksStage('flick', landing, 1, 1, angle)
      return
    }
    if (bijuu) {
      const slot = chapterSlot(host, landing.y)
      const size = Math.min(.91 * scale, host.clientWidth / 654, host.clientHeight / 478)
      const center = { x: landing.x - 213 * size * Math.cos(angle), y: landing.y - 213 * size * Math.sin(angle) }
      animate('flick', center, 466 * size, 997, (c, age) => {
        c.rotate(angle)
        c.scale(size / .14, size / .14)
        design.flick(c, { t: age / 997, i: beastIndex(slot), power: 1, accent: scene.primary, a: angle })
      })
      if (active?.kind === 'flick') active.canvas.dataset.slot = String(slot)
      return
    }
    if (moon) {
      moonStage('flick', landing, 1, Math.cos(angle) > 0 ? -1 : 1)
      return
    }
    if (jietian) {
      spell('flick', landing, 1, angle)
      return
    }
    if (sharingan) {
      sharinganStage('flick', landing, 1, 1, angle)
      return
    }
    if (mulberry) {
      mulberryStage('flick', landing, 1, angle)
      return
    }
    if (paneStage) {
      drawInPane('flick', landing, 1, angle)
      return
    }
    if (namek) {
      namekStage('flick', landing, 1, angle)
      return
    }
    if (kimimaro) {
      const size = 0.88 * scale
      // The spear tip reaches x = 144 in local coordinates at full extension.
      const center = {
        x: landing.x - 144 * size * Math.cos(angle),
        y: landing.y - 144 * size * Math.sin(angle)
      }
      const duration = 820
      animate('flick', center, 350 * size, duration, (c, age) => {
        c.rotate(angle)
        c.scale(size, size)
        design.flick(c, { t: age / duration, a: age / 260, i: 0, power: 1, accent: scene.primary })
      })
      return
    }
    const duration = danxin ? timing.flick : wind ? 300 : willow ? 450 : 620
    animate('flick', landing, 220 * scale, duration, (c, age) => {
      const progress = unit(age / duration)
      if (danxin || wind || heaven || gems || duel || fire || willow) {
        c.rotate(angle)
        c.scale(1.44 * scale, 1.44 * scale)
        c.translate(-36, 0)
        design.flick(c, { t: progress, a: age / 260, power: 1, i: 0, accent: scene.primary })
        return
      }
      const gather = unit((progress - 0.22) / 0.78)
      const size = 2 * scale * (1 - gather * gather * (3 - 2 * gather))
      c.rotate(angle)
      c.scale(size, size)
      // The theme's flight ends near x = 40 in stage units. Contract the tail around that endpoint.
      c.translate(-40, 0)
      design.flick(c, {
        t: 1 - (1 - progress) ** 1.6,
        a: age / 260,
        power: 1,
        i: 0,
        accent: scene.primary
      })
    })
  }

  function stroke(points: Point[], art: Scene) {
    animate('stroke', { x: 0, y: 0 }, Infinity, Infinity, (c, age, remaining) => {
      if (tianya) {
        swordTrail(c, points, age / 1000, scale)
        return
      }
      if (sharingan) {
        design.stroke(c, { path: points, t: unit(age / 300), a: age / 920, power: scale, i: 0, accent: art.primary })
        return
      }
      if (shanks || danxin || jietian || namek || paneStage || pupils || huang) {
        design.stroke(c, { path: points, t: unit(age / 300), a: age / 260, power: scale, i: 0, accent: art.primary })
        return
      }
      if (mulberry) {
        design.stroke(c, { path: points, t: 1 - unit(remaining / 540), a: age / 1000, power: scale, i: 0, accent: art.primary })
        return
      }
      const fade = 1 - unit(remaining / 540)
      const f: Phase = {
        t: unit(age / 300),
        a: age / 240,
        power: 1 - fade,
        i: 0,
        accent: art.primary
      }
      // Sample by length so a slow mouse doesn't stack motifs and a fast one doesn't leave gaps.
      const spacing = 32 * scale
      let next = 0
      for (let i = 1; i < points.length; i++) {
        const start = points[i - 1]
        const end = points[i]
        const span = distance(start, end)
        const angle = Math.atan2(end.y - start.y, end.x - start.x)
        if (bijuu || lions || duel || paths || requiem || heaven || scene.effect === 'symbiosis') {
          c.save()
          c.translate(start.x, start.y)
          c.rotate(angle)
          c.scale(span / 32, scale * i / points.length)
          design.stroke(c, paths || requiem ? { ...f, i } : f)
          c.restore()
          continue
        }
        while (next < span && f.i < 128) {
          c.save()
          c.translate(
            start.x + Math.cos(angle) * next,
            start.y + Math.sin(angle) * next - fade * (8 + (f.i % 9))
          )
          c.rotate(angle + fade * Math.sin(f.i))
          c.scale(scale * (1 - fade), scale * (1 - fade))
          design.stroke(c, f)
          c.restore()
          next += spacing
          f.i++
        }
        next -= span
      }
    })
  }

  function finishStroke() {
    if (active?.kind === 'stroke') active.until = performance.now() + 540
  }

  function dwell(point: Point) {
    if (shanks) {
      shanksStage('dwell', point)
      return
    }
    if (bijuu) {
      stage('dwell', point, 157 * scale, bijuuDuration.dwell)
      return
    }
    if (jietian) {
      spell('dwell', point)
      return
    }
    if (sharingan) {
      sharinganStage('dwell', point)
      return
    }
    if (mulberry) {
      mulberryStage('dwell', point)
      return
    }
    if (paneStage) {
      drawInPane('dwell', point)
      return
    }
    if (namek) {
      namekStage('dwell', point)
      return
    }
    if (teng) {
      tengStage('dwell', point)
      return
    }
    stage('dwell', point, (pupils ? 54 : 96) * scale, danxin ? timing.dwell : wind ? 680 : gems ? 1420 : 2320)
  }

  function withdraw() {
    if (active?.kind !== 'dwell') return
    if (teng) active.until = Math.min(active.until, performance.now() + 230)
    else stop()
  }

  function edge(kind: 'arrival' | 'departure', point: Point) {
    if (shanks) {
      shanksStage(kind, point)
      return
    }
    if (jietian) {
      spell(kind, point)
      return
    }
    if (sharingan) {
      sharinganStage(kind, point)
      return
    }
    if (mulberry) {
      mulberryStage(kind, point)
      return
    }
    if (paneStage) {
      drawInPane(kind, point)
      return
    }
    if (tianya) {
      cast(kind, point)
      return
    }
    const box = host.getBoundingClientRect()
    const x = Math.max(box.left, Math.min(box.right, point.x))
    const y = Math.max(box.top, Math.min(box.bottom, point.y))
    if (shiYi) {
      const radius = Math.min(268, box.width / 2, box.height / 2) * scale
      const center = {
        x: Math.max(box.left + radius, Math.min(box.right - radius, x)),
        y: Math.max(box.top + radius, Math.min(box.bottom - radius, y))
      }
      stage(kind, center, radius, kind === 'arrival' ? 2080 : 1720)
      return
    }
    if (gems || wind) {
      const inset = Math.min((wind ? 148 : 86) * scale, box.width / 2, box.height / 2)
      const center = {
        x: Math.max(box.left + inset, Math.min(box.right - inset, x)),
        y: Math.max(box.top + inset, Math.min(box.bottom - inset, y))
      }
      if (wind) stage(kind, center, 168 * scale, kind === 'arrival' ? 840 : 540)
      else stage(kind, center, 100 * scale, 1180)
      return
    }
    if (huang) {
      const radius = Math.min(316 * scale, box.width * 0.46, box.height * 0.5)
      const center = {
        x: box.left + box.width / 2,
        y: kind === 'arrival' ? box.top + radius * 0.62 : box.bottom - radius * 0.62
      }
      stage(kind, center, radius, kind === 'arrival' ? 2140 : 1590)
      return
    }
    if (willow || danxin) {
      const width = Math.min(window.innerWidth, box.right) - Math.max(0, box.left)
      const height = Math.min(window.innerHeight, box.bottom) - Math.max(0, box.top)
      const depth = Math.min(width * scale / 3, height * 0.43)
      const center = {
        x: Math.max(0, box.left) + width / 2,
        y: kind === 'arrival' ? Math.max(0, box.top) + depth / 2 : Math.min(window.innerHeight, box.bottom) - depth / 2
      }
      stage(kind, center, depth * (danxin ? 1.08 : 1.5), danxin ? timing[kind] : kind === 'arrival' ? 1200 : 900)
      return
    }
    if (sand) {
      const width = Math.min(window.innerWidth, box.right) - Math.max(0, box.left)
      const height = Math.min(window.innerHeight, box.bottom) - Math.max(0, box.top)
      const center = { x: Math.max(0, box.left) + width / 2, y: Math.min(window.innerHeight, box.bottom) }
      const depth = Math.min(height, width * 0.34 * scale)
      animate(kind, center, width / 2, 1510, (c, age) => {
        c.beginPath()
        c.rect(-width / 2, -depth, width, depth)
        c.clip()
        c.scale(width / 800, depth / 272)
        design[kind](c, { t: age / 1510, a: age / 260, i: 0, power: 1, accent: scene.primary })
      })
      return
    }
    if (bijuu || madara || duel || paths || tempest || requiem || heaven || kimimaro || fire || namek || scene.effect === 'symbiosis') {
      // Anchor to the crossed edge even if the first sample is already well inside the pane.
      const edges = [
        { distance: x - box.left, angle: 0 },
        { distance: box.right - x, angle: Math.PI },
        { distance: y - box.top, angle: Math.PI / 2 },
        { distance: box.bottom - y, angle: -Math.PI / 2 }
      ]
      const nearest = edges.reduce((a, b) => a.distance <= b.distance ? a : b)
      if (bijuu) {
        const size = Math.min(.68 * scale, box.width / 650, box.height / 520)
        const shift = 243 * size - nearest.distance
        const center = {
          x: Math.max(box.left + 165 * size, Math.min(box.right - 165 * size, x + shift * Math.cos(nearest.angle))),
          y: Math.max(box.top + 165 * size, Math.min(box.bottom - 165 * size, y + shift * Math.sin(nearest.angle)))
        }
        const art = { ...scene, slot: chapterSlot(host, y) }
        stage(kind, center, size * 50 / .15, kind === 'arrival' ? 1070 : 980, art, 1, nearest.angle)
        return
      }
      if (namek) {
        const shift = (kind === 'arrival' ? 156 : 4) * scale - nearest.distance
        const anchor = { x: x + Math.cos(nearest.angle) * shift, y: y + Math.sin(nearest.angle) * shift }
        namekStage(kind, anchor, 1, nearest.angle)
        return
      }
      const offset = heaven ? (kind === 'arrival' ? 20 : 56) : 88
      const duration = heaven ? (kind === 'arrival' ? 820 : 880) : 1140
      const radius = scene.effect === 'symbiosis' ? 56 : 102
      const inset = (scene.effect === 'symbiosis' ? 48 : offset) * scale - nearest.distance
      const center = { x: x + Math.cos(nearest.angle) * inset, y: y + Math.sin(nearest.angle) * inset }
      const upright = scene.effect === 'berserk' || (madara && kind === 'departure') || pupils
      stage(kind, center, radius * scale, duration, scene, 1, upright ? 0 : nearest.angle)
      return
    }
    if (teng) {
      tengStage(kind, { x, y })
      return
    }
    const angle = Math.atan2(box.top + box.height / 2 - y, box.left + box.width / 2 - x)
    const center = { x: x + Math.cos(angle) * 88 * scale, y: y + Math.sin(angle) * 88 * scale }
    stage(kind, center, 102 * scale, 1140, scene, 1, angle)
  }

  let vx = 0
  let vy = 0
  let lastGust = -Infinity
  function stirMargins(now: number) {
    if (now - lastGust < 280) return
    lastGust = now
    const particles = host.querySelectorAll(
      '.theme-motion-scene .am-air > :is(.am-fall, .am-dot, .am-glint, .am-bell-rain, .am-ember)'
    )
    for (let i = 0; i < Math.min(particles.length, count); i++) {
      const reach = (22 + (i % 7) * 6) * scale
      const dx = (vx + vy * 0.26 * Math.sin(i)) * reach
      const dy = (vy + vx * 0.26 * Math.cos(i)) * reach
      const gust = particles[i].animate(
        [
          { translate: '0 0' },
          { translate: dx + 'px ' + dy + 'px', offset: 0.32 },
          { translate: '0 0' }
        ],
        { duration: 720, easing: 'ease-out', composite: 'add' }
      )
      gusts.add(gust)
      gust.onfinish = () => gusts.delete(gust)
    }
  }

  let wheelPower = 0
  let blade: Point
  function wheel(point: Point, dx: number, dy: number) {
    if (shanks) {
      const direction = Math.sign(dy || dx)
      if (active?.kind === 'wheel' && wheelDirection === direction && active.until - performance.now() > 400) return
      wheelDirection = direction
      shanksStage('wheel', point, 1, direction)
      return
    }
    if (bijuu) {
      const direction = Math.sign(dy || dx)
      if (active?.kind === 'wheel' && direction === wheelDirection && active.until - performance.now() > 360) return
      wheelDirection = direction
      animate('wheel', point, 227 * scale, 1100, (c, age) => {
        c.scale(4 * scale, 4 * scale)
        design.wheel(c, { t: age / 1100, i: 0, power: 1, accent: scene.primary, a: direction })
      })
      return
    }
    if (huang) {
      blade = point
      wheelDirection = Math.sign(dy)
      const duration = 1050
      const impulse = unit(Math.abs(dy) / 230)
      if (active?.kind === 'wheel') {
        active.until = performance.now() + duration
        wheelPower = unit(wheelPower + impulse)
        return
      }
      wheelPower = impulse
      const box = host.getBoundingClientRect()
      const x = Math.max(0, box.left)
      const y = Math.max(0, box.top)
      const width = Math.min(window.innerWidth, box.right) - x
      const height = Math.min(window.innerHeight, box.bottom) - y
      const column = host.querySelector('.mu-container')
      const inset = column ? column.getBoundingClientRect().left - x + parseFloat(getComputedStyle(column).paddingLeft) : 0
      const margin = Math.min(160, Math.max(22, inset || width * 0.055))
      let last = 0
      let travel = 0
      animate('wheel', { x, y }, Infinity, duration, (c, age, remaining) => {
        const dt = Math.min(70, age - last)
        last = age
        wheelPower *= Math.exp(-dt / 215)
        travel += wheelDirection * dt * (0.0018 + wheelPower * 0.0047)
        design.wheel(c, {
          viewport: { x: blade.x - x, y: blade.y - y, width, height, scale, margin },
          t: remaining / duration, a: travel, power: wheelPower, i: wheelDirection, accent: scene.primary
        })
      })
      return
    }
    if (jietian) {
      const direction = Math.sign(dy || dx)
      if (active?.kind !== 'wheel' || direction !== wheelDirection) {
        wheelDirection = direction
        spell('wheel', point, 1, 0, direction)
      }
      return
    }
    if (seven) {
      if (active?.kind === 'middle') return
      const now = performance.now()
      const delta = dy || dx
      const direction = Math.sign(delta)
      if (active && volley?.canAccelerate(now, direction)) {
        volley.accelerate(now, delta)
        active.until = volley.until
      } else {
        battle('wheel', point, direction)
      }
      return
    }
    if (sharingan) {
      const direction = Math.sign(dy || dx)
      if (active?.kind !== 'wheel' || direction !== wheelDirection || active.until - performance.now() < (shisui ? 85 : 460)) {
        wheelDirection = direction
        sharinganStage('wheel', point, 1, direction, -0.52)
      }
      return
    }
    if (mulberry) {
      const direction = Math.sign(dy || dx)
      if (active?.kind !== 'wheel' || wheelDirection !== direction || active.until - performance.now() < 360) {
        wheelDirection = direction
        mulberryStage('wheel', point, 1, 0, direction)
      }
      return
    }
    if (paneStage) {
      wheelDirection = Math.sign(dy || dx) || 1
      if (active?.kind === 'wheel') {
        active.center.x = point.x
        active.center.y = point.y
        active.until = performance.now() + paneTimings.wheel
      } else {
        drawInPane('wheel', point)
      }
      return
    }
    if (namek) {
      const now = performance.now()
      const decay = 810
      const previous = active?.kind === 'wheel' ? active : undefined
      const idle = previous ? decay - (previous.until - now) : Infinity
      const power = idle < 415 ? wheelPower * Math.exp(-idle / 223) : 0.14
      const magnitude = Math.hypot(dx, dy) || 1
      wheelPower = unit(power + magnitude / 185)
      vx = -dx / magnitude
      vy = -dy / magnitude
      if (previous) {
        previous.center.x = point.x
        previous.center.y = point.y
        previous.until = now + decay
      } else {
        animate('wheel', point, 204 * scale, decay, (c, age, remaining) => {
          c.translate(point.x, point.y)
          c.rotate(Math.atan2(vy, vx))
          c.scale(scale, scale)
          const velocity = wheelPower * Math.exp((remaining - decay) / 412)
          design.wheel(c, { t: unit(age / decay), a: age / 260, power: unit(velocity), i: 0, accent: scene.primary })
        })
      }
      stirMargins(now)
      return
    }
    if (tianya) {
      const now = performance.now()
      if (flight && active && active.until - now > flightDuration * 0.32) {
        flight.feed(host, point, dx, dy)
        active.until = Math.max(active.until, now + 128 + flightDuration * 0.52)
      } else {
        const next = new SwordFlight(scale)
        next.feed(host, point, dx, dy)
        animate('wheel', next.center, 184 * scale, flightDuration, (c, age, remaining) => {
          next.paint(c, age, remaining)
        })
        if (active) flight = next
      }
      return
    }
    if (kimimaro) {
      const box = host.getBoundingClientRect()
      const left = Math.max(0, box.left)
      const top = Math.max(0, box.top)
      const width = Math.min(window.innerWidth, box.right) - left
      const height = Math.min(window.innerHeight, box.bottom) - top
      if (width <= 0 || height <= 0) return
      const now = performance.now()
      const bounds = new DOMRect(left, top, width, height)
      if (!wave || !active) {
        const size = Math.min(0.78 * scale, width / 340, height / 340)
        const next = new BoneWave(size)
        next.feed(point, dx, dy, bounds, now)
        animate('wheel', next.center, Math.ceil(366 * size), next.until - now, (c, age) => {
          next.paint(c, now + age, design.wheel, scene.primary)
        })
        if (active) wave = next
      } else {
        wave.feed(point, dx, dy, bounds, now)
        active.until = wave.until
      }
      vx = -Math.sign(dx)
      vy = -Math.sign(dy)
      stirMargins(now)
      return
    }
    if (teng) {
      const direction = Math.sign(dy || dx)
      if (active?.kind !== 'wheel' || direction !== wheelDirection) {
        wheelDirection = direction
        tengStage('wheel', point, unit(Math.hypot(dx, dy) / 320))
      } else {
        active.until = Math.max(active.until, performance.now() + lifetime.wheel - 700)
      }
      return
    }
    if (active?.kind !== 'wheel') {
      vx = vy = 0
      let last = 0
      let travel = 0
      let center = point
      if (lions) {
        const box = host.getBoundingClientRect()
        center = { x: point.x < box.left + box.width / 2 ? box.left + 55 : box.right - 55, y: point.y }
      }
      animate('wheel', center, 174 * scale, wind || moon ? 360 : 900, (c, age) => {
        const dt = Math.min(50, age - last)
        last = age
        vx *= Math.exp(-dt / 260)
        vy *= Math.exp(-dt / 260)
        const speed = Math.hypot(vx, vy)
        travel += dt * (0.002 + speed * 0.021) * (lions ? Math.sign(vy || vx) : 1)
        c.scale(2.9 * scale, 2.9 * scale)
        if (lions) c.scale(0.58, 0.58)
        else if (!paths) c.rotate(Math.atan2(vy, vx))
        else c.translate(0, vy * 7)
        design.wheel(c, {
          t: (travel / turn) % 1,
          a: travel,
          power: unit(speed),
          i: 0,
          accent: scene.primary
        })
      })
    }
    if (!active) return
    const now = performance.now()
    active.until = now + (wind || moon ? 360 : 900)
    const speed = (v: number, delta: number) =>
      Math.max(-1.1, Math.min(1.1, (delta * v > 0 ? 0 : v) - delta / 320))
    vx = speed(vx, dx)
    vy = speed(vy, dy)
    stirMargins(now)
  }
  return {
    stop,
    withdraw,
    charge,
    burst,
    circle,
    flick,
    stroke,
    finishStroke,
    dwell,
    edge,
    wheel,
    current: () => active?.kind
  }
}
