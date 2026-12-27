import { describe, expect, it } from 'vitest'
import { defaults, gestureKeys, optionsFor, type ExperienceOptions } from '@shared/themeExperience'
import { circleIn, flickFrom, nextCombo, type Sample } from '@/themeInteraction/pointerPath'

function path(fn: (angle: number) => number[], duration = 900, steps = 48): Sample[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const [x, y] = fn(i * 2 * Math.PI / steps)
    return { x, y, time: duration * i / steps }
  })
}

function streamCircle(points: Sample[]) {
  const trace: Sample[] = []
  for (const point of points) {
    const previous = trace.at(-1)
    if (previous && Math.hypot(point.x - previous.x, point.y - previous.y) < 4) continue
    trace.push(point)
    const loop = circleIn(trace)
    if (loop) return loop
  }
}

describe('pointer gestures', () => {
  it.each([-1, 1])('recognizes a hand-drawn loop with a lead-in and spin %i', spin => {
    const points = path(a => [130 + 63 * Math.cos(a) + Math.sin(8 * a), 80 + spin * 55 * Math.sin(a)])
    const loop = circleIn([{ x: 0, y: 0, time: -60 }, ...points])
    expect(loop?.x).toBeCloseTo(130, 0)
    expect(loop?.y).toBeCloseTo(80, 0)
    expect(loop?.radius).toBeCloseTo(59, 0)
    expect(loop?.spin).toBe(spin)
  })

  it('keeps only the closed part of a traced gesture after the sampling buffer is cleared', () => {
    const points = path(a => [150 + 64 * Math.cos(a), 100 + 64 * Math.sin(a)])
    const trace = [{ x: 490, y: 50, time: -50 }, ...points]
    const ordinary = circleIn(trace)
    const captured = circleIn(trace, true)
    trace.length = 0
    expect(ordinary?.trace).toBeUndefined()
    expect(captured?.trace?.length).toBeGreaterThan(40)
    for (const point of captured?.trace ?? []) {
      expect(Math.hypot(point.x - 150, point.y - 100)).toBeCloseTo(64, 0)
    }
  })

  it('recognizes fast sparse 60 Hz circles including overshoot crossings and continuous spins', () => {
    for (const duration of [90, 115, 135, 160]) {
      const dt = 1000 / 60
      const samples: Sample[] = []
      for (let time = 0; time <= duration * 1.3; time += dt) {
        const a = 0.4 + 2 * Math.PI * time / duration
        samples.push({ x: 240 + 80 * Math.cos(a), y: 180 + 80 * Math.sin(a), time })
      }
      const loop = streamCircle(samples)
      expect(loop?.x).toBeCloseTo(240, -1)
      expect(loop?.y).toBeCloseTo(180, -1)
      expect(loop?.spin).toBe(1)
    }
  })

  it('recognizes fast hand-drawn circles with spiral drift and elliptical wrist motion', () => {
    const spiral = Array.from({ length: 16 }, (_, i) => {
      const p = i / 13
      const a = 2 * Math.PI * p
      const r = 80 * (1 + 0.3 * p)
      return { x: 260 + 35 * p + r * Math.cos(a), y: 200 + r * 0.72 * Math.sin(a), time: i * 16 }
    })
    expect(streamCircle(spiral)).toBeDefined()
    const wristOval = path(a => [200 + 100 * Math.cos(a), 180 + 58 * Math.sin(a)], 150, 10)
    expect(streamCircle(wristOval)).toBeDefined()
  })

  it('rejects jitter, narrow ellipses, open arcs, long traces, polygons and crossing paths', () => {
    const circle = (a: number) => [80 * Math.cos(a), 80 * Math.sin(a)]
    expect(circleIn(path(a => [10 * Math.cos(a), 10 * Math.sin(a)]))).toBeUndefined()
    expect(circleIn(path(a => [80 * Math.cos(a), 20 * Math.sin(a)]))).toBeUndefined()
    expect(circleIn(path(circle).slice(0, 38))).toBeUndefined()
    expect(circleIn(path(circle, 3500))).toBeUndefined()
    const figureEight = path(a => [80 * Math.cos(a), 80 * Math.sin(2 * a)])
    expect(circleIn(figureEight)).toBeUndefined()
    expect(streamCircle(figureEight)).toBeUndefined()
    const vertices = [[0, 0], [120, 0], [60, 104], [0, 0]]
    const triangle: Sample[] = []
    for (let e = 0; e < 3; e++) {
      for (let k = 0; k < 10; k++) {
        const f = k / 10
        triangle.push({
          x: vertices[e][0] + (vertices[e + 1][0] - vertices[e][0]) * f,
          y: vertices[e][1] + (vertices[e + 1][1] - vertices[e][1]) * f,
          time: (e * 10 + k) * 16
        })
      }
    }
    triangle.push({ x: 0, y: 0, time: 480 })
    expect(streamCircle(triangle)).toBeUndefined()
  })

  it('only treats sufficiently long, straight, fast motion as a flick', () => {
    const line = (a: number) => [a * 33, a * 24]
    expect(flickFrom(path(line, 95))).toBeDefined()
    expect(flickFrom(path(line, 450))).toBeUndefined()
    expect(flickFrom(path(line, 95).slice(0, 12))).toBeUndefined()
    expect(flickFrom(path(a => [60 * Math.cos(a), 60 * Math.sin(a)], 110))).toBeUndefined()
  })

  it('keeps rapid clicks local and restarts after a pause, a move or a five-click combo', () => {
    let sequence
    for (let i = 1; i <= 6; i++) {
      sequence = nextCombo(sequence, { x: 12, y: 56, time: 210 * i })
      expect(sequence.count).toBe(i === 6 ? 1 : i)
    }
    expect(nextCombo(sequence, { x: 12, y: 56, time: 2000 }).count).toBe(1)
    expect(nextCombo(sequence, { x: 120, y: 56, time: 1360 }).count).toBe(1)
  })

  it('respects previous opt-outs and stores each gesture separately for each theme', () => {
    const id = 'pine-ink'
    const legacy = { id, hover: false, click: false } as ExperienceOptions
    const migrated = optionsFor([legacy], id)
    for (const key of gestureKeys) {
      expect(defaults(id)[key]).toBe(true)
      expect(migrated[key]).toBe(false)
      expect(defaults('local:pine-ink:quiet')[key]).toBe(false)
      expect(optionsFor([{ ...migrated, [key]: true }], id)[key]).toBe(true)
    }
    expect(optionsFor([{ ...legacy, wheel: 'false' } as never], id).wheel).toBe(false)
    expect(optionsFor([migrated], 'airmail').wheel).toBe(true)
  })
})
