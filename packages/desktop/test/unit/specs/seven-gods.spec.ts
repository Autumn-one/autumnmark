import { describe, expect, it, vi } from 'vitest'
import { battleLayout, castTime, FireVolley } from '@/themeInteraction/sevenGods'

describe('seven gods battles', () => {
  it('accelerates a continuous scroll without losing progress or postponing the impact', () => {
    const volley = new FireVolley(100, 1)
    const originalEnd = volley.until
    for (let now = 110; now <= 510; now += 10) {
      const before = volley.progress(now)
      volley.accelerate(now, 110)
      expect(volley.progress(now)).toBeCloseTo(before)
      expect(volley.progress(now)).toBeGreaterThanOrEqual((now - 100) / castTime.wheel)
    }
    expect(volley.until).toBeLessThan(originalEnd)
    expect(volley.progress(volley.until)).toBeCloseTo(1)
    expect(volley.canAccelerate(520, 1)).toBe(true)
    expect(volley.canAccelerate(520, -1)).toBe(false)
    expect(volley.canAccelerate(920, 1)).toBe(false)
  })

  it('keeps the core in a narrow split pane and scales with the drawn loop', () => {
    const box = new DOMRect(40, 60, 320, 420)
    const sizes = [35, 110].map(radius => {
      const layout = battleLayout(box, 'circle', true, radius)
      if (!layout) throw new Error('Missing layout')
      const translate = vi.fn()
      const scale = vi.fn()
      layout.place({ translate, scale } as unknown as CanvasRenderingContext2D, { x: 41, y: 479 })
      const [x, y] = translate.mock.calls[0]
      const [size] = scale.mock.calls[0]
      expect(layout.center.x + x - 225 * size).toBeGreaterThanOrEqual(box.left)
      expect(layout.center.y + y + 225 * size).toBeLessThanOrEqual(box.bottom)
      return size
    })
    expect(sizes[1]).toBeGreaterThan(sizes[0])
    expect(battleLayout(new DOMRect(0, 0, 0, 400), 'middle', false)).toBeUndefined()
  })
})
