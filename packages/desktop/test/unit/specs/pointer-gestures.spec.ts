import { describe, expect, it } from 'vitest'
import { defaults, gestureKeys, optionsFor, type ExperienceOptions } from '@shared/themeExperience'
import { circleIn, flickFrom, flickTrail, nextCombo, type Sample } from '@/themeInteraction/pointerPath'

function path(fn: (angle: number) => number[], duration = 900): Sample[] {
  return Array.from({ length: 49 }, (_, i) => {
    const [x, y] = fn(i * Math.PI / 24)
    return { x, y, time: duration * i / 48 }
  })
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

  it('rejects jitter, narrow ellipses, open arcs, long traces and crossing paths', () => {
    const circle = (a: number) => [80 * Math.cos(a), 80 * Math.sin(a)]
    expect(circleIn(path(a => [10 * Math.cos(a), 10 * Math.sin(a)]))).toBeUndefined()
    expect(circleIn(path(a => [80 * Math.cos(a), 20 * Math.sin(a)]))).toBeUndefined()
    expect(circleIn(path(circle).slice(0, 38))).toBeUndefined()
    expect(circleIn(path(circle, 3500))).toBeUndefined()
    expect(circleIn(path(a => [80 * Math.cos(a), 80 * Math.sin(2 * a)]))).toBeUndefined()
  })

  it('only treats sufficiently long, straight, fast motion as a flick', () => {
    const line = (a: number) => [a * 33, a * 24]
    expect(flickFrom(path(line, 95))).toBeDefined()
    expect(flickFrom(path(line, 450))).toBeUndefined()
    expect(flickFrom(path(line, 95).slice(0, 12))).toBeUndefined()
    expect(flickFrom(path(a => [60 * Math.cos(a), 60 * Math.sin(a)], 110))).toBeUndefined()
  })

  it('pins the tip to the latest event and limits the tail by distance around a corner', () => {
    const path = [{ x: 0, y: 0, time: 0 }, { x: 500, y: 0, time: 25 }, { x: 500, y: 48, time: 45 }]
    const tip = { x: 500, y: 50, time: 46 }
    const trail = flickTrail(path, tip, 120)
    expect(trail[0]).toEqual({ x: 500, y: 50, angle: Math.PI / 2 })
    expect(trail.at(-1)).toEqual({ x: 430, y: 0, angle: 0 })
    expect(trail.every(p => p.x === 500 || p.y === 0)).toBe(true)
    expect(flickTrail(path, tip, 60).at(-1)?.x).toBe(490)
  })

  it('ignores stale positions and repeated samples in the flick tail', () => {
    const tip = { x: 180, y: 0, time: 300 }
    const start = { x: 120, y: 0, time: 280 }
    const trail = flickTrail([{ x: 0, y: 0, time: 0 }, start, start, tip], tip, 120)
    expect(trail.at(-1)).toEqual({ x: 120, y: 0, angle: 0 })
    expect(flickTrail([tip], tip, 120)).toHaveLength(1)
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
    expect(optionsFor([migrated], 'haku').wheel).toBe(true)
  })
})
