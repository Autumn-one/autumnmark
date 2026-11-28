import { expect, test } from '@playwright/test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { launchElectron, launchWithMarkdown, sendIpcToRenderer, waitForEditor, waitForMenuReady } from './helpers'

test('a fully prewarmed large tab shows its body on the first frame', async() => {
  const { app, page } = await launchWithMarkdown('# Current tab\n', {
    windowLayout: { showTabBar: true }
  })
  try {
    await waitForMenuReady(app)
    const tabs = page.locator('.tabs-container > li')
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', false, '# Adjacent tab\n')
    await expect(tabs).toHaveCount(2)
    const section = '## Prewarmed content\n\n```typescript\nconst sample = "A long document used to check tab activation";\n```\n\n'
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', false, section.repeat(320))
    await expect(tabs).toHaveCount(3)
    await expect(tabs.first()).toHaveAttribute('aria-current', 'true')
    const target = tabs.last()
    const id = await target.getAttribute('data-id')
    if (!id) throw new Error('Expected a large tab ID')

    await page.evaluate(() => {
      (globalThis as { __AUTUMNMARK_TAB_PERF__?: boolean }).__AUTUMNMARK_TAB_PERF__ = true
    })
    await target.hover()
    await page.waitForFunction(id => performance.getEntriesByName(`mt:tab-prewarm:${id}`, 'mark').length > 0, id)
    await expect.poll(() => page.evaluate(() =>
      performance.getEntriesByName('mt:markdown-worker:parse', 'measure').length)).toBeGreaterThan(0)

    const firstFrame = await target.evaluate(async tab => {
      if (!(tab instanceof HTMLElement)) throw new Error('Expected an HTML tab')
      tab.click()
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      return {
        selected: tab.getAttribute('aria-current'),
        documentId: document.querySelector('.document-body')?.getAttribute('data-document-id'),
        hasContent: document.querySelector('.editor-component h2')?.textContent?.includes('Prewarmed content'),
        defersOffscreenLayout: !!document.querySelector('.editor-component > .mu-defer-block-layout'),
        loading: !!document.querySelector('.document-loading')
      }
    })
    expect(firstFrame).toEqual({
      selected: 'true', documentId: id, hasContent: true, defersOffscreenLayout: true, loading: false
    })
  } finally {
    await app.close()
  }
})

