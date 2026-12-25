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

test('sidebar theme picker exposes inline and preview update buttons without hiding exit preview', async() => {
  test.setTimeout(60000)
  const { app, page } = await launchWithMarkdown('# Cover', {
    preferences: { language: 'zh-CN', theme: 'xianni-heaven', followSystemTheme: false }
  })
  try {
    const oldHeaven = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::theme::featured-pack', 'xianni-heaven'))
    const oldBleach = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::theme::featured-pack', 'bleach'))
    await app.evaluate(({ ipcMain, BrowserWindow }, initial) => {
      const packs = {
        'xianni-heaven': { ...initial.heaven, media: {} },
        bleach: { ...initial.bleach, media: {} }
      } as Record<string, { revision: number; css: string; media: Record<string, string> }>
      const versions: Record<string, number> = {
        'xianni-heaven': packs['xianni-heaven'].revision,
        bleach: packs.bleach.revision
      }
      const latest: Record<string, number> = {
        'xianni-heaven': versions['xianni-heaven'] + 1,
        bleach: versions.bleach + 1
      }
      let releaseBleach: (() => void) | undefined
      ;(globalThis as unknown as { __releaseBleachUpdate?: () => void }).__releaseBleachUpdate = () => {
        releaseBleach?.()
        releaseBleach = undefined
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
          if (id === 'bleach') {
            await new Promise<void>(resolve => { releaseBleach = resolve })
          }
          versions[id] = latest[id]
          pack.css += `\n:root { --updated-${id}: yes }`
          for (const window of BrowserWindow.getAllWindows()) {
            window.webContents.send('mt::theme::featured-updated', id, versions[id], true)
          }
        }
        return { ...pack, revision: versions[id] }
      })
    }, { heaven: oldHeaven, bleach: oldBleach })

    await sendIpcToRenderer(app, 'mt::set-view-layout', { sideBarWidth: 220, rightColumn: 'outline' })
    await clickMenuById(app, 'previewThemes')

    const picker = page.locator('.theme-picker')
    const heavenRow = picker.locator('.theme-row:has([data-theme-id="xianni-heaven"])')
    const heavenUpdate = heavenRow.getByRole('button', { name: '更新 · 一战天道' })
    const bleachRow = picker.locator('.theme-row:has([data-theme-id="bleach"])')
    const bleachUpdate = bleachRow.getByRole('button', { name: '更新 · 月牙天冲' })

    await expect(heavenRow.locator('[data-theme-id="xianni-heaven"] .current')).toHaveText('使用中')
    await expect(heavenUpdate).toBeVisible()
    await expect(heavenUpdate).toHaveText('更新')
    await expect(bleachUpdate).toBeVisible()
    expect(await picker.locator('.themes').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)

    const marker = (id: string) => page.evaluate(
      name => getComputedStyle(document.documentElement).getPropertyValue(`--updated-${name}`).trim(),
      id
    )
    expect(await marker('xianni-heaven')).toBe('')
    await heavenUpdate.click()
    await expect(heavenUpdate).toHaveCount(0)
    await expect(heavenRow.locator('[data-theme-id="xianni-heaven"] .current')).toHaveText('使用中')
    await expect.poll(() => marker('xianni-heaven')).toBe('yes')
    await expect(page.locator('.theme-picker-notice')).toContainText('已更新「一战天道」')

    await bleachRow.locator('[data-theme-id="bleach"]').click()
    const applyButton = bleachRow.locator('.apply-theme')
    const banner = picker.locator('.update-banner')
    const bannerUpdate = banner.getByRole('button', { name: '更新 · 月牙天冲' })
    await expect(applyButton).toBeVisible()
    await expect(bleachUpdate).toHaveCount(0)
    await expect(picker.locator('.exit-preview')).toBeVisible()
    await expect(banner).toBeVisible()
    await expect(banner).toContainText('月牙天冲')
    await expect(banner).toContainText('可更新')
    await expect(bannerUpdate).toBeVisible()

    await bannerUpdate.click()
    await expect(bannerUpdate).toBeDisabled()
    await expect(bannerUpdate).toHaveAttribute('aria-busy', 'true')
    await expect(bannerUpdate).toHaveText('更新中…')
    await expect(applyButton).toBeDisabled()

    await app.evaluate(() => {
      ;(globalThis as unknown as { __releaseBleachUpdate?: () => void }).__releaseBleachUpdate?.()
    })
    await expect(banner).toHaveCount(0)
    await expect(bleachUpdate).toHaveCount(0)
    await expect(applyButton).toBeEnabled()
    await expect(picker.locator('.exit-preview')).toBeVisible()
    await expect.poll(() => marker('bleach')).toBe('yes')
    await expect(page.locator('.theme-picker-notice')).toContainText('已更新「月牙天冲」')
  } finally {
    await app.close()
  }
})
