import { expect, test } from '@playwright/test'
import type { Locator } from 'playwright'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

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
    let stalledFrames = 0
    let sampledWheel = 0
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
      const previousDistance = distance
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
      if (wheelPixels !== sampledWheel && Math.abs(distance - previousDistance) < 1) stalledFrames++
      sampledWheel = wheelPixels
      frame = requestAnimationFrame(sample)
    }
    sample()
    return (continueSampling = false) => {
      if (!continueSampling) {
        cancelAnimationFrame(frame)
        element.removeEventListener('wheel', wheel)
      }
      intervals.sort((a, b) => a - b)
      return {
        wheelPixels, distance, blankFrames, stalledFrames, frames: intervals.length,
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

for (const kind of ['paragraph', 'list', 'table', 'wide table'] as const) {
  test(`fast wheel bursts and reversals preserve distance across buffered ${kind} slices`, async() => {
    const columns = kind === 'wide table' ? 9 : kind === 'table' ? 2 : 0
    const rows = Array.from({ length: 4800 }, (_, i) => {
      const label = 'Row ' + i + ' 这是一段用于跨页滚动测试的文字'
      if (columns) return '| ' + label + ' |' + ' value |'.repeat(columns - 1) + '\n'
      if (kind === 'list') return '- ' + label + '\n'
      return label + '\n\n'
    })
    const header = columns ? '| Name |' + ' Data |'.repeat(columns - 1) + '\n|' + ' --- |'.repeat(columns) + '\n' : ''
    const markdown = header + rows.join('')
    const { app, page } = await launchWithMarkdown(markdown, { preferences })
    try {
      const editor = page.locator('.editor-component[data-virtual-document]')
      const selector = columns ? 'table tr:nth-child(2)' : kind === 'list' ? 'li' : 'p'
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
      if (kind === 'wide table') {
        const first = editor.locator(selector).first()
        const top = await first.evaluate(row => row.getBoundingClientRect().top)
        await expect(editor).not.toHaveAttribute('data-table-scroll-buffer')
        expect(Math.abs(await first.evaluate(row => row.getBoundingClientRect().top) - top)).toBeLessThan(1)
      }
    } finally {
      await app.close()
    }
  })
}

test('a wheel dispatched before native scrolling hands off only the remainder at either slice edge', async() => {
  const markdown = Array.from({ length: 2600 }, (_, i) => 'Row ' + i + ' with short text.\n\n').join('')
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    await expect(editor.locator('p').first()).toContainText('Row 0 ')
    const result = await editor.evaluate(async el => {
      const frames = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      const first = el.querySelector('p')
      if (!first?.nextElementSibling) throw new Error('Expected consecutive paragraphs')
      const origin = first.getBoundingClientRect().top
      const pitch = first.nextElementSibling.getBoundingClientRect().top - origin
      const distance = () => {
        const row = el.querySelector('p')
        if (!row) throw new Error('No paragraph mounted after handoff')
        const index = Number(row.textContent?.match(/Row (\d+)/)?.[1])
        return index * pitch + origin - row.getBoundingClientRect().top
      }
      const step = async(deltaY: number) => {
        const start = distance()
        // Reproduce compositor delivery after the passive handler, independently of the host's timing.
        el.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY }))
        el.scrollTop += deltaY
        el.dispatchEvent(new Event('scroll'))
        await frames()
        return distance() - start - deltaY
      }
      const down = await step(el.scrollHeight - el.clientHeight + 120)
      for (let i = 0; i < 6; i++) {
        el.scrollTop += el.clientHeight * 0.75
        await frames()
      }
      el.scrollTop = Math.round(el.clientHeight * 0.85)
      await frames()
      const mounted = el.querySelector('p')?.textContent
      const up = await step(-el.scrollTop - 120)
      return { down, up, mounted }
    })
    expect(result.mounted).toMatch(/^Row [1-9]/)
    expect(Math.abs(result.down)).toBeLessThan(2)
    expect(Math.abs(result.up)).toBeLessThan(2)
  } finally {
    await app.close()
  }
})

