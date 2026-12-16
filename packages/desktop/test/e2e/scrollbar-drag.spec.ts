import { expect, test } from '@playwright/test'
import type { Page } from 'playwright'
import { readFile } from 'node:fs/promises'
import { enterSourceMode, launchWithMarkdown, sendIpcToRenderer } from './helpers'

const preferences = { language: 'en', editorLayout: 'wysiwyg', autoSave: false, autoGuessEncoding: false }

async function grabThumb(page: Page) {
  const control = page.locator('.large-file-scroll-control')
  const track = await control.boundingBox()
  const thumb = await control.locator('.large-file-scroll-thumb').boundingBox()
  if (!track || !thumb) throw new Error('Missing document scrollbar')
  const x = track.x + track.width / 2
  const grip = thumb.height / 2
  await page.mouse.move(x, thumb.y + grip)
  await page.mouse.down()
  return (progress: number, steps = 1) => page.mouse.move(x, track.y + grip + progress * (track.height - thumb.height), { steps })
}

test('a continuous cross-page drag paints intermediate text and edits the final target after a reversal', async() => {
  const count = 120000
  const markdown = Array.from({ length: count }, (_, i) =>
    'Row ' + String(i).padStart(6, '0') + ' **example** long paragraph text.\n\n').join('')
  const { app, page, filePath } = await launchWithMarkdown(markdown, { preferences })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    const first = editor.locator('p').first()
    await expect(first).toContainText('Row 000000')
    const drag = await grabThumb(page)
    const monitor = await editor.evaluateHandle(element => {
      const rows: number[] = []
      let blank = 0
      let frame = 0
      const sample = () => {
        const root = element.querySelector('.mu-container')
        const row = root?.firstElementChild
        const value = /Row (\d+)/.exec(row?.textContent ?? '')
        const view = element.getBoundingClientRect()
        const bottom = root?.lastElementChild?.getBoundingClientRect().bottom
        if (!row || !value || bottom === undefined || bottom <= view.top || row.getBoundingClientRect().top >= view.bottom) blank++
        else if (rows.at(-1) !== Number(value[1])) rows.push(Number(value[1]))
        frame = requestAnimationFrame(sample)
      }
      sample()
      return () => {
        cancelAnimationFrame(frame)
        return { rows, blank }
      }
    })
    await drag(0.9, 90)
    const { rows, blank } = await monitor.evaluate(stop => stop())
    expect(blank).toBe(0)
    expect(rows.filter(row => row > count * 0.1 && row < count * 0.85).length).toBeGreaterThan(2)
    expect(rows).toEqual([...rows].sort((a, b) => a - b))

    const progress = () => first.evaluate((node, total) => Number(node.textContent?.slice(4, 10)) / total, count)
    await expect.poll(progress).toBeCloseTo(0.9, 1)
    await drag(0.25, 20)
    await drag(0.75, 4)
    await drag(0.18, 3)
    await page.mouse.up()
    await expect.poll(progress).toBeCloseTo(0.18, 1)
    await expect(page.locator('.document-seeking')).toBeHidden()
    await expect(page.locator('.large-file-scroll-control')).toHaveAttribute('aria-valuenow', '18')
    const rail = page.locator('.large-file-scrollbar')
    expect(await rail.evaluate(el => el.scrollTop / (el.scrollHeight - el.clientHeight))).toBeCloseTo(0.18, 2)

    const row = editor.locator('p').nth(10)
    const label = (await row.textContent())?.slice(0, 10)
    if (!label) throw new Error('Missing destination row')
    await row.click()
    await page.keyboard.press('Home')
    await page.keyboard.insertText('Edited ')
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    const expected = markdown.replace(label, 'Edited ' + label)
    await expect.poll(async() => (await readFile(filePath, 'utf8')) === expected).toBe(true)
  } finally {
    await app.close()
  }
})

test('a slow refill below a mounted scrollbar target can still be canceled', async() => {
  // Each physical page holds 1024 complete rows, with the first viewport spanning pages 0 and 1.
  const count = 6 * 1024
  const markdown = Array.from({ length: count }, (_, i) =>
    'Row ' + String(i).padStart(6, '0') + ' ' + 'x'.repeat(51) + '\n\n').join('')
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    const rows = page.locator('.editor-component[data-virtual-document] p')
    const rail = page.locator('.large-file-scrollbar')
    const seek = (row: number) => rail.evaluate((bar, ratio) => {
      bar.scrollTop = ratio * (bar.scrollHeight - bar.clientHeight)
    }, row / count)
    await expect(rows.first()).toContainText('Row 000000')
    await seek(1020)
    await expect(rows.filter({ hasText: 'Row 001024' })).toBeAttached()
    const last = await rows.last().evaluate(node => Number(node.textContent?.slice(4, 10)))
    const before = await rows.first().textContent()
    await app.evaluate(({ ipcMain }) => {
      const handlers = Reflect.get(ipcMain, '_invokeHandlers') as Map<string, (...args: unknown[]) => Promise<unknown>>
      const channel = 'mt::large-file::window'
      const read = handlers.get(channel)
      if (!read) throw new Error('Missing viewport reader')
      const gate = new Promise<void>(resolve => Reflect.set(globalThis, 'resumeRefill', resolve))
      handlers.set(channel, async(...args) => {
        if (args[2] === 1) await gate
        return read(...args)
      })
    })
    await seek(last + 0.25)
    const indicator = page.locator('.document-seeking')
    await expect(indicator).toBeVisible()
    await indicator.getByRole('button', { name: 'Cancel' }).click()
    await expect(indicator).toBeHidden()
    await app.evaluate(() => Reflect.get(globalThis, 'resumeRefill')())
    await expect(rows.first()).toHaveText(before ?? '')
  } finally {
    await app.close()
  }
})

