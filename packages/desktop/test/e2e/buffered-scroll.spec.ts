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
    for (let i = 0; i < 65; i++) {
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
    expect(await readVisibleLineId()).toBeGreaterThanOrEqual(afterPageDown - 1)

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
