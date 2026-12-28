import { tooltip } from '@/tooltip'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive } from 'vue'
import ElementPlus from 'element-plus'
import type { IFileState } from '@shared/types/files'
import schema from '@shared/preferences/schema.json'
import Controls from '@/components/editorWithTabs/editorBottomControls.vue'

const toggle = vi.fn()
const preferences = reactive({ editorBottomBarStyle: 'bar', editorLayout: 'wysiwyg' })
const layout = reactive({
  leftSideBarEnabled: true,
  rightSideBarEnabled: true,
  effectiveLeftVisible: true,
  effectiveRightVisible: false,
  TOGGLE_LAYOUT_ENTRY: toggle
})
vi.mock('@/store/layout', () => ({ useLayoutStore: () => layout }))
vi.mock('@/store/preferences', () => ({ usePreferencesStore: () => preferences }))
vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key, locale: { value: 'en' } }) }))

function mountControls() {
  const file = reactive({ id: 'one', readOnly: false, modeChanging: false,
    wordCount: { paragraph: 1, word: 2, character: 5, all: 6 } })
  const state = reactive({ source: false, codeFile: false })
  const progress = reactive({ total: 0, completed: 0, failed: 0 })
  const convert = vi.fn()
  const reading = vi.fn()
  const toggleSource = vi.fn()
  const app = createApp(() => h(Controls, {
    ...state,
    active: false,
    file: file as IFileState,
    images: { embedded: 1, pending: 1 },
    progress,
    menuItems: [{ id: 'embed', enabled: true, label: 'Embed', click: convert }],
    onToggleReading: reading,
    onToggleSource: toggleSource
  }, () => 'Preview'))
  const host = document.createElement('div')
  document.body.append(host)
  app.use(ElementPlus)
  app.directive('tooltip', tooltip)
  app.mount(host)
  clean = () => {
    app.unmount()
    host.remove()
  }
  return { host, file, state, convert, reading, toggleSource, progress }
}

let clean = () => {}
afterEach(() => {
  clean()
  preferences.editorBottomBarStyle = 'bar'
  preferences.editorLayout = 'wysiwyg'
  layout.leftSideBarEnabled = true
  layout.rightSideBarEnabled = true
  vi.clearAllMocks()
})

const button = (selector: string) => {
  const element = document.querySelector<HTMLElement>(selector)
  if (!element) throw new Error('Missing control ' + selector)
  return element as HTMLButtonElement
}

describe('editor bottom controls', () => {
  it('defaults to a bar, offers exactly three styles and retains preview actions when hidden', async() => {
    expect(schema.editorBottomBarStyle.default).toBe('bar')
    expect(schema.editorBottomBarStyle.enum).toEqual(['bar', 'corner', 'hidden'])
    const { host } = mountControls()
    expect(host.querySelector('.bar .word-count')).toBeTruthy()
    preferences.editorBottomBarStyle = 'corner'
    await nextTick()
    expect(host.querySelector('.corner .word-count')).toBeNull()
    expect(host.querySelectorAll('.corner button')).toHaveLength(3)
    preferences.editorBottomBarStyle = 'hidden'
    await nextTick()
    expect(host.querySelector('button')).toBeNull()
    expect(host.textContent).toBe('Preview')
  })

  it('replaces the corner icon and dot with progress during image processing', async() => {
    preferences.editorBottomBarStyle = 'corner'
    const { progress } = mountControls()
    const trigger = button('.document-statistics-trigger')
    expect(trigger.querySelector('.status-dot')).toBeTruthy()
    progress.total = 2
    await nextTick()
    expect(trigger.querySelector('.el-progress')).toBeTruthy()
    expect(trigger.querySelector('.el-icon, .status-dot')).toBeNull()
    expect(document.querySelector('.image-paste-progress')?.getAttribute('role')).toBe('status')
  })

  it('targets the available sidebar and respects source mode restrictions', async() => {
    const { file, state, toggleSource } = mountControls()
    const sidebar = button('.sidebar-toggle')
    expect(sidebar.getAttribute('aria-pressed')).toBe('true')
    sidebar.click()
    expect(toggle).toHaveBeenCalledWith('showSideBar')
    layout.leftSideBarEnabled = false
    await nextTick()
    sidebar.click()
    expect(toggle).toHaveBeenLastCalledWith('showRightSideBar')
    layout.rightSideBarEnabled = false
    const source = button('.source-toggle')
    source.click()
    expect(toggleSource).toHaveBeenCalledOnce()
    state.source = true
    file.readOnly = true
    await nextTick()
    expect(sidebar.disabled).toBe(true)
    expect(source.getAttribute('aria-pressed')).toBe('true')
    expect(source.disabled).toBe(true)
    file.readOnly = false
    file.modeChanging = true
    await nextTick()
    expect(source.disabled).toBe(true)
    state.codeFile = true
    await nextTick()
    expect(document.querySelector('.source-toggle')).toBeNull()
    state.codeFile = false
    preferences.editorLayout = 'split'
    await nextTick()
    expect(document.querySelector('.source-toggle')).toBeNull()
  })

  it('opens one panel for statistics, reading and image operations', async() => {
    const { reading, convert } = mountControls()
    button('.document-statistics-trigger').click()
    await vi.waitFor(() => expect(button('.document-statistics__value')?.textContent).toBe('2'))
    button('.document-statistics__mode-switch').click()
    expect(reading).toHaveBeenCalledWith({ id: 'one', readOnly: true })
    await nextTick()
    expect(button('.document-statistics-trigger').getAttribute('aria-expanded')).toBe('false')
    button('.document-statistics-trigger').click()
    await nextTick()
    button('.image-details button').click()
    expect(convert).toHaveBeenCalledOnce()
    await nextTick()
    expect(button('.document-statistics-trigger').getAttribute('aria-expanded')).toBe('false')
  })
})
