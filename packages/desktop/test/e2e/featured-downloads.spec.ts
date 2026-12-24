import { expect, test } from '@playwright/test'
import { clickMenuById, launchWithMarkdown } from './helpers'

test('listing themes stays lightweight and a cached theme changes only when Update is clicked', async() => {
  test.setTimeout(60000)
  const { app, page } = await launchWithMarkdown('# Cover', {
    preferences: { language: 'zh-CN', theme: 'light', followSystemTheme: false }
  })
  try {
    const opening = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opening
    const card = settings.locator('.theme-card').filter({ hasText: '月牙天冲' })
    await expect(card).toContainText('按需下载')
    const installed = () => page.evaluate(async() => {
      const status = await window.electron.ipcRenderer.invoke('mt::theme::featured-status', false)
      return Object.keys(status.installed)
    })
    expect(await installed()).toEqual([])
    await card.getByRole('button', { name: '应用 · 月牙天冲' }).click()
    await expect(card).toContainText('已缓存')
    await expect.poll(installed).toEqual(['bleach'])
    const old = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::theme::featured-pack', 'bleach'))
    await app.evaluate(({ ipcMain, BrowserWindow }, pack) => {
      let version = pack.revision
      const latest = version + 1
      ipcMain.removeHandler('mt::theme::featured-status')
      ipcMain.removeHandler('mt::theme::featured-pack')
      ipcMain.handle('mt::theme::featured-status', () => ({
        installed: { bleach: version }, updates: version < latest ? { bleach: latest } : {}, offline: false
      }))
      ipcMain.handle('mt::theme::featured-pack', (_event, id, revision) => {
        if (id !== 'bleach') throw new Error('Unexpected theme download')
        if (revision === latest) {
          version = latest
          pack.css += '\n:root { --updated-pack: yes }'
          for (const window of BrowserWindow.getAllWindows()) window.webContents.send('mt::theme::featured-updated', id, version, true)
        }
        return { ...pack, revision: version }
      })
    }, { ...old, media: {} })
    await settings.getByRole('button', { name: '检查精选主题更新' }).click()
    await expect(card).toContainText('可更新')
    const marker = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--updated-pack').trim())
    expect(await marker()).toBe('')
    await card.getByRole('button', { name: '更新 · 月牙天冲' }).click()
    await expect(card).toContainText('已缓存')
    await expect.poll(marker).toBe('yes')
  } finally {
    await app.close()
  }
})