for (const kind of ['paragraph', 'list', 'table', 'source', 'split source', 'split preview']) {
  test(`multi-screen wheel steps keep the ${kind} reading distance in each direction`, async() => {
    const source = kind.endsWith('source')
    const rows = Array.from({ length: 16000 }, (_, i) => {
      const label = 'Row ' + i + ' test content to verify.'
      if (kind === 'table') return '| ' + label + ' | value |\n'
      return kind === 'list' ? '- ' + label + '\n' : label + '\n\n'
    })
    const markdown = (kind === 'table' ? '| Name | Data |\n| --- | --- |\n' : '') + rows.join('')
    const { app, page } = await launchWithMarkdown(markdown, {
      preferences: { ...preferences, editorLayout: kind.startsWith('split') ? 'split' : 'wysiwyg' }
    })
    try {
      if (kind === 'source') await sendIpcToRenderer(app, 'mt::toggle-view-mode-entry', 'sourceCode')
      const editor = page.locator(source ? '.source-code .cm-scroller' :
        kind === 'split preview' ? '.split-preview' : '.editor-component[data-virtual-document]')
      const selector = source ? '.cm-line' : kind === 'table' ? 'table tr:nth-child(2)' : kind === 'list' ? 'li' : 'p'
      await expect(editor.locator(selector).first()).toContainText('Row 0 ')
      await editor.hover()
      const step = await editor.evaluate(el => Math.max(2000, Math.round(el.clientHeight * 3.2)))
      const monitor = await monitorScroll(editor, selector)
      let input = 0
      let position = 0
      for (const count of [20, -10]) {
        for (let i = 0; i < Math.abs(count); i++) await page.mouse.wheel(0, Math.sign(count) * step)
        await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())))))
        const stats = await monitor.evaluate((read, more) => read(more), count > 0)
        const requested = stats.wheelPixels - input
        const ratio = (stats.distance - position) / requested
        console.info(kind, { requested, ratio, ...stats })
        expect(stats.blankFrames).toBe(0)
        expect(Math.abs(requested)).toBeGreaterThan(step * (Math.abs(count) - 1))
        expect(ratio).toBeGreaterThanOrEqual(0.92)
        expect(ratio).toBeLessThanOrEqual(1.08)
        input = stats.wheelPixels
        position = stats.distance
      }
    } finally {
      await app.close()
    }
  })
}

for (const kind of ['badges', 'compact code', 'closed folds']) {
  test(`a window of ${kind} fills the screen and advances with the outer wheel`, async() => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"><rect width="30" height="20"/></svg>'
    const badge = '![badge](data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') + ')'
    const markdown = Array.from({ length: kind === 'badges' ? 1200 : 200 }, (_, i) => {
      if (kind === 'badges') return 'Row ' + i + ' ' + badge + ' info.\n\n'
      if (kind === 'closed folds') return '<!-- fold -->\n\n**Row ' + i + '**\n\n' +
        'Hidden paragraph.\n\n'.repeat(15) + '<!-- /fold -->\n\n'
      return '# Row ' + i + '\n\n~~~text max-lines=6\n' + 'line of code for scrolling\n'.repeat(150) + '~~~\n\n'
    }).join('')
    const { app, page } = await launchWithMarkdown(markdown, {
      preferences: { ...preferences, compactMode: true, compactCodeMaxLines: 6 }
    })
    try {
      const editor = page.locator('.editor-component[data-virtual-document]')
      await expect(editor.getByText('Row 0', { exact: false }).first()).toBeAttached()
      await app.evaluate(({ ipcMain }) => {
        const handlers = Reflect.get(ipcMain, '_invokeHandlers') as Map<string, (...args: unknown[]) => Promise<unknown>>
        const channel = 'mt::large-file::window'
        const read = handlers.get(channel)
        if (!read) throw new Error('Missing disk reader')
        Reflect.set(globalThis, 'firstAdjacentReads', 0)
        handlers.set(channel, async(...args) => {
          if (args[2] === 1) Reflect.set(globalThis, 'firstAdjacentReads', Reflect.get(globalThis, 'firstAdjacentReads') + 1)
          return read(...args)
        })
      })
      const sample = () => editor.evaluate(el => {
        const view = el.getBoundingClientRect()
        const blocks = Array.from(el.querySelectorAll('.mu-container > *')).filter(node => node.getClientRects().length)
        const visible = blocks.filter(node => {
          const rect = node.getBoundingClientRect()
          return rect.bottom > view.top && rect.top < view.bottom
        })
        return {
          row: Number(/Row (\d+)/.exec(visible.map(node => node.textContent).join(' '))?.[1]),
          gap: view.bottom - (blocks.at(-1)?.getBoundingClientRect().bottom ?? view.top),
          leaked: visible.some(node => node.textContent?.includes('Hidden paragraph.')),
          height: view.height
        }
      })
      await editor.hover({ position: { x: 12, y: 52 } })
      const initial = await sample()
      expect(initial.gap).toBeLessThan(initial.height * 0.15)
      expect(initial.leaked).toBe(false)
      for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 600)
      await expect.poll(async() => (await sample()).row).toBeGreaterThan(2)
      const after = await sample()
      expect(after.gap).toBeLessThan(after.height * 0.15)
      expect(after.leaked).toBe(false)
      expect(await app.evaluate(() => Reflect.get(globalThis, 'firstAdjacentReads'))).toBeLessThanOrEqual(2)
    } finally {
      await app.close()
    }
  })
}

