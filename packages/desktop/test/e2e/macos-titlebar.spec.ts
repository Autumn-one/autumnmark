import { expect, test } from '@playwright/test'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expectNoRendererErrors, launchElectron, sendIpcToRenderer, waitForEditor } from './helpers'
import type { ElectronApplication } from 'playwright'

async function mainLog(app: ElectronApplication) {
  const userData = await app.evaluate(({ app }) => app.getPath('userData'))
  const logs = join(userData, 'logs')
  const file = join(logs, readdirSync(logs)[0], 'main.log')
  return () => readFileSync(file, 'utf8')
}

test('macOS title actions leave sidebar and document tabs clickable (#60)', async() => {
  const root = mkdtempSync(join(tmpdir(), 'autumnmark-tabs-'))
  const paths = ['first.md', 'second.md'].map(name => join(root, name))
  for (const [index, file] of paths.entries()) writeFileSync(file, '# Heading ' + index + '\n')
  const { app, page } = await launchElectron(paths, { suppressErrorDialog: true })
  try {
    await waitForEditor(page)
    if (process.platform !== 'darwin') {
      // Use the Mac renderer layout even on the Windows and Linux desktop CI workers.
      const info = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::boot-info-async'))
      await app.evaluate(({ ipcMain }, boot) => {
        ipcMain.removeAllListeners('mt::boot-info')
        ipcMain.on('mt::boot-info', event => { event.returnValue = { ...boot, platform: 'darwin' } })
      }, info)
      await page.reload()
      await waitForEditor(page)
    }
    await sendIpcToRenderer(app, 'mt::set-view-layout', { showSideBar: true, tabBarMode: 'visible' })
    const title = page.locator('.title-bar.isOsx')
    await expect(title).toBeVisible()
    const tabs = page.locator('.tabs-container > li')
    await expect(tabs).toHaveCount(2)
    await expect(page.locator('#sidebar-tab-outline')).toBeVisible()
    const blocked = await page.evaluate(() => {
      const controls = document.querySelectorAll('.sidebar-tab, .tabs-container > li, .editor-tabs .new-file, .announcement-trigger')
      return Array.from(controls).flatMap(control => {
        const { x, y, width, height } = control.getBoundingClientRect()
        const hit = document.elementFromPoint(x + width / 2, y + height / 2)
        return control.contains(hit) ? [] : [{ control: control.id || control.tagName, hit: hit?.className }]
      })
    })
    expect(blocked).toEqual([])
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

test('main.log includes editor startup and renderer exceptions even with dialogs disabled (#60)', async() => {
  const { app, page } = await launchElectron([], { suppressErrorDialog: true })
  try {
    const readLog = await mainLog(app)
    await page.evaluate(() => {
      window.dispatchEvent(new PromiseRejectionEvent('unhandledrejection', {
        promise: Promise.resolve(), reason: new Error('issue60-rejection')
      }))
      window.dispatchEvent(new ErrorEvent('error', { message: 'issue60-error' }))
    })
    await expect.poll(readLog).toContain('issue60-error')
    const log = readLog()
    expect(log).toContain('[startup] AutumnMark v')
    expect(log).toMatch(/\[editor \d+\] session ready tabs=\d+/)
    expect(log).toContain('[unhandledrejection window=')
    expect(log).toContain('issue60-rejection')
    expect(log.match(/Main process language initialized/g)).toHaveLength(1)
  } finally {
    await app.close()
  }
})
