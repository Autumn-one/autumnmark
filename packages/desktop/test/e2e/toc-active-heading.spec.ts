import { expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from 'playwright'
import { showOutline, launchWithMarkdown, clickMenuById, waitForEditor, enterSourceMode, exitSourceMode, sendIpcToRenderer } from './helpers'

const DOC = [
  '# Introduction',
  '',
  'Some intro text here.',
  '',
  '## Getting Started',
  '',
  'Getting started content paragraph one.',
  '',
  'Getting started content paragraph two.',
  '',
  '### Prerequisites',
  '',
  'You need Node.js installed.',
  '',
  '## Advanced Usage',
  '',
  'Advanced content paragraph one.',
  '',
  'Advanced content paragraph two.',
  '',
  '### Configuration',
  '',
  'Configuration details here.',
  '',
  '#### Options',
  '',
  '##### Nested option',
  '',
  '### Plugins',
  '',
  'Plugins details here.',
  '',
  '## Conclusion',
  '',
  'Wrapping up.',
  ''
].join('\n')

const getHighlightedTocLabel = (page: Page): Promise<string | null> =>
  page.evaluate(() => {
    const current = document.querySelector(
      '.side-bar-toc .el-tree-node.is-current > .el-tree-node__content .el-tree-node__label'
    ) as HTMLElement | null
    return current ? current.textContent.trim() : null
  })

// A rendered ATX heading keeps its `# ` markers in separate spans, so match the
// `.mu-atxheading-content` child that carries the visible text.
const clickHeadingInEditor = async(page: Page, text: string): Promise<void> => {
  let el = page.locator('.mu-atxheading-content').filter({ hasText: text }).first()
  if (await el.count() === 0) {
    el = page.locator('.mu-container h1, .mu-container h2, .mu-container h3')
      .filter({ hasText: text }).first()
  }
  await el.scrollIntoViewIfNeeded()
  await el.click()
}

const showSidebar = async(app: ElectronApplication, page: Page): Promise<void> => {
  const visible = await page.evaluate(() => {
    const el = document.querySelector('.side-bar') as HTMLElement | null
    return !!(el && el.offsetParent !== null)
  })
  if (!visible) {
    await clickMenuById(app, 'sideBarMenuItem')
    await page.waitForFunction(
      () => {
        const el = document.querySelector('.side-bar') as HTMLElement | null
        return !!(el && el.offsetParent !== null)
      },
      null,
      { timeout: 5000 }
    )
  }
}

test.describe('TOC active heading highlight', () => {
  let app: ElectronApplication
  let page: Page

  test.beforeAll(async() => {
    const launched = await launchWithMarkdown(DOC)
    app = launched.app
    page = launched.page
    await showOutline(app, page)
    await waitForEditor(page)
    await showSidebar(app, page)
    await page.waitForSelector('.side-bar-toc .el-tree', { state: 'visible', timeout: 10000 })
    await page.waitForFunction(
      () => document.querySelectorAll('.side-bar-toc .el-tree-node__label').length >= 6,
      null,
      { timeout: 10000 }
    )
  })

  test.afterAll(async() => {
    if (app) await app.close()
  })

  test('clicking a heading in the editor highlights the corresponding TOC entry', async() => {
    await clickHeadingInEditor(page, 'Getting Started')
    await expect
      .poll(() => getHighlightedTocLabel(page), { timeout: 5000 })
      .toBe('Getting Started')
  })

  test('moving to a different heading updates the highlight', async() => {
    await clickHeadingInEditor(page, 'Advanced Usage')
    await expect
      .poll(() => getHighlightedTocLabel(page), { timeout: 5000 })
      .toBe('Advanced Usage')
  })

  test('clicking inside a nested heading highlights the nested entry', async() => {
    await clickHeadingInEditor(page, 'Configuration')
    await expect
      .poll(() => getHighlightedTocLabel(page), { timeout: 5000 })
      .toBe('Configuration')
  })

  test('returning from source mode keeps the restored level-five heading active', async() => {
    await clickHeadingInEditor(page, 'Nested option')
    await expect.poll(() => getHighlightedTocLabel(page)).toBe('Nested option')
    await enterSourceMode(page, app)
    await exitSourceMode(page, app)
    await page.waitForFunction(() => document.querySelector('.mu-container h5')?.contains(window.getSelection()?.focusNode ?? null))
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    await expect.poll(() => getHighlightedTocLabel(page)).toBe('Nested option')

    await page.locator('.editor-component').evaluate(el => el.scrollTo(0, 0))
    await expect.poll(() => getHighlightedTocLabel(page)).toBe('Introduction')
  })

  test('the highlighted entry is painted with the theme color', async() => {
    await clickHeadingInEditor(page, 'Getting Started')
    await expect
      .poll(() => getHighlightedTocLabel(page), { timeout: 5000 })
      .toBe('Getting Started')

    const { labelColor, themeColor } = await page.evaluate(() => {
      const content = document.querySelector(
        '.side-bar-toc .el-tree-node.is-current > .el-tree-node__content'
      ) as HTMLElement
      const probe = document.createElement('span')
      probe.style.color = 'var(--themeColor)'
      content.appendChild(probe)
      const themed = getComputedStyle(probe).color
      probe.remove()
      const label = content.querySelector('.el-tree-node__label') as HTMLElement
      return { labelColor: getComputedStyle(label).color, themeColor: themed }
    })
    expect(labelColor).toBe(themeColor)
  })

  // Runs last: it grows the document. Regression — heading positions were
  // measured once per TOC change, and typing body text changes no TOC entry.
  test('the highlight stays on the section being typed into', async() => {
    await page.locator('.mu-container p', { hasText: 'Some intro text here.' }).first().click()
    await expect
      .poll(() => getHighlightedTocLabel(page), { timeout: 5000 })
      .toBe('Introduction')

    // Enough lines to push `## Getting Started` well past where it started.
    await page.keyboard.press('End')
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press('Enter')
      await page.keyboard.type(`filler line ${i}`)
    }

    await expect
      .poll(() => getHighlightedTocLabel(page), { timeout: 5000 })
      .toBe('Introduction')
  })
})

