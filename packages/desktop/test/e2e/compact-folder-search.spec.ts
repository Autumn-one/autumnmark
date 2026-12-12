import { expect, test } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { diskImageThreshold } from '../../src/shared/diskImage'
import { encodeCompactImage } from '../../src/main/filesystem/compactImage/codec'
import { enterSourceMode, expectNoRendererErrors, launchElectron, sendIpcToRenderer, waitForEditor } from './helpers'

for (const storage of ['inline', 'cached']) {
  test(`folder results select text after ${storage} images before and after conversion to Base64`, async() => {
    test.setTimeout(90_000)
    const dir = test.info().outputPath('folder')
    await mkdir(dir)
    const file = join(dir, '示例.md')
    const logo = await readFile(resolve('static/logo-96px.png'))
    const cached = storage === 'cached'
    const original = cached ? Buffer.concat([logo, Buffer.alloc(diskImageThreshold)]) : logo
    const image = encodeCompactImage(original, 'image/png')
    const preface = cached ? ('Ordinary text '.repeat(65) + '\r\n\r\n').repeat(300) : ''
    const content = '# Hello\r\n\r\n' + preface + '![cover](' + image + ') 🍂 EnglishTarget and 中文目标 end\r\n'
    await writeFile(file, '\ufeff' + content, 'utf16le')
    const { app, page } = await launchElectron([dir], {
      windowLayout: { showSideBar: true, showTabBar: true },
      preferences: { language: 'en', autoSave: false },
      suppressErrorDialog: true
    })
    try {
      await waitForEditor(page)
      await sendIpcToRenderer(app, 'mt::set-view-layout', { sideBarWidth: 220 })
      await sendIpcToRenderer(app, 'mt::editor-edit-action', 'findInFolder')
      const input = page.locator('.side-bar-search .search-input')
      const results = page.locator('.search-result-item .matches li')
      const search = async(text: string) => {
        await input.fill(text)
        await expect(results.locator('.highlight')).toHaveText(text)
        await expect(results.locator('.highlight')).toBeInViewport({ ratio: 0.95 })
        await expect(results).not.toContainText('am3:')
        await expect(results).not.toContainText('data:image/')
        await expect(results).not.toContainText('~ami-')
        await results.click()
        await expect(page.locator('.tabs-container > li.active')).toContainText('示例.md')
        await expect.poll(() => page.evaluate(() => {
          const selection = document.getSelection()
          if (!selection?.rangeCount) return ''
          const rect = selection.getRangeAt(0).getBoundingClientRect()
          return rect.top >= 0 && rect.bottom <= innerHeight ? selection.toString() : ''
        })).toBe(text)
      }
      await search('EnglishTarget')
      const preview = page.locator('.mu-editor .mu-embedded-image img')
      await expect(preview).toHaveAttribute('src', cached ? /image-attachments/ : /^data:image\/png;base64,/)
      await search('中文目标')
      const converted = await page.evaluate(async file => {
        const ipc = window.electron.ipcRenderer
        const { hash } = await ipc.invoke('mt::media::inspect-images', file)
        return ipc.invoke('mt::media::convert-images', file, 'base64', hash)
      }, file)
      expect(converted).toBe('saved')
      const serialized = await readFile(file, 'utf8')
      expect(serialized.includes('data:image/png;base64,' + original.toString('base64'))).toBe(true)
      await search('EnglishTarget')
      await enterSourceMode(page, app)
      await search('中文目标')
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })
}
