import { describe, expect, it } from 'vitest'
import { BoneWave } from '@/themeInteraction/boneSpurs/wheel'
import type { Phase } from '@/themeInteraction/designs/motion'

const bounds = new DOMRect(0, 0, 800, 600)
const point = { x: 400, y: 300 }

function sample(wave: BoneWave, now: number) {
  let x = 0
  let y = 0
  const g = {
    save() {}, restore() {}, scale() {}, rotate() {},
    translate(left: number, top: number) {
      x = left
      y = top
    }
  } as unknown as CanvasRenderingContext2D
  const spikes: (Phase & { x: number, y: number })[] = []
  wave.paint(g, now, (_, phase) => {
    spikes.push({ ...phase, x, y })
  }, '#ad382e')
  return spikes
}

describe('Kimimaro wheel growth', () => {
  it.each([
    [0, -120, 400, 196],
    [0, 120, 400, 404],
    [-120, 0, 296, 300],
    [120, 0, 504, 300]
  ])('advances consecutive roots along the wheel delta (%i, %i)', (dx, dy, x, y) => {
    const wave = new BoneWave(1)
    wave.feed(point, dx, dy, bounds, 0)
    const spikes = sample(wave, 470)
    expect(spikes.length).toBeGreaterThan(4)
    expect(spikes[0].x).toBeCloseTo(x)
    expect(spikes[0].y).toBeCloseTo(y)
    expect(spikes[0].t).toBeLessThan(0.15)
    expect(spikes.at(-1)?.t).toBeGreaterThan(0.5)
    expect(sample(wave, wave.until)).toHaveLength(0)
  })

  it('keeps old roots anchored during a reversal while the new spikes grow', () => {
    const wave = new BoneWave(1)
    wave.feed(point, 0, -120, bounds, 0)
    const first = sample(wave, 320)
    wave.feed({ x: 200, y: 150 }, 0, 120, bounds, 320)
    const crossed = sample(wave, 418)
    const old = crossed.filter(s => s.x === point.x)
    expect(old).toHaveLength(first.length)
    expect(old.every(s => s.a === 0 && s.y === 196 && s.power > 0 && s.power < 1)).toBe(true)
    expect(crossed[0]).toMatchObject({ a: Math.PI, power: 1, x: 200, y: 254 })
    const next = sample(wave, 530)
    expect(next.length).toBeGreaterThan(1)
    expect(next.every(s => s.x === 200)).toBe(true)
  })

  it('limits active spikes to the lifetime of a wave during sustained trackpad input', () => {
    const wave = new BoneWave(0.72)
    for (let ms = 0; ms <= 10000; ms += 16) {
      wave.feed(point, 0, 12, bounds, ms)
      const visible = sample(wave, ms)
      expect(visible.length).toBeLessThanOrEqual(12)
      expect(visible.length).toBeGreaterThan(0)
    }
    expect(sample(wave, wave.until)).toHaveLength(0)
  })
})
