import { expect, test } from '@playwright/test'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { open, readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { encodeCompactImage } from '../../src/main/filesystem/compactImage/codec'
import { expectNoRendererErrors, launchElectron, sendIpcToRenderer } from './helpers'

test('saves a gigabyte of paged tables with a compact cover', async() => {
  test.skip(!process.env.TEST_GREP?.includes('gigabyte'), 'Run this disk workload explicitly on a hosted runner')
  test.setTimeout(360_000)
  const file = test.info().outputPath('tables.md')
  const image = encodeCompactImage(await readFile(resolve('static/logo-96px.png')), 'image/png')
  let place = 'North'
  const prefix = (title: string) => Buffer.from('\uFEFF# ' + title + '\n\n*Archive*\n\n![Cover](' + image + ')\n\n' +
    '| Place | Link |\n| :--- | ---: |\n| ' + place + ' | [Daily](#daily) |\n\n', 'utf16le')
  const row = '| 01-01 00:00 | 北京 | 12.6 | 85 | 13.7 | 南风 2.5 | ' + '日常记录'.repeat(6) + ' |\n'
  const table = '## Daily\n\n| Date | Place | T | H | P | Wind | Notes |\n| --- | --- | --- | --- | --- | --- | --- |\n' +
    row.repeat(100) + '\n'
  const block = Buffer.from(table.repeat(128), 'utf16le')
  const blocks = Math.ceil(1_220_000_000 / block.length)
  let title = 'Start'
  const handle = await open(file, 'wx')
  try {
    await handle.writeFile(prefix(title))
    for (let i = 0; i < blocks; i++) await handle.writeFile(block)
  } finally {
    await handle.close()
  }
  const { app, page } = await launchElectron([file], {
    preferences: { autoSave: false, language: 'en' }, suppressErrorDialog: true
  })
  try {
    const editor = page.getByRole('textbox', { name: 'Document', exact: true })
    const heading = editor.locator('h1').first()
    await expect(heading).toHaveText('# ' + title, { timeout: 120_000 })
    for (const mode of ['immediate', 'idle', 'typing', 'cell']) {
      const target = mode === 'cell' ? editor.locator('td').filter({ hasText: 'North' }).first() : heading
      await target.click()
      await page.keyboard.press('End')
      await page.keyboard.insertText('文')
      if (mode === 'cell') place += '文'
      else title += '文'
      await expect(target).toHaveText(mode === 'cell' ? place : '# ' + title)
      if (mode === 'idle') await page.waitForTimeout(15000)
      const before = await stat(file)
      expect(before.size).toBe(prefix(title).length + blocks * block.length - 2)
      await editor.evaluate(element => {
        const observer = new MutationObserver(() => {
          if (element.getAttribute('contenteditable') !== 'false') return
          element.setAttribute('data-test-lock-time', String(performance.now()))
          observer.disconnect()
        })
        element.removeAttribute('data-test-lock-time')
        observer.observe(element, { attributes: true, attributeFilter: ['contenteditable'] })
      })
      const start = performance.now()
      await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
      if (mode === 'typing') {
        await expect(page.locator('.document-preparing')).toBeVisible()
        await expect(editor).toHaveAttribute('contenteditable', 'true')
        await page.keyboard.insertText('继续')
        title += '继续'
        await expect(heading).toHaveText('# ' + title)
      }
      const size = prefix(title).length + blocks * block.length
      await expect.poll(async() => (await stat(file)).size, { timeout: 90_000, intervals: [25] }).toBe(size)
      const disk = Math.round(performance.now() - start)
      await expect(editor).toHaveAttribute('contenteditable', 'true', { timeout: 20_000 })
      const lock = await editor.evaluate(element => {
        const at = element.getAttribute('data-test-lock-time')
        return at ? Math.round(performance.now() - Number(at)) : 0
      })
      console.log(JSON.stringify({ size, mode, diskMs: disk, editableMs: Math.round(performance.now() - start), lockMs: lock }))
      expect(lock).toBeLessThan(2500)
      if (mode === 'idle') expect(disk).toBeLessThan(2500)
      await expect(target).toHaveText(mode === 'cell' ? place : '# ' + title)
    }
    const expected = createHash('sha256').update(prefix(title))
    for (let i = 0; i < blocks; i++) expected.update(block)
    const actual = createHash('sha256')
    for await (const bytes of createReadStream(file)) actual.update(bytes)
    expect(actual.digest('hex')).toBe(expected.digest('hex'))
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
