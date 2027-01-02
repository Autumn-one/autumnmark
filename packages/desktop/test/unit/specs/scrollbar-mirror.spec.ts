import { expect, it, vi } from 'vitest'
import { ScrollbarMirror } from '@/components/editorWithTabs/scrollbarMirror'

const travel = 8_000_000 - 640

it('mirrors progress within the track without forcing a scrollTop readback', () => {
  const mirror = new ScrollbarMirror()
  const read = vi.fn(() => 0)
  const write = vi.fn()
  const bar = Object.defineProperty(document.createElement('div'), 'scrollTop', { get: read, set: write })
  mirror.position(bar, -0.2, travel)
  mirror.position(bar, 0.5, travel)
  mirror.position(bar, 0.5, travel)
  mirror.position(bar, 1.1, travel)
  expect(write.mock.calls).toEqual([[0], [travel / 2], [travel]])
  expect(read).not.toHaveBeenCalled()
})

it.each([1, 1.25, 1.5, 2, 0, -1, NaN, Infinity])('distinguishes rounded echoes from navigation at DPR %s', dpr => {
  const mirror = new ScrollbarMirror()
  const bar = { scrollTop: 0, scrollHeight: 8_000_000, clientHeight: 640 }
  mirror.position(bar, 100.85 / travel, travel)
  bar.scrollTop = 100
  expect(mirror.requestedProgress(bar, dpr)).toBeUndefined()
  mirror.position(bar, 1, travel)
  bar.scrollTop = travel - 1
  expect(mirror.requestedProgress(bar, dpr)).toBeUndefined()
  bar.scrollTop = travel - 3
  expect(mirror.requestedProgress(bar, dpr)).toBe(bar.scrollTop / travel)
  bar.scrollTop = 0
  expect(mirror.requestedProgress(bar, dpr)).toBe(0)
  mirror.reset()
  bar.scrollTop = travel
  expect(mirror.requestedProgress(bar, dpr)).toBe(1)
})
