import type { PointerGesture } from '@shared/themeExperience'
import type { Scene } from '../themeExperience/registry'
import { butterfly, petal } from '../themeMotion/fujihana'
import { dot, ease, glint, oval, trace, turn, unit, wash, type Pen } from './arcs/ink'
import { positionCanvas, responseCanvas, type Point } from './canvas'
import { distance } from './pointerPath'

type Effect = PointerGesture | 'release'
type Paint = (c: Pen, elapsed: number, remaining: number) => void
const { cos, sin, PI } = Math
const goldAngle = PI * (3 - Math.sqrt(5))

function mote(c: Pen, scene: Scene, i: number, x: number, y: number, size: number, angle: number) {
  const color = i % 3 ? scene.primary : scene.secondary
  if (scene.effect === 'water' || scene.effect === 'petal' || scene.effect === 'butterfly') {
    petal(c, x, y, size, 1, angle, i)
    return
  }
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(size, size)
  c.fillStyle = color
  if (scene.effect === 'frost') {
    c.beginPath()
    for (let j = 0; j < 6; j++) {
      c.moveTo(0, 0)
      c.lineTo(1, 0)
      c.moveTo(0.8, -0.24)
      c.lineTo(0.56, 0)
      c.lineTo(0.8, 0.24)
      c.rotate(turn / 6)
    }
    trace(c, color, 0.17)
  } else if (scene.effect === 'fireOath' || scene.effect === 'embers' || scene.effect === 'kiSurge') {
    wash(c, 0, 0, 1.6, color + '80')
    c.beginPath()
    c.moveTo(0, -1.4)
    c.bezierCurveTo(-1.65, 0.3, 0.9, 1.6, 0.48, 0.04)
    c.fill()
    dot(c, 0, 0.1, 0.24, '#fff6cb')
  } else if (scene.effect === 'pixelWings') {
    c.fillRect(-0.65, -0.65, 1.3, 1.3)
    c.fillStyle = '#fff'
    c.fillRect(-0.35, -0.35, 0.5, 0.5)
  } else if (scene.ambient === 'leaves' || scene.effect === 'pineMoon' || scene.effect === 'moonFan') {
    c.beginPath()
    c.moveTo(-1.2, 0)
    c.bezierCurveTo(-0.4, -0.92, 0.5, -0.6, 1.2, 0)
    c.bezierCurveTo(0.5, 0.82, -0.38, 0.5, -1.2, 0)
    c.fill()
    c.beginPath()
    c.moveTo(-1.12, 0)
    c.lineTo(0.65, -0.08)
    trace(c, '#fff9', 0.11)
  } else if (scene.effect === 'ivoryDance' || scene.effect === 'bleach' || scene.effect === 'moonBlade') {
    c.beginPath()
    c.moveTo(-1.6, 0)
    c.lineTo(0.37, -0.38)
    c.lineTo(1.2, 0)
    c.lineTo(0.28, 0.28)
    c.fill()
    trace(c, '#fff9', 0.12)
  } else if (scene.ambient === 'waves' || scene.effect === 'ripple' || scene.effect === 'lastBell') {
    oval(c, 0, 0, 0.58, 0.86, color, 0.2)
    dot(c, -0.15, -0.37, 0.16, color)
  } else {
    wash(c, 0, 0, 1.6, color + '5c')
    glint(c, 0, 0, 1.2, color)
    dot(c, 0, 0, 0.17, '#fff')
  }
  c.restore()
}

