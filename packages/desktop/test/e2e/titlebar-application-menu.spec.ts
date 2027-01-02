import { expect, test } from '@playwright/test'
import type * as Koffi from 'koffi'
import type { ElectronApplication, Locator, Page } from 'playwright'
import {
  expectNoRendererErrors,
  launchWithMarkdown,
  sendIpcToRenderer,
  toggleReadingMode,
  waitForMenuReady
} from './helpers'

test.describe('Persistent title bar menus', () => {
  test.skip(process.platform === 'darwin', 'macOS uses the system menu bar')

  let app: ElectronApplication
  let page: Page

  test.beforeAll(async() => {
    const launched = await launchWithMarkdown('Alpha beta gamma\n', {
      preferences: { titleBarStyle: 'custom', language: 'zh-CN' },
      suppressErrorDialog: true
    })
    app = launched.app
    page = launched.page
    await waitForMenuReady(app)
    await page.waitForSelector('.mu-container')
  })

  test.afterAll(async() => {
    if (app) await app.close()
  })

  test('shows every category directly in the title bar', async() => {
    await expect(page.getByRole('menubar').getByRole('menuitem')).toHaveText([
      '文件',
      '编辑',
      '段落',
      '格式',
      '窗口',
      '主题',
      '视图',
      '帮助'
    ])
    await expect(page.getByRole('menuitem', { name: '文件', exact: true })).toBeVisible()
    await expect(page.locator('.frameless-titlebar-menu')).toHaveCount(0)
    const title = page.locator('.title-bar .title')
    await expect(title.locator('.title-brand, .filename')).toHaveText(['AutumnMark', 'note.md'])
    await expect(title.locator('.title-brand img')).toBeVisible()
    await expect(page.locator('.announcement-trigger')).toBeVisible()
    await expect(page.locator('.document-status .word-count')).toBeVisible()
  })

  test('opens on release and leaves the same menu mounted on repeated clicks', async() => {
    const file = page.getByRole('menubar').getByRole('menuitem').first()
    await file.hover()
    const hoverBackground = await file.evaluate(element => getComputedStyle(element).backgroundColor)
    await page.mouse.down()
    try {
      await expect(file).not.toHaveCSS('background-color', hoverBackground)
      await expect(file).toHaveAttribute('aria-expanded', 'false')
    } finally {
      await page.mouse.up()
    }
    const popup = page.getByRole('menu', { name: '文件', exact: true })
    await expect(popup).toBeVisible()
    await expect(file).toHaveAttribute('aria-expanded', 'true')
    const original = await popup.elementHandle()
    const observer = await file.evaluateHandle(button => {
      const changes: string[] = []
      const watch = new MutationObserver(records => {
        for (const record of records) changes.push(record.attributeName ?? '')
      })
      watch.observe(button, { attributes: true, attributeFilter: ['aria-expanded'] })
      return { watch, changes }
    })
    try {
      await file.click()
      await file.dblclick()
      expect(await observer.evaluate(({ changes }) => changes)).toEqual([])
      expect(await original.evaluate(node => node.isConnected)).toBe(true)
      await expect(popup.getByRole('menuitem', { name: '新建标签页' })).toContainText('Ctrl+T')
      await expect(file).toHaveAttribute('aria-expanded', 'true')
    } finally {
      await observer.evaluate(({ watch }) => watch.disconnect())
      await observer.dispose()
      await original.dispose()
      await page.keyboard.press('Escape')
    }
    await expect(file).toHaveAttribute('aria-expanded', 'false')
    await expectNoRendererErrors(app)
  })

  test('reuses the panel across categories and keeps a repeated submenu open', async() => {
    const items = page.getByRole('menubar').getByRole('menuitem')
    await items.first().click()
    const popup = page.locator('.application-menu-popup').first()
    const original = await popup.elementHandle()
    const output = popup.getByRole('menuitem', { name: '导出', exact: true })
    await output.hover()
    const child = page.getByRole('menu', { name: '导出', exact: true })
    await expect(child).toBeVisible()
    const childNode = await child.elementHandle()
    await output.click()
    expect(await childNode.evaluate(node => node.isConnected)).toBe(true)
    await expect(child.getByRole('menuitem', { name: '导出为 HTML' })).toBeVisible()
    await items.nth(1).hover()
    await expect(items.nth(1)).toHaveAttribute('aria-expanded', 'true')
    await expect(items.first()).toHaveAttribute('aria-expanded', 'false')
    await expect(child).toHaveCount(0)
    await expect(popup.getByRole('menuitem', { name: '复制', exact: true })).toBeVisible()
    expect(await original.evaluate(node => node.isConnected)).toBe(true)
    await items.nth(1).click()
    await expect(items.nth(1)).toHaveAttribute('aria-expanded', 'true')
    await page.mouse.click(490, 170)
    await expect(items.nth(1)).toHaveAttribute('aria-expanded', 'false')
    await expectNoRendererErrors(app)
  })

  test('dismisses the menu on the empty padding beside the first category', async() => {
    const bar = page.getByRole('menubar')
    const items = bar.getByRole('menuitem')
    await items.first().click()
    const popup = page.locator('.application-menu-popup')
    await expect(popup).toBeVisible()
    await bar.click({ position: { x: 2, y: 12 } })
    await expect(popup).toHaveCount(0)
    await items.nth(1).hover()
    await expect(items.nth(1)).toHaveAttribute('aria-expanded', 'false')
  })

  test('keeps the AutumnMark title draggable while a menu is open', async() => {
    const bar = page.locator('.title-bar')
    const menus = bar.getByRole('menubar')
    await menus.getByRole('menuitem').first().click()
    const popup = page.locator('.application-menu-popup')
    await expect(popup).toBeVisible()
    await expect(bar).toHaveCSS('-webkit-app-region', 'drag')
    await expect(bar.locator('.title-brand')).not.toHaveCSS('-webkit-app-region', 'no-drag')
    await expect(menus).toHaveCSS('-webkit-app-region', 'no-drag')
    await expect(bar.locator('.window-controls')).toHaveCSS('-webkit-app-region', 'no-drag')

    const editor = await app.browserWindow(page)
    await editor.evaluate(win => {
      const [x, y] = win.getPosition()
      win.setPosition(x + 12, y + 6)
    })
    await expect(popup).toHaveCount(0)
    await expectNoRendererErrors(app)
  })

  test('dismisses nested menus on a stationary Windows title bar press', async() => {
    test.skip(process.platform !== 'win32', 'Windows child window notifications')
    const editor = await app.browserWindow(page)
    const press = async(target: Locator, offsetX?: number) => {
      const point = await target.evaluate((element, offsetX) => {
        const rect = element.getBoundingClientRect()
        const x = Math.round((rect.left + (offsetX ?? rect.width / 2)) * devicePixelRatio)
        const y = Math.round((rect.top + rect.height / 2) * devicePixelRatio)
        return (y << 16) | x
      }, offsetX)
      // Playwright bypasses WM_PARENTNOTIFY. Send it from Electron so Windows preserves the pixel coordinates.
      await editor.evaluate((win, point) => {
        const require = process.getBuiltinModule('module').createRequire(`${process.cwd()}/package.json`)
        const { load } = require('koffi') as typeof Koffi
        const send = load('user32.dll').func(
          'intptr_t __stdcall SendMessageW(uintptr_t hwnd, uint32_t message, uintptr_t wParam, intptr_t lParam)'
        )
        send(win.getNativeWindowHandle().readBigUInt64LE(), 0x0210, 0x0201, point)
      }, point)
    }

    const file = page.getByRole('menubar').getByRole('menuitem').first()
    await file.click()
    const menus = page.locator('.application-menu-popup')
    await expect(menus).toHaveCount(1)
    await press(file)
    const output = menus.getByRole('menuitem', { name: '导出', exact: true })
    await output.hover()
    await expect(menus).toHaveCount(2)
    await press(output)
    await expect(menus).toHaveCount(2)
    const before = await editor.evaluate(win => win.getBounds())
    await press(page.locator('.title-bar .title-actions'), 8)
    await expect(menus).toHaveCount(0)
    await expect(file).toHaveAttribute('aria-expanded', 'false')
    expect(await editor.evaluate(win => win.getBounds())).toEqual(before)
    await expectNoRendererErrors(app)
  })

  test('supports keyboard navigation across categories', async() => {
    const items = page.getByRole('menubar').getByRole('menuitem')
    await items.first().focus()
    await page.keyboard.press('ArrowRight')
    await expect(items.nth(1)).toBeFocused()
    await page.keyboard.press('End')
    await expect(items.last()).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(items.first()).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(items.last()).toBeFocused()
  })

  test('keeps menus, drag space, statistics and controls separate at minimum width', async() => {
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0].setSize(550, 500)
    })
    await expect.poll(() => page.evaluate(() => window.innerWidth)).toBeLessThanOrEqual(560)
    const width = await page.evaluate(() => window.innerWidth)
    const selectors = [
      '.application-menubar',
      '.title-bar .title',
      '.statistics-toolbar',
      '.window-controls'
    ]
    const bounds = await page.evaluate(
      (selectors) =>
        selectors.map((selector) => {
          const element = document.querySelector(selector)
          if (!element) throw new Error(`Missing ${selector}`)
          const rect = element.getBoundingClientRect()
          return { left: rect.left, right: rect.right, width: rect.width }
        }),
      selectors
    )
    for (let index = 1; index < bounds.length; index++) {
      expect(bounds[index].left).toBeGreaterThanOrEqual(bounds[index - 1].right - 0.1)
    }
    expect(bounds[1].width).toBeGreaterThanOrEqual(32)
    await expect(page.locator('.title-brand img')).toBeVisible()
    const filename = page.locator('.title-bar .filename')
    expect(await filename.evaluate(element => element.clientWidth)).toBeGreaterThanOrEqual(32)
    expect(bounds[3].right).toBeLessThanOrEqual(width + 0.1)
    await expect(page.locator('.frameless-titlebar-close')).toBeVisible()
    await expectNoRendererErrors(app)
  })

  test('updates category availability when reading mode changes', async() => {
    const paragraph = page.getByRole('menuitem', { name: '段落', exact: true })
    const format = page.getByRole('menuitem', { name: '格式', exact: true })
    await expect(paragraph).toBeEnabled()
    await toggleReadingMode(page)
    await expect(paragraph).toBeDisabled()
    await expect(format).toBeDisabled()
    await toggleReadingMode(page)
    await expect(paragraph).toBeEnabled()
    await expect(format).toBeEnabled()
  })

  test('updates category labels after changing the application language', async() => {
    await page.evaluate(() => {
      window.electron.ipcRenderer.send('mt::set-user-preference', { language: 'en' })
    })
    await expect(page.getByRole('menubar').getByRole('menuitem').first()).toHaveText('File')
    await page.evaluate(() => {
      window.electron.ipcRenderer.send('mt::set-user-preference', { language: 'zh-CN' })
    })
    await expect(page.getByRole('menubar').getByRole('menuitem').first()).toHaveText('文件')
    await expectNoRendererErrors(app)
  })

  test('keeps the Windows Mica backdrop while changing themes and window focus', async() => {
    test.skip(!await page.evaluate(() => window.marktext?.env?.micaTitleBar), 'Mica requires Windows 11 22H2')
    const editor = await app.browserWindow(page)
    const titleBar = page.locator('.title-bar-editor-bg')
    const startupColor = await editor.evaluate(win => win.getBackgroundColor())
    await editor.evaluate(win => win.focus())
    await expect(titleBar).toHaveClass(/mica-title-bar/)

    const settingsOpened = app.waitForEvent('window')
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window'))
    const settings = await settingsOpened
    await expect(settings.locator('.pref-container')).toBeVisible()
    await expect(titleBar).not.toHaveClass(/mica-title-bar/)
    for (const theme of ['dark', 'light']) {
      await settings.evaluate(theme => window.electron.ipcRenderer.invoke('mt::preferences::update', {
        theme, followSystemTheme: false
      }), theme)
      await expect.poll(() => app.evaluate(({ nativeTheme }) => nativeTheme.themeSource)).toBe(theme)
      expect(await editor.evaluate(win => win.getBackgroundColor())).toBe(startupColor)
    }
    await editor.evaluate(win => win.focus())
    await expect(titleBar).toHaveClass(/mica-title-bar/)
  })
})

