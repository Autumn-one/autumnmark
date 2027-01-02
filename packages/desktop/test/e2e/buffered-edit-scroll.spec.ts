import { expect, test } from '@playwright/test'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { enterSourceMode, exitSourceMode, launchElectron, launchWithMarkdown, sendIpcToRenderer } from './helpers'

const body = Array.from({ length: 430 }, (_, i) => `## Case ${i}\n\nEvidence ${i}: an ordinary paragraph near the viewport edge.\n\n`).join('')
const markdown = '# Start\n\n' + body + 'Before the code.\n\n```python\n' +
  Array.from({ length: 112 }, (_, i) => `case_${i} = cases[:5]`).join('\n') + '\n```\n\n# Final checklist\n'

test('wheel input traverses a clipped fence and reports the actual ends of the document', async() => {
  const { app, page } = await launchWithMarkdown(markdown)
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    const control = page.getByRole('scrollbar')
    await editor.hover({ position: { x: 40, y: 220 } })
    for (const [direction, heading, progress] of [[1, 'Final checklist', '100'], [-1, 'Start', '0']] as const) {
      const target = editor.getByRole('heading', { name: new RegExp(heading + '$') })
      for (let i = 0; i < 200; i++) {
        const inView = await target.evaluateAll(nodes => nodes.some(node => {
          const box = node.getBoundingClientRect()
          const view = node.closest('.editor-component')?.getBoundingClientRect()
          return view && box.top < view.bottom && box.bottom > view.top
        }))
        if (inView && await control.getAttribute('aria-valuenow') === progress) break
        await page.mouse.wheel(0, direction * 620)
      }
      await expect(target).toBeInViewport()
      await expect(control).toHaveAttribute('aria-valuenow', progress)
    }
  } finally {
    await app.close()
  }
})

test('a short second page and a compact final fence share the scrollbar with the preceding text', async() => {
  const code = 'sample = "a line of source inside the compact code block"\n'.repeat(150)
  const tail = body + '```python\n' + code + '```\n\n# Finish\n'
  const line = 'A paragraph in the first half.\n\n'
  const lead = line.repeat(Math.ceil(tail.length / line.length))
  const { app, page } = await launchWithMarkdown(lead + '## Midpoint\n\n' + tail)
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    const rail = page.locator('.large-file-scrollbar')
    const seek = (progress: number) => rail.evaluate((el, value) => {
      el.scrollTop = value * (el.scrollHeight - el.clientHeight)
    }, progress)
    await seek(0.5)
    await expect(editor.getByRole('heading', { name: /Midpoint$/ })).toBeInViewport()
    await seek(0.8)
    await expect(editor.locator('h2').first()).toContainText('Case')
    await editor.hover({ position: { x: 20, y: 80 } })
    await page.mouse.wheel(0, 90)
    const steps = await editor.evaluate(async el => {
      const bar = document.querySelector<HTMLElement>('.large-file-scrollbar')
      if (!bar) throw new Error('Missing document scrollbar')
      const progress = () => bar.scrollTop / (bar.scrollHeight - bar.clientHeight)
      const values = [progress()]
      for (let i = 0; i < 300 && values[values.length - 1] < 1; i++) {
        el.scrollTop += 90
        await new Promise(requestAnimationFrame)
        values.push(progress())
      }
      return values
    })
    expect(steps.at(-1)).toBe(1)
    expect(Math.max(...steps.slice(1).map((value, i) => value - steps[i]))).toBeLessThan(0.04)
    await expect(editor.getByRole('heading', { name: /Finish$/ })).toBeInViewport()
    await seek(0.95)
    await expect.poll(() => editor.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeGreaterThan(100)
    const control = page.getByRole('scrollbar')
    const track = await control.boundingBox()
    const thumb = await control.locator('.large-file-scroll-thumb').boundingBox()
    if (!track || !thumb) throw new Error('Missing scrollbar handle')
    const x = track.x + track.width / 2
    await page.mouse.move(x, thumb.y + thumb.height / 2)
    await page.mouse.down()
    await page.mouse.move(x, track.y + track.height / 2, { steps: 12 })
    await page.mouse.up()
    await expect(control).toHaveAttribute('aria-valuenow', '50')
    await expect(editor.getByRole('heading', { name: /Midpoint$/ })).toBeInViewport()
  } finally {
    await app.close()
  }
})

test('typing near the top of a middle slice keeps the live caret and saves every key', async() => {
  const { app, page, filePath } = await launchWithMarkdown(markdown, { preferences: { autoSave: false } })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    const control = page.getByRole('scrollbar')
    // The scrollbar is available before the initial text has been laid out.
    await expect(editor.getByRole('heading', { name: /Start$/ })).toBeInViewport()
    await control.focus()
    for (let i = 0; i < 5; i++) await page.keyboard.press('PageDown')
    await expect(control).toHaveAttribute('aria-valuenow', '50')
    const text = editor.locator('p.mu-paragraph').nth(3)
    await expect(text).toContainText(/Evidence [1-9]\d+/)
    const original = await text.innerText()
    await text.click()
    await page.keyboard.press('End')
    await text.evaluate(el => {
      const viewport = el.closest('.editor-component')
      if (viewport) viewport.scrollTop += el.getBoundingClientRect().top - viewport.getBoundingClientRect().top - 59
    })
    const marker = ' issue35-burst-0123456789'
    await page.keyboard.type(marker)
    const edited = editor.getByText(original + marker, { exact: true })
    await expect(edited).toBeVisible()
    await expect.poll(() => edited.evaluate(el => el.contains(document.getSelection()?.focusNode ?? null))).toBe(true)
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect.poll(() => readFile(filePath, 'utf8')).toBe(markdown.replace(original, original + marker))
  } finally {
    await app.close()
  }
})

