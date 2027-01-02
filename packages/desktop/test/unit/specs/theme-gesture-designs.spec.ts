import { afterEach, describe, expect, it, vi } from 'vitest'
import { bundledThemes } from 'common/theme'
import { defaults, gestureKeys } from '@shared/themeExperience'
import { designs } from '@/themeInteraction/designs'
import { attachInteraction } from '@/themeInteraction'
import { selectedRows, selectionArt } from '@/themeInteraction/selection'
import { scenes } from '@/themeExperience/registry'
import { prepareSprite } from '@/themeInteraction/sprite'
import { positionCanvas } from '@/themeInteraction/canvas'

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
  it('anchors the fade to the pointer when a split pane crops the effect', () => {
    const { c } = geometryProbe()
    const canvas = document.createElement('canvas')
    const pen = Object.assign(Object.create(c), { canvas })
    const pane = new DOMRect(320, 64, 400, 500)
    positionCanvas(pen, pane, new DOMRect(320, 64, 104, 122), { center: { x: 324, y: 86 }, radius: 100 })
    expect(canvas.style.maskImage).toContain('100px at 4px 22px')
  })

  it('removes black backing without making translucent artwork opaque', () => {
    const data = new Uint8ClampedArray([0, 0, 0, 255, 128, 64, 0, 255, 0, 64, 128, 128])
    const { c } = geometryProbe()
    const write = vi.fn()
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function(this: HTMLCanvasElement) {
      return Object.assign(Object.create(c), { canvas: this, getImageData: () => ({ data }), putImageData: write })
    })
    try {
      prepareSprite(new Image(), { crop: [0, 0, 3, 1], blackMatte: true })
      expect(write).toHaveBeenCalledWith({ data: new Uint8ClampedArray([
        0, 0, 0, 0, 255, 128, 0, 128, 0, 128, 255, 64
      ]) }, 0, 0)
    } finally {
      context.mockRestore()
    }
  })

  it.each([...gestureKeys, 'release'] as const)('has distinct geometry for every %s', kind => {
    const { c, calls } = geometryProbe()
    const signatures = new Map<string, string>()
    for (const { id } of bundledThemes) {
      calls.length = 0
      for (const t of [0.2, 0.67, 1]) {
        designs[id][kind](c, { t, a: 3 * t, power: 1, i: 0, accent: '#888888' })
      }
      expect(calls.some(([name]) => name === 'fill' || name === 'stroke' || name === 'fillRect'), id).toBe(true)
      const signature = JSON.stringify(calls)
      expect(signatures.get(signature), id).toBeUndefined()
      signatures.set(signature, id)
    }
    expect(signatures.size).toBe(bundledThemes.length)
  })

  it('merges adjacent formatted text without covering gaps or painting outside the viewport', () => {
    const box = { left: 10, top: 10, right: 100, bottom: 90 }
    const rects = [[0, 0, 43, 8], [0, 20, 43, 40], [43, 19, 56, 42], [78, 20, 111, 40], [10, 55, 44, 75]]
      .map(([left, top, right, bottom]) => ({ left, top, right, bottom }))
    expect(selectedRows(rects, box)).toEqual([
      { left: 10, top: 19, right: 56, bottom: 42 },
      { left: 78, top: 20, right: 100, bottom: 40 },
      { left: 10, top: 55, right: 44, bottom: 75 }
    ])
  })

  it('avoids empty selection frames on tab changes and clears a collapsed highlight synchronously', async() => {
    const host = document.createElement('div')
    host.textContent = 'Select this text'
    document.body.append(host)
    const selection = document.getSelection()
    if (!selection) throw new Error('Missing DOM selection')
    selection.removeAllRanges()
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }))
    vi.stubGlobal('ResizeObserver', class { disconnect() {} })
    const request = vi.fn(() => 41)
    const cancel = vi.fn()
    vi.stubGlobal('requestAnimationFrame', request)
    vi.stubGlobal('cancelAnimationFrame', cancel)
    const controller = new AbortController()
    const art = selectionArt(host, 'airmail', scenes.airmail, false, () => true, () => false, controller.signal)
    try {
      expect(art).toBeDefined()
      art?.refresh()
      await Promise.resolve()
      expect(request).not.toHaveBeenCalled()
      selection.selectAllChildren(host)
      art?.refresh()
      await Promise.resolve()
      expect(request).toHaveBeenCalledOnce()
      selection.collapseToStart()
      art?.refresh()
      expect(cancel).toHaveBeenCalledWith(41)
      art?.refresh()
      await Promise.resolve()
      expect(request).toHaveBeenCalledOnce()
    } finally {
      controller.abort()
      selection.removeAllRanges()
      host.remove()
    }
  })

  it('triggers the first middle-click before focus IPC arrives and protects it from boundary pointer events', () => {
    const { c } = geometryProbe()
    const origGetContext = HTMLCanvasElement.prototype.getContext
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function(this: HTMLCanvasElement, kind: string) {
      if (kind === '2d') {
        return Object.assign(Object.create(c), { canvas: this }) as unknown as CanvasRenderingContext2D
      }
      return origGetContext.call(this, kind as never)
    } as never)
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {}
    }))
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    })
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => {})

    const pointer = (type: string, init: MouseEventInit = {}) => {
      const event = new MouseEvent(type, init)
      Object.defineProperty(event, 'pointerType', { value: 'mouse' })
      Object.defineProperty(event, 'isPrimary', { value: true })
      return event
    }

    const host = document.createElement('div')
    const child = document.createElement('p')
    host.append(child)
    document.body.append(host)
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600))

    // 1. Stale inactive window (setActive(false)) allows first middle-click, blocks passive edges; 'hidden' blocks all.
    const airmail = attachInteraction(host, 'airmail', { ...defaults('airmail'), hover: false }, () => {}, false, false)
    try {
      airmail?.setActive(false)
      host.dispatchEvent(pointer('pointerenter', { clientX: 20, clientY: 20 }))
      expect(document.querySelector('canvas[data-response="arrival"]')).toBeNull()

      child.dispatchEvent(pointer('pointerdown', { bubbles: true, button: 1, buttons: 4, clientX: 200, clientY: 200 }))
      const burst = document.querySelector('canvas[data-response="middle"]')
      expect(burst).not.toBeNull()

      // Boundary pointerleave + pointerenter on host (airmail) must not kill an active middle burst.
      airmail?.setActive(true)
      host.dispatchEvent(pointer('pointerleave', { clientX: 200, clientY: 200 }))
      host.dispatchEvent(pointer('pointerenter', { clientX: 200, clientY: 200 }))
      expect(document.querySelector('canvas[data-response="middle"]')).toBe(burst)

      // Hard-hidden state (hidden preview / inspect mode) must still suppress middle-click.
      airmail?.setActive('hidden')
      expect(document.querySelector('canvas[data-response="middle"]')).toBeNull()
      child.dispatchEvent(pointer('pointerdown', { bubbles: true, button: 1, buttons: 4, clientX: 200, clientY: 200 }))
      expect(document.querySelector('canvas[data-response="middle"]')).toBeNull()
    } finally {
      airmail?.dispose()
    }

    // 2. Releasing a middle press outside host clears lastMiddle so a later mouseup-only click still fires,
    //    and documentElement pointerleave must not cancel an active middle burst.
    const pine = attachInteraction(host, 'pine-ink', { ...defaults('pine-ink'), hover: false }, () => {}, false, false)
    try {
      child.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 1, buttons: 4, clientX: 150, clientY: 150 }))
      const first = document.querySelector('canvas[data-response="middle"]')
      expect(first).not.toBeNull()

      document.documentElement.dispatchEvent(pointer('pointerleave', { clientX: 150, clientY: 150 }))
      document.documentElement.dispatchEvent(pointer('pointerenter', { clientX: 150, clientY: 150 }))
      expect(document.querySelector('canvas[data-response="middle"]')).toBe(first)

      // Release outside host (e.g. dragged into sidebar/chrome during autoscroll).
      document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 1, clientX: 10, clientY: 10 }))

      // Next middle-click exits autoscroll with mouseup only.
      child.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 1, clientX: 160, clientY: 160 }))
      const second = document.querySelector('canvas[data-response="middle"]')
      expect(second).not.toBeNull()
      expect(second).not.toBe(first)
    } finally {
      pine?.dispose()
      host.remove()
      vi.restoreAllMocks()
    }
  })
})
