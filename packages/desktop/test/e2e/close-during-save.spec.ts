import { expect, test } from '@playwright/test'
import type * as FileSystem from 'node:fs/promises'
import { mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { launchElectron, sendIpcToRenderer } from './helpers'

interface SaveProbe {
  waiting: Array<() => void>
  writes: number
  dialogs: number
}

for (const action of ['immediate', 'overlap', 'window', 'quit', 'tab', 'failure', 'conflict']) {
  test(`closing during a buffered save waits for the disk result (${action})`, async() => {
    const directory = await realpath(await mkdtemp(path.join(tmpdir(), 'autumnmark-close-save-')))
    const pathname = path.join(directory, 'document.md')
    const other = path.join(directory, 'second.md')
    const original = '# Start\n\n' + ('Some body text. '.repeat(32) + '\n\n').repeat(10000)
    await writeFile(pathname, original)
    const overlap = action === 'overlap'
    if (overlap) await writeFile(other, original.replace('# Start', '# Second'))
    const { app, page } = await launchElectron(overlap ? [pathname, other] : [pathname], {
      userDataDir: path.join(directory, 'profile'),
      preferences: { language: 'en', autoSave: false, defaultOpenMode: 'edit' },
      windowLayout: { showTabBar: true, tabBarMode: 'visible' }
    })
    try {
      const heading = page.locator('.editor-component:visible h1').first()
      if (overlap) await page.locator('.tabs-container > li').filter({ hasText: 'document.md' }).click()
      await expect(heading).toContainText('Start')
      await heading.click()
      await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowRight' : 'End')
      await page.keyboard.insertText(' edited')
      await expect(heading).toContainText('Start edited')
      await app.evaluate(({ dialog }, { directory, fail }) => {
        const fs = process.getBuiltinModule('node:fs/promises') as typeof FileSystem
        const paths = process.getBuiltinModule('node:path') as typeof path
        const probe: SaveProbe = { waiting: [], writes: 0, dialogs: 0 }
        Object.assign(globalThis, { probe })
        dialog.showMessageBox = async() => {
          probe.dialogs++
          return { response: 2, checkboxChecked: false }
        }
        const open = fs.open
        fs.open = async(...args: Parameters<typeof open>) => {
          const file = await open(...args)
          if (args[1] === 'wx' && paths.dirname(String(args[0])) === directory) {
            probe.writes++
            const sync = file.sync.bind(file)
            file.sync = async() => {
              await new Promise<void>(resolve => { probe.waiting.push(resolve) })
              if (fail) throw new Error('Injected sync failure')
              await sync()
            }
          }
          return file
        }
      }, { directory, fail: action === 'failure' })
      const waiting = () => app.evaluate(() => (globalThis as unknown as { probe: SaveProbe }).probe.waiting.length)
      const release = () => app.evaluate(() => (globalThis as unknown as { probe: SaveProbe }).probe.waiting.shift()?.())
      const immediate = action === 'immediate' || overlap
      if (immediate) {
        await app.evaluate(({ BrowserWindow }) => {
          const win = BrowserWindow.getAllWindows()[0]
          win.webContents.send('mt::editor-ask-file-save')
          win.close()
        })
      } else {
        await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
      }
      await expect.poll(waiting).toBe(1)
      if (action === 'tab') {
        await page.locator('.tabs-container > li.active .close-icon').click()
      } else if (!immediate) {
        await app.evaluate(({ BrowserWindow, app }, quitting) => {
          if (quitting) app.quit()
          else BrowserWindow.getAllWindows()[0].close()
        }, action === 'quit')
      }
      if (action !== 'tab') await expect(page.getByText('This window will close when saving finishes.')).toBeVisible()
      expect(await readFile(pathname, 'utf8')).toBe(original)
      if (overlap) {
        await page.locator('.tabs-container > li').filter({ hasText: 'second.md' }).click()
        await expect(heading).toContainText('Second')
        await heading.click()
        await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowRight' : 'End')
        await page.keyboard.insertText(' saved')
        await expect(heading).toContainText('Second saved')
        await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
        await expect.poll(waiting).toBe(2)
        await release()
        await expect.poll(async() => (await readFile(pathname, 'utf8')).startsWith('# Start edited')).toBe(true)
        await expect(page.getByText('This window will close when saving finishes.')).toHaveCount(1)
      }
      if (action === 'conflict') await writeFile(pathname, 'external edit')
      await release()
      if (action === 'failure' || action === 'conflict') {
        await expect.poll(async() => (await readdir(directory)).sort()).toEqual(['document.md', 'profile'])
        await expect(page.locator('.tabs-container > li.unsaved')).toHaveCount(1)
        await expect(heading).toContainText('Start edited')
        expect(await readFile(pathname, 'utf8')).toBe(action === 'failure' ? original : 'external edit')
        return
      }
      if (action === 'tab') {
        await expect(page.locator('.tabs-container > li').filter({ hasText: 'document.md' })).toHaveCount(0)
        const operations = await app.evaluate(() => {
          const { writes, dialogs } = (globalThis as unknown as { probe: SaveProbe }).probe
          return { writes, dialogs }
        })
        expect(operations).toEqual({ writes: 1, dialogs: 0 })
      } else {
        await expect.poll(() => page.isClosed()).toBe(true)
      }
      expect(await readFile(pathname, 'utf8')).toBe(original.replace('# Start', '# Start edited'))
      if (overlap) expect(await readFile(other, 'utf8')).toBe(original.replace('# Start', '# Second saved'))
    } finally {
      await app.close()
      await rm(directory, { recursive: true, force: true, maxRetries: 3 })
    }
  })
}