test.describe('Application menu actions', () => {
  test.skip(process.platform === 'darwin', 'macOS uses the system menu bar')

  for (const [theme, low, high] of [
    ['liquid-glass-light', 'rgba(255, 255, 255, 0.34)', 'rgba(255, 255, 255, 0.45)'],
    ['liquid-glass', 'rgba(16, 18, 22, 0.42)', 'rgba(16, 18, 22, 0.53)']
  ]) {
    test(`${theme} menus follow window density without repeating the custom tint`, async() => {
      const { app, page } = await launchWithMarkdown('A document behind the menu.', {
        verifiedStar: true,
        preferences: {
          titleBarStyle: 'custom', language: 'en', theme, followSystemTheme: false,
          glassLightColor: '#db78e8', glassDarkColor: '#241438'
        },
        suppressErrorDialog: true
      })
      try {
        await page.getByRole('menubar').getByRole('menuitem', { name: 'File' }).click()
        const menus = page.locator('.application-menu-popup')
        await menus.getByRole('menuitem', { name: 'Export', exact: true }).click()
        await expect(menus).toHaveCount(2)
        const panels = await menus.all()

        await sendIpcToRenderer(app, 'mt::glass::status', { surface: 'starting', enabled: true, density: 0 })
        for (const menu of panels) {
          await expect(menu).toHaveCSS('background-color', low)
          await expect(menu).toHaveCSS('backdrop-filter', /^blur\([^)]+\)$/)
        }
        for (const surface of await page.locator('.application-menu-surface').all()) {
          const underlay = await surface.evaluate(el => {
            const style = getComputedStyle(el, '::before')
            return { color: style.backgroundColor, filter: style.backdropFilter }
          })
          expect(underlay.color).toBe('rgba(0, 0, 0, 0)')
          expect(underlay.filter).toContain('blur(')
        }
        await sendIpcToRenderer(app, 'mt::glass::status', { surface: 'refraction', enabled: true, density: 88 })
        for (const menu of panels) await expect(menu).toHaveCSS('background-color', high)
        await sendIpcToRenderer(app, 'mt::glass::status', { surface: 'solid', enabled: false, density: 88 })
        for (const menu of panels) await expect(menu).toHaveCSS('backdrop-filter', 'none')
        await expectNoRendererErrors(app)
      } finally {
        await app.close()
      }
    })
  }

  test('glass covers the bar and submenus, with one click per checkbox and radio action', async() => {
    const { app, page } = await launchWithMarkdown('A document behind the menu.', {
      verifiedStar: true,
      preferences: {
        titleBarStyle: 'custom', language: 'en', theme: 'liquid-glass', followSystemTheme: false,
        autoSave: false, editorBottomBarStyle: 'bar'
      },
      suppressErrorDialog: true
    })
    try {
      const bar = page.getByRole('menubar')
      const file = bar.getByRole('menuitem', { name: 'File' })
      const view = bar.getByRole('menuitem', { name: 'View' })
      const popup = page.locator('.application-menu-popup')
      const preferences = () => page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
      const editor = await app.browserWindow(page)
      await editor.evaluate(win => {
        win.setSize(720, 480)
        win.focus()
      })
      await expect(page.locator('.title-bar.has-menubar')).toHaveCSS('background-image', /linear-gradient/)
      await file.click()
      const check = page.getByRole('menuitemcheckbox', { name: 'Auto Save' })
      await expect(check).toHaveAttribute('aria-checked', 'false')
      await check.click()
      await expect(popup).toHaveCount(0)
      await expect.poll(async() => (await preferences()).autoSave).toBe(true)
      await file.click()
      await expect(check).toHaveAttribute('aria-checked', 'true')
      await view.hover()
      await popup.getByRole('menuitem', { name: 'Editor bottom controls' }).hover()
      await expect(popup).toHaveCount(2)
      const live = await page.locator('html').getAttribute('data-glass-surface')
      for (const panel of await popup.all()) {
        await expect(panel).toHaveCSS('background-image', /linear-gradient/)
        if (live) await expect(panel).toHaveCSS('backdrop-filter', /blur/)
        expect(await panel.evaluate(el => {
          const r = el.getBoundingClientRect()
          return r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
        })).toBe(true)
      }
      const corner = page.getByRole('menuitemradio', { name: 'Corner buttons' })
      await corner.click()
      await expect.poll(async() => (await preferences()).editorBottomBarStyle).toBe('corner')
      await view.click()
      await popup.getByRole('menuitem', { name: 'Editor bottom controls' }).hover()
      await expect(corner).toHaveAttribute('aria-checked', 'true')
      await expect(page.getByRole('menuitemradio', { name: 'Status bar' })).toHaveAttribute('aria-checked', 'false')
      await page.keyboard.press('Escape')
      await expect(popup).toHaveCount(1)
      await page.keyboard.press('Escape')
      await expect(popup).toHaveCount(0)
      await file.click()
      await editor.evaluate(win => win.setSize(840, 580))
      await expect(popup).toHaveCount(0)
      await file.click()
      await editor.evaluate(win => {
        const [x, y] = win.getPosition()
        win.setPosition(x + 12, y + 6)
      })
      await expect(popup).toHaveCount(0)
      await file.click()
      await page.evaluate(() => window.dispatchEvent(new Event('blur')))
      await expect(popup).toHaveCount(0)
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })

  test('keyboard opens a nested menu, traverses categories and escapes one level at a time', async() => {
    const { app, page } = await launchWithMarkdown('Keyboard navigation', {
      verifiedStar: true,
      preferences: { language: 'en', titleBarStyle: 'custom', theme: 'liquid-glass-light', followSystemTheme: false }
    })
    try {
      const editor = page.locator('.editor-component')
      await editor.focus()
      const bar = page.getByRole('menubar')
      const file = bar.getByRole('menuitem', { name: 'File' })
      await page.keyboard.press('Alt')
      await expect(file).toBeFocused()
      await page.keyboard.press('ArrowDown')
      const root = page.getByRole('menu', { name: 'File', exact: true })
      await expect(root.getByRole('menuitem', { name: 'New Tab', exact: true })).toBeFocused()
      await page.keyboard.press('e')
      const output = root.getByRole('menuitem', { name: 'Export', exact: true })
      await expect(output).toBeFocused()
      await page.keyboard.press('ArrowRight')
      const nested = page.getByRole('menu', { name: 'Export', exact: true })
      await expect(nested.getByRole('menuitem').first()).toBeFocused()
      await page.keyboard.press('End')
      await expect(nested.getByRole('menuitem').last()).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(nested).toHaveCount(0)
      await expect(output).toBeFocused()
      await page.keyboard.press('Home')
      await page.keyboard.press('ArrowRight')
      await expect(page.getByRole('menu', { name: 'Edit' })).toBeVisible()
      await page.keyboard.press('ArrowLeft')
      await expect(root).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(file).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(editor).toBeFocused()
    } finally {
      await app.close()
    }
  })

  test('mouse and keyboard edit roles dispatch with the original backward selection and focus', async() => {
    const { app, page } = await launchWithMarkdown('Alpha beta gamma', {
      preferences: { titleBarStyle: 'custom', language: 'en' },
      suppressErrorDialog: true
    })
    try {
      const win = await app.browserWindow(page)
      await win.evaluate(w => w.focus())
      const editor = page.locator('.editor-component')
      const bar = page.getByRole('menubar')
      const edit = bar.getByRole('menuitem', { name: 'Edit', exact: true })
      const popup = page.locator('.application-menu-popup')
      // Intercept the final native actions so this test never reads or overwrites the system clipboard.
      const calls = await app.evaluateHandle(({ Menu }) => {
        const log: string[] = []
        const items = Menu.getApplicationMenu()?.items[1].submenu?.items ?? []
        for (const item of items) {
          const role = item.role
          if (role === 'cut' || role === 'copy' || role === 'paste') {
            item.click = (_event: unknown, window: Electron.BrowserWindow, contents: Electron.WebContents) => {
              if (window.webContents === contents) log.push(role)
            }
          }
        }
        return log
      })
      await editor.focus()
      await editor.locator('.mu-paragraph-content').first().evaluate(element => {
        document.getSelection()?.setBaseAndExtent(element, element.childNodes.length, element, 0)
      })
      for (const [index, role] of ['Copy', 'Cut', 'Paste'].entries()) {
        if (index === 0) {
          await edit.click()
          await expect(popup).toBeVisible()
          await page.keyboard.press('Backspace')
          await page.keyboard.press('Delete')
          await popup.getByRole('menuitem', { name: role, exact: true }).click()
        } else {
          await page.keyboard.press('Alt')
          await page.keyboard.press('ArrowRight')
          await expect(edit).toBeFocused()
          await page.keyboard.press('Enter')
          const target = popup.getByRole('menuitem', { name: role, exact: true })
          await expect(target).toBeEnabled()
          for (let n = 0; n < 8; n++) {
            const focused = await target.evaluate(el => el.matches(':focus'))
            if (focused) break
            await page.keyboard.press('ArrowDown')
          }
          await expect(target).toBeFocused()
          await page.keyboard.press(index === 1 ? 'Space' : 'Enter')
        }
        await expect(popup).toHaveCount(0)
        await expect.poll(() => calls.evaluate(log => log.at(-1))).toBe(role.toLowerCase())
        await expect(editor).toBeFocused()
        expect(await page.evaluate(() => document.getSelection()?.toString())).toContain('Alpha beta gamma')
        expect(await page.evaluate(() => document.getSelection()?.direction)).toBe('backward')
      }
      expect(await calls.jsonValue()).toEqual(['copy', 'cut', 'paste'])
      await bar.getByRole('menuitem', { name: 'File' }).click()
      await popup.getByRole('menuitem', { name: 'New Tab', exact: true }).click()
      await expect(page.locator('.tabs-container > li')).toHaveCount(2)
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })
})