test('source dragging positions an existing window and then a distant one', async() => {
  const markdown = Array.from({ length: 16000 }, (_, i) =>
    'Row ' + String(i).padStart(6, '0') + ' plain source paragraph.\n\n').join('')
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    await enterSourceMode(page, app)
    const scroller = page.locator('.source-code .cm-scroller')
    await expect(scroller.locator('.cm-line').first()).toContainText('Row 000000')
    const drag = await grabThumb(page)
    const reading = () => scroller.evaluate(element => {
      const top = element.getBoundingClientRect().top
      const row = Array.from(element.querySelectorAll('.cm-line')).find(line =>
        line.getBoundingClientRect().bottom > top && line.textContent?.startsWith('Row '))
      return Number(row?.textContent?.slice(4, 10))
    })
    await drag(0.035, 10)
    await expect.poll(reading).toBeGreaterThan(400)
    await drag(0.08, 12)
    await expect.poll(reading).toBeGreaterThan(1100)
    await drag(0.82, 24)
    await page.mouse.up()
    await expect.poll(reading).toBeGreaterThan(12500)
    await expect.poll(reading).toBeLessThan(14500)
  } finally {
    await app.close()
  }
})

test('slow dragging moves within tall paragraphs and all the way through the final screen', async() => {
  const markdown = Array.from({ length: 18 }, (_, i) =>
    'Row ' + String(i).padStart(6, '0') + ' ' + 'ordinary words '.repeat(180) + '\n\n').join('')
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    await expect(editor.locator('p').first()).toContainText('Row 000000')
    const drag = await grabThumb(page)
    const position = () => editor.evaluate(element => {
      const first = element.querySelector('p')
      const next = first?.nextElementSibling
      if (!first || !next) throw new Error('Missing paragraph positions')
      const top = first.getBoundingClientRect().top
      const pitch = next.getBoundingClientRect().top - top
      return Number(first.textContent?.slice(4, 10)) + (element.getBoundingClientRect().top - top) / pitch
    })
    let previous = 0
    for (const fraction of [0.21, 0.215, 0.23, 0.24, 0.25, 0.95, 0.97, 0.99, 1]) {
      await drag(fraction)
      await expect.poll(position).toBeGreaterThan(previous + 0.01)
      previous = await position()
    }
    await page.mouse.up()
    await expect(editor.locator('p').last()).toBeInViewport()
  } finally {
    await app.close()
  }
})

for (const copies of [1, 6]) {
  test(`pasted paragraphs at the end stay reachable by wheel and drag (${copies * 5} paragraphs)`, async() => {
    const paragraphs = Array.from({ length: 100 }, (_, i) =>
      '段落' + String(i).padStart(3, '0') + '。' + '这是一段用来测试滚动的中文内容。'.repeat(5).slice(0, 74))
    const markdown = paragraphs.join('\n\n') + '\n'
    const { app, page, filePath } = await launchWithMarkdown(markdown, { preferences })
    try {
      const editor = page.locator('.editor-component[data-virtual-document]')
      const blocks = editor.locator('p.mu-paragraph')
      const control = page.getByRole('scrollbar')
      await expect(blocks.first()).toHaveText(paragraphs[0])
      await blocks.first().click()
      await page.keyboard.press('ControlOrMeta+End')
      await expect(blocks.last()).toHaveText(paragraphs[99])
      await blocks.evaluateAll(nodes => {
        const text = (index: number) => {
          const block = nodes[nodes.length + index]
          const node = document.createTreeWalker(block, NodeFilter.SHOW_TEXT).nextNode()
          if (!node) throw new Error('Missing paragraph text')
          return node
        }
        const last = text(-2)
        document.getSelection()?.setBaseAndExtent(text(-6), 0, last, last.textContent?.length ?? 0)
      })
      await page.keyboard.press('ControlOrMeta+c')
      await page.keyboard.press('ControlOrMeta+End')
      for (let i = 0; i < copies; i++) {
        await page.keyboard.press('Enter')
        await page.keyboard.press('ControlOrMeta+v')
      }
      const tail = blocks.last()
      await expect(tail).toHaveText(paragraphs[98])
      await expect(tail).toBeInViewport()

      await editor.hover()
      await page.mouse.wheel(0, -250)
      await expect(tail).not.toBeInViewport()
      await page.mouse.wheel(0, 60)
      await expect(control).toHaveAttribute('aria-valuenow', /^[89]\d$/)

      await control.hover()
      for (let step = 0; step < 12; step++) await page.mouse.wheel(0, 120)
      await expect(control).toHaveAttribute('aria-valuenow', '100')
      await expect(tail).toBeInViewport()

      const drag = await grabThumb(page)
      await drag(0.9, 6)
      await expect(tail).not.toBeInViewport()
      await drag(1, 6)
      await page.mouse.up()
      await expect(tail).toBeInViewport()
      await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
      const pasted = '\n' + paragraphs.slice(-6, -1).join('\n\n') + '\n'
      await expect.poll(() => readFile(filePath, 'utf8')).toBe(markdown + pasted.repeat(copies))
    } finally {
      await app.close()
    }
  })
}
