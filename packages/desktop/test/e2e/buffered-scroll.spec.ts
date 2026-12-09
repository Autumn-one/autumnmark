import { expect, test } from '@playwright/test'
import type { Locator } from 'playwright'
import { launchWithMarkdown } from './helpers'

const preferences = { language: 'en', editorLayout: 'wysiwyg', autoSave: false, autoGuessEncoding: false }

async function monitorScroll(editor: Locator, selector: string) {
  return editor.evaluateHandle((element, selector) => {
    const source = selector === '.cm-line'
    const root = element.querySelector(source ? '.cm-content' : '.mu-container')
    const first = root?.querySelector(selector)
    const second = source ? first?.nextElementSibling?.nextElementSibling : first?.nextElementSibling
    if (!root || !first || !second) throw new Error('Expected consecutive numbered rows')
    const origin = first.getBoundingClientRect().top
    const pitch = second.getBoundingClientRect().top - origin
    const view = element.getBoundingClientRect()
    const intervals: number[] = []
    let wheelPixels = 0
    let distance = 0
    let blankFrames = 0
    let previous = performance.now()
    let frame = 0
    const wheel = (event: Event) => {
      if (event instanceof WheelEvent) wheelPixels += event.deltaY
    }
    element.addEventListener('wheel', wheel, { passive: true })
    const sample = () => {
      const now = performance.now()
      intervals.push(now - previous)
      previous = now
      const row = source ? Array.from(root.querySelectorAll(selector)).find(line => {
        const rect = line.getBoundingClientRect()
        return rect.top < view.bottom && rect.bottom > view.top && line.textContent?.includes('Row ')
      }) : root.querySelector(selector)
      const match = /Row (\d+)/.exec(row?.textContent ?? '')
      const last = root.lastElementChild
      if (!row || !match || !last || row.getBoundingClientRect().top > view.top + view.height / 3 ||
          !source && last.getBoundingClientRect().bottom < view.bottom - view.height / 3) {
        blankFrames++
      } else {
        // scrollTop is local to each slice. The numbered rows recover the displacement across swaps.
        distance = Number(match[1]) * pitch + origin - row.getBoundingClientRect().top
      }
      frame = requestAnimationFrame(sample)
    }
    sample()
    return () => {
      cancelAnimationFrame(frame)
      element.removeEventListener('wheel', wheel)
      intervals.sort((a, b) => a - b)
      return {
        wheelPixels, distance, blankFrames, frames: intervals.length,
        p95: Math.round(intervals[Math.floor(intervals.length * 0.95)]), longest: Math.round(intervals.at(-1) ?? 0)
      }
    }
  }, selector)
}

for (const pane of ['source', 'preview']) {
  test(`the split ${pane} keeps visible text and tracks fast wheel input during document swaps`, async() => {
    const markdown = Array.from({ length: 5400 }, (_, i) => 'Row ' + i + ' simple text.\n\n').join('')
    const { app, page } = await launchWithMarkdown(markdown, { preferences: { ...preferences, editorLayout: 'split' } })
    try {
      const source = page.locator('.source-code .cm-scroller')
      const preview = page.locator('.split-preview')
      await expect(preview.locator('p').first()).toContainText('Row 0 ')
      await expect(source.locator('.cm-line').first()).toContainText('Row 0 ')
      const editor = pane === 'source' ? source : preview
      await editor.hover()
      const step = await editor.evaluate(el => Math.round(el.clientHeight * 0.8))
      const sourceMonitor = await monitorScroll(source, '.cm-line')
      const previewMonitor = await monitorScroll(preview, 'p')
      for (let i = 0; i < 48; i++) await page.mouse.wheel(0, step)
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
      const sourceStats = await sourceMonitor.evaluate(stop => stop())
      const previewStats = await previewMonitor.evaluate(stop => stop())
      const leader = pane === 'source' ? sourceStats : previewStats
      console.info(pane, { sourceStats, previewStats })
      expect(sourceStats.blankFrames).toBe(0)
      expect(previewStats.blankFrames).toBe(0)
      expect(leader.longest).toBeLessThan(500)
      expect(leader.wheelPixels).toBeGreaterThan(45 * step)
      expect(Math.abs(leader.distance - leader.wheelPixels)).toBeLessThan(step)
    } finally {
      await app.close()
    }
  })
}

