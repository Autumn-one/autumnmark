import { test, expect } from '@playwright/test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { clickMenuById, launchElectron, waitForEditor, waitForMenuReady } from './helpers'

test.describe('Post-update release notice tab and source-mode shortcut', () => {
  test('opens a read-only release notice tab once on upgrade, closes without save prompt, and reopens from Help menu', async() => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'mt-release-notice-'))
    try {
      // Simulate an existing pre-0.30.28 profile (no lastSeenReleaseNoticeVersion recorded)
      // upgrading directly to the current version, skipping 0.30.28.
      const upgraded = await launchElectron([], {
        userDataDir,
        enableReleaseNotice: true,
        preferences: { language: 'zh-CN' },
        userDataFiles: {
          'dataCenter.json': JSON.stringify({ currentUploader: 'picgo' })
        }
      })

      try {
        await waitForEditor(upgraded.page)
        const noticeTab = upgraded.page.locator('.tabs-container li', { hasText: 'v0.32.0' })
        await expect(noticeTab).toBeVisible({ timeout: 10000 })
        await expect(noticeTab).toHaveClass(/(^|\s)active(\s|$)/)
        await expect(noticeTab).not.toHaveClass(/(^|\s)unsaved(\s|$)/)
        await expect(upgraded.page.locator('.editor-component')).toContainText('Ctrl+/')
        await expect(upgraded.page.locator('.editor-component')).toContainText('翻译选中内容')

        // Closing the release notice tab must not prompt to save or leave unsaved state.
        await noticeTab.locator('.close-icon').click()
        await expect(noticeTab).toHaveCount(0)

        const currentVersion = await upgraded.app.evaluate(({ app }) => app.getVersion())
        const stored = JSON.parse(readFileSync(join(userDataDir, 'dataCenter.json'), 'utf8'))
        expect(stored.lastSeenReleaseNoticeVersion).toBe(currentVersion)
      } finally {
        await upgraded.app.close()
      }

      // Relaunching on the same version must not auto-open the notice again.
      const relaunched = await launchElectron([], {
        userDataDir,
        enableReleaseNotice: true
      })

      try {
        await waitForEditor(relaunched.page)
        const noticeTab = relaunched.page.locator('.tabs-container li', { hasText: 'v0.32.0' })
        await expect(noticeTab).toHaveCount(0)

        // Users can still reopen the release notice from Help -> What's New.
        await waitForMenuReady(relaunched.app)
        await clickMenuById(relaunched.app, 'whatsNewMenuItem')
        await expect(noticeTab).toBeVisible({ timeout: 10000 })
        await expect(noticeTab).toHaveClass(/(^|\s)active(\s|$)/)

        // Close it and verify Ctrl+/ (Command+/ on macOS) toggles source code mode.
        await noticeTab.locator('.close-icon').click()
        await expect(noticeTab).toHaveCount(0)

        const menuAccel = await relaunched.app.evaluate(({ Menu }) =>
          Menu.getApplicationMenu()?.getMenuItemById('sourceCodeModeMenuItem')?.accelerator ?? ''
        )
        expect(menuAccel).toBe(process.platform === 'darwin' ? 'Command+/' : 'Ctrl+/')

        const pressSourceShortcut = async() => {
          const browserWindow = await relaunched.app.browserWindow(relaunched.page)
          const modifiers = [process.platform === 'darwin' ? 'meta' : 'control'] as const
          await browserWindow.evaluate((win, chord) => {
            win.webContents.sendInputEvent({ type: 'keyDown', ...chord })
            win.webContents.sendInputEvent({ type: 'keyUp', ...chord })
          }, { keyCode: '/', modifiers: [...modifiers] })
        }

        await relaunched.page.locator('.editor-component').click()
        await pressSourceShortcut()
        await relaunched.page.waitForSelector('.source-code .CodeMirror', { state: 'attached', timeout: 10000 })
        await pressSourceShortcut()
        await relaunched.page.waitForFunction(() => !document.querySelector('.source-code'), null, {
          timeout: 10000
        })
      } finally {
        await relaunched.app.close()
      }
    } finally {
      rmSync(userDataDir, { recursive: true, force: true })
    }
  })

  test('does not auto-open the release notice on a fresh install', async() => {
    const { app, page } = await launchElectron([], {
      enableReleaseNotice: true,
      preferences: { language: 'en' }
    })

    try {
      await waitForEditor(page)
      const noticeTab = page.locator('.tabs-container li', { hasText: 'v0.32.0' })
      await expect(noticeTab).toHaveCount(0)
    } finally {
      await app.close()
    }
  })
})
