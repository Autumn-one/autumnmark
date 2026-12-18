import { test, expect } from '@playwright/test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { clickMenuById, launchElectron, waitForEditor, waitForMenuReady } from './helpers'

test.describe('Post-update release notice tab and source-mode shortcut', () => {
  test('opens a read-only release notice tab once on upgrade, closes without save prompt, and reopens from Help menu', async() => {
    const userDataDir = mkdtempSync(join(tmpdir(), 'mt-release-notice-'))
    try {
      const upgraded = await launchElectron([], {
        userDataDir,
        enableReleaseNotice: true,
        preferences: { language: 'zh-CN' },
        userDataFiles: {
          'dataCenter.json': JSON.stringify({ lastSeenReleaseNoticeVersion: '0.30.27' })
        }
      })

      try {
        await waitForEditor(upgraded.page)
        const noticeTab = upgraded.page.locator('.tabs-container li', { hasText: 'v0.30.28' })
        await expect(noticeTab).toBeVisible({ timeout: 10000 })
        await expect(noticeTab).toHaveClass(/(^|\s)active(\s|$)/)
        await expect(noticeTab).not.toHaveClass(/(^|\s)unsaved(\s|$)/)
        await expect(upgraded.page.locator('.editor-component')).toContainText('Ctrl+/')

        // Closing the release notice tab must not prompt to save or leave unsaved state.
        await noticeTab.locator('.close-icon').click()
        await expect(noticeTab).toHaveCount(0)

        const stored = JSON.parse(readFileSync(join(userDataDir, 'dataCenter.json'), 'utf8'))
        expect(stored.lastSeenReleaseNoticeVersion).toBe('0.30.28')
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
        const noticeTab = relaunched.page.locator('.tabs-container li', { hasText: 'v0.30.28' })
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

        await relaunched.app.evaluate(({ BrowserWindow }) => {
          const win = BrowserWindow.getAllWindows()[0]
          const log: Array<Record<string, unknown>> = []
          ;(globalThis as Record<string, unknown>).__releaseNoticeKeys = log
          win?.webContents.on('before-input-event', (_event, input) => {
            log.push({
              type: input.type,
              key: input.key,
              code: input.code,
              control: input.control,
              meta: input.meta,
              shift: input.shift,
              alt: input.alt
            })
          })
        })

        await relaunched.page.locator('.editor-component').click()
        const shortcut = process.platform === 'darwin' ? 'Meta+/' : 'Control+/'
        await relaunched.page.keyboard.press(shortcut)
        try {
          await relaunched.page.waitForSelector('.source-code .CodeMirror', { state: 'attached', timeout: 10000 })
        } catch (error) {
          const keys = await relaunched.app.evaluate(() => (globalThis as Record<string, unknown>).__releaseNoticeKeys)
          const editorState = await relaunched.page.evaluate(() => {
            const root = document.querySelector('#app') as Element & {
              __vue_app__?: { config: { globalProperties: { $pinia: { _s: Map<string, Record<string, unknown>> } } } }
            }
            const editor = root?.__vue_app__?.config.globalProperties.$pinia._s.get('editor')
            const prefs = root?.__vue_app__?.config.globalProperties.$pinia._s.get('preferences')
            const current = editor?.currentFile as Record<string, unknown> | null | undefined
            return {
              currentId: current?.id,
              readOnly: current?.readOnly,
              sourceCode: prefs?.sourceCode,
              editorLayout: prefs?.editorLayout
            }
          })
          throw new Error(`Ctrl+/ did not enter source mode: ${JSON.stringify({ keys, editorState })}`, { cause: error })
        }
        await relaunched.page.keyboard.press(shortcut)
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
      const noticeTab = page.locator('.tabs-container li', { hasText: 'v0.30.28' })
      await expect(noticeTab).toHaveCount(0)
    } finally {
      await app.close()
    }
  })
})
