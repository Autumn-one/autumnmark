import { expect, test } from '@playwright/test'
import { clickMenuById, launchWithMarkdown, sendIpcToRenderer } from './helpers'

test('listing themes stays lightweight and a cached theme changes only when Update is clicked', async() => {
  test.setTimeout(60000)
  const { app, page } = await launchWithMarkdown('# Cover', {
    preferences: { language: 'zh-CN', theme: 'light', followSystemTheme: false }
  })
  try {
    const opening = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opening
    const card = settings.locator('.theme-card').filter({ hasText: '鎏金剧场' })
    await expect(card).toContainText('按需下载')
    const installed = () => page.evaluate(async() => {
      const status = await window.electron.ipcRenderer.invoke('mt::theme::featured-status', false)
      return Object.keys(status.installed)
    })
    expect(await installed()).toEqual([])
    await card.getByRole('button', { name: '应用 · 鎏金剧场' }).click()
    await expect(card).toContainText('已缓存')
    await expect.poll(installed).toEqual(['grand-theatre'])
    const old = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::theme::featured-pack', 'grand-theatre'))
    await app.evaluate(({ ipcMain, BrowserWindow }, pack) => {
      let version = pack.revision
      const latest = version + 1
      ipcMain.removeHandler('mt::theme::featured-status')
      ipcMain.removeHandler('mt::theme::featured-pack')
      ipcMain.handle('mt::theme::featured-status', () => ({
        installed: { 'grand-theatre': version }, updates: version < latest ? { 'grand-theatre': latest } : {}, offline: false
      }))
      ipcMain.handle('mt::theme::featured-pack', (_event, id, revision) => {
        if (id !== 'grand-theatre') throw new Error('Unexpected theme download')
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
    await card.getByRole('button', { name: '更新 · 鎏金剧场' }).click()
    await expect(card).toContainText('已缓存')
    await expect.poll(marker).toBe('yes')
  } finally {
    await app.close()
  }
})

test('sidebar theme picker exposes inline and preview update buttons without hiding exit preview', async() => {
  test.setTimeout(60000)
  const { app, page } = await launchWithMarkdown('# Cover', {
    preferences: { language: 'zh-CN', theme: 'airmail', followSystemTheme: false }
  })
  try {
    const oldAirmail = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::theme::featured-pack', 'airmail'))
    const oldTheatre = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::theme::featured-pack', 'grand-theatre'))
    await app.evaluate(({ ipcMain, BrowserWindow }, initial) => {
      const packs = {
        'airmail': { ...initial.airmail, media: {} },
        'grand-theatre': { ...initial['grand-theatre'], media: {} }
      } as Record<string, { revision: number; css: string; media: Record<string, string> }>
      const versions: Record<string, number> = {
        'airmail': packs['airmail'].revision,
        'grand-theatre': packs['grand-theatre'].revision
      }
      const latest: Record<string, number> = {
        'airmail': versions['airmail'] + 1,
        'grand-theatre': versions['grand-theatre'] + 1
      }
      let releaseTheatre: (() => void) | undefined
      ;(globalThis as unknown as { __releaseTheatreUpdate?: () => void }).__releaseTheatreUpdate = () => {
        releaseTheatre?.()
        releaseTheatre = undefined
      }
      ipcMain.removeHandler('mt::theme::featured-status')
      ipcMain.removeHandler('mt::theme::featured-pack')
      ipcMain.handle('mt::theme::featured-status', () => {
        const updates: Record<string, number> = {}
        for (const id of Object.keys(versions)) {
          if (versions[id] < latest[id]) updates[id] = latest[id]
        }
        return { installed: { ...versions }, updates, offline: false }
      })
      ipcMain.handle('mt::theme::featured-pack', async(_event, id: string, revision?: number) => {
        const pack = packs[id]
        if (!pack) throw new Error('Unexpected theme download')
        if (revision === latest[id]) {
          if (id === 'grand-theatre') {
            await new Promise<void>(resolve => { releaseTheatre = resolve })
          }
          versions[id] = latest[id]
          pack.css += `\n:root { --updated-${id}: yes }`
          for (const window of BrowserWindow.getAllWindows()) {
            window.webContents.send('mt::theme::featured-updated', id, versions[id], true)
          }
        }
        return { ...pack, revision: versions[id] }
      })
    }, { airmail: oldAirmail, 'grand-theatre': oldTheatre })

    await sendIpcToRenderer(app, 'mt::set-view-layout', { sideBarWidth: 220, rightColumn: 'outline' })
    await clickMenuById(app, 'previewThemes')

    const picker = page.locator('.theme-picker')
    const airmailRow = picker.locator('.theme-row:has([data-theme-id="airmail"])')
    const airmailUpdate = airmailRow.getByRole('button', { name: '更新 · 晴空航邮' })
    const theatreRow = picker.locator('.theme-row:has([data-theme-id="grand-theatre"])')
    const theatreUpdate = theatreRow.getByRole('button', { name: '更新 · 鎏金剧场' })

    await expect(airmailRow.locator('[data-theme-id="airmail"] .current')).toHaveText('使用中')
    await expect(airmailUpdate).toBeVisible()
    await expect(airmailUpdate).toHaveText('更新')
    await expect(theatreUpdate).toBeVisible()
    expect(await picker.locator('.themes').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)

    const marker = (id: string) => page.evaluate(
      name => getComputedStyle(document.documentElement).getPropertyValue(`--updated-${name}`).trim(),
      id
    )
    expect(await marker('airmail')).toBe('')
    await airmailUpdate.click()
    await expect(airmailUpdate).toHaveCount(0)
    await expect(airmailRow.locator('[data-theme-id="airmail"] .current')).toHaveText('使用中')
    await expect.poll(() => marker('airmail')).toBe('yes')
    await expect(page.locator('.theme-picker-notice')).toContainText('已更新「晴空航邮」')

    await theatreRow.locator('[data-theme-id="grand-theatre"]').click()
    const applyButton = theatreRow.locator('.apply-theme')
    const banner = picker.locator('.update-banner')
    const bannerUpdate = banner.getByRole('button', { name: '更新 · 鎏金剧场' })
    await expect(applyButton).toBeVisible()
    await expect(theatreUpdate).toHaveCount(0)
    await expect(picker.locator('.exit-preview')).toBeVisible()
    await expect(banner).toBeVisible()
    await expect(banner).toContainText('鎏金剧场')
    await expect(banner).toContainText('可更新')
    await expect(bannerUpdate).toBeVisible()

    await bannerUpdate.click()
    const updating = banner.getByRole('button', { name: '更新中… · 鎏金剧场', exact: true })
    await expect(updating).toBeDisabled()
    await expect(updating).toHaveAttribute('aria-busy', 'true')
    await expect(updating).toHaveText('更新中…')
    await expect(applyButton).toBeDisabled()

    await app.evaluate(() => {
      ;(globalThis as unknown as { __releaseTheatreUpdate?: () => void }).__releaseTheatreUpdate?.()
    })
    await expect(banner).toHaveCount(0)
    await expect(theatreUpdate).toHaveCount(0)
    await expect(applyButton).toBeEnabled()
    await expect(picker.locator('.exit-preview')).toBeVisible()
    await expect.poll(() => marker('grand-theatre')).toBe('yes')
    await expect(page.locator('.theme-picker-notice')).toContainText('已更新「鎏金剧场」')
  } finally {
    await app.close()
  }
})
