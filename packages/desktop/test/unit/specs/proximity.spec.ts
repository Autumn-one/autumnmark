import { createApp, h, nextTick, ref, withDirectives } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { vPrewarm } from '@/services/intentPrewarm'
import { resetProximity } from '@/services/proximity'

const prepare = vi.fn()
const cleanup = vi.fn()
const other = vi.fn()
const label = ref('Open')
const distance = ref(80)
let app: ReturnType<typeof createApp>
let root: HTMLElement
let group: HTMLElement
let target: HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  label.value = 'Open'
  distance.value = 80
  root = document.createElement('div')
  document.body.append(root)
  app = createApp({
    render: () => h('section', [
      withDirectives(h('button', label.value), [[vPrewarm, { prepare, distance: distance.value, cleanup }]]),
      withDirectives(h('button', 'Other'), [[vPrewarm, { prepare: other, distance: 30 }]])
    ])
  })
  app.mount(root)
  group = root.children[0] as HTMLElement
  target = group.children[0] as HTMLElement
  vi.spyOn(group, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 320, 320))
  vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 150, 100, 30))
  vi.spyOn(group.children[1], 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 250, 100, 30))
})

afterEach(() => {
  if (root.firstChild) app.unmount()
  root.remove()
  vi.useRealTimers()
})

function move(y: number, x = 120, options: PointerEventInit = {}) {
  group.dispatchEvent(new PointerEvent('pointermove', {
    bubbles: true, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y, ...options
  }))
}

it('uses the nearest edge, ignores parallel and retreating moves and filters subpixel jitter', () => {
  move(15)
  move(69)
  move(69.5)
  move(70)
  move(70, 130)
  move(67, 130)
  expect(prepare).not.toHaveBeenCalled()
  move(70)
  expect(prepare).toHaveBeenCalledOnce()
  for (let y = 71; y < 150; y++) move(y)
  expect(prepare).toHaveBeenCalledOnce()
  expect(target.getBoundingClientRect).toHaveBeenCalledOnce()
  expect(group.getBoundingClientRect).toHaveBeenCalledOnce()
  expect(other).not.toHaveBeenCalled()
})

it('measures diagonal distance and ignores motion outside the scope', () => {
  move(80, 20)
  move(90, 40)
  expect(prepare).not.toHaveBeenCalled()
  move(94, 44)
  expect(prepare).toHaveBeenCalledOnce()
  group.dispatchEvent(new Event('pointerleave'))
  expect(cleanup).toHaveBeenCalledOnce()
  document.body.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 100, clientY: 120 }))
  move(130)
  expect(prepare).toHaveBeenCalledOnce()
})

it('retains the trajectory across renders of inline options and cleans up on a real configuration change', async() => {
  move(10)
  label.value = 'Changed'
  await nextTick()
  move(100)
  expect(prepare).toHaveBeenCalledOnce()
  label.value = 'Again'
  await nextTick()
  expect(cleanup).not.toHaveBeenCalled()
  distance.value = 50
  await nextTick()
  expect(cleanup).toHaveBeenCalledOnce()
  move(60)
  move(86)
  expect(prepare).toHaveBeenCalledOnce()
  move(100)
  expect(prepare).toHaveBeenCalledTimes(2)
})

it('keeps hover delay on direct entry but can immediately prepare after a jump from outside', async() => {
  const enter = () => target.dispatchEvent(new PointerEvent('pointermove', {
    bubbles: true, pointerType: 'mouse', isPrimary: true, clientX: 120, clientY: 160
  }))
  enter()
  await vi.advanceTimersByTimeAsync(29)
  expect(prepare).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(prepare).toHaveBeenCalledOnce()
  group.dispatchEvent(new Event('pointerleave'))
  move(50)
  enter()
  expect(prepare).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(30)
  expect(prepare).toHaveBeenCalledTimes(2)
})

it.each(['scroll', 'resize', 'wheel', 'submenu'])('drops previous coordinates and lazy measurements on %s', reason => {
  move(25)
  move(30)
  if (reason === 'submenu') resetProximity(group)
  else (reason === 'resize' ? window : group).dispatchEvent(new Event(reason))
  move(90)
  expect(prepare).not.toHaveBeenCalled()
  move(95)
  expect(prepare).toHaveBeenCalledOnce()
  expect(target.getBoundingClientRect).toHaveBeenCalledTimes(2)
})

it('rejects fully clipped, disabled and hidden targets', () => {
  vi.mocked(group.getBoundingClientRect).mockReturnValue(new DOMRect(0, 0, 200, 130))
  move(60)
  move(110)
  vi.mocked(group.getBoundingClientRect).mockReturnValue(new DOMRect(0, 0, 200, 180))
  group.dispatchEvent(new Event('scroll'))
  target.setAttribute('disabled', '')
  move(90)
  move(110)
  target.removeAttribute('disabled')
  target.hidden = true
  move(120)
  expect(prepare).not.toHaveBeenCalled()
})

it('does not use stale, modified, pressed or touch samples', async() => {
  move(10)
  await vi.advanceTimersByTimeAsync(300)
  move(80)
  move(90, 120, { ctrlKey: true })
  move(100, 120, { buttons: 1 })
  move(110, 120, { pointerType: 'touch' })
  move(120)
  expect(prepare).not.toHaveBeenCalled()
})

it('tracks multiple targets with a shared scope and resets when a different control wins', () => {
  move(10)
  move(110)
  move(234)
  expect(prepare).toHaveBeenCalledOnce()
  expect(other).toHaveBeenCalledOnce()
  expect(group.getBoundingClientRect).toHaveBeenCalledOnce()
  ;(group.children[1] as HTMLElement).click()
  expect(cleanup).toHaveBeenCalledOnce()
  app.unmount()
  expect(cleanup).toHaveBeenCalledOnce()
})

it('does not replace an already prepared button while still pointing at it', () => {
  vi.mocked(group.children[1].getBoundingClientRect).mockReturnValue(new DOMRect(100, 180, 100, 30))
  move(60)
  move(120)
  expect(prepare).toHaveBeenCalledOnce()
  target.dispatchEvent(new PointerEvent('pointermove', {
    bubbles: true, pointerType: 'mouse', isPrimary: true, clientX: 130, clientY: 178
  }))
  expect(other).not.toHaveBeenCalled()
  move(185)
  expect(other).toHaveBeenCalledOnce()
})

it.each(['press', 'click', 'escape', 'blur', 'unmount'])('respects ownership during %s', reason => {
  move(30)
  move(90)
  if (reason === 'press') {
    target.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', isPrimary: true, button: 0 }))
  } else if (reason === 'click') target.click()
  else if (reason === 'escape') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  else if (reason === 'blur') window.dispatchEvent(new Event('blur'))
  app.unmount()
  expect(prepare).toHaveBeenCalledOnce()
  expect(cleanup).toHaveBeenCalledTimes(reason === 'press' || reason === 'click' ? 0 : 1)
})
