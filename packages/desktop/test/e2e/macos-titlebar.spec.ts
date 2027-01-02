import { expect, test } from '@playwright/test'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expectNoRendererErrors, launchElectron, sendIpcToRenderer, waitForEditor } from './helpers'
import type { ElectronApplication, Page } from 'playwright'

async function mainLog(app: ElectronApplication) {
  const userData = await app.evaluate(({ app }) => app.getPath('userData'))
  const logs = join(userData, 'logs')
  const file = join(logs, readdirSync(logs)[0], 'main.log')
  return () => readFileSync(file, 'utf8')
}

async function useMacLayout(app: ElectronApplication, page: Page): Promise<void> {
  if (process.platform === 'darwin') return
  // Use the Mac renderer layout even on the Windows and Linux desktop CI workers.
  const info = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::boot-info-async'))
  await app.evaluate(({ ipcMain }, boot) => {
    ipcMain.removeAllListeners('mt::boot-info')
    ipcMain.on('mt::boot-info', event => { event.returnValue = { ...boot, platform: 'darwin' } })
  }, info)
  await page.reload()
  await waitForEditor(page)
}

async function blockedControls(page: Page, selector: string) {
  return page.evaluate(query => {
    const controls = document.querySelectorAll(query)
    return Array.from(controls).flatMap(control => {
      const { x, y, width, height } = control.getBoundingClientRect()
      const hit = document.elementFromPoint(x + width / 2, y + height / 2)
      return control.contains(hit) ? [] : [{ control: control.id || control.className || control.tagName, hit: hit?.className }]
    })
  }, selector)
}

test('macOS title actions leave sidebar and document tabs clickable (#60)', async() => {
  const root = mkdtempSync(join(tmpdir(), 'autumnmark-tabs-'))
  const paths = ['first.md', 'second.md'].map(name => join(root, name))
  for (const [index, file] of paths.entries()) writeFileSync(file, '# Heading ' + index + '\n')
  const { app, page } = await launchElectron(paths, { suppressErrorDialog: true })
  try {
    await waitForEditor(page)
    await useMacLayout(app, page)
    await sendIpcToRenderer(app, 'mt::set-view-layout', { showSideBar: true, tabBarMode: 'visible' })
    const title = page.locator('.title-bar.isOsx')
    await expect(title).toBeVisible()
    const tabs = page.locator('.tabs-container > li')
    await expect(tabs).toHaveCount(2)
    await expect(page.locator('#sidebar-tab-outline')).toBeVisible()
    expect(await blockedControls(page, '.sidebar-tab, .tabs-container > li, .editor-tabs .new-file, .announcement-trigger')).toEqual([])
    const bounds = await title.evaluate(bar => ({
      bottom: bar.getBoundingClientRect().bottom,
      actions: bar.querySelector('.title-actions')?.getBoundingClientRect().bottom ?? Infinity
    }))
    expect(bounds.actions).toBeLessThanOrEqual(bounds.bottom)
    for (const name of ['first.md', 'second.md', 'first.md']) {
      const tab = tabs.filter({ hasText: name })
      await tab.click()
      await expect(tab).toHaveAttribute('aria-current', 'true')
      await expect(title.locator('.filename')).toHaveText(name)
      await expect(page.locator('.mu-editor h1')).toContainText(name === 'first.md' ? 'Heading 0' : 'Heading 1')
    }
    for (const id of ['outline', 'documentChat', 'files']) {
      const tab = page.locator('#sidebar-tab-' + id)
      await tab.click()
      await expect(tab).toHaveAttribute('aria-selected', 'true')
    }
    await page.locator('.editor-tabs .new-file').click()
    await expect(tabs).toHaveCount(3)
    const readLog = await mainLog(app)
    await expect.poll(readLog).toContain('sidebar switch side=left applied=true')
    expect(readLog().match(/tab switch requested/g)).toHaveLength(1)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
    rmSync(root, { recursive: true, force: true })
  }
})

test('macOS title actions leave right sidebar tabs clickable (#60)', async() => {
  const root = mkdtempSync(join(tmpdir(), 'autumnmark-right-sidebar-'))
  const file = join(root, 'outline.md')
  writeFileSync(file, '# First heading\n\n## Second heading\n')
  const { app, page } = await launchElectron([file], {
    preferences: { language: 'en' },
    suppressErrorDialog: true
  })
  try {
    await waitForEditor(page)
    await useMacLayout(app, page)
    const window = await app.browserWindow(page)
    await window.evaluate(win => win.setContentSize(1200, 750))
    await sendIpcToRenderer(app, 'mt::set-view-layout', { showSideBar: true, tabBarMode: 'visible' })
    await expect(page.locator('.title-bar.isOsx')).toBeVisible()

    for (const command of ['Move Outline to Right Sidebar', 'Move AI Chat to Right Sidebar']) {
      await sendIpcToRenderer(app, 'mt::show-command-palette')
      const searchInput = page.locator('.command-palette input.search')
      await expect(searchInput).toBeVisible()
      await searchInput.fill(command)
      await searchInput.press('End')
      const item = page.locator('.command-palette .command-item')
      await expect(item).toHaveCount(1)
      await expect(item).toContainText(command)
      await item.click()
      await expect(searchInput).toBeHidden()
    }

    const right = page.locator('[data-sidebar-side="right"]')
    await expect(right).toBeVisible()
    const outlineTab = right.locator('#sidebar-tab-outline')
    const chatTab = right.locator('#sidebar-tab-documentChat')
    await expect(outlineTab).toBeVisible()
    await expect(chatTab).toBeVisible()
    expect(await blockedControls(page, '[data-sidebar-side="right"] .sidebar-tab')).toEqual([])

    await outlineTab.click()
    await expect(outlineTab).toHaveAttribute('aria-selected', 'true')
    await expect(right.locator('.el-tree-node__label')).toHaveText(['First heading', 'Second heading'])

    await chatTab.click()
    await expect(chatTab).toHaveAttribute('aria-selected', 'true')
    await expect(right.locator('#sidebar-panel-documentChat')).toBeVisible()

    const readLog = await mainLog(app)
    await expect.poll(readLog).toContain('sidebar switch side=right applied=true')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
    rmSync(root, { recursive: true, force: true })
  }
})

