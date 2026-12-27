import { gestureKeys, type InteractionOptions } from '@shared/themeExperience'
import { coverScene, coverSelector } from '../themeCovers/library'
import type { Cue, Scene } from '../themeExperience/registry'
import type { Point } from './canvas'
import { chapterScene } from './fujihana'
import { prepareBattle } from './sevenGods/art'
import { chargeTime } from './madara'
import { pointerArt } from './pointerArt'
import { timings as shanksTimings } from './shanks/effects'
import { gearDurations } from './gearFourth'
import { youjiTimes } from './youji'
import { circleTracker } from './youji/trace'
import { sixPathTimes } from './sixPaths'
import { gateDurations } from './eightGates'
import { designFor } from './designs'
import { prepareForest } from './pineInk/paint'
import { prepareTianya } from './tianya/sky'
import { watchHuangScroll } from './huang/scroll'
import { prepareBattlefield } from './monv/spells'
import { circleIn, distance, flickFrom, loopWindowMs, nextCombo, type Loop, type Sample } from './pointerPath'

const holdDelay = 420
const flickSettleMs = 56
const circleRetriggerMs = 900
const jitter = 5

interface Press {
  pointerId: number
  start: Sample
  artwork: Scene
  line: Sample[]
  drawable: boolean
}

function sample(event: MouseEvent, fallbackTime?: number): Sample {
  return { x: event.clientX, y: event.clientY, time: event.timeStamp || fallbackTime || 0 }
}

// A fast stroke can span most of a circle in one display frame.
function motionSamples(event: PointerEvent, point: Sample) {
  const raw = event.getCoalescedEvents?.()
  if (!raw?.length) return [point]
  return raw.map(item => sample(item, point.time))
}

function modified(event: MouseEvent, allowShift = false) {
  return event.ctrlKey || event.metaKey || event.altKey || (event.shiftKey && !allowShift)
}