test('widening a repeated cell in a nested table preserves all other source bytes', async() => {
  const note = '> - Item\n>\n>   A | B\n>   --- | ---\n>   a\\|b | same\n>   a\\|b | same\n\n# End\n'
  const { app, page, filePath } = await launchWithMarkdown(note, { preferences: { autoSave: false } })
  try {
    const cells = page.locator('.mu-container blockquote li td').filter({ hasText: /^same$/ })
    await expect(cells).toHaveCount(2)
    await cells.nth(1).click()
    await page.keyboard.press('End')
    await page.keyboard.type('WIDENED')
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect.poll(() => readFile(filePath, 'utf8')).toBe(note.replace('same\n\n', 'sameWIDENED\n\n'))
  } finally {
    await app.close()
  }
})

for (const kind of ['table', 'table without outer pipes', 'fence'] as const) {
  test(`typing at the first body row of a continued ${kind} survives a mode handoff`, async() => {
    const table = kind !== 'fence'
    const row = (a: string, b: string) => kind === 'table' ? `| ${a} | ${b} |` : `${a} | ${b}`
    const rows = Array.from({ length: 2500 }, (_, i) => table ? row(`row_${i}`, 'data') : `row_${i} = ${i}`)
    const note = (table ? `${row('Name', 'Value')}\n${row('---', '---')}\n` : '```python\n') + rows.join('\n') + (table ? '\n' : '\n```\n')
    const { app, page, filePath } = await launchWithMarkdown(note, { preferences: { autoSave: false } })
    try {
      const editor = page.locator('.editor-component')
      await page.locator('.large-file-scrollbar').evaluate(el => { el.scrollTop = (el.scrollHeight - el.clientHeight) / 2 })
      const cell = editor.locator(table ? 'td' : '.mu-codeblock-content').filter({ hasText: /row_\d+/ }).first()
      await expect(cell).toContainText(/row_[1-9]\d*/)
      await expect(cell).not.toContainText(/\brow_0\b/)
      const marker = (await cell.textContent())?.match(/row_\d+/)?.[0]
      if (!marker) throw new Error('Expected numbered content in the clipped body')
      await cell.evaluate(el => {
        const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()
        if (!text) throw new Error('Missing text at the start of the slice')
        el.closest<HTMLElement>('.editor-component')?.focus({ preventScroll: true })
        document.getSelection()?.collapse(text, 0)
      })
      await enterSourceMode(page, app)
      await exitSourceMode(page, app)
      await page.keyboard.type('CURSOR_')
      await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
      const expected = note.replace(new RegExp(`\\b${marker}\\b`), 'CURSOR_' + marker)
      await expect.poll(() => readFile(filePath, 'utf8')).toBe(expected)
    } finally {
      await app.close()
    }
  })
}

test('a burst of paragraph breaks at a slice boundary preserves the caret and reveals subsequent source', async() => {
  const original = Array.from({ length: 1800 }, (_, i) => `Paragraph ${i} contains ordinary text.\n\n`).join('')
  const { app, page, filePath } = await launchWithMarkdown(original, { preferences: { autoSave: false } })
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    const last = await editor.evaluate(el => {
      const p = el.querySelector('.mu-container > p:last-child')
      if (!p?.textContent) throw new Error('Missing final mounted paragraph')
      const name = p.textContent
      const text = document.createTreeWalker(p, NodeFilter.SHOW_TEXT).nextNode()
      if (!text?.textContent) throw new Error('Missing editable text')
      if (el instanceof HTMLElement) el.focus({ preventScroll: true })
      document.getSelection()?.collapse(text, text.textContent.length)
      document.execCommand('insertText', false, ' EDGE')
      el.scrollTop = el.scrollHeight
      return name
    })
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Enter')
      await page.keyboard.type(`New${i}`)
    }
    const number = Number(last.match(/Paragraph (\d+)/)?.[1])
    await expect(editor.getByText(`Paragraph ${number + 1} contains ordinary text.`, { exact: true })).toBeAttached()
    await page.keyboard.type(' DONE')
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect.poll(() => readFile(filePath, 'utf8')).toBe(original.replace(last, last + ' EDGE\n\n' +
      Array.from({ length: 6 }, (_, i) => `New${i}`).join('\n\n') + ' DONE'))
  } finally {
    await app.close()
  }
})

