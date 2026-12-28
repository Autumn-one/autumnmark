import { expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive } from 'vue'
import Badge from '@/components/stargazer/stargazerBadge.vue'

const layout = reactive({ effectiveLeftVisible: true, effectiveRightVisible: true })
vi.mock('@/store/layout', () => ({ useLayoutStore: () => layout }))
vi.mock('@/store/preferences', () => ({ usePreferencesStore: () => ({ titleBarStyle: 'native', showStargazerBadge: true }) }))
vi.mock('@/store/stargazer', () => ({ useStargazerStore: () => ({ isVerified: true, snapshot: {} }) }))
vi.mock('@/util', () => ({ isMac: false }))
vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (value: string) => value }) }))

it('shows a single badge even if both native sidebars and the status bar are mounted', async() => {
  const root = document.createElement('div')
  const app = createApp(() => h('div', [
    h(Badge, { sidebar: 'left' }), h(Badge, { sidebar: 'right' }), h(Badge)
  ]))
  app.component('ElPopover', defineComponent({
    setup: (_, { slots }) => () => h('div', slots.reference?.())
  }))
  app.mount(root)
  try {
    expect(root.querySelectorAll('button')).toHaveLength(1)
    expect(root.querySelector('[placement="top-start"] button')).toBeTruthy()
    layout.effectiveLeftVisible = false
    await nextTick()
    expect(root.querySelectorAll('button')).toHaveLength(1)
    expect(root.querySelector('[placement="top-end"] button')).toBeTruthy()
    layout.effectiveRightVisible = false
    await nextTick()
    expect(root.querySelectorAll('button')).toHaveLength(1)
  } finally {
    app.unmount()
  }
})
