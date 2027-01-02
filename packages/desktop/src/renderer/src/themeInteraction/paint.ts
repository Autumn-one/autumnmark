import type { Scene } from '../themeExperience/registry'
import { positionCanvas, responseCanvas, type Point } from './canvas'
import { arcFor, type Reaction } from './arcs'

type ResponseKind = Reaction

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
  if (kind === 'context') return full ? 1580 : 1200
  if (kind === 'double') return full ? 1690 : 1310
  if (kind === 'scene') return sceneDuration ?? 3000
  return full ? 1080 : 730
}

export function painter(host: HTMLElement, scene: Scene, full: boolean) {
  const arc = arcFor(scene.effect)

  const active = new Map<HTMLCanvasElement, number>()
  function clear(canvas: HTMLCanvasElement) {
    cancelAnimationFrame(active.get(canvas) ?? 0)
    active.delete(canvas)
    canvas.remove()
  }
  function draw(point: Point & { angle?: number }, kind: ResponseKind, rect?: DOMRect, step = 0, side = 1, artwork = scene) {
    if (active.size >= 6) {
      const canvases = Array.from(active.keys())
      clear(canvases[0])
    }
    const bounds = host.getBoundingClientRect()

    let size = full ? 174 : 110
    if (kind === 'double') size = full ? 248 : 164

    if (kind === 'context') {
      const radius = size / 2
      point = besideMenu(point, bounds, radius)
    }
    const area = rect
    const width = Math.min(area?.width ?? size, window.innerWidth)
    const height = Math.min(area?.height ?? size, window.innerHeight)
    if (width <= 0 || height <= 0) return
    const left = area?.left ?? point.x - width / 2
    const top = area?.top ?? point.y - height / 2
    const origin = { x: point.x - left, y: point.y - top }
    const c = responseCanvas(width, height, kind, Infinity)
    if (!c) return
    const { canvas } = c
    canvas.style.visibility = 'hidden'

    if (arc) {
      canvas.dataset.arc = scene.effect
      canvas.dataset.slot = String(artwork.slot ?? 1)
    }

    positionCanvas(c, bounds, new DOMRect(left, top, width, height))
    const start = performance.now()
    const duration = durationMs(kind, full, arc?.duration)
    function frame(now: number) {
      const t = Math.max(0, (now - start) / duration)
      if (t >= 1 || !c) {
        clear(canvas)
        return
      }
      c.clearRect(0, 0, width, height)
      c.save()
      c.globalAlpha = Math.min(1, t * 14, (1 - t) * 3) * (full ? 1 : 0.81)
      if (arc) {
        arc.draw(c, { kind, t, full, origin, width, height, slot: artwork.slot ?? 1, step, side })
      }
      c.restore()
      if (canvas.style.visibility) canvas.style.removeProperty('visibility')

      active.set(canvas, requestAnimationFrame(frame))
    }
    active.set(canvas, requestAnimationFrame(frame))
  }
  function reset() {
    for (const canvas of active.keys()) clear(canvas)
  }
  return { draw, reset }
}
