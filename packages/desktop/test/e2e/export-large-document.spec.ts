import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { expectNoRendererErrors, launchWithMarkdown, sendIpcToRenderer } from './helpers'

// The Base64 line is over 10 MB, but the decoded picture fits below the 8 MiB staging threshold.
function inlineBitmap() {
  const bytes = Buffer.alloc(54 + 1600 * 1600 * 3)
  bytes.write('BM')
  bytes.writeUInt32LE(bytes.length, 2)
  bytes.writeUInt32LE(54, 10)
  bytes.writeUInt32LE(40, 14)
  bytes.writeUInt32LE(1600, 18)
  bytes.writeUInt32LE(1600, 22)
  bytes.writeUInt16LE(1, 26)
  bytes.writeUInt16LE(24, 28)
  bytes.fill(0x83, 54)
  return 'data:image/bmp;base64,' + bytes.toString('base64')
}

test('HTML and streamed PDF preserve large images, TOC markers and code highlighting', async() => {
  test.setTimeout(90000)
  const image = inlineBitmap()
  const markdown = [
    '# Start', '`[TOC]`', '**[TOC]**', '[toc]', '## Section', '![picture](' + image + ')', '## Section',
    '~~~python\ndef answer():\n    return 42\n~~~', 'Tail'
  ].join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'en', autoSave: false }, suppressErrorDialog: true
  })
  try {
    await expect(page.locator('.editor-component h1')).toContainText('Start')
    await page.evaluate(() => {
      window.electron.ipcRenderer.on('mt::export-success', (_event, result) => {
        Reflect.set(window, 'lastExport', result.filePath)
      })
    })
    await app.evaluate(({ app }) => {
      app.on('browser-window-created', (_event, win) => {
        const contents = win.webContents
        const print = contents.printToPDF.bind(contents)
        contents.printToPDF = async options => {
          const result = await contents.executeJavaScript(`({
            width: document.querySelector('article img')?.naturalWidth,
            anchor: document.querySelector('.toc-container li:last-child a[href="#section-1"]')?.textContent,
            literal: document.querySelector('article code')?.textContent,
            keyword: document.querySelector('code.language-python .token.keyword')?.textContent,
            tail: document.querySelector('article p:last-child')?.textContent
          })`)
          Reflect.set(globalThis, 'printedArticle', result)
          return print(options)
        }
      })
    })
    for (const type of ['styledHtml', 'pdf'] as const) {
      const file = test.info().outputPath(type === 'pdf' ? 'large.pdf' : 'large.html')
      await app.evaluate(({ dialog }, filePath) => {
        dialog.showSaveDialog = async() => ({ canceled: false, filePath })
      }, file)
      await sendIpcToRenderer(app, 'mt::show-export-dialog', type)
      await page.locator('.print-settings-dialog .button-primary').click()
      await expect.poll(() => page.evaluate(() => Reflect.get(window, 'lastExport')), { timeout: 30000 }).toBe(file)
      if (type === 'styledHtml') {
        const html = await readFile(file, 'utf8')
        expect(html.includes(image)).toBe(true)
        expect(html).toContain('href="#section-1"')
        expect(html).toMatch(/<code\b[^>]*>\[TOC\]<\/code>/)
        expect(html).toMatch(/<strong\b[^>]*>\[TOC\]<\/strong>/)
        expect(html).toContain('<span class="token keyword">def</span>')
        expect(html).toMatch(/<p\b[^>]*>Tail<\/p>/)
      } else {
        expect((await readFile(file)).subarray(0, 5).toString()).toBe('%PDF-')
        expect(await app.evaluate(() => Reflect.get(globalThis, 'printedArticle'))).toEqual({
          width: 1600, anchor: 'Section', literal: '[TOC]', keyword: 'def', tail: 'Tail'
        })
      }
    }
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
