import { tooltip } from '@/tooltip'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive } from 'vue'
import ElementPlus from 'element-plus'
import type { IFileState } from '@shared/types/files'
import schema from '@shared/preferences/schema.json'
import Controls from '@/components/editorWithTabs/editorBottomControls.vue'
import { statusFields } from '@/components/titleBar/documentStatisticsPersistence'

const toggle = vi.fn()
const preferences = reactive({
  editorBottomBarStyle: 'bar',
  editorLayout: 'wysiwyg',
  hidden: [] as string[],
  showsBottomButton(id: string) { return !this.hidden.includes(id) }
})
const layout = reactive({
  leftSideBarEnabled: true,
  rightSideBarEnabled: true,
  effectiveLeftVisible: true,
  effectiveRightVisible: false,
  isPanelVisible: () => false,
  toggleCards: vi.fn(),
  TOGGLE_LAYOUT_ENTRY: toggle
})
vi.mock('@/store/layout', () => ({ useLayoutStore: () => layout }))
vi.mock('@/store/preferences', () => ({ usePreferencesStore: () => preferences }))
vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key, locale: { value: 'en' } }) }))

function mountControls() {
  const file = reactive({ id: 'one', readOnly: false, modeChanging: false, encoding: { encoding: 'utf8', isBom: false },
    wordCount: { paragraph: 1, word: 2, character: 5, all: 6 } } as IFileState)
  const state = reactive({ source: false, codeFile: false })
  const progress = reactive({ total: 0, completed: 0, failed: 0 })
  const convert = vi.fn()
  const convertEncoding = vi.fn()
  const reading = vi.fn()
  const toggleSource = vi.fn()
  const toggleMindMap = vi.fn()
  const app = createApp(() => h(Controls, {
    ...state,
    active: false,
    file: file as IFileState,
    images: { embedded: 1, pending: 1 },
    progress,
    menuItems: [{ id: 'embed', enabled: true, label: 'Embed', click: convert }],
    onToggleReading: reading,
    onConvertEncoding: convertEncoding,
    onToggleSource: toggleSource,
    onToggleMindMap: toggleMindMap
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
  return { host, file, state, convert, convertEncoding, reading, toggleSource, toggleMindMap, progress }
}

let clean = () => {}
afterEach(() => {
  clean()
  statusFields.value = ['word']
  localStorage.clear()
  preferences.editorBottomBarStyle = 'bar'
  preferences.hidden = []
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
  it('preserves selected statistics fields and left shortcuts while hiding the statistics button', async() => {
    statusFields.value = ['encoding']
    const { host } = mountControls()
    preferences.hidden = ['statistics']
    await nextTick()
    expect(host.querySelector('.document-statistics-trigger')).toBeNull()
    expect(host.querySelectorAll('.shortcuts button')).toHaveLength(4)
    button('.cards-toggle').click()
    expect(layout.toggleCards).toHaveBeenCalledOnce()
    expect(host.querySelector('.document-status')?.textContent).toBe('Preview')
    preferences.hidden = []
    await nextTick()
    expect(button('.document-statistics-trigger').textContent).toBe('UTF-8')
  })

  it('lets the bar show only encoding, any combination, or the icon alone', async() => {
    const { file } = mountControls()
    const trigger = button('.document-statistics-trigger')
    trigger.click()
    await vi.waitFor(() => expect(trigger.getAttribute('aria-expanded')).toBe('true'))
    button('.document-statistics__encoding label').click()
    await nextTick()
    expect(trigger.querySelector('.word-count')).toBeTruthy()
    expect(trigger.querySelector('.encoding-name')?.textContent).toBe('UTF-8')
    button('.document-statistics__metric').click()
    file.encoding = { encoding: 'utf8', isBom: true }
    await nextTick()
    expect(trigger.textContent).toBe('UTF-8 BOM')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    button('.document-statistics__encoding input').click()
    await nextTick()
    expect(trigger.querySelector('.el-icon')).toBeTruthy()
    expect(trigger.textContent).toBe('')
  })

  it('keeps encoding independent of incomplete statistics and dispatches only for this pane', async() => {
    const { file, convertEncoding } = mountControls()
    const trigger = button('.document-statistics-trigger')
    file.largeFileEdits = ''
    file.encoding = { encoding: 'macintosh', isBom: false }
    statusFields.value = ['word', 'encoding']
    trigger.click()
    await vi.waitFor(() => expect(button('.document-statistics__encoding select')).toBeTruthy())
    const select = document.querySelector<HTMLSelectElement>('.document-statistics__encoding select')
    if (!select) throw new Error('Missing encoding selector')
    expect(trigger.textContent).toBe('macintosh')
    expect(select.selectedOptions[0].textContent).toBe('macintosh')
    expect(select.querySelector('[value="ascii"]')).toBeNull()
    select.value = 'gbk'
    select.dispatchEvent(new Event('change'))
    expect(convertEncoding).toHaveBeenCalledWith({ id: 'one', target: 'gbk' })
    expect(select.value).toBe('macintosh')
    for (const key of ['readOnly', 'modeChanging', 'diskMissing', 'diskConflict', 'largeFileSaving',
      'largeFilePreparing', 'encodingChanging', 'isReleaseNotice'] as const) {
      file[key] = true
      await nextTick()
      expect(select.disabled).toBe(true)
      file[key] = false
    }
    file.id = 'two'
    file.encoding = { encoding: 'gbk', isBom: false }
    await nextTick()
    expect(trigger.textContent).toBe('GBK')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('defaults to a bar and retains preview actions when the bottom controls are off', async() => {
    expect(schema.editorBottomBarStyle.default).toBe('bar')
    expect(schema.editorBottomBarStyle.enum).toEqual(['bar', 'corner', 'leftOnly', 'hidden'])
    const { host } = mountControls()
    expect(host.querySelector('.bar .word-count')).toBeTruthy()
    preferences.editorBottomBarStyle = 'corner'
    await nextTick()
    expect(host.querySelector('.corner .word-count')).toBeNull()
    expect(host.querySelectorAll('.corner button')).toHaveLength(5)
    preferences.editorBottomBarStyle = 'hidden'
    await nextTick()
    expect(host.querySelector('button')).toBeNull()
    expect(host.textContent).toBe('Preview')
    expect(host.querySelector('.preview-actions')?.hasAttribute('hidden')).toBe(false)
  })

  it('keeps the left shortcuts usable without the right buttons and restores them in corner mode', async() => {
    preferences.editorBottomBarStyle = 'leftOnly'
    const { host, toggleSource, toggleMindMap } = mountControls()
    expect(host.querySelector('.document-status')).toBeNull()
    expect(host.querySelector('.preview-actions')?.hasAttribute('hidden')).toBe(true)
    button('.corner .sidebar-toggle').click()
    button('.corner .source-toggle').click()
    button('.corner .mind-map-toggle').click()
    expect(toggle).toHaveBeenCalledWith('showSideBar')
    expect(toggleSource).toHaveBeenCalledOnce()
    expect(toggleMindMap).toHaveBeenCalledOnce()
    preferences.editorBottomBarStyle = 'corner'
    await nextTick()
    expect(host.querySelector('.corner .document-statistics-trigger')).toBeTruthy()
    expect(host.querySelector('.document-status')?.textContent).toContain('Preview')
  })

  it('offers the map beside source, including reading and split modes, only for Markdown', async() => {
    const { file, state, toggleMindMap } = mountControls()
    button('.source-toggle + .mind-map-toggle').click()
    expect(toggleMindMap).toHaveBeenCalledOnce()
    preferences.editorLayout = 'split'
    file.readOnly = true
    await nextTick()
    expect(button('.mind-map-toggle').disabled).toBe(false)
    state.codeFile = true
    await nextTick()
    expect(document.querySelector('.mind-map-toggle')).toBeNull()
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
