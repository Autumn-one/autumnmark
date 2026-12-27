import { describe, expect, it } from 'vitest'
import type { Sample } from '@/themeInteraction/pointerPath'
import { appendSample, measureCircle } from '@/themeInteraction/youji/trace'

function oval(spin: number, rx: number, ry: number, count: number, duration: number, fraction = 1) {
  const path: Sample[] = []
  for (let step = 0; step <= count; step++) {
    const angle = step / count * fraction * Math.PI * 2 * spin
    appendSample(path, {
      x: 375 + rx * (Math.cos(angle) + Math.sin(angle * 6 + 0.21) * 0.037),
      y: 213 + ry * (Math.sin(angle) + Math.cos(5 * angle) * 0.041),
      time: duration * step / count
    })
  }
  return path
}

describe('Vermilion Bird circle recognition', () => {
  it.each([
    [1, 75, 74, 10, 60],
    [-1, 75, 74, 10, 60],
    [1, 134, 58, 150, 4500],
    [-1, 62, 125, 150, 2100],
    [1, 30, 24, 38, 570],
    [-1, 92, 78, 320, 4800]
  ])('recognizes direction %i with radii %i × %i over %i samples in %i ms', (spin, rx, ry, n, ms) => {
    const loop = measureCircle(oval(spin, rx, ry, n, ms))
    expect(loop?.spin).toBe(spin)
    expect(loop?.progress).toBe(1)
    expect(Math.abs((loop?.x ?? 0) - 375)).toBeLessThan(rx * 0.1)
    expect(Math.abs((loop?.y ?? 0) - 213)).toBeLessThan(ry * 0.1)
  })

  it('drops the approach, shows direction before closing and allows a small gap', () => {
    const approach = [{ x: 3, y: 25, time: -40 }, { x: 260, y: 100, time: -20 }]
    const path = oval(-1, 127, 100, 40, 1100, 0.9)
    const partial = measureCircle([...approach, ...path.slice(0, 33)])
    expect(partial?.spin).toBe(-1)
    expect(partial?.progress).toBeGreaterThan(0)
    expect(partial?.progress).toBeLessThan(1)
    const loop = measureCircle([...approach, ...path])
    expect(loop?.progress).toBe(1)
    expect(loop?.trace).not.toContain(approach[1])
  })

  it('rejects strokes, tiny movements and direction changes', () => {
    const wave = Array.from({ length: 41 }, (_, i) => ({ x: i * 12, y: Math.sin(i / 3) * 47, time: i * 25 }))
    const half = oval(1, 80, 80, 24, 700, 0.5)
    for (const path of [wave, oval(-1, 100, 12, 24, 750), oval(1, 8, 9, 14, 550), [...half, ...[...half].reverse()]]) {
      expect(measureCircle(path)?.progress).not.toBe(1)
    }
  })

  it('separates strokes after a pause and caps history during slow movement', () => {
    const points = oval(1, 100, 90, 36, 980)
    appendSample(points, { x: 100, y: 200, time: 1600 })
    expect(points).toHaveLength(1)
    for (let i = 1; i <= 800; i++) appendSample(points, { x: i * 4, y: 200, time: 1600 + 10 * i })
    expect(points.length).toBeLessThanOrEqual(128)
    expect(points[0].time).toBeGreaterThanOrEqual(4400)
  })
})
