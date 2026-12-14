import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, test } from '@playwright/test'
import type { Page } from 'playwright'
import { LARGE_FILE_PAGE_BYTES } from '../../src/shared/largeFile'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

const preferences = { language: 'en', editorLayout: 'wysiwyg', autoSave: false, autoGuessEncoding: false, endOfLine: 'lf' }

async function nextPaint(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
}

function centerPage(page: Page) {
  return page.evaluate(() => {
    const root = document.querySelector('#app') as HTMLElement & {
      __vue_app__: { config: { globalProperties: { $pinia: { _s: Map<string, { currentFile: { largeFilePage: number } }> } } } }
    }
    return root.__vue_app__.config.globalProperties.$pinia._s.get('editor')?.currentFile.largeFilePage
  })
}

test('scrolling appends before trimming, keeps shared paragraphs and saves the first subsequent edit', async() => {
  const markdown = Array.from({ length: 8000 }, (_, i) => 'Row ' + i + ' ordinary paragraph text.\n\n').join('')
  const { app, page, filePath } = await launchWithMarkdown(markdown, { preferences })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    const root = editor.locator(':scope > .mu-container')
    await expect(root.locator('p').first()).toContainText('Row 0 ')
    const monitor = await root.evaluateHandle(element => {
      const paragraphs = () => new Map(Array.from(element.querySelectorAll(':scope > p'), p => [p.textContent, p]))
      let previous = paragraphs()
      const stats = { appended: 0, prepended: 0, trimmed: 0, removedFirst: 0, replaced: 0, max: previous.size }
      const observer = new MutationObserver(records => {
        const added = records.some(record => record.addedNodes.length)
        const removed = records.some(record => record.removedNodes.length)
        const current = paragraphs()
        if (added && !removed) {
          const first = element.firstElementChild?.textContent
          if (first && previous.has(first)) stats.appended++
          else stats.prepended++
        }
        if (removed) stats.trimmed++
        if (added && removed && records[0].removedNodes.length) stats.removedFirst++
        for (const [label, node] of current) {
          if (previous.has(label) && previous.get(label) !== node) stats.replaced++
        }
        stats.max = Math.max(stats.max, current.size)
        previous = current
      })
      observer.observe(element, { childList: true })
      return () => {
        observer.disconnect()
        return stats
      }
    })
    await editor.hover()
    for (const direction of [1, -1]) {
      for (let i = 0; i < (direction > 0 ? 60 : 26); i++) await page.mouse.wheel(0, direction * 310)
    }
    await nextPaint(page)
    const stats = await monitor.evaluate(stop => stop())
    expect(stats.appended).toBeGreaterThan(0)
    expect(stats.prepended).toBeGreaterThan(0)
    expect(stats.trimmed).toBeGreaterThan(0)
    expect(stats.removedFirst).toBe(0)
    expect(stats.replaced).toBe(0)
    expect(stats.max).toBeLessThan(160)
    const label = await editor.evaluate(el => {
      const top = el.getBoundingClientRect().top + el.clientHeight / 3
      return Array.from(el.querySelectorAll('p')).find(p => p.getBoundingClientRect().top >= top)?.textContent
    })
    if (!label) throw new Error('Expected a visible paragraph')
    await editor.getByText(label, { exact: true }).click()
    await page.keyboard.press('End')
    await page.keyboard.insertText(' edited')
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect.poll(async() => (await readFile(filePath, 'utf8')) === markdown.replace(label, label + ' edited')).toBe(true)
  } finally {
    await app.close()
  }
})

for (const scenario of ['embedded', 'delayed', 'reversed', 'local'] as const) {
  test(`a 40px wheel step preserves the reading position across a page-spanning picture (${scenario})`, async() => {
    const file = path.join(__dirname, '../../build/linux/img/img2.png')
    const local = scenario === 'local'
    const src = local ? pathToFileURL(file).href : 'data:image/png;base64,' + (await readFile(file)).toString('base64')
    const image = '![Cover](' + src + ')\n\n'
    // Place four numbered paragraphs between the image and the exact end of the disk page.
    const row = (name: string, i: number) => (name + ' ' + String(i).padStart(4, '0') + ' sample text.').padEnd(62, '.') + '\n\n'
    const beforeSize = (local ? 1 : 3) * LARGE_FILE_PAGE_BYTES - Buffer.byteLength(image) - 4 * 64
    const count = Math.floor(beforeSize / 64)
    const before = ' '.repeat(beforeSize % 64) + Array.from({ length: count }, (_, i) => row('Before', count - i)).join('')
    const markdown = before + image + Array.from({ length: 4100 }, (_, i) => row('After', i)).join('')
    const { app, page } = await launchWithMarkdown(markdown, { preferences })
    try {
      const editor = page.locator('.editor-component[data-virtual-document]')
      const picture = editor.locator('img[alt="Cover"]')
      const after = editor.locator('p').filter({ hasText: /^After 0000 / })
      const delayed = scenario === 'delayed' || scenario === 'reversed'
      if (delayed) {
        await app.evaluate(({ ipcMain }) => {
          const handlers = Reflect.get(ipcMain, '_invokeHandlers') as Map<string, (...args: unknown[]) => Promise<unknown>>
          const read = handlers.get('mt::large-file::window')
          if (!read) throw new Error('Missing page reader')
          const gate = new Promise<void>(resolve => Reflect.set(globalThis, 'releaseWindow', resolve))
          handlers.set('mt::large-file::window', async(...args) => {
            if (args[2] === 2) await gate
            return read(...args)
          })
        })
      }
      await page.locator('.large-file-scrollbar').evaluate((bar, fraction) => {
        bar.scrollTop = (bar.scrollHeight - bar.clientHeight) * fraction
      }, (beforeSize - 9 * 64) / Buffer.byteLength(markdown))
      await picture.evaluate(el => (el as HTMLImageElement).decode())
      await expect(after).toBeAttached()
      await editor.hover({ position: { x: 24, y: 300 } })
      await nextPaint(page)
      const original = await picture.elementHandle()
      expect(await centerPage(page)).toBe(0)
      const y = () => after.evaluate(el => el.getBoundingClientRect().top)
      const top = await editor.evaluate(el => el.getBoundingClientRect().top)
      const next = editor.locator('p').filter({ hasText: /^After 0004 / })
      let previous = await y()
      let released = false
      let maxError = 0
      for (let i = 0; i < 60 && previous > top + 60; i++) {
        await page.mouse.wheel(0, 40)
        await nextPaint(page)
        let expected = previous - 40
        const remaining = await editor.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)
        if (delayed && !released && remaining <= 1) {
          if (scenario === 'reversed') {
            await page.mouse.wheel(0, -80)
            await nextPaint(page)
            expected = await y()
          }
          await app.evaluate(() => Reflect.get(globalThis, 'releaseWindow')())
          released = true
          await expect(next).toBeAttached()
          await nextPaint(page)
        }
        previous = await y()
        maxError = Math.max(maxError, Math.abs(previous - expected))
      }
      expect(released).toBe(delayed)
      await expect(next).toBeAttached()
      expect(await centerPage(page)).toBe(local ? 1 : 2)
      expect(previous).toBeLessThanOrEqual(top + 60)
      expect(maxError).toBeLessThan(3)
      expect(await original?.evaluate(el => el.isConnected)).toBe(true)
    } finally {
      await app.close()
    }
  })
}