for (const count of [100, 300]) {
  test(`outline scroll survives mode switches with ${count} headings`, async() => {
    const markdown = Array.from({ length: count }, (_, i) => `# Section ${i}\n\nBody ${i}.\n`).join('\n')
    const { app, page } = await launchWithMarkdown(markdown)
    try {
      await showOutline(app, page)
      await waitForEditor(page)
      await clickHeadingInEditor(page, 'Section 0')
      await expect.poll(() => getHighlightedTocLabel(page)).toBe('Section 0')
      const tree = page.locator('.side-bar-toc .el-tree')
      const offset = (index: number) => tree.getByText(`Section ${index}`, { exact: true }).evaluate(label =>
        label.getBoundingClientRect().top - label.closest('.el-tree')!.getBoundingClientRect().top)
      for (const [index, toggle] of [[35, enterSourceMode], [60, exitSourceMode]] as const) {
        await tree.hover()
        const targetTop = index * 34 - 17
        const scrollTop = () => tree.evaluate(element => element.scrollTop)
        await page.mouse.wheel(0, targetTop - await scrollTop())
        // With fractional display scaling, a wheel scroll can land between CSS pixels.
        await expect.poll(scrollTop).toBeCloseTo(targetTop, 0)
        await expect(tree.getByText(`Section ${index}`, { exact: true })).toBeInViewport()
        const before = await offset(index)
        await toggle(page, app)
        if (toggle === exitSourceMode) await waitForEditor(page)
        await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
        await expect(tree.getByText(`Section ${index}`, { exact: true })).toBeInViewport()
        expect(Math.abs(await offset(index) - before)).toBeLessThanOrEqual(1)
      }
    } finally {
      await app.close()
    }
  })
}

test('the last outline row stays in place on every frame when switching to and from split view', async() => {
  const markdown = Array.from({ length: 32 }, (_, i) => `# Section ${i}\n\nBody.\n`).join('\n')
  const { app, page } = await launchWithMarkdown(markdown)
  try {
    await showOutline(app, page)
    const tree = page.locator('.side-bar-toc .el-tree')
    await tree.evaluate(element => { element.scrollTop = element.scrollHeight })
    const last = tree.getByText('Section 31', { exact: true })
    await expect(last).toBeInViewport()
    const stopTracking = await last.evaluateHandle(label => {
      const top = label.getBoundingClientRect().top
      const key = CSS.escape(label.getAttribute('data-toc-key') ?? '')
      let frame: number
      let maxShift = 0
      let missing = 0
      const sample = () => {
        const row = document.querySelector(`.side-bar-toc [data-toc-key="${key}"]`)
        if (row) maxShift = Math.max(maxShift, Math.abs(row.getBoundingClientRect().top - top))
        else missing++
        frame = requestAnimationFrame(sample)
      }
      sample()
      return () => {
        cancelAnimationFrame(frame)
        return { maxShift, missing }
      }
    })
    for (const editorLayout of ['split', 'wysiwyg'] as const) {
      await sendIpcToRenderer(app, 'mt::user-preference', { editorLayout })
      await expect(page.locator('.source-code .CodeMirror')).toBeVisible({ visible: editorLayout === 'split' })
      await expect(last).toBeInViewport()
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    }
    const result = await stopTracking.evaluate(stop => stop())
    expect(result.missing).toBe(0)
    expect(result.maxShift).toBeLessThanOrEqual(1)
  } finally {
    await app.close()
  }
})
