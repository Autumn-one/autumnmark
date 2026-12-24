import type { Scene } from '../themeExperience/registry'
import { turn, unit, type Design, type Phase } from './designs/motion'
import { beginTrailFrame, positionCanvas, responseCanvas, type Point } from './canvas'
import { distance, flickTrail, type Sample } from './pointerPath'
import type { Pen } from './arcs/ink'

type Effect = Exclude<keyof Design, 'selection'>
type Paint = (c: Pen, elapsed: number, remaining: number) => void
const flickLifetime = 190

// One transient canvas per pane. Even a continuous wheel or drag gesture reuses its surface.
export function pointerArt(host: HTMLElement, design: Design, scene: Scene, full: boolean) {
  let active: { kind: Effect; canvas: HTMLCanvasElement; frame: number; until: number; tip?: Sample } | undefined
  const scale = full ? 1 : 0.72
  const count = full ? 24 : 14
  const gusts = new Set<Animation>()

  function stop() {
    if (!active) return
    cancelAnimationFrame(active.frame)
    for (const gust of gusts) gust.cancel()
    gusts.clear()
    active.canvas.remove()
    active = undefined
  }

  function animate(kind: Effect, center: Point, radius: number, duration: number, paint: Paint) {
    stop()
    const box = host.getBoundingClientRect()
    const left = Math.max(0, box.left, center.x - radius)
    const top = Math.max(0, box.top, center.y - radius)
    const width = Math.min(window.innerWidth, box.right, center.x + radius) - left
    const height = Math.min(window.innerHeight, box.bottom, center.y + radius) - top
    if (width <= 0 || height <= 0) return
    const pen = responseCanvas(width, height, kind, 1600000)
    if (!pen) return
    pen.canvas.dataset.design = scene.effect
    positionCanvas(pen, box, left, top)
    pen.lineCap = 'round'
    pen.lineJoin = 'round'
    const start = performance.now()
    const layer = { kind, canvas: pen.canvas, frame: 0, until: start + duration }
    active = layer
    let lastDwellFrame = -1
    const frame = (now: number) => {
      const age = Math.max(0, now - start)
      const remaining = layer.until - now
      if (remaining <= 0) {
        stop()
        return
      }
      // A resting pointer can stay here for minutes, even on high refresh rate displays.
      if (kind === 'dwell') {
        const tick = Math.floor(age / (1000 / 30))
        if (tick === lastDwellFrame) {
          layer.frame = requestAnimationFrame(frame)
          return
        }
        lastDwellFrame = tick
      }
      pen.clearRect(0, 0, width, height)
      pen.save()
      pen.translate(center.x - left, center.y - top)
      pen.globalAlpha =
        (full ? 1 : 0.8) * Math.min(1, age / 55, remaining / Math.min(300, duration * 0.48))
      paint(pen, age, remaining)
      pen.restore()
      layer.frame = requestAnimationFrame(frame)
    }
    layer.frame = requestAnimationFrame(frame)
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
    const lifetime = kind === 'charge' || kind === 'dwell' ? Infinity : duration
    animate(kind, point, radius * 1.2, lifetime, (c, age) => {
      const t = unit(age / duration)
      let size = radius / 50
      if (kind === 'charge') size *= 0.5 + t * 0.5
      if (kind === 'dwell') size *= 1 + 0.04 * t * Math.sin(age / 520)
      c.rotate(angle)
      c.scale(size, size)
      const phase = {
        t,
        a: (spin * age) / 260,
        power: kind === 'charge' ? t : power,
        i: 0,
        accent: artwork.primary
      }
      if (kind === 'combo' && power === 1 && t > 0.22) {
        c.save()
        c.globalAlpha *= 0.58
        design.release(c, { ...phase, t: (t - 0.22) / 0.78 })
        c.restore()
      }
      design[kind](c, phase)
    })
  }

  function charge(point: Point, art: Scene) {
    stage('charge', point, 100 * scale, 1100, art)
  }

  function burst(kind: 'release' | 'middle' | 'combo', point: Point, strength: number, art: Scene) {
    const radius = scale * (kind === 'middle' ? 171 : 74 + 78 * strength)
    stage(kind, point, radius, 850 + strength * 550, art, strength)
  }

  function circle(point: Point & { radius: number; spin: number }) {
    stage(
      'circle',
      point,
      Math.min(195, Math.max(60, point.radius * 1.18)),
      1660,
      scene,
      1,
      0,
      point.spin
    )
  }

  function flick(path: readonly Sample[], tip: Sample) {
    stop()
    const reach = 168 * scale
    const size = Math.ceil(reach + 40) * 2
    const pen = responseCanvas(size, size, 'flick')
    if (!pen) return
    pen.canvas.dataset.design = scene.effect
    pen.lineCap = 'round'
    pen.lineJoin = 'round'
    const start = performance.now()
    const layer = { kind: 'flick' as const, canvas: pen.canvas, frame: 0, until: start + flickLifetime, tip }
    active = layer
    const frame = (now: number) => {
      const remaining = layer.until - now
      if (remaining <= 0) {
        stop()
        return
      }
      const strength = unit(remaining / (flickLifetime - 32))
      beginTrailFrame(pen, host, layer.tip, size)
      pen.globalAlpha = (full ? 1 : 0.8) * strength
      design.flick(pen, {
        trail: flickTrail(path, layer.tip, reach * strength),
        t: 1 - strength,
        a: (now - start) / 150,
        power: scale * Math.sqrt(strength),
        accent: scene.primary,
        i: 0
      })
      pen.restore()
      layer.frame = requestAnimationFrame(frame)
    }
    layer.frame = requestAnimationFrame(frame)
  }

  function followFlick(point: Sample, fast: boolean) {
    if (active?.kind !== 'flick') return
    active.tip = point
    if (fast) active.until = performance.now() + flickLifetime
  }

  function stroke(points: Point[], art: Scene) {
    animate('stroke', { x: 0, y: 0 }, Infinity, Infinity, (c, age, remaining) => {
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
    stage('dwell', point, 96 * scale, 2320)
  }

  function edge(kind: 'arrival' | 'departure', point: Point) {
    const box = host.getBoundingClientRect()
    const x = Math.max(box.left, Math.min(box.right, point.x))
    const y = Math.max(box.top, Math.min(box.bottom, point.y))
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

  function wheel(point: Point, dx: number, dy: number) {
    if (active?.kind !== 'wheel') {
      vx = vy = 0
      let last = 0
      let travel = 0
      animate('wheel', point, 174 * scale, 900, (c, age) => {
        const dt = Math.min(50, age - last)
        last = age
        vx *= Math.exp(-dt / 260)
        vy *= Math.exp(-dt / 260)
        const speed = Math.hypot(vx, vy)
        travel += dt * (0.002 + speed * 0.021)
        c.scale(2.9 * scale, 2.9 * scale)
        c.rotate(Math.atan2(vy, vx))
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
    active.until = now + 900
    const speed = (v: number, delta: number) =>
      Math.max(-1.1, Math.min(1.1, (delta * v > 0 ? 0 : v) - delta / 320))
    vx = speed(vx, dx)
    vy = speed(vy, dy)
    stirMargins(now)
  }
  return {
    stop,
    charge,
    burst,
    circle,
    flick,
    followFlick,
    stroke,
    finishStroke,
    dwell,
    edge,
    wheel,
    current: () => active?.kind
  }
}