test('foreground context contention backs off adjacent reads and allows a later prewarm', async() => {
  const markdown = Array.from({ length: 14000 }, (_, i) => 'Row ' + i + ' with an [UNDEF] reference.\n\n').join('')
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    await expect(editor.locator('p').first()).toContainText('Row 0 ')
    await app.evaluate(({ ipcMain }) => {
      const handlers = Reflect.get(ipcMain, '_invokeHandlers') as Map<string, (...args: unknown[]) => Promise<unknown>>
      const context = handlers.get('mt::large-file::context')
      const read = handlers.get('mt::large-file::window')
      if (!context || !read) throw new Error('Missing document readers')
      const probe = { reads: 0, rejected: 0, recovered: false, retryDelay: 0 }
      let rejectedAt = 0
      Reflect.set(globalThis, 'prewarmProbe', probe)
      handlers.set('mt::large-file::window', async(...args) => {
        if (args[2] === 1) {
          probe.reads++
          if (rejectedAt) probe.retryDelay = performance.now() - rejectedAt
        }
        return read(...args)
      })
      handlers.set('mt::large-file::context', async(...args) => {
        if (args[7] && !probe.rejected) {
          probe.rejected++
          rejectedAt = performance.now()
          return null
        }
        const result = await context(...args)
        if (args[7] && result) probe.recovered = true
        return result
      })
    })
    await editor.hover()
    for (let i = 0; i < 16; i++) await page.mouse.wheel(0, 65)
    const stats = () => app.evaluate(() => Reflect.get(globalThis, 'prewarmProbe'))
    await expect.poll(async() => {
      await page.mouse.wheel(0, 30)
      return stats()
    }).toMatchObject({ rejected: 1, recovered: true, reads: 2 })
    expect((await stats()).retryDelay).toBeGreaterThanOrEqual(100)
  } finally {
    await app.close()
  }
})