test('the split preview retains shared paragraphs when the disk window advances', async() => {
  // Exactly 512 numbered paragraphs per 64 KiB page.
  const markdown = Array.from({ length: 2048 }, (_, i) => ('Row ' + i + ' ').padEnd(126, 'x') + '\n\n').join('')
  const { app, page } = await launchWithMarkdown(markdown, { preferences: { ...preferences, editorLayout: 'split' } })
  try {
    const preview = page.locator('.split-preview')
    const source = page.locator('.source-code .cm-scroller')
    await expect(preview.locator('p').first()).toContainText('Row 0 ')
    await page.locator('.large-file-scrollbar').evaluate(bar => { bar.scrollTop = 0.245 * (bar.scrollHeight - bar.clientHeight) })
    await expect(preview.locator('p').first()).toContainText(/Row 4\d\d /)
    await source.hover()
    const sample = await preview.evaluateHandle(element => {
      const root = document.querySelector('#app') as HTMLElement & {
        __vue_app__: { config: { globalProperties: { $pinia: { _s: Map<string, { currentFile: { largeFilePage: number } }> } } } }
      }
      const store = root.__vue_app__.config.globalProperties.$pinia._s.get('editor')
      if (!store) throw new Error('Expected the active editor')
      let previous = Array.from(element.querySelectorAll('p'))
      return async() => {
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
        const current = Array.from(element.querySelectorAll('p'))
        const retained = previous.filter(node => element.contains(node)).length
        previous = current
        return { center: store.currentFile.largeFilePage, retained }
      }
    })
    expect((await sample.evaluate(read => read())).center).toBe(0)
    for (let i = 0; i < 24; i++) {
      await page.mouse.wheel(0, 420)
      const { center, retained } = await sample.evaluate(read => read())
      if (center === 1) {
        expect(retained).toBeGreaterThan(0)
        return
      }
    }
    throw new Error('The source did not cross into the adjacent disk window')
  } finally {
    await app.close()
  }
})

for (const kind of ['paragraph', 'list', 'table'] as const) {
  test(`fast wheel bursts and reversals preserve distance across buffered ${kind} slices`, async() => {
    const rows = Array.from({ length: 4800 }, (_, i) => {
      const label = 'Row ' + i + ' 这是一段用于跨页滚动测试的文字'
      if (kind === 'table') return '| ' + label + ' | value |\n'
      if (kind === 'list') return '- ' + label + '\n'
      return label + '\n\n'
    })
    const markdown = (kind === 'table' ? '| Name | Data |\n| --- | --- |\n' : '') + rows.join('')
    const { app, page } = await launchWithMarkdown(markdown, { preferences })
    try {
      const editor = page.locator('.editor-component[data-virtual-document]')
      const selector = kind === 'table' ? 'table tr:nth-child(2)' : kind === 'list' ? 'li' : 'p'
      await expect(editor.locator(selector).first()).toContainText('Row 0 ')
      await editor.hover()
      const step = await editor.evaluate(el => Math.round(el.clientHeight * 1.08))
      const monitor = await monitorScroll(editor, selector)
      for (const count of [72, -16, 12]) {
        for (let i = 0; i < Math.abs(count); i++) await page.mouse.wheel(0, Math.sign(count) * step)
      }
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
      const stats = await monitor.evaluate(stop => stop())
      console.info(kind, stats)
      expect(stats.blankFrames).toBe(0)
      expect(stats.longest).toBeLessThan(500)
      expect(stats.wheelPixels).toBeGreaterThan(60 * step)
      expect(Math.abs(stats.wheelPixels - stats.distance)).toBeLessThan(step * 0.45)
    } finally {
      await app.close()
    }
  })
}

test('a slow adjacent page read stays in flight while local slices keep moving', async() => {
  const markdown = Array.from({ length: 7200 }, (_, i) => 'Row ' + i + ' with a short paragraph of text.\n\n').join('')
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    await expect(editor.locator('p').first()).toContainText('Row 0 ')
    await app.evaluate(({ ipcMain }) => {
      const handlers = Reflect.get(ipcMain, '_invokeHandlers') as Map<string, (...args: unknown[]) => Promise<unknown>>
      const channel = 'mt::large-file::window'
      const read = handlers.get(channel)
      if (!read) throw new Error('Missing disk window reader')
      const gate = new Promise<void>(resolve => Reflect.set(globalThis, 'resumeRead', resolve))
      Reflect.set(globalThis, 'adjacentReads', 0)
      handlers.set(channel, async(...args) => {
        if (args[2] === 1) {
          Reflect.set(globalThis, 'adjacentReads', Reflect.get(globalThis, 'adjacentReads') + 1)
          await gate
        }
        return read(...args)
      })
    })
    const reads = () => app.evaluate(() => Reflect.get(globalThis, 'adjacentReads'))
    await editor.hover()
    await page.mouse.wheel(0, 180)
    await expect.poll(reads).toBe(1)
    const monitor = await monitorScroll(editor, 'p')
    for (let i = 0; i < 30; i++) await page.mouse.wheel(0, 520)
    await expect.poll(() => editor.locator('p').first().textContent()).toMatch(/Row [1-9]\d{2,} /)
    const stats = await monitor.evaluate(stop => stop())
    expect(stats.blankFrames).toBe(0)
    expect(stats.distance).toBeGreaterThan(14000)
    expect(await reads()).toBe(1)
    await app.evaluate(() => Reflect.get(globalThis, 'resumeRead')())
  } finally {
    await app.close()
  }
})