test('macOS update trigger stays clickable and inside the title bar in a narrow window (#60)', async() => {
  const root = mkdtempSync(join(tmpdir(), 'autumnmark-narrow-title-'))
  const filename = 'very-long-macos-titlebar-document-name-for-narrow-window-hit-test.md'
  const file = join(root, filename)
  writeFileSync(file, '# Narrow Check\n')
  const { app, page } = await launchElectron([file], {
    preferences: { language: 'en' },
    suppressErrorDialog: true
  })
  try {
    await waitForEditor(page)
    await useMacLayout(app, page)
    const window = await app.browserWindow(page)
    await window.evaluate(win => win.setContentSize(600, 700))
    await sendIpcToRenderer(app, 'mt::set-view-layout', { showSideBar: false, tabBarMode: 'visible' })
    await sendIpcToRenderer(app, 'mt::update-state', { phase: 'ready', version: '99.0.0', installer: 'dmg' })

    const title = page.locator('.title-bar.isOsx')
    const updateTrigger = title.locator('.update-trigger')
    await expect(title).toBeVisible()
    await expect(updateTrigger).toBeVisible()
    expect(await blockedControls(page, '.title-bar.isOsx .update-trigger, .title-bar.isOsx .announcement-trigger, .title-bar.isOsx .filename, .tabs-container > li')).toEqual([])

    const geometry = await title.evaluate(bar => {
      const barRect = bar.getBoundingClientRect()
      const actionsRect = bar.querySelector('.title-actions')?.getBoundingClientRect()
      const updateRect = bar.querySelector('.update-trigger')?.getBoundingClientRect()
      const filenameRect = bar.querySelector('.filename')?.getBoundingClientRect()
      return {
        barTop: barRect.top,
        barBottom: barRect.bottom,
        barRight: barRect.right,
        actionsTop: actionsRect?.top ?? -Infinity,
        actionsBottom: actionsRect?.bottom ?? Infinity,
        actionsLeft: actionsRect?.left ?? -Infinity,
        actionsRight: actionsRect?.right ?? Infinity,
        updateBottom: updateRect?.bottom ?? Infinity,
        filenameRight: filenameRect?.right ?? Infinity
      }
    })
    expect(geometry.actionsTop).toBeGreaterThanOrEqual(geometry.barTop)
    expect(geometry.actionsBottom).toBeLessThanOrEqual(geometry.barBottom)
    expect(geometry.actionsRight).toBeLessThanOrEqual(geometry.barRight)
    expect(geometry.updateBottom).toBeLessThanOrEqual(geometry.barBottom)
    expect(geometry.filenameRight).toBeLessThanOrEqual(geometry.actionsLeft)

    await updateTrigger.click()
    const dialog = page.getByRole('dialog', { name: 'Software Update' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Open DMG' })).toBeVisible()
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
    rmSync(root, { recursive: true, force: true })
  }
})

test('main.log includes editor startup and renderer exceptions even with dialogs disabled (#60)', async() => {
  const { app, page } = await launchElectron([], { suppressErrorDialog: true })
  try {
    const readLog = await mainLog(app)
    await page.evaluate(() => {
      window.dispatchEvent(new PromiseRejectionEvent('unhandledrejection', {
        promise: Promise.resolve(), reason: new Error('issue60-rejection')
      }))
      window.dispatchEvent(new PromiseRejectionEvent('unhandledrejection', {
        promise: Promise.resolve(),
        reason: {
          name: 'CustomRejection',
          message: 'issue60-object-rejection',
          secret: 'issue60-secret-token'
        }
      }))
      window.dispatchEvent(new ErrorEvent('error', { message: 'issue60-error' }))
    })
    await expect.poll(readLog).toContain('issue60-error')
    const log = readLog()
    expect(log).toContain('[startup] AutumnMark v')
    expect(log).toMatch(/\[editor \d+\] session ready tabs=\d+/)
    expect(log).toContain('[unhandledrejection window=')
    expect(log).toContain('issue60-rejection')
    expect(log).toContain('issue60-object-rejection')
    expect(log).not.toContain('issue60-secret-token')
    expect(log.match(/Main process language initialized/g)).toHaveLength(1)
  } finally {
    await app.close()
  }
})
