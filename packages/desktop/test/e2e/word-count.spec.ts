import { expect, test } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

test('counts and edits a paged document beyond the visible window', async() => {
  const line = 'alpha '.repeat(80) + '中文\n\n'
  const { app, page } = await launchWithMarkdown(line.repeat(800), {
    preferences: { language: 'en', autoSave: false }
  })
  try {
    const count = page.locator('.document-status .word-count')
    await expect(count).toHaveText('Words 65,600', { timeout: 15_000 })
    await page.locator('.mu-paragraph-content').first().click()
    await page.keyboard.press('Home')
    await page.keyboard.type('extra ')
    await expect(count).toHaveText('Words 65,601', { timeout: 10_000 })
  } finally {
    await app.close()
  }
})

test('the editor survives a counting process exit and can retry', async() => {
  const { app, page, filePath } = await launchWithMarkdown('hello world\n', {
    preferences: { language: 'en', autoSave: false }
  })
  try {
    const count = page.locator('.document-status .word-count')
    await expect(count).toHaveText('Words 2')
    await app.evaluate(({ utilityProcess }) => {
      const fork = utilityProcess.fork
      utilityProcess.fork = (entry, args, options) => {
        const child = fork.call(utilityProcess, entry, args, options)
        if (options?.serviceName === 'AutumnMark Word Count') {
          utilityProcess.fork = fork
          child.once('spawn', () => { child.kill() })
        }
        return child
      }
    })
    const path = filePath + '-retry.md'
    await writeFile(path, ('alpha '.repeat(100) + '\n\n').repeat(600))
    await page.evaluate(file => window.electron.ipcRenderer.send('mt::open-file', file, { preview: false }), path)
    await expect(count).toHaveText('Full document statistics unavailable', { timeout: 10_000 })
    await count.click()
    await page.locator('.document-statistics-popover').getByRole('button', { name: 'Retry', exact: true }).click()
    await expect(count).toHaveText('Words 60,000', { timeout: 10_000 })
  } finally {
    await app.close()
  }
})

test('counts a large unsaved draft in the renderer worker and discards it on tab switch', async() => {
  const { app, page } = await launchWithMarkdown('small file\n', { preferences: { language: 'en' } })
  try {
    const count = page.locator('.document-status .word-count')
    await expect(count).toHaveText('Words 2')
    const draft = ('alpha '.repeat(100) + '中国\n\n').repeat(800)
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, draft)
    await expect(count).toHaveText('Words 81,600', { timeout: 10_000 })
    await sendIpcToRenderer(app, 'mt::switch-tab-by-index', 0)
    await expect(count).toHaveText('Words 2')
  } finally {
    await app.close()
  }
})