test('hidden destinations cannot strand the wheel in a short rendered fragment of a long paragraph', async() => {
  const markdown = Array.from({ length: 4800 }, (_, i) =>
    '**tag' + i + '** [ref' + i + '](https://example.org/guide/chapter/reading/material/section/' + i + ')'
  ).join(' ')
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    const tags = editor.locator('strong')
    await expect(tags.first()).toHaveText('tag0')
    const index = () => tags.first().evaluate(el => Number(el.textContent?.match(/\d+/)?.[0]))
    await editor.hover()
    for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 480)
    await expect.poll(index).toBeGreaterThan(100)
    const after = await index()
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -480)
    await expect.poll(index).toBeLessThan(after)
    const link = editor.locator('.mu-link').first()
    await expect(link).toHaveText(/ref\d+/)
    await expect(link).toHaveAttribute('data-raw', /^\[ref(\d+)\]\(https:\/\/example\.org\/guide\/chapter\/reading\/material\/section\/\1\)$/)
  } finally {
    await app.close()
  }
})

test('a single native scroll to zero loads preceding text without a second wheel event', async() => {
  const markdown = Array.from({ length: 2400 }, (_, i) => 'Row ' + i + ' with visible text.\n\n').join('')
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    const first = editor.locator('p').first()
    await expect(first).toContainText('Row 0 ')
    const index = () => first.evaluate(el => Number(/Row (\d+)/.exec(el.textContent ?? '')?.[1]))
    await editor.hover()
    for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 510)
    await expect.poll(index).toBeGreaterThan(20)
    await editor.evaluate(async el => {
      el.scrollTop = el.clientHeight * 1.25
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    })
    const before = await index()
    await editor.evaluate(el => { el.scrollTop = 0 })
    await expect.poll(index).toBeLessThan(before)
    expect(await editor.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
  } finally {
    await app.close()
  }
})

test('an isolated height-limited fence lets the outer wheel reach both neighboring headings', async() => {
  const code = Array.from({ length: 300 }, (_, i) => 'line ' + i).join('\n')
  const markdown = '# Before\n\n~~~text max-lines=4\n' + code + '\n~~~\n\n# After\n'
  const { app, page } = await launchWithMarkdown(markdown, { preferences: { ...preferences, compactMode: false } })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    const inner = editor.locator('.mu-code.mu-compact-limited')
    const before = editor.getByRole('heading', { name: 'Before' })
    const after = editor.getByRole('heading', { name: 'After' })
    await expect(before).toBeInViewport()
    await expect(inner).toBeVisible()
    expect(await editor.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
    await inner.hover()
    await page.mouse.wheel(0, 90)
    await expect.poll(() => inner.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
    await expect(before).toBeInViewport()
    await editor.hover({ position: { x: 24, y: await editor.evaluate(el => el.clientHeight - 32) } })
    for (const [direction, heading] of [[1, after], [-1, before]] as const) {
      await expect.poll(async() => {
        if (await heading.isVisible()) return true
        await page.mouse.wheel(0, direction * 360)
        return false
      }, { intervals: [80], timeout: 6000 }).toBe(true)
      await expect(heading).toBeInViewport()
    }
  } finally {
    await app.close()
  }
})

test('overscrolling the last buffered slice keeps its final line visible', async() => {
  const markdown = 'An ordinary paragraph with several words.\n\n'.repeat(1150) + '# Final line\n'
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    await page.locator('.large-file-scrollbar').evaluate(bar => { bar.scrollTop = bar.scrollHeight })
    const last = editor.getByRole('heading', { name: 'Final line' })
    await expect(last).toBeInViewport()
    await editor.hover()
    await page.mouse.wheel(0, 2400)
    await editor.evaluate(el => { el.scrollTop = el.scrollHeight })
    await expect(last).toBeInViewport()
  } finally {
    await app.close()
  }
})