test('a complete tall table may extend beyond the buffer without being split', async() => {
  const rows = Array.from({ length: 110 }, (_, i) => '| Row ' + i + ' | value |\n').join('')
  const { app, page } = await launchWithMarkdown('# Intro\n\n| Title | Value |\n| --- | --- |\n' + rows +
    '\n# Next\n\n' + 'Text after the table.\n\n'.repeat(2000), { preferences })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    const table = editor.locator('table')
    await expect(table.locator('tr')).toHaveCount(111)
    const initial = await table.elementHandle()
    await editor.hover()
    const edge = await table.evaluate(node => {
      const view = node.closest('.editor-component')?.getBoundingClientRect()
      if (!view) throw new Error('Expected editor bounds')
      return node.getBoundingClientRect().bottom - view.bottom
    })
    await page.mouse.wheel(0, edge - 70)
    await expect(editor.getByRole('heading', { name: 'Next' })).toBeAttached()
    expect(await initial?.evaluate(node => node.isConnected)).toBe(true)
    await expect(table.locator('tr')).toHaveCount(111)
  } finally {
    await app.close()
  }
})

test('a table spanning multiple disk pages reuses its live rows after the source offsets change', async() => {
  const rows = Array.from({ length: 6100 }, (_, i) => ('| Row ' + String(i).padStart(4, '0') + ' | data ').padEnd(62, '.') + '|\n')
  const { app, page } = await launchWithMarkdown('| Label | Info |\n| --- | --- |\n' + rows.join(''), { preferences })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    const table = editor.locator('table')
    await expect(table).toBeVisible()
    await page.locator('.large-file-scrollbar').evaluate(bar => { bar.scrollTop = (bar.scrollHeight - bar.clientHeight) * 1.95 / 6 })
    await expect(table).toContainText('Row 2000')
    await editor.hover()
    expect(await centerPage(page)).toBe(1)
    const header = await table.locator('tr').first().elementHandle()
    for (let step = 0; step < 15; step++) {
      const row = await table.locator('tr').nth(35).elementHandle()
      await page.mouse.wheel(0, 540)
      await nextPaint(page)
      expect(await row?.evaluate(node => node.isConnected)).toBe(true)
      if (await centerPage(page) === 2) break
    }
    expect(await centerPage(page)).toBe(2)
    expect(await header?.evaluate(node => node.isConnected)).toBe(true)
    expect(await table.locator('tr').count()).toBeLessThan(132)
  } finally {
    await app.close()
  }
})

test('a large table retains its header and shared rows when entering and leaving the table', async() => {
  const rows = Array.from({ length: 210 }, (_, i) => '| Row ' + i + ' | value |\n').join('')
  const markdown = '# Before\n\n| Title | Value |\n| --- | --- |\n' + rows + '\n# After\n'
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    const table = editor.locator('table')
    await expect(table).toBeVisible()
    const monitor = await table.evaluateHandle(el => {
      const header = el.querySelector('tr')
      let replaced = 0
      let previous = new Map<string | null, Element>()
      return () => {
        const rows = Array.from(el.querySelectorAll('tr'))
        const current = new Map(rows.map(row => [row.textContent, row]))
        for (const [key, row] of current) {
          if (previous.has(key) && previous.get(key) !== row) replaced++
        }
        previous = current
        return { mounted: el.isConnected && header === rows[0], replaced, count: rows.length }
      }
    })
    await editor.hover()
    for (const [direction, name] of [[1, 'After'], [-1, 'Before']] as const) {
      const heading = editor.getByRole('heading', { name })
      for (let step = 0; step < 36; step++) {
        await page.mouse.wheel(0, direction * 480)
        await nextPaint(page)
        const stats = await monitor.evaluate(read => read())
        expect(stats.mounted).toBe(true)
        expect(stats.replaced).toBe(0)
        expect(stats.count).toBeLessThan(190)
        if (await heading.count()) break
      }
      await expect(heading).toBeAttached()
      await expect(editor.locator('table')).toHaveCount(1)
    }
  } finally {
    await app.close()
  }
})
