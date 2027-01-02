import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, nextTick, reactive, ref } from 'vue'
import bus from '@/bus'
import WindowZoomBar from '@/components/windowZoomBar.vue'
import { stepWindowZoom } from '@shared/windowZoom'

const preferences = reactive({
  zoom: ref(1),
  editorBottomBarStyle: 'hidden',
  SET_SINGLE_PREFERENCE: vi.fn(({ value }: { value: number }) => {
    preferences.zoom = value
  })
})
vi.mock('@/store/preferences', () => ({ usePreferencesStore: () => preferences }))
vi.mock('@/store/layout', () => ({ useLayoutStore: () => ({}) }))
vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))

let unmount: (() => void) | undefined

function mountBar() {
  vi.useFakeTimers()
  const off = vi.fn()
  const on = vi.fn<(channel: string, handler: (event: unknown, factor: number) => void) => () => void>(() => off)
  vi.stubGlobal('electron', { ipcRenderer: { on } })
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp(WindowZoomBar)
  app.mount(host)
  unmount = () => {
    app.unmount()
    host.remove()
    unmount = undefined
  }
  const [channel, handler] = on.mock.calls[0]
  expect(channel).toBe('mt::window-zoom')
  return { host, off, zoom: (factor: number) => handler(null, factor) }
}

afterEach(() => {
  unmount?.()
  preferences.zoom = 1
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('window zoom feedback', () => {
  it('keeps passive preference changes silent and shows each explicit request even at a limit', async() => {
    const { host, zoom } = mountBar()
    preferences.zoom = 2
    await nextTick()
    expect(host.querySelector('output')).toBeNull()
    zoom(stepWindowZoom(2, 1))
    await nextTick()
    expect(host.querySelector('output')?.textContent).toBe('200%')
    expect(host.querySelector('[aria-label="menu.window.zoomIn"]:disabled')).toBeTruthy()
    expect(preferences.SET_SINGLE_PREFERENCE).not.toHaveBeenCalled()
    zoom(stepWindowZoom(0.5, -1))
    await nextTick()
    expect(host.querySelector('output')?.textContent).toBe('50%')
    expect(host.querySelector('[aria-label="menu.window.zoomOut"]:disabled')).toBeTruthy()
  })

  it('waits until keyboard users have left the controls to start hiding', async() => {
    const { host, zoom } = mountBar()
    zoom(1.25)
    await nextTick()
    const button = host.querySelector('button')
    if (!button) throw new Error('Expected a zoom button')
    button.focus()
    await vi.advanceTimersByTimeAsync(2000)
    expect(document.activeElement).toBe(button)
    button.blur()
    await vi.advanceTimersByTimeAsync(1200)
    expect(host.querySelector('output')).toBeTruthy()
    await vi.advanceTimersByTimeAsync(500)
    expect(host.querySelector('output')).toBeNull()
  })

  it('extends the same bar for a new request and removes the command listener on unmount', async() => {
    const { host, zoom, off } = mountBar()
    zoom(1.124999999)
    await nextTick()
    const output = host.querySelector('output')
    expect(output?.textContent).toBe('112.5%')
    await vi.advanceTimersByTimeAsync(1000)
    bus.emit('mt::window-zoom', 0.875)
    await vi.advanceTimersByTimeAsync(1000)
    expect(host.querySelector('output')).toBe(output)
    expect(output?.textContent).toBe('87.5%')
    await vi.advanceTimersByTimeAsync(700)
    expect(host.querySelector('output')).toBeNull()
    unmount?.()
    expect(off).toHaveBeenCalledOnce()
    bus.emit('mt::window-zoom', 1)
    expect(preferences.zoom).toBe(0.875)
  })
})
