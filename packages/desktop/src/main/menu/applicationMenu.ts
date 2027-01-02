import type { BrowserWindow, Menu, MenuItem } from 'electron'
import { commandPrewarm, type ApplicationMenuEntry, type ApplicationMenuSnapshot, type MenuPrewarm } from '@shared/types/menu'

export type PreparedMenuWindow = 'settings' | 'studio'

// The switcher is local DOM. The two window commands sit on adjacent rows,
// so keep their approach radius smaller than half the height of a row.
const approach: Partial<Record<MenuPrewarm, number>> = {
  settings: 80, themePicker: 32, themeSettings: 12, themeStudio: 12
}

interface OpenMenu {
  serial: number
  window: BrowserWindow
  actions: Map<number, MenuItem[]>
  cancel: () => void
  attempted: Set<PreparedMenuWindow>
  prediction?: AbortController
}

function entries(menu: Menu, opened: OpenMenu, parents: MenuItem[]): ApplicationMenuEntry[] {
  const result: ApplicationMenuEntry[] = []
  for (const item of menu.items) {
    if (!item.visible) continue
    if (item.type === 'separator' && (!result.length || result.at(-1)?.type === 'separator')) continue

    const path = [...parents, item]
    const children = item.submenu ? entries(item.submenu, opened, path) : undefined
    const enabled = item.enabled && item.type !== 'header' && item.type !== 'separator' && (!children || children.length > 0)
    let prewarm: MenuPrewarm | undefined
    if (!children && enabled && path.every(parent => parent.enabled)) {
      opened.actions.set(item.commandId, path)
      if (item.id) prewarm = commandPrewarm.get(item.id)
    }
    result.push({
      command: item.commandId,
      ...(prewarm && { prewarm }),
      ...(prewarm && approach[prewarm] && { prewarmDistance: approach[prewarm] }),
      label: item.label,
      type: item.type === 'header' ? 'normal' : item.type === 'palette' ? 'submenu' : item.type,
      enabled,
      checked: item.checked,
      accelerator: item.accelerator ?? undefined,
      children
    })
  }
  if (result.at(-1)?.type === 'separator') result.pop()
  return result
}

export class ApplicationMenuSessions {
  private serial = 0
  private readonly open = new WeakMap<Menu, OpenMenu>()

  begin(window: BrowserWindow, menu: Menu): ApplicationMenuSnapshot {
    this.release(menu)?.abort()
    const cancel = () => this.invalidate(menu)
    const opened: OpenMenu = { serial: ++this.serial, window, actions: new Map(), cancel, attempted: new Set() }
    const categories = menu.items.flatMap((item, index) =>
      item.visible && item.enabled && item.submenu
        ? [{ index, items: entries(item.submenu, opened, [item]) }]
        : []
    )
    this.open.set(menu, opened)
    window.once('move', cancel)
    window.once('blur', cancel)
    window.once('closed', cancel)
    return { serial: opened.serial, categories }
  }

  // One attempt per destination, at most one menu-owned renderer at a time.
  beginWindowPreparation(window: BrowserWindow, menu: Menu, serial: number, kind: PreparedMenuWindow): AbortSignal | undefined {
    const opened = this.open.get(menu)
    if (!Number.isSafeInteger(serial) || !opened || opened.serial !== serial || opened.window !== window ||
        opened.attempted.has(kind) || !window.isFocused()) return
    opened.attempted.add(kind)
    opened.prediction?.abort()
    opened.prediction = new AbortController()
    return opened.prediction.signal
  }

  private release(menu: Menu): AbortController | undefined {
    const opened = this.open.get(menu)
    if (!opened) return
    this.open.delete(menu)
    const { window, cancel, prediction } = opened
    opened.prediction = undefined
    window.removeListener('move', cancel)
    window.removeListener('blur', cancel)
    window.removeListener('closed', cancel)
    return prediction
  }

  forwardPointerDown(menu: Menu, x: number, y: number): void {
    const opened = this.open.get(menu)
    if (!opened || opened.window.isDestroyed() || opened.window.webContents.isDestroyed()) return
    opened.window.webContents.send('mt::menu::application-pointer-down', opened.serial, x, y)
  }

  invalidate(menu: Menu): void {
    const opened = this.open.get(menu)
    if (!opened) return
    this.release(menu)?.abort()
    const { window } = opened
    if (!window.isDestroyed() && !window.webContents.isDestroyed()) {
      window.webContents.send('mt::menu::application-categories-changed')
    }
  }

  finish(window: BrowserWindow, menu: Menu, serial: number, command: number | null): void {
    const opened = this.open.get(menu)
    if (!opened || opened.window !== window || serial !== opened.serial) return
    const prediction = this.release(menu)
    try {
      this.execute(window, menu, opened, command)
    } finally {
      // The native click synchronously claims a prepared window and detaches
      // its abort listener. Only an unclaimed prediction is discarded here.
      prediction?.abort()
    }
  }

  private execute(window: BrowserWindow, menu: Menu, opened: OpenMenu, command: number | null): void {
    if (command === null || !Number.isSafeInteger(command) || !window.isFocused()) return
    const path = opened.actions.get(command)
    if (!path) return
    let current: Menu | undefined = menu
    for (const item of path) {
      if (!current?.items.includes(item) || !item.visible || !item.enabled) return
      current = item.submenu
    }
    const leaf = path.at(-1)
    if (!leaf || leaf.submenu || leaf.type === 'separator' || leaf.commandId !== command) return
    // Electron's click wrapper handles native roles and toggles checkbox/radio state once.
    leaf.click(undefined, window, window.webContents)
  }
}