export function pointerGestures(host: HTMLElement, id: string, scene: Scene, options: InteractionOptions,
  allowed: (allowInactive?: boolean) => boolean, activePane: () => boolean, excluded: string, signal: AbortSignal, play?: (cue: Cue) => void) {
  if (!gestureKeys.some(key => key !== 'selection' && options[key])) return
  const design = designFor(id)
  if (!design) return
  const art = pointerArt(host, design, scene, options.level === 'full', play)
  const youji = scene.effect === 'youji'
  const tracker = youji && options.circle ? circleTracker(host, options.level === 'full') : undefined
  // A fast crossing can also be a flick. The wings need an independent lifetime.
  const edges = youji && (options.arrival || options.departure)
    ? pointerArt(host, design, scene, options.level === 'full') : undefined
  let arrivalEnd = 0
  let departureTimer = 0
  const seven = id === 'seven-gods'
  if (seven && (options.circle || options.middle || options.wheel)) void prepareBattle()
  const shanks = scene.effect === 'shanks'
  const bijuu = id === 'bijuu'
  const lions = scene.effect === 'moonLions'
  const moon = scene.effect === 'soulPearl'
  const danxin = id === 'xianni-danxin'
  const teng = id === 'xianni-teng'
  const kimimaro = id === 'kimimaro'
  const fire = scene.effect === 'fireOath'
  const shisui = scene.effect === 'shisui'
  const sharingan = shisui || scene.effect === 'crowMoon'
  const mulberry = scene.effect === 'fireMulberry'
  const wind = scene.effect === 'westWind'
  const pupils = scene.effect === 'doublePupils'
  const namek = scene.effect === 'kiSurge'
  const paneTimings = youji ? youjiTimes : scene.effect === 'sixPaths' ? sixPathTimes : undefined
  const gates = scene.effect === 'eightGates'
  const gear = scene.effect === 'gearFourth'
  const tianya = id === 'tianya-dance'
  if (tianya && (options.circle || options.middle || options.arrival || options.departure || options.wheel)) {
    prepareTianya(options.circle, options.middle)
  }
  const madara = id === 'madara'
  const circleWindow = madara || paneTimings ? 2800 : loopWindowMs
  const keepTrace = namek || madara
  const jietian = scene.effect === 'jietian'
  if (jietian && options.circle) void prepareBattlefield()
  const traceCircle = (paneTimings || bijuu || shanks || lions || seven || moon || danxin || wind || madara || fire || sharingan || pupils || mulberry || jietian || namek || gear || gates || tianya || kimimaro || id === 'code-geass' || id === 'berserk' || id === 'shi-yi' || id === 'twin-shi' || id === 'huang-tiandi' || id === 'willow-god') && options.circle
  const capture = { signal, passive: true, capture: true }
  const controls = excluded + ', [draggable="true"], [role="slider"], [role="menu"]'
  const path: Sample[] = []
  let press: Press | undefined
  let holdTimer = 0
  let dwellTimer = 0
  let resting: Point | undefined
  let combo: ReturnType<typeof nextCombo> | undefined
  let flickTimer = 0
  let pendingFlick: { end: Sample; angle: number } | undefined
  let lastLanding = -Infinity
  let direction = 0
  let previousMove: Point | undefined
  let lastCircle: (Loop & { time: number }) | undefined
  let suppressTap = false
  let lastMiddle: { step: number; time: number } | undefined

  function available(allowInactive = false) {
    return allowed(allowInactive) && !(scene.effect === 'frost' && host.closest('[data-haku-wind-only]'))
  }

  function blocked(event: MouseEvent, allowInactive = false, allowShift = false) {
    return !available(allowInactive) || modified(event, allowShift) || !(event.target instanceof Element) ||
      !!event.target.closest(controls)
  }

  function cancelRest(moving = false) {
    window.clearTimeout(dwellTimer)
    resting = undefined
    if (art.current() === 'dwell') {
      if (moving) art.withdraw()
      else art.stop()
    }
  }

  function scheduleRest(point: Point) {
    function settle() {
      if (!available() || document.getSelection()?.isCollapsed === false) return
      // A stationary mouse can outlast a wheel gesture or a sword strike.
      const active = art.current()
      const finishingCast = (gear && active === 'middle') || (paneTimings && !!active)
      if (finishingCast || ((bijuu || shanks || seven || moon || teng || danxin) && active) || ((madara || fire || sharingan || pupils || mulberry || namek || gear || gates || jietian || kimimaro || tianya || id === 'huang-tiandi') && active === 'circle')) {
        dwellTimer = window.setTimeout(settle, 120)
        return
      }
      art.dwell(point)
    }
    resting = point
    dwellTimer = window.setTimeout(settle, bijuu ? 1150 : teng ? 450 : danxin ? 1950 : 2400)
  }

  function cancelPress() {
    window.clearTimeout(holdTimer)
    if (press) suppressTap = true
    press = undefined
    if (art.current() === 'charge' || art.current() === 'stroke') art.stop()
  }

  function cancelPath() {
    path.length = 0
    window.clearTimeout(flickTimer)
    pendingFlick = undefined
    if (art.current() === 'flick') art.stop()
  }

  function resetGesture() {
    cancelRest()
    cancelPress()
    cancelPath()
    tracker?.reset()
    combo = undefined
    lastMiddle = undefined
    lastCircle = undefined
    previousMove = undefined
    direction = 0
    art.stop()
  }

  function reset() {
    window.clearTimeout(departureTimer)
    arrivalEnd = 0
    edges?.stop()
    resetGesture()
  }

  function artworkAt(target: Element) {
    if (id === 'fujihana') return chapterScene(target, scene)
    const cover = target.closest(coverSelector)
    return cover ? coverScene(id, cover, scene) : scene
  }

  function middle(event: MouseEvent) {
    const isDown = event.type === 'pointerdown' || event.type === 'mousedown'
    if (!options.middle || (event.button !== 1 && !(isDown && event.buttons === 4)) ||
      !(event.target instanceof Element) || blocked(event, true, shisui || gear)) return

    // Devices can start at different points in the pointerdown → mousedown → mouseup → auxclick sequence.
    const step = ['pointerdown', 'mousedown', 'mouseup', 'auxclick'].indexOf(event.type)
    const continuation = lastMiddle && step > lastMiddle.step &&
      (event.type === 'mouseup' || event.timeStamp - lastMiddle.time < 350)
    lastMiddle = { step, time: event.timeStamp }
    if (continuation) return
    cancelRest()
    cancelPress()
    cancelPath()
    combo = undefined
    const point = sample(event)
    art.burst('middle', point, 1, artworkAt(event.target), direction, event.shiftKey)
    if (teng && options.dwell) scheduleRest(point)
  }

  function interrupt() {
    // Native wheel-button autoscroll can cancel the pointer stream before the first frame.
    if (art.current() !== 'middle') resetGesture()
  }

  function down(event: PointerEvent) {
    cancelPath()
    tracker?.breakPath()
    if (event.pointerType !== 'touch' && (event.button === 1 || event.buttons === 4)) {
      middle(event)
      return
    }
    lastMiddle = undefined
    cancelRest()
    cancelPress()
    suppressTap = false
    if (art.current() !== 'combo' && !(tracker && art.current() === 'circle')) art.stop()
    if (event.button !== 0 || !event.isPrimary || event.pointerType !== 'mouse' || blocked(event, true) || !(event.target instanceof Element)) {
      combo = undefined
      return
    }
    if (!options.charge && !options.stroke && !options.combo && !traceCircle) return
    const point = sample(event)
    tracker?.follow([point], castCircle)
    const artwork = artworkAt(event.target)
    const drawable = !!event.target.closest(coverSelector) || !event.target.closest('.mu-plain-text, code, pre, td, th')
    press = { pointerId: event.pointerId, start: point, artwork, line: [point], drawable }
    if (!options.charge) return
    holdTimer = window.setTimeout(() => {
      if (!press || !available() || document.getSelection()?.isCollapsed === false) return
      suppressTap = true
      art.charge(point, artwork)
    }, holdDelay)
  }

  function drag(event: PointerEvent, point: Sample) {
    if (!press || event.pointerId !== press.pointerId) return
    if (event.buttons !== 1 || document.getSelection()?.isCollapsed === false) {
      cancelPress()
      return
    }
    const { line, start, artwork, drawable } = press
    if (line.length === 1 && distance(start, point) <= jitter) return
    window.clearTimeout(holdTimer)
    suppressTap = true
    combo = undefined
    if ((!options.stroke && !traceCircle) || !drawable) {
      cancelPress()
      return
    }
    if (distance(line[line.length - 1], point) < 3) return
    // Decimate long paths instead of losing the start of a stroke.
    if (line.length >= 160) line.splice(0, line.length, ...line.filter((_, i) => i % 2 === 0))
    line.push(point)
    if (traceCircle && !tracker) {
      const loop = circleIn(line, keepTrace, circleWindow)
      if (loop) {
        press = undefined
        art.circle(loop)
        return
      }
    }
    if (line.length === 2 && !(tracker && art.current() === 'circle')) {
      if (options.stroke) art.stroke(line, artwork)
      else art.stop()
    }
  }

  function up(event: PointerEvent) {
    tracker?.breakPath()
    if (!press || event.pointerId !== press.pointerId) return
    const { start, artwork, line } = press
    window.clearTimeout(holdTimer)
    press = undefined
    if (event.button !== 0 || blocked(event, true)) {
      suppressTap = true
      reset()
      return
    }
    const end = sample(event)
    if (line.length > 1 || distance(end, start) > jitter) {
      suppressTap = true
      combo = undefined
      if (tracker && art.current() === 'circle') return
      if (line.length > 1 && document.getSelection()?.isCollapsed !== false) art.finishStroke()
      else art.stop()
      return
    }
    const elapsed = end.time - start.time
    // A busy renderer can deliver pointerup before the hold timer runs.
    if (art.current() === 'charge' ||
      ((paneTimings || bijuu || shanks || lions || moon || sharingan || gear || gates) && options.charge && elapsed >= holdDelay && document.getSelection()?.isCollapsed !== false)) {
      suppressTap = true
      combo = undefined
      const duration = paneTimings ? paneTimings.charge : gear ? gearDurations.charge : shanks ? shanksTimings.charge : gates ? gateDurations.charge : madara ? chargeTime : 1100
      const power = Math.min(1, Math.max(0, (elapsed - holdDelay) / duration))
      art.burst('release', start, power, artwork)
    } else if (options.combo) {
      combo = nextCombo(combo, end)
      if (gates && combo.count > 1) {
        suppressTap = true
        art.burst('combo', end, (combo.count - 1) / 4, artwork)
      } else if (combo.count === 3 || combo.count === 5) {
        if (paneTimings || gear || bijuu || shanks || lions || moon || danxin || wind || fire || sharingan || pupils || mulberry || jietian || namek || id === 'huang-tiandi' || id === 'willow-god') suppressTap = true
        // A three-tap cover story can advance on the same click.
        art.burst('combo', end, combo.count === 5 ? 1 : 0.45, artwork)
      }
    }
    if (teng && options.dwell) scheduleRest(end)
  }

  function landFlick() {
    const flick = pendingFlick
    pendingFlick = undefined
    if (!flick || !available() || (tracker && art.current() === 'circle')) return
    lastLanding = flick.end.time
    art.flick(flick.end, flick.angle)
  }

  function trackFlick(point: Sample, previous: Sample) {
    let from = previous
    if (!pendingFlick) {
      const start = flickFrom(path, bijuu ? 1.21 : undefined)
      if (!start || start.time < lastLanding) return
      from = start
      if (art.current() === 'flick') art.stop()
    } else if (distance(previous, point) < (point.time - previous.time) * 0.6) {
      // Braking changes the landing point, but a slow correction should not turn or delay the effect.
      pendingFlick.end = point
      return
    }
    pendingFlick = { end: point, angle: Math.atan2(point.y - from.y, point.x - from.x) }
    window.clearTimeout(flickTimer)
    flickTimer = window.setTimeout(landFlick, flickSettleMs)
  }

  function castCircle(loop: Loop) {
    const time = performance.now()
    const repeated = lastCircle && lastCircle.spin === loop.spin && time - lastCircle.time < 510 &&
      distance(lastCircle, loop) < Math.max(lastCircle.radius, loop.radius)
    cancelPress()
    cancelRest()
    cancelPath()
    if (repeated) return
    lastCircle = { ...loop, time }
    art.circle(loop)
  }

  function move(event: PointerEvent) {
    if (!event.isPrimary || event.pointerType !== 'mouse') return
    if (blocked(event)) {
      tracker?.breakPath()
      cancelRest()
      cancelPress()
      cancelPath()
      return
    }
    const point = sample(event)
    const stroke = tracker && event.buttons <= 1 ? motionSamples(event, point) : undefined
    if (tracker && stroke) tracker.follow(stroke, castCircle)
    if (event.buttons) {
      cancelPath()
      drag(event, point)
      return
    }
    if (press) cancelPress()
    if (lions) {
      if (previousMove && distance(previousMove, point) > 2) {
        direction = Math.atan2(point.y - previousMove.y, point.x - previousMove.x)
      }
      previousMove = point
    }
    if (options.dwell && (!resting || distance(resting, point) > jitter)) {
      cancelRest(true)
      scheduleRest(point)
    }
    if ((shanks || moon || paneTimings) && art.current() === 'combo') return
    if ((paneTimings || shanks || seven || teng || sharingan || gear || gates) && (art.current() === 'middle' || art.current() === 'release')) return
    if (tracker && (art.current() === 'circle' || !options.flick)) return
    if (!options.flick && !options.circle) return
    const samples = stroke ?? motionSamples(event, point)
    let framePrevious = path.at(-1)
    let added = false
    let triggeredCircle = false
    for (const next of samples) {
      const previous = path.at(-1)
      if (previous && next.time - previous.time > 240) {
        cancelPath()
        framePrevious = undefined
      } else if (previous && distance(previous, next) < 4) {
        if (pendingFlick) pendingFlick.end = next
        continue
      }
      while (path.length && next.time - path[0].time > circleWindow) path.shift()
      if (path.length >= 256) path.splice(0, 128, ...path.slice(0, 128).filter((_, i) => i % 2 === 0))
      path.push(next)
      if (!framePrevious) framePrevious = next
      added = true
      if (options.circle && !tracker && !triggeredCircle) {
        const loop = circleIn(path, keepTrace, circleWindow)
        if (loop) {
          triggeredCircle = true
          cancelPath()
          // Continuous fast spinning would otherwise restart the animation from frame zero on every loop.
          const playingSameCircle = art.current() === 'circle' && !!lastCircle &&
            (paneTimings || madara || seven || moon || fire || sharingan || pupils || mulberry || namek || gear || gates || jietian || next.time - lastCircle.time < circleRetriggerMs) &&
            distance(loop, lastCircle) < Math.max(loop.radius, lastCircle.radius) * 1.6
          if (!playingSameCircle) {
            lastCircle = { ...loop, time: next.time }
            art.circle(loop)
          }
        }
      }
    }
    const latest = path.at(-1)
    const casting = (bijuu || lions || danxin || moon) && (art.current() === 'middle' || art.current() === 'release')
    if (!casting && !triggeredCircle && added && latest && options.flick && framePrevious &&
      framePrevious !== latest && art.current() !== 'circle' &&
      !((seven || wind || tianya) && (art.current() === 'arrival' || art.current() === 'middle' || art.current() === 'wheel'))) {
      trackFlick(latest, framePrevious)
    }
  }

  function wheel(event: WheelEvent) {
    tracker?.breakPath()
    cancelRest()
    cancelPress()
    cancelPath()
    combo = undefined
    if (id === 'huang-tiandi' || !options.wheel || blocked(event) || event.buttons || (!event.deltaX && !event.deltaY)) return
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? host.clientHeight : 1
    const point = sample(event)
    art.wheel(point, event.deltaX * unit, event.deltaY * unit)
    if (teng && options.dwell) scheduleRest(point)
  }

  function edge(event: PointerEvent) {
    const kind = event.type === 'pointerenter' ? 'arrival' : 'departure'
    if (edges) window.clearTimeout(departureTimer)
    // Preserve an active middle-click burst when native autoscroll emits boundary pointer events.
    if ((paneTimings || gear || bijuu || shanks || lions || shisui) && (art.current() === 'release' || art.current() === 'circle')) return
    if (art.current() === 'middle' || ((madara || seven || namek || sharingan || pupils || id === 'huang-tiandi') && art.current() === 'circle')) return
    if (kind === 'departure') resetGesture()
    if (!options[kind] || !activePane() || event.pointerType !== 'mouse' || event.buttons ||
      modified(event) || !available()) return
    const point = sample(event)
    if (!edges) {
      art.edge(kind, point)
      return
    }
    if (kind === 'arrival') {
      if (edges.current() === 'arrival') return
      arrivalEnd = performance.now() + youjiTimes.arrival
      edges.edge(kind, point)
    } else {
      // Re-entering during the wing spread cancels the pending veil, not the entrance.
      departureTimer = window.setTimeout(() => {
        if (!signal.aborted && activePane() && available()) edges.edge(kind, point)
      }, Math.max(145, arrivalEnd - performance.now() + 16))
    }
  }

  host.addEventListener('pointerdown', down, capture)
  // Start decoding while the first loop is being drawn, before the sunrise needs its texture.
  if (id === 'pine-ink' && options.circle) {
    host.addEventListener('pointermove', () => {
      if (available()) void prepareForest()
    }, { ...capture, once: true })
  }
  if (options.middle) {
    host.addEventListener('mousedown', middle, capture)
    host.addEventListener('mouseup', middle, capture)
    host.addEventListener('auxclick', middle, capture)
    window.addEventListener('mouseup', event => {
      if (event.button === 1 && lastMiddle && lastMiddle.step < 2 &&
        !(event.target instanceof Node && host.contains(event.target))) {
        lastMiddle = undefined
      }
    }, capture)
  }
  host.addEventListener('pointermove', move, capture)
  host.addEventListener('pointerup', up, capture)
  host.addEventListener('pointercancel', interrupt, capture)
  host.addEventListener('pointerleave', () => {
    tracker?.breakPath()
    if (teng) cancelRest()
    if ((paneTimings || gear || shanks || lions || shisui) && art.current() === 'release') return
    if ((paneTimings || madara || gear || shanks || lions || seven || namek || sharingan || pupils) && art.current() === 'circle') {
      cancelRest()
      cancelPath()
      return
    }
    interrupt()
  }, { signal })
  host.addEventListener('dragstart', reset, capture)
  host.addEventListener('wheel', wheel, capture)
  const bufferedScroll = id === 'huang-tiandi' && options.wheel
    ? watchHuangScroll(host, signal, (blade, delta) => {
      if (available()) art.wheel(blade, 0, delta)
    }) : undefined
  document.addEventListener('selectionchange', () => {
    const kind = art.current()
    if (kind !== 'dwell' && kind !== 'charge' && kind !== 'stroke') return
    if (document.getSelection()?.isCollapsed !== false) return
    if (kind === 'dwell') cancelRest()
    else cancelPress()
  }, { signal })
  // Paper-bound effects follow each pane, including transitions to the toolbar.
  const boundary = paneTimings || bijuu || shanks || lions || moon || danxin || wind || jietian || madara || tianya || sharingan || pupils || mulberry || namek || gear || gates || id === 'marineford-embers' || id === 'xianni-heaven' || id === 'kimimaro' || id === 'eren' || id === 'berserk' || id === 'shi-yi' || id === 'twin-shi' || id === 'huang-tiandi' || id === 'willow-god' || id === 'sand-bone' || id === 'mar-heaven' || id === 'parasyte' || id === 'tempest' || id === 'code-geass' ? host : document.documentElement
  boundary.addEventListener('pointerenter', edge, { signal })
  boundary.addEventListener('pointerleave', edge, { signal })
  window.addEventListener('blur', reset, { signal })
  window.addEventListener('resize', reset, { signal })
  return {
    reset,
    bufferedScroll,
    scroll() {
      // A scroll queued before pointerdown may arrive while the hold timer is pending.
      // New wheel input cancels the press in wheel() before the resulting scroll.
      if ((paneTimings || bijuu || shanks || lions || moon || danxin || wind || namek || gear || gates || sharingan || pupils || mulberry || jietian) && options.charge && press?.line.length === 1 && !art.current()) return
      if (art.current() !== 'wheel') interrupt()
    },
    suppressTap: () => suppressTap,
    suppressTrail: () => art.current() === 'circle' || art.current() === 'flick' ||
      (seven && (art.current() === 'middle' || art.current() === 'wheel')) ||
      ((paneTimings || shisui || gear || bijuu || shanks || lions || danxin || moon) && (art.current() === 'middle' || art.current() === 'release')) ||
      (moon && art.current() === 'combo')
  }
}
