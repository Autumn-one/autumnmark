import { createApp, nextTick, ref } from 'vue'
import { expect, it, vi } from 'vitest'
import Integration from '@/prefComponents/integration/index.vue'

const locale = ref('en')

vi.mock('vue-i18n', () => ({ useI18n: () => ({ locale, t: (key: string) => key }) }))
vi.mock('@/prefComponents/common/bool/index.vue', () => ({
  default: {
    props: ['bool', 'disable', 'onChange'],
    template: '<button :disabled="disable" @click="onChange(!bool)">{{ bool }}</button>'
  }
}))

const status = (text: string) => ({
  states: { folders: 'off', code: 'off', text },
  extensions: { text: ['txt'], code: ['py'] }
})

it('keeps switches locked during a locale refresh and ignores a late write response', async() => {
  let finish!: (value: unknown) => void
  const write = new Promise(resolve => { finish = resolve })
  const invoke = vi.fn()
    .mockResolvedValueOnce(status('off'))
    .mockReturnValueOnce(write)
    .mockResolvedValueOnce(status('stale'))
    .mockRejectedValueOnce(new Error('Partial update'))
    .mockResolvedValueOnce(status('on'))
  vi.stubGlobal('electron', { ipcRenderer: { invoke } })
  const app = createApp(Integration)
  app.component('ElButton', { template: '<button><slot /></button>' })
  const container = document.createElement('div')
  try {
    app.mount(container)
    const text = container.querySelector<HTMLButtonElement>('#setting-integration-text button')
    if (!text) throw new Error('Missing text menu control')
    await vi.waitFor(() => expect(text.disabled).toBe(false))
    text.click()
    await nextTick()
    expect(text.disabled).toBe(true)
    locale.value = 'zh-CN'
    await vi.waitFor(() => expect(container.querySelector('.repair')).toBeTruthy())
    expect(text.disabled).toBe(true)
    finish(status('on'))
    await vi.waitFor(() => expect(text.disabled).toBe(false))
    expect(container.querySelector('.repair')).toBeTruthy()
    text.click()
    await vi.waitFor(() => expect(container.querySelector('[role="alert"]')).toBeTruthy())
    expect(invoke).toHaveBeenLastCalledWith('mt::integration::status')
    expect(text.textContent).toBe('true')
    expect(container.querySelector('.repair')).toBeNull()
  } finally {
    app.unmount()
    vi.unstubAllGlobals()
  }
})