// One transient canvas per pane. Even a continuous wheel or drag gesture reuses its surface.
export function pointerArt(host: HTMLElement, scene: Scene, full: boolean) {
  let active: { kind: Effect; canvas: HTMLCanvasElement; frame: number; until: number } | undefined
  const scale = full ? 1 : 0.72
  const count = full ? 24 : 14
  const { primary, secondary } = scene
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
    positionCanvas(pen, box, left, top)
    pen.lineCap = 'round'
    pen.lineJoin = 'round'
    const start = performance.now()
    const layer = { kind, canvas: pen.canvas, frame: 0, until: start + duration }
    active = layer
    const frame = (now: number) => {
      const age = Math.max(0, now - start)
      const remaining = layer.until - now
      if (remaining <= 0) {
        stop()
        return
      }
      pen.clearRect(0, 0, width, height)
      pen.save()
      pen.translate(center.x - left, center.y - top)
      pen.globalAlpha = (full ? 1 : 0.8) * Math.min(1, age / 55, remaining / Math.min(300, duration * 0.48))
      paint(pen, age, remaining)
      pen.restore()
      layer.frame = requestAnimationFrame(frame)
    }
    layer.frame = requestAnimationFrame(frame)
  }

  function charge(point: Point, art: Scene) {
    animate('charge', point, 128 * scale, Infinity, (c, age) => {
      const power = unit(age / 1100)
      const size = 12 + 18 * power + 1.6 * sin(age / 75)
      c.scale(scale, scale)
      wash(c, 0, 0, size * 1.6, art.primary + '99')
      c.rotate(age / 630)
      oval(c, 0, 0, size, size, art.secondary, 1)
      c.beginPath()
      c.arc(0, 0, size + 5, 0, power * turn)
      trace(c, art.primary, 2.4)
      for (let i = 0; i < count; i++) {
        const t = (age / 840 + i * 0.38197) % 1
        const r = 7 + 108 * (1 - t) ** 2
        const a = goldAngle * i + t * 2.2
        mote(c, art, i, r * cos(a), r * sin(a), (4 + power * 4) * sin(PI * t), a)
      }
    })
  }

  function burst(kind: 'release' | 'middle' | 'combo', point: Point, strength: number, art: Scene) {
    const radius = scale * (kind === 'middle' ? 205 : 72 + 86 * strength)
    const duration = 720 + strength * 430
    animate(kind, point, radius + 18, duration, (c, age) => {
      const t = unit(age / duration)
      const r = radius * ease(t)
      wash(c, 0, 0, radius * (0.24 + t * 0.6), art.primary + '51')
      if (kind === 'middle') {
        c.rotate(t * 1.8)
        for (let i = 0; i < 3; i++) {
          c.rotate(PI / 3)
          oval(c, 0, 0, r, r * 0.33, i === 1 ? art.primary : art.secondary, 1.5)
          mote(c, art, i, r * cos(t * turn), r * 0.33 * sin(t * turn), 9 * scale, t * turn)
        }
      } else if (kind === 'combo') {
        c.rotate(-t * 1.4)
        const petals = strength === 1 ? 10 : 5
        for (let i = 0; i < petals; i++) {
          c.rotate(turn / petals)
          oval(c, r * 0.42, 0, r * 0.4, r * 0.14, art.primary, 1.6)
        }
      } else {
        oval(c, 0, 0, r, r, art.primary, 3 * (1 - t))
        oval(c, 0, 0, r * 0.84, r * 0.84, art.secondary, 1.2)
      }
      const n = Math.round(count * (0.65 + strength))
      for (let i = 0; i < n; i++) {
        const a = i * goldAngle + (kind === 'middle' ? t * 2 : 0)
        const d = r * (0.48 + (i % 7) * 0.084)
        const x = d * cos(a)
        const y = d * sin(a)
        c.beginPath()
        c.moveTo(x * (0.65 + t * 0.35), y * (0.65 + t * 0.35))
        c.lineTo(x, y)
        trace(c, art.secondary + 'aa', 1.4)
        mote(c, art, i, x, y, scale * (4 + i % 6), a + t * 4)
      }
    })
  }

  function circle(point: Point & { radius: number; spin: number }) {
    const radius = Math.min(182, point.radius)
    animate('circle', point, radius + 28, 1360, (c, age) => {
      const t = age / 1360
      const r = radius * (0.75 + 0.25 * ease(4 * t))
      c.rotate(t * point.spin * 1.1)
      oval(c, 0, 0, r, r, primary, 1.8)
      oval(c, 0, 0, r + 5, r + 5, secondary, 1)
      c.beginPath()
      for (let i = 0; i < 48; i++) {
        const a = turn * i / 48
        const inner = r - (i % 4 ? 3 : 9)
        c.moveTo(inner * cos(a), inner * sin(a))
        c.lineTo(r * cos(a), r * sin(a))
      }
      trace(c, primary, 1)
      c.rotate(-point.spin * t * 2.6)
      for (let i = 0; i < 6; i++) {
        c.rotate(turn / 6)
        c.beginPath()
        c.moveTo(r * 0.79, 0)
        c.lineTo(-r * 0.395, r * 0.684)
        trace(c, secondary, 1.4)
        mote(c, scene, i, r * 0.79, 0, 8 * scale, t * turn)
      }
      glint(c, 0, 0, r * 0.26 * sin(t * PI), primary)
    })
  }

  function flick(from: Point, to: Point) {
    const span = Math.min(320, distance(from, to))
    const angle = Math.atan2(to.y - from.y, to.x - from.x)
    const center = { x: to.x - cos(angle) * span / 2, y: to.y - sin(angle) * span / 2 }
    animate('flick', center, span / 2 + 76, 520, (c, age) => {
      const t = age / 520
      c.rotate(angle)
      c.translate(56 * ease(t), 0)
      const length = span / 2 + 14
      c.beginPath()
      c.moveTo(-length, 6)
      c.quadraticCurveTo(0, -26 * scale, length, 0)
      c.quadraticCurveTo(length * 0.35, -3, -length, 6)
      c.fillStyle = primary
      c.fill()
      trace(c, secondary, 1.4)
      for (let i = 0; i < count; i++) {
        const x = (i / count * 2 - 1) * length
        mote(c, scene, i, x, sin(i * 17) * ease(t) * 36 - 5, (3 + i % 4) * scale, t * 4 + i)
      }
    })
  }

  function stroke(points: Point[], art: Scene) {
    animate('stroke', { x: 0, y: 0 }, Infinity, Infinity, (c, age, remaining) => {
      const fade = 1 - unit(remaining / 540)
      c.beginPath()
      for (const p of points) c.lineTo(p.x, p.y)
      trace(c, art.primary + '46', 10 * scale)
      trace(c, art.primary, 4 * scale)
      trace(c, art.secondary, 1.4)
      const step = Math.max(1, Math.floor(points.length / count))
      for (let i = 0; i < points.length; i += step) {
        const p = points[i]
        mote(c, art, i, p.x + fade * sin(i) * 15, p.y - fade * (12 + i % 23), (4 + i % 3) * scale, i + age / 300)
      }
      const tip = points[points.length - 1]
      glint(c, tip.x, tip.y, 12 * scale, art.secondary)
    })
  }

  function finishStroke() {
    if (active?.kind === 'stroke') active.until = performance.now() + 540
  }

  function dwell(point: Point) {
    animate('dwell', point, 125 * scale, 2100, (c, age) => {
      const t = age / 2100
      c.scale(scale, scale)
      for (let i = 0; i < count / 2; i++) {
        const a = goldAngle * i + t * (1.5 + i % 3)
        const r = 18 + 86 * (1 - ease(t * 1.6)) + 6 * sin(a * 3)
        mote(c, scene, i, cos(a) * r, sin(a) * r, 4 + i % 4, a)
      }
      if (scene.effect === 'water' || scene.ambient === 'leaves') {
        butterfly(c, 18 + 65 * (1 - ease(t * 1.6)), -17 + 14 * sin(8 * t), 15, 1, age / 1000, 1)
      }
    })
  }

  function edge(kind: 'arrival' | 'departure', point: Point) {
    const box = host.getBoundingClientRect()
    const center = {
      x: Math.max(box.left, Math.min(box.right, point.x)),
      y: Math.max(box.top, Math.min(box.bottom, point.y))
    }
    const angle = Math.atan2(box.top + box.height / 2 - center.y, box.left + box.width / 2 - center.x)
    animate(kind, center, 192 * scale, 980, (c, age) => {
      const t = kind === 'arrival' ? age / 980 : 1 - age / 980
      c.rotate(angle)
      c.scale(scale, scale)
      for (let i = 0; i < count; i++) {
        const u = ease(t)
        const x = u * (48 + i * 31 % 117)
        const y = u * (sin(i * goldAngle) * 98 + 18 * cos(t * turn + i))
        mote(c, scene, i, x, y, 4 + i % 5, t * turn + i)
      }
    })
  }

  let vx = 0
  let vy = 0
  let lastGust = -Infinity
  function stirMargins(now: number) {
    if (now - lastGust < 280) return
    lastGust = now
    const particles = host.querySelectorAll('.theme-motion-scene .am-air > :is(.am-fall, .am-dot, .am-glint, .am-bell-rain, .am-ember)')
    for (let i = 0; i < Math.min(particles.length, count); i++) {
      const reach = (22 + i % 7 * 6) * scale
      const dx = (vx + vy * 0.26 * sin(i)) * reach
      const dy = (vy + vx * 0.26 * cos(i)) * reach
      const gust = particles[i].animate([
        { translate: '0 0' }, { translate: dx + 'px ' + dy + 'px', offset: 0.32 }, { translate: '0 0' }
      ], { duration: 720, easing: 'ease-out', composite: 'add' })
      gusts.add(gust)
      gust.onfinish = () => gusts.delete(gust)
    }
  }

  function wheel(point: Point, dx: number, dy: number) {
    if (active?.kind !== 'wheel') {
      vx = vy = 0
      let last = 0
      let x = 0
      let y = 0
      animate('wheel', point, 196 * scale, 900, (c, age) => {
        const dt = Math.min(50, age - last)
        last = age
        vx *= Math.exp(-dt / 260)
        vy *= Math.exp(-dt / 260)
        x += vx * dt
        y += vy * dt
        c.scale(scale, scale)
        for (let i = 0; i < count; i++) {
          const px = (i * 73 + x) % 340
          const py = (i * 127 + y) % 340
          const u = (px + 510) % 340 - 170 + 12 * sin(age / 245 + i)
          const v = (py + 510) % 340 - 170
          c.save()
          c.globalAlpha *= unit((166 - Math.hypot(u, v)) / 54)
          c.beginPath()
          c.moveTo(u, v)
          c.lineTo(u - vx * 42, v - vy * 42)
          trace(c, secondary, 1)
          mote(c, scene, i, u, v, 4 + i % 6, i + (x + y) / 64)
          c.restore()
        }
      })
    }
    if (!active) return
    const now = performance.now()
    active.until = now + 900
    const speed = (v: number, delta: number) => Math.max(-1.1, Math.min(1.1, (delta * v > 0 ? 0 : v) - delta / 320))
    vx = speed(vx, dx)
    vy = speed(vy, dy)
    stirMargins(now)
  }
  return { stop, charge, burst, circle, flick, stroke, finishStroke, dwell, edge, wheel, current: () => active?.kind }
}
