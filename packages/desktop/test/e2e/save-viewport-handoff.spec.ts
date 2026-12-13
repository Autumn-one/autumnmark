import { expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from 'playwright'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { encodeCompactImage } from '../../src/main/filesystem/compactImage/codec'
import { enterSourceMode, expectNoRendererErrors, launchElectron, sendIpcToRenderer } from './helpers'

interface Handoff {
  waiting: boolean
  reads: number
  projected?: boolean
  release(fail?: boolean): void
}

async function holdRefresh(app: ElectronApplication, channel: string) {
  await app.evaluate(({ ipcMain, BrowserWindow }, channel) => {
    const handlers = Reflect.get(ipcMain, '_invokeHandlers') as Map<string, (...args: unknown[]) => Promise<unknown>>
    const read = handlers.get(channel)
    if (!read) throw new Error('Missing large-file reader')
    const gate: Handoff = { waiting: false, reads: 0, release() {} }
    Object.assign(globalThis, { gate })
    const contents = BrowserWindow.getAllWindows()[0].webContents
    const send = contents.send.bind(contents)
    contents.send = (name, ...args) => {
      if (name === 'mt::state::document-saved') gate.projected = !!args[0].bufferProjection
      send(name, ...args)
    }
    handlers.set(channel, async(...args) => {
      if (gate.projected !== undefined) {
        gate.reads++
        if (gate.reads === 1) {
          gate.waiting = true
          await new Promise<void>((resolve, reject) => {
            gate.release = fail => {
              handlers.set(channel, read)
              if (fail) reject(new Error('Interrupted viewport read'))
              else resolve()
            }
          })
        }
      }
      return read(...args)
    })
  }, channel)
}

async function releaseRefresh(app: ElectronApplication, fail = false) {
  return app.evaluate((_, fail) => (globalThis as unknown as { gate: Handoff }).gate.release(fail), fail)
}

async function insertComposition(page: Page) {
  const session = await page.context().newCDPSession(page)
  try {
    await session.send('Input.imeSetComposition', { text: 'han', selectionStart: 3, selectionEnd: 3 })
    await session.send('Input.insertText', { text: '汉' })
  } finally {
    await session.detach()
  }
}

for (const mode of ['rich', 'source', 'split', 'retry', 'switch']) {
  test('protects input while installing a saved media version in ' + mode, async() => {
    test.setTimeout(65000)
    const path = test.info().outputPath('handoff.md')
    const other = test.info().outputPath('other.md')
    const image = encodeCompactImage(await readFile(resolve('static/logo-96px.png')), 'image/png')
    const body = '\n\n![Logo](' + image + ')\n\n' + ('Paragraph. '.repeat(24) + '\n\n').repeat(66000)
    await writeFile(path, '\uFEFF# Start' + body, 'utf16le')
    if (mode === 'switch') await writeFile(other, '# Other\n')
    const source = mode === 'source' || mode === 'split'
    const savedHeading = mode === 'rich' ? '# Start!汉Z' : '# Start!Z汉'
    const options = {
      preferences: { language: 'en', autoSave: false, editorLayout: mode === 'split' ? 'split' : 'wysiwyg' },
      windowLayout: { showTabBar: true, tabBarMode: 'visible' as const }, suppressErrorDialog: true
    }
    const { page, app } = await launchElectron(mode === 'switch' ? [path, other] : [path], options)
    try {
      const tabs = page.locator('.tabs-container > li')
      const tab = tabs.filter({ hasText: 'handoff.md' })
      if (mode === 'switch') await tab.click()
      if (mode === 'source') await enterSourceMode(page, app)
      const editor = page.locator(source ? '.source-code .cm-content' : '.editor-component:visible')
      const heading = editor.locator(source ? '.cm-line' : 'h1').first()
      await expect(heading).toContainText('Start')
      await heading.click()
      await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowRight' : 'End')
      // A structural character forces the full writer even after the text-only optimization.
      await page.keyboard.insertText('!')
      await expect(heading).toContainText('Start!')
      await expect(tab).toHaveClass(/unsaved/)
      const channel = mode === 'rich' || mode === 'split' ? 'mt::large-file::context' : 'mt::large-file::window'
      await holdRefresh(app, channel)
      await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
      const state = () => app.evaluate(() => {
        const { waiting, reads, projected } = (globalThis as unknown as { gate: Handoff }).gate
        return { waiting, reads, projected }
      })
      await expect.poll(state, { timeout: 20000 }).toEqual({ waiting: true, reads: 1, projected: false })
      const status = page.locator('.document-refresh')
      await expect(status).toContainText('Updating the editor')
      await expect(editor).toHaveAttribute('contenteditable', 'false')
      await page.keyboard.type('blocked')
      await page.mouse.wheel(0, 700)
      await page.locator('.large-file-scrollbar').first().evaluate(el => { el.scrollTop = el.scrollHeight })
      await expect(heading).toHaveText('# Start!')
      expect((await state()).reads).toBe(1)
      if (mode === 'switch') {
        await tabs.filter({ hasText: 'other.md' }).click()
        await expect(heading).toContainText('Other')
        await expect(editor).toHaveAttribute('contenteditable', 'true')
        await releaseRefresh(app)
        await tab.click()
      } else if (mode === 'retry') {
        await releaseRefresh(app, true)
        await expect(status).toContainText('Editing is paused')
        await expect(editor).toHaveAttribute('contenteditable', 'false')
        await status.getByRole('button', { name: 'Retry' }).click()
      } else await releaseRefresh(app)
      await expect(status).toHaveCount(0)
      await expect(editor).toHaveAttribute('contenteditable', 'true')
      const scrollbar = page.locator('.large-file-scrollbar').first()
      await expect.poll(() => scrollbar.evaluate(el => el.scrollTop / (el.scrollHeight - el.clientHeight))).toBeLessThan(0.01)
      await expect(heading).toHaveText('# Start!')
      if (mode === 'switch' || mode === 'retry') {
        await heading.click()
        await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowRight' : 'End')
      }
      if (mode === 'rich') await insertComposition(page)
      else await page.keyboard.type('Z')
      await expect(heading).toHaveText(savedHeading.slice(0, -1))
      await expect(tab).toHaveClass(/unsaved/)
      if (mode === 'rich') await page.keyboard.type('Z')
      else await insertComposition(page)
      await expect(heading).toHaveText(savedHeading)
      await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
      await expect(tab).not.toHaveClass(/unsaved/, { timeout: 20000 })
      await expect(status).toHaveCount(0)
      expect((await readFile(path)).equals(Buffer.from('\uFEFF' + savedHeading + body, 'utf16le'))).toBe(true)
      if (mode !== 'retry') await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }

    const reopened = await launchElectron([path], { preferences: { language: 'en', autoSave: false } })
    try {
      await expect(reopened.page.locator('.editor-component h1').first()).toHaveText(savedHeading)
    } finally {
      await reopened.app.close()
    }
  })
}
