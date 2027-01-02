import { createApp, h, nextTick, ref, withDirectives } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cancelIntent, vPrewarm } from '@/services/intentPrewarm'

const prepare = vi.fn()
const disabled = ref(false)
let app: ReturnType<typeof createApp>
let button: HTMLButtonElement

beforeEach(() => {
  vi.useFakeTimers()
  prepare.mockReset()
  disabled.value = false
  app = createApp({
    render: () => withDirectives(h('button', { disabled: disabled.value }, [h('span')]), [[vPrewarm, prepare]])
  })
  const root = document.createElement('div')
  document.body.append(root)
  app.mount(root)
  button = root.querySelector('button') as HTMLButtonElement
})
afterEach(() => {
  cancelIntent()
  if (button.isConnected) app.unmount()
  document.body.replaceChildren()
  vi.useRealTimers()
})

const pointer = (type: string, options?: PointerEventInit) =>
  button.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', isPrimary: true, ...options }))

it('runs once after a continuous 30 ms hover and does not restart on motion between children', async() => {
  pointer('pointermove')
  await vi.advanceTimersByTimeAsync(20)
  button.firstChild?.dispatchEvent(new PointerEvent('pointerleave'))
  pointer('pointermove')
  await vi.advanceTimersByTimeAsync(9)
  expect(prepare).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  pointer('pointerdown')
  expect(prepare).toHaveBeenCalledOnce()
})

it('promotes a pending hover on primary press and ignores modifiers, dragging and touch', async() => {
  pointer('pointermove', { buttons: 1 })
  pointer('pointermove', { shiftKey: true })
  pointer('pointerdown', { button: 2 })
  pointer('pointerdown', { pointerType: 'touch' })
  await vi.advanceTimersByTimeAsync(40)
  expect(prepare).not.toHaveBeenCalled()
  pointer('pointermove')
  pointer('pointerdown')
  expect(prepare).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(40)
  expect(prepare).toHaveBeenCalledOnce()
})

it.each(['pointerleave', 'scroll', 'wheel', 'keydown', 'dragstart', 'disabled', 'unmount'])('cancels on %s', async reason => {
  pointer('pointermove')
  if (reason === 'unmount') app.unmount()
  else if (reason === 'disabled') {
    disabled.value = true
    await nextTick()
  } else button.dispatchEvent(new Event(reason))
  await vi.advanceTimersByTimeAsync(40)
  expect(prepare).not.toHaveBeenCalled()
})
