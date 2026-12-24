import { afterEach, describe, expect, it, vi } from 'vitest'
import { featuredThemes } from 'common/theme'
import { gestureKeys } from '@shared/themeExperience'
import { designs } from '@/themeInteraction/designs'
import { selectedRows } from '@/themeInteraction/selection'

// Record paths and transforms only. A different color or gradient cannot make a duplicate pass.
function geometryProbe() {
  const calls: unknown[][] = []
  class Path {
    constructor(readonly path = '') {}
    moveTo(...args: number[]) { calls.push(['moveTo', ...args]) }
    lineTo(...args: number[]) { calls.push(['lineTo', ...args]) }
    quadraticCurveTo(...args: number[]) { calls.push(['quadraticCurveTo', ...args]) }
    bezierCurveTo(...args: number[]) { calls.push(['bezierCurveTo', ...args]) }
    closePath() { calls.push(['closePath']) }
    ellipse(...args: number[]) { calls.push(['ellipse', ...args]) }
    arc(...args: number[]) { calls.push(['arc', ...args]) }
    rect(...args: number[]) { calls.push(['rect', ...args]) }
  }
  vi.stubGlobal('Path2D', Path)
  const gradient = { addColorStop() {} }
  const c = new Proxy({} as CanvasRenderingContext2D, {
    get(_, name) {
      if (name === 'createLinearGradient' || name === 'createRadialGradient') return () => gradient
      if (name === 'globalAlpha') return 1
      return (...args: unknown[]) => {
        if (args.some(value => typeof value === 'number' && !Number.isFinite(value))) {
          throw new Error('Invalid coordinate in ' + String(name))
        }
        calls.push([name, ...args])
      }
    }
  })
  return { calls, c }
}

afterEach(() => vi.unstubAllGlobals())

describe('featured theme choreography', () => {
  it.each([...gestureKeys, 'release'] as const)('has distinct geometry for every %s', kind => {
    const { c, calls } = geometryProbe()
    const signatures = new Map<string, string>()
    for (const { id } of featuredThemes) {
      calls.length = 0
      for (const t of [0.2, 0.67, 1]) {
        designs[id][kind](c, { t, a: 3 * t, power: 1, i: 0, accent: '#888888' })
      }
      expect(calls.some(([name]) => name === 'fill' || name === 'stroke' || name === 'fillRect'), id).toBe(true)
      const signature = JSON.stringify(calls)
      expect(signatures.get(signature), id).toBeUndefined()
      signatures.set(signature, id)
    }
    expect(signatures.size).toBe(featuredThemes.length)
  })

  it('merges adjacent formatted text without covering gaps or painting outside the viewport', () => {
    const box = { left: 10, top: 10, right: 100, bottom: 90 }
    const rects = [[0, 0, 43, 8], [0, 20, 43, 40], [43, 21, 56, 40], [78, 20, 111, 40], [10, 55, 44, 75]]
      .map(([left, top, right, bottom]) => ({ left, top, right, bottom }))
    expect(selectedRows(rects, box)).toEqual([
      { left: 10, top: 20, right: 56, bottom: 40 },
      { left: 78, top: 20, right: 100, bottom: 40 },
      { left: 10, top: 55, right: 44, bottom: 75 }
    ])
  })
})