test('a sustained scrollbar drag paints intermediate positions and settles at the released endpoint', async() => {
  const section = 'Reading an ordinary paragraph in a large document. '.repeat(5)
  const markdown = Array.from({ length: 84000 }, (_, i) => 'Row ' + i + ' ' + section + '\n\n').join('') + '# Finished\n'
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    await expect(editor.locator('p').first()).toContainText('Row 0 ')
    const control = page.locator('.large-file-scroll-control')
    const track = await control.boundingBox()
    const thumb = await control.locator('.large-file-scroll-thumb').boundingBox()
    if (!track || !thumb) throw new Error('Missing scrollbar thumb')
    const x = track.x + track.width / 2
    await page.mouse.move(x, thumb.y + thumb.height / 2)
    await page.mouse.down()
    const positions = new Set<number>()
    try {
      for (let step = 1; step <= 55; step++) {
        await page.mouse.move(x, track.y + track.height * (step / 60))
        const row = await editor.evaluate(el => Number(/Row (\d+)/.exec(el.querySelector('p')?.textContent ?? '')?.[1]))
        if (row > 0) positions.add(row)
      }
      await page.mouse.move(x, track.y + track.height - 1)
    } finally {
      await page.mouse.up()
    }
    console.info('Distinct intermediate positions', positions.size)
    expect(positions.size).toBeGreaterThan(1)
    await expect(editor.locator('h1')).toContainText('Finished')
    await expect(control).toHaveAttribute('aria-valuenow', '100')
    await expect(page.locator('.document-seeking')).toBeHidden()
  } finally {
    await app.close()
  }
})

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

test('adjacent oversized capped fences keep advancing past their midpoint in both directions', async() => {
  const markdown = Array.from({ length: 40 }, (_, index) =>
    '# Part ' + index + '\n\n~~~text max-lines=6\n' + ('code in part ' + index + '\n').repeat(300) + '~~~\n\n').join('')
  const { app, page } = await launchWithMarkdown(markdown, { preferences })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    const first = editor.getByRole('heading', { name: /Part 0$/ })
    await expect(first).toBeInViewport()
    await editor.hover({ position: { x: 12, y: 60 } })
    const moveUntil = async(direction: number, target: Locator) => {
      for (let i = 0; i < 48; i++) {
        const visible = await target.isVisible()
        if (visible) return
        await page.mouse.wheel(0, direction * 600)
      }
      await expect(target).toBeInViewport()
    }
    await moveUntil(1, editor.getByText('code in part 1', { exact: false }).first())
    await moveUntil(-1, first)
    await expect(first).toBeInViewport()
  } finally {
    await app.close()
  }
})

test('a 400-line compact code block renders following sections immediately without trapping the outer wheel', async() => {
  const code = Array.from({ length: 400 }, (_, i) => `DEMO_CONFIG_ITEM_${String(i + 1).padStart(3, '0')} = value_${i + 1}`).join('\n')
  const markdown = '# Scroll test\n\n## Table section\n\n| Key | Value |\n| --- | --- |\n| A | 1 |\n| B | 2 |\n\n## Code section\n\n```text\n' +
    code + '\n```\n\n## Section after code\n\n' + 'Paragraph after the compact code block.\n\n'.repeat(8)
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { ...preferences, compactMode: true, compactCodeMaxLines: 12 }
  })
  try {
    const editor = page.locator('.editor-component')
    const after = editor.getByRole('heading', { name: 'Section after code' })
    await expect(editor.locator('.mu-code.mu-compact-limited')).toBeVisible()
    await expect(after).toBeAttached()
    await editor.hover({ position: { x: 24, y: 120 } })
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 240)
    await expect(after).toBeInViewport()
  } finally {
    await app.close()
  }
})