test('compact wheel handoff waits for native scrolling and caps a stationary burst', async() => {
  const note = '```js\n' + 'code_line();\n'.repeat(150) + '```\n\n' + body
  const { app, page } = await launchWithMarkdown(note)
  try {
    const editor = page.locator('.editor-component[data-virtual-document]')
    const code = editor.locator('.mu-code.mu-compact-limited').first()
    await expect(code).toBeAttached()
    const positions = await code.evaluate(async inner => {
      const viewport = inner.closest('.editor-component')
      if (!viewport) throw new Error('Missing outer scroller')
      const frames = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
      const wheel = (deltaY: number) => inner.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, composed: true }))
      inner.scrollTop = 0
      wheel(60)
      wheel(60)
      await frames()
      const interior = viewport.scrollTop
      inner.scrollTop = inner.scrollHeight
      wheel(60)
      wheel(60)
      viewport.scrollTop = 25
      await frames()
      const native = viewport.scrollTop
      wheel(90)
      wheel(90)
      const immediate = viewport.scrollTop
      await frames()
      return { interior, native, immediate, credited: viewport.scrollTop }
    })
    expect(positions).toEqual({ interior: 0, native: 25, immediate: 25, credited: 115 })
  } finally {
    await app.close()
  }
})

test('resizing the native rail and switching documents preserve independent scrollbar positions', async() => {
  const directory = await mkdtemp(join(tmpdir(), 'buffered-rail-'))
  const files = ['Alpha', 'Beta'].map(name => join(directory, name + '.md'))
  for (const file of files) await writeFile(file, body)
  const { app, page } = await launchElectron(files, { preferences: { language: 'en', openFilesInNewWindow: false }, windowLayout: { showTabBar: true } })
  try {
    const tabs = page.locator('.tabs-container > li')
    const rail = page.locator('.large-file-scrollbar')
    const control = page.getByRole('scrollbar')
    await tabs.filter({ hasText: 'Alpha.md' }).click()
    await rail.evaluate(el => { el.scrollTop = el.scrollHeight })
    await expect(control).toHaveAttribute('aria-valuenow', '100')
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1000, 1050))
    await expect(page.locator('.editor-component h2').last()).toContainText('Case 429')
    await tabs.filter({ hasText: 'Beta.md' }).click()
    await expect(control).toHaveAttribute('aria-valuenow', '0')
    await rail.evaluate(el => { el.scrollTop = (el.scrollHeight - el.clientHeight) * 0.4 })
    await expect(control).toHaveAttribute('aria-valuenow', '40')
    await tabs.filter({ hasText: 'Alpha.md' }).click()
    await expect(page.locator('.editor-component h2').last()).toContainText('Case 429')
    await expect(control).toHaveAttribute('aria-valuenow', '100')
  } finally {
    await app.close()
    await rm(directory, { recursive: true, force: true })
  }
})

test('scrolling a long compact fence keeps visible prose and overlapping rows in both directions', async() => {
  test.setTimeout(90_000)
  const rows = Array.from({ length: 1100 }, (_, i) => `line_${i} = ${i}`).join('\n')
  const lead = Array.from({ length: 26 }, (_, i) => `Intro paragraph ${i} goes here.\n\n`).join('')
  const note = `${lead}Prior marker.\n\n\`\`\`python\n${rows}\n\`\`\`\n\n# End marker\n`
  const { app, page } = await launchWithMarkdown(note)
  try {
    const editor = page.locator('.editor-component')
    await editor.hover()
    const frame = () => editor.evaluate(el => {
      const view = el.getBoundingClientRect()
      const top = (text: string) => {
        const node = [...el.querySelectorAll('p, h1')].find(node => node.textContent?.endsWith(text))
        return node ? node.getBoundingClientRect().top - view.top : undefined
      }
      const lines = [...(el.querySelector('.mu-codeblock-content')?.textContent ?? '').matchAll(/line_(\d+)/g)]
      return { prior: top('Prior marker.'), end: top('End marker'), start: top('Intro paragraph 0 goes here.'), height: view.height,
        first: lines.length ? Number(lines[0][1]) : undefined, last: lines.length ? Number(lines.at(-1)?.[1]) : undefined, count: lines.length }
    })
    let prior = await frame()
    for (const direction of [1, -1]) {
      let reached = false
      for (let step = 0; step < 650; step++) {
        await page.mouse.wheel(0, direction * 110)
        const next = await frame()
        if (direction > 0 && prior.prior !== undefined && prior.prior > 120 && prior.prior < prior.height)
          expect(next.prior).toBeDefined()
        if (next.first !== undefined && prior.last !== undefined) expect(next.first).toBeLessThanOrEqual(prior.last + 1)
        if (next.last !== undefined && prior.first !== undefined) expect(next.last).toBeGreaterThanOrEqual(prior.first - 1)
        expect(next.count).toBeLessThan(300)
        prior = next
        const destination = direction > 0 ? next.end : next.start
        if (destination !== undefined && destination >= 0 && destination < next.height) { reached = true; break }
      }
      expect(reached).toBe(true)
    }
  } finally {
    await app.close()
  }
})