test('large table tabs show loading when needed and restore scroll on same-frame returns (#5860)', async() => {
  const directory = mkdtempSync(path.join(tmpdir(), 'marktext-large-tabs-'))
  const largePath = path.join(directory, 'large.md')
  const smallPath = path.join(directory, 'small.md')
  const section = [
    '## Section',
    '',
    '| Name | Description |',
    '| --- | --- |',
    ...Array.from({ length: 20 }, (_, i) => `| Row ${i} | ${'Long **formatted** cell with 中文 text. '.repeat(4)} |`),
    ''
  ].join('\n')
  writeFileSync(largePath, Array.from({ length: 55 }, () => section).join('\n'))
  writeFileSync(smallPath, 'Small document\n\n'.repeat(1000))
  const { app, page } = await launchElectron([smallPath, largePath], { windowLayout: { showTabBar: true },
    preferences: { openFilesInNewWindow: false, language: 'en' }
  })
  try {
    await waitForEditor(page)
    await waitForMenuReady(app)
    const tabs = page.locator('.tabs-container > li')
    await expect(tabs).toHaveCount(2)
    const largeTab = tabs.filter({ hasText: 'large.md' })
    const smallTab = tabs.filter({ hasText: 'small.md' })
    const documentBody = page.locator('.document-body')
    const largeId = await largeTab.getAttribute('data-id')
    const smallId = await smallTab.getAttribute('data-id')
    if (!largeId || !smallId) throw new Error('Expected IDs for both tabs')

    await expect(documentBody).toHaveAttribute('data-document-id', smallId)
    const interrupted = await page.evaluate(async({ largeId, smallId }) => {
      const tab = document.querySelector<HTMLElement>(`.tabs-container > li[data-id="${largeId}"]`)
      const small = document.querySelector<HTMLElement>(`.tabs-container > li[data-id="${smallId}"]`)
      const body = document.querySelector('.document-body')
      if (!tab || !small || !body) throw new Error('Expected both tabs and the editor')
      const root = document.querySelector('#app') as Element & {
        __vue_app__?: {
          config: { globalProperties: { $pinia: { _s: Map<string, { tabs: { id: string; markdown: string }[] }> } } }
        }
      }
      const file = root.__vue_app__?.config.globalProperties.$pinia._s.get('editor')?.tabs.find(file => file.id === largeId)
      if (!file) throw new Error('Expected the large file')
      // Invalidate any speculative result so both frames exercise the on-demand path.
      file.markdown += '\n<!-- tab switch fixture revision -->\n'
      const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      const isLoading = () => !!document.querySelector('.document-loading')

      tab.click()
      await frame()
      const firstFrame = {
        selected: tab.getAttribute('aria-current'),
        documentId: body.getAttribute('data-document-id'),
        loading: document.querySelector('.document-loading')?.textContent?.trim(),
        editorInert: body.hasAttribute('inert')
      }

      await frame()
      const wasBuilding = isLoading() && !body.querySelector('table')
      small.click()
      await frame()
      return {
        firstFrame,
        wasBuilding,
        after: { documentId: body.getAttribute('data-document-id'), loading: isLoading() }
      }
    }, { largeId, smallId })
    expect(interrupted.firstFrame).toEqual({
      selected: 'true',
      documentId: smallId,
      loading: 'Opening large.md…',
      editorInert: true
    })
    expect(interrupted.wasBuilding).toBe(true)
    expect(interrupted.after).toEqual({ documentId: smallId, loading: false })

    const scrollSelector = '.editor-component.mu-editor'
    const viewport = page.locator(scrollSelector)
    await viewport.evaluate(element => {
      if (!(element instanceof HTMLElement)) throw new Error('Expected an editor viewport')
      const original = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop')
      if (!original?.get || !original.set) throw new Error('Expected the native scrollTop property')
      const { get, set } = original
      element.dataset.zeroScrollWrites = '0'
      Object.defineProperty(element, 'scrollTop', {
        configurable: true,
        get: () => get.call(element),
        set: (value: number) => {
          if (value === 0) element.dataset.zeroScrollWrites = String(Number(element.dataset.zeroScrollWrites) + 1)
          set.call(element, value)
        }
      })
    })
    await largeTab.evaluate(tab => {
      if (!(tab instanceof HTMLElement)) throw new Error('Expected an HTML tab')
      tab.click()
    })
    await expect(page.locator('.editor-component table')).toHaveCount(55, { timeout: 10000 })
    await expect(page.locator('.document-loading')).toHaveCount(0)
    await expect(viewport).toHaveAttribute('data-zero-scroll-writes', '0')
    await viewport.evaluate(element => { Reflect.deleteProperty(element, 'scrollTop') })
    expect(await viewport.evaluate(element => element.scrollTop)).toBe(0)
    const documentPage = page.locator(`${scrollSelector} > .mu-container`)
    await expect(documentPage).toHaveClass(/mu-defer-block-layout/)

    const editorBounds = await viewport.boundingBox()
    if (!editorBounds) throw new Error('Expected a visible editor viewport')
    await page.mouse.move(editorBounds.x + editorBounds.width / 2, editorBounds.y + 100)
    await page.mouse.wheel(0, 300)
    await expect.poll(() => viewport.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
    await expect(documentPage).toHaveClass(/mu-estimated-block-layout/)
    await expect.poll(() => documentPage.locator('.mu-layout-buffered').count()).toBeGreaterThan(0)

    const captureAnchor = () => documentPage.evaluate(element => {
      const page = element as HTMLElement & {
        __MUYA_BLOCK__?: { captureEstimatedScrollAnchor(): { blockIndex: number; offsetPx: number } | null }
      }
      return page.__MUYA_BLOCK__?.captureEstimatedScrollAnchor() ?? null
    })
    const anchor = await captureAnchor()
    if (!anchor) throw new Error('Expected a block-relative reading position')
    await smallTab.click()
    await expect(documentBody).toHaveAttribute('data-document-id', smallId)
    await largeTab.click()
    await expect(documentBody).toHaveAttribute('data-document-id', largeId)
    await expect(documentPage).toHaveClass(/mu-estimated-block-layout/)
    await expect.poll(async() => {
      const actual = await captureAnchor()
      return actual?.blockIndex === anchor.blockIndex && Math.abs(actual.offsetPx - anchor.offsetPx) < 2
    }).toBe(true)

    // Rebuild the document after eviction to exercise the saved position against exact geometry.
    await smallTab.click()
    await expect(documentBody).toHaveAttribute('data-document-id', smallId)
    const savedAnchorHandle = await page.waitForFunction(id => {
      const root = document.querySelector('#app') as Element & {
        __vue_app__?: {
          config: { globalProperties: { $pinia: {
            _s: Map<string, { tabs: { id: string; viewState?: {
              renderedScrollAnchor?: { blockIndex: number; offsetPx: number }
            } }[] }>
          } } }
        }
      }
      return root.__vue_app__?.config.globalProperties.$pinia._s.get('editor')?.tabs
        .find(file => file.id === id)?.viewState?.renderedScrollAnchor
    }, largeId)
    const savedAnchor = await savedAnchorHandle.jsonValue()
    if (!savedAnchor) throw new Error('Expected a saved reading position')
    await documentPage.evaluate((element, id) => {
      const page = element as HTMLElement & { __MUYA_BLOCK__?: { muya: { evictDocument(id: string): void } } }
      page.__MUYA_BLOCK__?.muya.evictDocument(id)
    }, largeId)
    await largeTab.click()
    await expect(documentBody).toHaveAttribute('data-document-id', largeId)
    await expect(documentPage).not.toHaveClass(/mu-defer-block-layout/)
    await expect.poll(() => documentPage.evaluate((element, anchor) => {
      const page = element as HTMLElement & {
        __MUYA_BLOCK__?: { scrollTopForAnchor(anchor: { blockIndex: number; offsetPx: number }): number | null }
      }
      const destination = page.__MUYA_BLOCK__?.scrollTopForAnchor(anchor)
      return destination == null ? Infinity : Math.abs((element.parentElement?.scrollTop ?? 0) - destination)
    }, savedAnchor)).toBeLessThan(2)
    const sectionIndex = 8
    const section = viewport.locator('h2').nth(sectionIndex)
    await section.scrollIntoViewIfNeeded()
    await expect(section).toBeInViewport()
    const { scrollTop, sectionOffset } = await viewport.evaluate(async(element, index) => {
      // Wait for the newly visible sections to have their actual sizes.
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      const heading = element.querySelectorAll('h2')[index]
      if (!heading) throw new Error('Expected a heading below the first viewport')
      const viewportTop = element.getBoundingClientRect().top
      return { scrollTop: element.scrollTop, sectionOffset: heading.getBoundingClientRect().top - viewportTop }
    }, sectionIndex)
    const headingOffset = () => page.locator(scrollSelector).evaluate((element, index) => {
      const heading = element.querySelectorAll('h2')[index]
      if (!heading) throw new Error('Expected the restored heading')
      return heading.getBoundingClientRect().top - element.getBoundingClientRect().top
    }, sectionIndex)
    expect(scrollTop).toBeGreaterThan(3000)
    for (let i = 0; i < 3; i++) {
      await smallTab.click()
      await expect(page.locator('.editor-component')).toContainText('Small document')
      await expect.poll(() => viewport.evaluate(element => element.scrollTop)).toBe(0)
      const frame = await largeTab.evaluate(tab => {
        if (!(tab instanceof HTMLElement)) throw new Error('Expected an HTML tab')
        tab.click()
        return new Promise(resolve => requestAnimationFrame(() => {
          resolve({
            selected: tab.getAttribute('aria-current'),
            documentId: document.querySelector('.document-body')?.getAttribute('data-document-id'),
            loading: !!document.querySelector('.document-loading')
          })
        }))
      })
      expect(frame).toEqual({ selected: 'true', documentId: largeId, loading: false })
      await expect(documentPage).toHaveClass(/mu-defer-block-layout/)
      await expect(page.locator('.editor-component table')).toHaveCount(55)
      await expect.poll(() => page.locator(scrollSelector).evaluate(element => {
        return element.scrollTop
      })).toBe(scrollTop)
      await expect.poll(async() => Math.abs(await headingOffset() - sectionOffset)).toBeLessThan(2)
      await expect(page.locator(scrollSelector)).toBeVisible()
    }

    const documentAfterRapidClicks = await page.evaluate(({ smallId, largeId }) => {
      const smallTab = document.querySelector<HTMLElement>(`.tabs-container > li[data-id="${smallId}"]`)
      const largeTab = document.querySelector<HTMLElement>(`.tabs-container > li[data-id="${largeId}"]`)
      if (!smallTab || !largeTab) throw new Error('Expected both tabs')
      smallTab.click()
      return new Promise(resolve => requestAnimationFrame(() => {
        largeTab.click()
        requestAnimationFrame(() => requestAnimationFrame(() => {
          resolve(document.querySelector('.document-body')?.getAttribute('data-document-id'))
        }))
      }))
    }, { smallId, largeId })
    expect(documentAfterRapidClicks).toBe(largeId)
    await expect(largeTab).toHaveAttribute('aria-current', 'true')

    await smallTab.click()
    await expect(documentBody).toHaveAttribute('data-document-id', smallId)
    const layoutWidth = () => page.locator(scrollSelector).evaluate(element => (element as HTMLElement).offsetWidth)
    const previousWidth = await layoutWidth()
    await app.evaluate(({ BrowserWindow }) => {
      const [window] = BrowserWindow.getAllWindows()
      const [width, height] = window.getContentSize()
      window.setContentSize(width + 120, height)
    })
    await expect.poll(layoutWidth).not.toBe(previousWidth)
    await largeTab.click()
    await expect(documentBody).toHaveAttribute('data-document-id', largeId)
    await expect(documentPage).not.toHaveClass(/mu-defer-block-layout/)
  } finally {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => {})
    rmSync(directory, { recursive: true, force: true })
  }
})
