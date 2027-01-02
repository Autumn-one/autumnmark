import { afterEach, describe, expect, it, vi } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { isEqualAccelerator } from 'common/keybinding'
import { isValidAccelerator } from 'common/localShortcut/accelerator'
import keybindingsWindows from 'main_renderer/keyboard/keybindingsWindows'
import keybindingsLinux from 'main_renderer/keyboard/keybindingsLinux'
import keybindingsDarwin from 'main_renderer/keyboard/keybindingsDarwin'
import Keybindings from 'main_renderer/keyboard/shortcutHandler'

const { register } = vi.hoisted(() => ({ register: vi.fn() }))

vi.mock('electron', () => ({ shell: { openPath: vi.fn() } }))
vi.mock('main_renderer/config', () => ({ isOsx: false, isLinux: false }))
vi.mock('common/localShortcut', () => ({
  electronLocalshortcut: { register, unregister: vi.fn(), setKeyboardLayout: vi.fn() },
  isValidElectronAccelerator: () => true
}))
vi.mock('main_renderer/keyboard', () => ({
  getKeyboardInfo: () => ({ layout: {}, keymap: {} }),
  keyboardLayoutMonitor: { addListener: vi.fn() }
}))

const tmpDirs: string[] = []
const makeKeybindings = (overrides: Record<string, string> = {}) => {
  const userDataPath = fs.mkdtempSync(path.join(os.tmpdir(), 'mt-replace-list-'))
  tmpDirs.push(userDataPath)
  fs.writeFileSync(path.join(userDataPath, 'keybindings.json'), JSON.stringify(overrides))
  const execute = vi.fn()
  const manager = { has: () => true, execute } as unknown as ConstructorParameters<typeof Keybindings>[0]
  const environment = { paths: { userDataPath }, isDevMode: false } as ConstructorParameters<typeof Keybindings>[1]
  return { bindings: new Keybindings(manager, environment), execute }
}

afterEach(() => {
  register.mockClear()
  for (const dir of tmpDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true })
})

describe('Windows and Linux replace & list default shortcuts', () => {
  it.each([
    ['win32', keybindingsWindows],
    ['linux', keybindingsLinux]
  ] as const)('binds Ctrl+H to replace and Ctrl+Shift+7/8 to lists without conflicts on %s', (platform, map) => {
    expect(map.get('edit.replace')).toBe('Ctrl+H')
    expect(map.get('paragraph.order-list')).toBe('Ctrl+Shift+7')
    expect(map.get('paragraph.bullet-list')).toBe('Ctrl+Shift+8')

    for (const accelerator of ['Ctrl+H', 'Ctrl+Shift+7', 'Ctrl+Shift+8']) {
      expect(isValidAccelerator(accelerator, platform)).toBe(true)
    }

    for (const [id, accelerator] of map) {
      if (!accelerator) continue
      if (id !== 'edit.replace') {
        expect(isEqualAccelerator(accelerator, 'Ctrl+H'), id).toBe(false)
      }
      if (id !== 'paragraph.order-list') {
        expect(isEqualAccelerator(accelerator, 'Ctrl+Shift+7'), id).toBe(false)
      }
      if (id !== 'paragraph.bullet-list') {
        expect(isEqualAccelerator(accelerator, 'Ctrl+Shift+8'), id).toBe(false)
      }
      expect(isEqualAccelerator(accelerator, 'Ctrl+R'), id).toBe(false)
      expect(isEqualAccelerator(accelerator, 'Ctrl+G'), id).toBe(false)
    }
  })

  it('preserves macOS default replace and list shortcuts', () => {
    expect(keybindingsDarwin.get('mt.hide')).toBe('Command+H')
    expect(keybindingsDarwin.get('edit.replace')).toBe('Command+Option+F')
    expect(keybindingsDarwin.get('paragraph.order-list')).toBe('Command+Option+O')
    expect(keybindingsDarwin.get('paragraph.bullet-list')).toBe('Command+Option+U')
  })

  it('dispatches Ctrl+H to replace and Ctrl+Shift+7/8 to lists by default', () => {
    const { bindings, execute } = makeKeybindings()
    const win = {} as Parameters<Keybindings['registerEditorKeyHandlers']>[0]
    bindings.registerEditorKeyHandlers(win)

    const cases: Array<[string, string]> = [
      ['Ctrl+H', 'edit.replace'],
      ['Ctrl+Shift+7', 'paragraph.order-list'],
      ['Ctrl+Shift+8', 'paragraph.bullet-list']
    ]

    for (const [accelerator, commandId] of cases) {
      execute.mockClear()
      const registration = register.mock.calls.find(([, registered]) => registered === accelerator)
      expect(registration, accelerator).toBeDefined()
      if (!registration) throw new Error(`${accelerator} was not registered`)
      registration[2]()
      expect(execute).toHaveBeenCalledExactlyOnceWith(commandId, win)
    }
  })

  it('preserves explicit user overrides back to legacy shortcuts', () => {
    const { bindings } = makeKeybindings({
      'edit.replace': 'Ctrl+R',
      'paragraph.order-list': 'Ctrl+G',
      'paragraph.bullet-list': 'Ctrl+H'
    })
    expect(bindings.getAccelerator('edit.replace')).toBe('Ctrl+R')
    expect(bindings.getAccelerator('paragraph.order-list')).toBe('Ctrl+G')
    expect(bindings.getAccelerator('paragraph.bullet-list')).toBe('Ctrl+H')
  })
})