test('an isolated height-limited fence lets the outer wheel reach both neighboring headings', async() => {
  const code = Array.from({ length: 3000 }, (_, i) => 'line ' + i).join('\n')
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

function buildNovelLikeChineseMarkdown(chapters: number, linesPerChapter: number): string {
  const shortDialogue = '“嗯。”'
  const mediumLine = '月色疏疏，山风穿林而过，枝叶在微光中沙沙作响。'
  const longLine = '小狐狸歪着脑袋盯着前方那道微弱的火光，尾巴轻轻扫过落叶堆，心里盘算着下一段山路究竟该往左拐还是顺着溪水往下走。'
  const parts: string[] = []
  for (let c = 1; c <= chapters; c++) {
    const chTag = String(c).padStart(3, '0')
    parts.push(`第${c}章 章节测试${chTag}\n\n`)
    const lines: string[] = []
    for (let l = 1; l <= linesPerChapter; l++) {
      const tag = `C${chTag}L${String(l).padStart(2, '0')}`
      const body = l % 5 === 0 ? shortDialogue : l % 2 === 0 ? longLine : mediumLine
      lines.push(`\u3000\u3000[${tag}]${body}`)
    }
    parts.push(lines.join('\n') + '\n\n')
  }
  return parts.join('')
}

async function runFocusedFastScrollCheck(
  viewport: { width: number; height: number },
  fontSize: number,
  extraPreferences: Record<string, unknown> = {}
) {
  const markdown = buildNovelLikeChineseMarkdown(60, 56)
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { ...preferences, fontSize, ...extraPreferences }
  })
  try {
    await page.setViewportSize(viewport)
    const editor = page.locator('.editor-component[data-virtual-document]')
    await expect(editor.locator('p').first()).toContainText('第1章 章节测试001')

    const box = await editor.boundingBox()
    if (!box) throw new Error('Expected editor bounding box')
    await page.mouse.click(box.x + box.width * 0.4, box.y + 120)
    await expect.poll(() => page.evaluate(() => document.activeElement?.classList.contains('editor-component'))).toBe(true)

    const stopMonitor = await editor.evaluateHandle(el => {
      const root = el.querySelector('.mu-container')
      if (!root) throw new Error('Missing .mu-container')
      const samples: Array<{ tag: string; lineId: number; scrollTop: number }> = []
      let mutations = 0
      const capture = (tag: string) => {
        const view = el.getBoundingClientRect()
        const x = view.left + Math.min(view.width * 0.45, 240)
        const y = view.top + 48
        const range = document.caretRangeFromPoint?.(x, y)
        const node = range?.startContainer
        const text = node?.textContent ?? ''
        const offset = range ? Math.max(0, Math.min(range.startOffset, text.length)) : 0
        const lineStart = text.lastIndexOf('\n', Math.max(0, offset - 1)) + 1
        const lineEnd = text.indexOf('\n', offset)
        const line = text.slice(lineStart, lineEnd < 0 ? undefined : lineEnd)
        const match = /\[C(\d{3})L(\d{2})\]/.exec(line)
        if (match) {
          samples.push({ tag, lineId: Number(match[1]) * 100 + Number(match[2]), scrollTop: Math.round(el.scrollTop) })
        }
      }
      const onScroll = () => capture('scroll')
      el.addEventListener('scroll', onScroll, { passive: true })
      const mo = new MutationObserver(records => {
        if (records.some(r => r.addedNodes.length || r.removedNodes.length)) {
          mutations++
          capture('mut')
        }
      })
      mo.observe(root, { childList: true })
      let raf = 0
      const tick = () => {
        capture('raf')
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
      return () => {
        cancelAnimationFrame(raf)
        el.removeEventListener('scroll', onScroll)
        mo.disconnect()
        return { samples, mutations }
      }
    })

    const cdp = await page.context().newCDPSession(page)
    const cx = Math.round(box.x + box.width / 2)
    const cy = Math.round(box.y + box.height / 2)
    await page.mouse.move(cx, cy)
    for (let i = 0; i < 95; i++) {
      await Promise.all([
        cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: cx, y: cy, deltaX: 0, deltaY: 240 }),
        cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: cx, y: cy, deltaX: 0, deltaY: 240 })
      ])
      await page.waitForTimeout(6)
    }
    await page.waitForTimeout(200)

    const { samples, mutations } = await stopMonitor.evaluate(stop => stop())
    expect(mutations).toBeGreaterThanOrEqual(4)
    expect(samples.length).toBeGreaterThan(20)
    const maxLine = Math.max(...samples.map(s => s.lineId))
    expect(maxLine).toBeGreaterThan(600)

    const regressions: Array<{ from: number; to: number; tag: string }> = []
    let peak = samples[0].lineId
    for (const sample of samples) {
      if (sample.lineId < peak - 1) regressions.push({ from: peak, to: sample.lineId, tag: sample.tag })
      if (sample.lineId > peak) peak = sample.lineId
    }
    expect(regressions).toEqual([])

    return { app, page, editor, box, cx, cy, cdp, maxLine }
  } catch (error) {
    await app.close()
    throw error
  }
}

