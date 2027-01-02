import { expect, test, type Page } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expectNoRendererErrors, launchWithMarkdown, legacySyncExperiment } from './helpers'

async function openLabs(settings: Page) {
  const search = settings.locator('.pref-sidebar input')
  await search.fill(':ginkgo')
  await search.press('Enter')
  await expect(settings.locator('.labs-dialog')).toBeVisible()
  await expect(search).toHaveValue('')
  await expect(settings.locator('.pref-autocomplete')).toBeHidden()
}

test('keeps Labs hidden until invoked, exposes formal Sync as donor-gated, and ignores legacy folderSync switches', async() => {
  const { app, page } = await launchWithMarkdown('# Labs', {
    preferences: { language: 'zh-CN', theme: 'light', followSystemTheme: false },
    userDataFiles: {
      ...legacySyncExperiment,
      'sync/folders.json': JSON.stringify({ bindings: [], defaultId: '', quotaMB: 321, log: [] })
    },
    suppressErrorDialog: true
  })
  try {
    const profile = await app.evaluate(({ app }) => app.getPath('userData'))
    const file = path.join(profile, 'experiments.json')
    const opened = app.waitForEvent('window')
    await page.evaluate(() => window.electron.ipcRenderer.send('mt::open-setting-window', 'sync'))
    const settings = await opened
    const search = settings.locator('.pref-sidebar input')
    const dialog = settings.locator('.labs-dialog')
    const entry = settings.locator('.labs-entry')
    const category = settings.locator('.pref-sidebar').getByRole('button', { name: '同步', exact: true })
    const pin = dialog.getByRole('switch', { name: '在偏好设置侧栏显示实验室' })

    // Sync is now a formal visible category, locked until donor activation regardless of legacy experiments.json.
    await expect(category).toBeVisible()
    await expect(settings.locator('#setting-folderSync [data-testid="donor-gate-card"]')).toBeVisible()
    await expect(entry).toHaveCount(0)

    await expect(page.evaluate(() => window.electron.ipcRenderer.invoke('mt::experiments::update', {
      version: 1, showEntry: true, features: {}
    }))).rejects.toThrow('invalidRequest')
    expect(await settings.evaluate(() => window.electron.ipcRenderer.invoke('mt::sync::github', 'begin')))
      .toEqual({ configured: false, error: 'licenseRequired' })
    expect(await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::sync::request', { op: 'list' })))
      .toMatchObject({ summary: { folders: [] }, error: 'licenseRequired' })

    // Sync & license remain discoverable in Settings search.
    await search.fill('WebDAV')
    await expect(settings.locator('.pref-autocomplete li').first()).toBeVisible()
    await search.press('Escape')

    for (const value of [':Ginkgo', ':ginkgo ', 'ginkgo', ':gink']) {
      await search.fill(value)
      await search.press('Enter')
      await expect(dialog).toHaveCount(0)
    }
    await search.fill(':ginkgo')
    await search.press('Shift+Enter')
    await search.dispatchEvent('keydown', { key: 'Enter', isComposing: true })
    await search.dispatchEvent('keydown', { key: 'Enter', repeat: true })
    await expect(dialog).toHaveCount(0)

    await openLabs(settings)
    await expect(pin).not.toBeChecked()
    await dialog.locator('.el-switch').first().click()
    await expect(pin).toBeChecked()
    await expect(entry).toBeVisible()
    expect(existsSync(file)).toBe(true)
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ version: 1, showEntry: true, features: {} })
    expect(readFileSync(path.join(profile, 'preferences.json'), 'utf8')).not.toMatch(/showEntry|folderSync|ginkgo/)

    await settings.reload()
    await entry.click()
    await expect(pin).toBeChecked()
    await dialog.locator('.el-switch').first().click()
    await expect(entry).toHaveCount(0)
    await settings.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
