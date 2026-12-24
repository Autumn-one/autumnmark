import type { AnimeTheme } from '@shared/themeExperience'
import { createBrush, PI, sin, cos, clamp } from './brush'
import { positionCanvas, responseCanvas, type Point } from '../canvas'
interface Sample extends Point {
  time: number
  n: number
}
export function animeTrail(host: HTMLElement, theme: AnimeTheme, full: boolean) {
  const length = theme === 'bleach' ? 320 : theme === 'inuyasha' ? 680 : 410
  const size = full ? 560 : 410
  const trail: Sample[] = []
  let count = 0
  let frame = 0
  let pen: CanvasRenderingContext2D | undefined
  let paint: ((now: number) => void) | undefined
  function painter(ctx: CanvasRenderingContext2D) {
    const { scope, dot, halo, line, shape, glint, shard, jewel, arrowhead } = createBrush(ctx)
    return (now: number) => {
      if (trail.length < 2) return
      const last = trail[trail.length - 1]
      const width = full ? 1 : 0.55
      if (theme === 'bleach') {
        for (let j = 1; j < trail.length; j++) {
          const a = trail[j - 1],
            b = trail[j]
          const f = 1 - (now - a.time) / length
          const speed = clamp(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1, b.time - a.time) / 2)
          const thick = (3 + 8 * speed) * f * width
          scope(a.x, a.y, Math.atan2(b.y - a.y, b.x - a.x), 1, f, () => {
            const d = Math.hypot(b.x - a.x, b.y - a.y)
            line(
              [
                [0, 0],
                [d, 0]
              ],
              '#d52220',
              thick
            )
            line(
              [
                [0, -thick * 0.12],
                [d, -thick * 0.12]
              ],
              '#231016',
              thick * 0.64
            )
            line(
              [
                [0, thick * 0.33],
                [d, thick * 0.33]
              ],
              '#fff1cf',
              1.2 * width
            )
            if (j % 2 === 0) dot(0, 22 * (1 - f) * sin(a.time), 2 * f, '#f25132')
          })
        }
      } else if (theme === 'inuyasha') {
        for (let j = 1; j < trail.length; j++) {
          const a = trail[j - 1],
            b = trail[j]
          const v = (now - a.time) / length,
            k = 1 - v
          scope(a.x, a.y + v * 13, 0, 1, k * width, () => {
            line(
              [
                [0, 0],
                [b.x - a.x, b.y - a.y]
              ],
              '#bf7ab5',
              1.5 * k
            )
            const dx = sin(a.time * 7) * v * 24,
              dy = sin(a.time * 3) * v * 27
            halo(dx, dy, 12, '#d48ce2b0')
            if (a.n % 8 === 0) shard(dx, dy, v * 6, 0.62, k)
            else glint(dx, dy, 2 + (a.n % 5), '#ab509e', 0.88)
          })
        }
        jewel(last.x, last.y, 0.33, width * (1 - (now - last.time) / length))
      } else {
        const first = trail[0],
          mid = trail[Math.floor(trail.length * 0.47)]
        const ang = Math.atan2(last.y - first.y, last.x - first.x)
        const alpha = (1 - (now - last.time) / length) * width
        for (const d of [-1, 1]) {
          const ox = -sin(ang) * d,
            oy = cos(ang) * d
          const points = [
            [first.x + ox * 14, first.y + oy * 14],
            [mid.x + ox * 17, mid.y + oy * 17, last.x + ox * 3, last.y + oy * 3]
          ]
          scope(0, 0, 0, 1, alpha, () => {
            line(points, '#10201d', 3.7)
            line(points, '#f3d698', 1.4)
            scope(first.x + ox * 14, first.y + oy * 14, ang + PI, 0.78, 1, () =>
              shape(arrowhead, '#1c3530', '#efcf95', 1.25)
            )
          })
        }
        for (const a of trail) {
          const v = (now - a.time) / length
          halo(
            a.x + sin(a.n) * v * 14,
            a.y - 15 * v,
            4 + 14 * v,
            'rgba(211,225,215,' + 0.48 * (1 - v) * width + ')'
          )
        }
      }
    }
  }
  function reset() {
    cancelAnimationFrame(frame)
    frame = 0
    pen?.canvas.remove()
    pen = undefined
    paint = undefined
    trail.length = 0
  }
  function render(now: number) {
    while (trail.length && trail[0].time < now - length) trail.shift()
    const end = trail[trail.length - 1]
    if (!pen || !end || trail.length < 2) {
      reset()
      return
    }
    const left = end.x - size / 2,
      top = end.y - size / 2
    pen.clearRect(0, 0, size, size)
    pen.save()
    positionCanvas(pen, host.getBoundingClientRect(), left, top)
    pen.translate(-left, -top)
    pen.lineCap = 'round'
    pen.lineJoin = 'round'
    paint?.(now)
    pen.restore()
    frame = requestAnimationFrame(render)
  }
  function follow(point: Point) {
    const now = performance.now()
    const last = trail[trail.length - 1]
    if (last) {
      const distance = Math.hypot(last.x - point.x, last.y - point.y)
      if (now - last.time > length || distance > size / 2) reset()
      else if (distance < 2) return
    }
    trail.push({ ...point, time: now, n: count++ })
    if (trail.length > 64) trail.shift()
    if (trail.length < 2) return
    if (!pen) {
      pen = responseCanvas(size, size, theme + '-trail')
      if (pen) paint = painter(pen)
    }
    if (!frame) frame = requestAnimationFrame(render)
  }
  function angle() {
    const start = trail[Math.max(0, trail.length - 8)],
      end = trail[trail.length - 1]
    if (start && end && Math.hypot(end.x - start.x, end.y - start.y) > 12)
      return Math.atan2(end.y - start.y, end.x - start.x)
    return -0.46
  }
  return { follow, reset, angle }
}