test('focused rapid downward wheel scrolling across long Chinese paragraphs never jumps backwards and recovers editing on click', async() => {
  const { app, page, editor, box, cx, cy, cdp } = await runFocusedFastScrollCheck({ width: 1280, height: 800 }, 16)
  try {
    const readVisibleLineId = () => editor.evaluate(el => {
      const view = el.getBoundingClientRect()
      const range = document.caretRangeFromPoint?.(view.left + Math.min(view.width * 0.45, 240), view.top + 48)
      const text = range?.startContainer?.textContent ?? ''
      const offset = range ? Math.max(0, Math.min(range.startOffset, text.length)) : 0
      const lineStart = text.lastIndexOf('\n', Math.max(0, offset - 1)) + 1
      const match = /\[C(\d{3})L(\d{2})\]/.exec(text.slice(lineStart, lineStart + 24))
      return match ? Number(match[1]) * 100 + Number(match[2]) : -1
    })

    const beforeKeys = await readVisibleLineId()
    expect(beforeKeys).toBeGreaterThan(600)

    const firstBlockBefore = await editor.locator('p').first().textContent()
    const scrollHeightBefore = await editor.evaluate(el => el.scrollHeight)
    await page.keyboard.press('x')
    await page.keyboard.press('Backspace')
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'duplicate')
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'deleteParagraph')
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'pasteAsPlainText')
    await page.waitForTimeout(120)
    expect(await editor.locator('p').first().textContent()).toBe(firstBlockBefore)
    expect(await editor.evaluate(el => el.scrollHeight)).toBe(scrollHeightBefore)
    expect(await page.locator('.tabs-container .tab.active .unsaved').count()).toBe(0)
    expect(await readVisibleLineId()).toBeGreaterThanOrEqual(beforeKeys - 1)

    await page.keyboard.press('PageDown')
    await expect.poll(readVisibleLineId).toBeGreaterThan(beforeKeys)
    const afterPageDown = await readVisibleLineId()

    await page.keyboard.press('Control+ArrowDown')
    await page.keyboard.press('Control+Shift+ArrowDown')
    await page.waitForTimeout(100)
    const lineNumber = (id: number) => Math.floor(id / 100) * 56 + id % 100
    // Chromium can scroll a few wrapped lines to reveal the keyboard selection.
    expect(lineNumber(await readVisibleLineId())).toBeGreaterThanOrEqual(lineNumber(afterPageDown) - 5)

    const selectionTop = await editor.evaluate(el => {
      const sel = document.getSelection()
      if (!sel || !sel.rangeCount) return -1
      const rect = sel.getRangeAt(0).getClientRects()[0] ?? sel.getRangeAt(0).getBoundingClientRect()
      return rect.top - el.getBoundingClientRect().top
    })
    expect(selectionTop).toBeGreaterThanOrEqual(-8)
    expect(selectionTop).toBeLessThan(800)

    const afterCtrlNav = await readVisibleLineId()
    for (let i = 0; i < 6; i++) {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: cx, y: cy, deltaX: 0, deltaY: -240 })
      await page.waitForTimeout(8)
    }
    await expect.poll(readVisibleLineId).toBeLessThan(afterCtrlNav)

    const beforeClick = await readVisibleLineId()
    await page.mouse.click(box.x + box.width * 0.4, box.y + 120)
    await page.keyboard.insertText('MARK_EDIT')
    await expect(editor).toContainText('MARK_EDIT')
    expect(Math.abs((await readVisibleLineId()) - beforeClick)).toBeLessThan(30)

    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'duplicate')
    await expect.poll(() => editor.evaluate(el => (el.textContent?.match(/MARK_EDIT/g) ?? []).length)).toBe(2)
  } finally {
    await app.close()
  }
})

test('focused rapid downward wheel scrolling in a narrow high-font viewport stays monotonic', async() => {
  const { app } = await runFocusedFastScrollCheck({ width: 760, height: 520 }, 20, { editorAreaWidth: '520px' })
  await app.close()
})
