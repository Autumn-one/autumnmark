import { expect, test, type Page } from '@playwright/test'
import type { IFileState } from '../../src/shared/types/files'
import type * as CodeMirror from '@/codeMirror'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { enterSourceMode, isolateGestureInput, launchElectron, launchWithMarkdown, openProjectFolder, sendIpcToRenderer, showOutline, waitForEditor, waitForMenuReady } from './helpers'

test('large split documents render a source viewport and retain preview blocks during edits', async() => {
  const markdown = Array.from({ length: 650 }, (_, i) =>
    `## Section ${i}\n\nBody ${i} with a consistent paragraph width for comparing both scroll positions.`
  ).join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'en', autoSave: false, editorLayout: 'split' }
  })
  try {
    const source = page.locator('.source-code .CodeMirror')
    const preview = page.getByRole('region', { name: 'Markdown preview' })
    const rendered = preview.locator('h2').filter({ hasText: 'Section 320' })
    await expect(preview.locator('h2').filter({ hasText: 'Section 0' })).toBeVisible()
    const rail = page.locator('.large-file-scrollbar')
    await rail.evaluate((element, fraction) => {
      element.scrollTop = fraction * (element.scrollHeight - element.clientHeight)
    }, markdown.indexOf('## Section 320') / markdown.length)
    const scrollToHeading = () => rendered.evaluate(async el => {
      const viewport = el.closest('.split-preview')
      if (!viewport) throw new Error('No preview viewport')
      // A long jump can change estimated heights when the destination's blocks enter the viewport.
      let stableFrames = 0
      for (let frame = 0; frame < 16; frame++) {
        const offset = el.getBoundingClientRect().top - viewport.getBoundingClientRect().top
        if (Math.abs(offset) < 2) {
          if (++stableFrames === 2) return
        } else {
          stableFrames = 0
          viewport.scrollTop += offset
        }
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      }
      throw new Error('The heading did not settle at the top of the preview')
    })
    await expect(rendered).toBeAttached()
    await expect(page.locator('.editor-component > .mu-container > *')).toHaveCount(1)
    await expect.poll(() => source.locator('.CodeMirror-line').count()).toBeLessThan(200)
    await scrollToHeading()
    await rendered.evaluate(el => el.setAttribute('data-test-retained', 'true'))
    await expect(source.locator('.CodeMirror-line').filter({ hasText: '## Section 320' })).toBeAttached()

    await source.evaluate(el => {
      const cm = (el as Element & { CodeMirror?: CodeMirror.Editor }).CodeMirror
      if (!cm) throw new Error('No source editor')
      const line = cm.getValue().split('\n').indexOf('## Section 320')
      if (line < 0) throw new Error('Expected the section in the active source window')
      cm.replaceRange('## Inserted heading\n\n', { line, ch: 0 })
    })
    await expect(preview.locator('h2').filter({ hasText: 'Inserted heading' })).toBeAttached()
    await expect(rendered).toHaveAttribute('data-test-retained', 'true')
    await scrollToHeading()

    const sourceTop = await source.evaluate(el => el.querySelector('.CodeMirror-scroll')?.scrollTop ?? 0)
    expect(sourceTop).toBeGreaterThan(0)
    const previewPosition = await rendered.evaluate(el => {
      const viewport = el.closest('.split-preview')
      if (!viewport) throw new Error('No preview viewport')
      return { top: viewport.scrollTop, headingOffset: el.getBoundingClientRect().top - viewport.getBoundingClientRect().top }
    })
    expect(previewPosition.top).toBeGreaterThan(0)
    const originalId = await page.locator('.document-body').getAttribute('data-document-id')
    if (!originalId) throw new Error('Expected the original document ID')
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# Short tab\n')
    await expect(preview.getByRole('heading', { name: 'Short tab' })).toBeVisible()
    await expect(source.locator('.CodeMirror-line').filter({ hasText: '# Short tab' })).toBeVisible()
    const firstVisiblePreview = await page.locator('.tabs-container > li').first().evaluate(async(tab, id) => {
      if (!(tab instanceof HTMLElement)) throw new Error('Expected the original tab')
      tab.click()
      for (let frame = 0; frame < 60; frame++) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
        const body = document.querySelector('.document-body')
        const viewport = body?.querySelector<HTMLElement>('.split-preview')
        if (body?.getAttribute('data-document-id') === id && viewport?.closest('[aria-busy="false"]')) {
          const heading = [...viewport.querySelectorAll('h2')].find(heading => heading.textContent?.includes('Section 320'))
          return {
            top: viewport.scrollTop,
            headingOffset: heading ? heading.getBoundingClientRect().top - viewport.getBoundingClientRect().top : null
          }
        }
      }
      throw new Error('The preview did not become visible')
    }, originalId)
    expect(firstVisiblePreview.top).toBeGreaterThan(0)
    expect(firstVisiblePreview.headingOffset).not.toBeNull()
    expect(Math.abs((firstVisiblePreview.headingOffset ?? Infinity) - previewPosition.headingOffset)).toBeLessThan(10)
    await expect(rendered).toBeAttached()
    await expect.poll(() => source.evaluate(el => el.querySelector('.CodeMirror-scroll')?.scrollTop ?? 0)).toBeGreaterThan(sourceTop - 100)

    await sendIpcToRenderer(app, 'mt::user-preference', { editorLayout: 'wysiwyg' })
    const inserted = page.locator('.editor-component h2').filter({ hasText: 'Inserted heading' })
    await expect(inserted).toBeAttached()
    await sendIpcToRenderer(app, 'mt::editor-edit-action', 'undo')
    await expect(inserted).toHaveCount(0)
    await expect(page.locator('.editor-component h2').filter({ hasText: 'Section 320' })).toBeAttached()
  } finally {
    await app.close()
  }
})

test('rapid switches between short drafts show the final body on the next frame without rebuilding the toolbar', async() => {
  const { app, page } = await launchWithMarkdown('# Initial\n', {
    preferences: { topFormatToolbarExpanded: true, autoSave: false },
    windowLayout: { showTabBar: true }
  })
  try {
    await waitForMenuReady(app)
    for (let i = 1; i <= 6; i++) await sendIpcToRenderer(app, 'mt::new-untitled-tab', false, '# Draft ' + i + '\n')
    const tabs = page.locator('.tabs-container > li')
    await expect(tabs).toHaveCount(7)
    const samples = await page.evaluate(async() => {
      const toolbar = document.querySelector('.top-format-toolbar')
      const list = document.querySelectorAll<HTMLElement>('.tabs-container > li')
      const samples = []
      for (const index of [1, 2, 3, 4, 5, 6, 1, 4]) {
        if (index === 4) {
          list[5].click()
          list[2].click()
        }
        list[index].click()
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
        const body = document.querySelector<HTMLElement>('.document-body')
        samples.push({
          selected: list[index].getAttribute('aria-current') === 'true' && body?.dataset.documentId === list[index].dataset.id,
          ready: !body?.inert && !document.querySelector('.document-loading') &&
            body?.querySelector('.editor-component h1')?.textContent?.includes('Draft ' + index),
          retained: !!toolbar && toolbar === document.querySelector('.top-format-toolbar')
        })
      }
      return samples
    })
    for (const sample of samples) expect(sample).toEqual({ selected: true, ready: true, retained: true })
  } finally {
    await app.close()
  }
})

for (const from of ['tab bar', 'opened files']) {
  test(`pressing in the ${from} prepares a large document before click and displays it on the first frame`, async() => {
    const { app, page, filePath } = await launchWithMarkdown('# Original\n', {
      windowLayout: { showTabBar: true }
    })
    try {
      await waitForMenuReady(app)
      if (from === 'opened files') await openProjectFolder(app, page, path.dirname(filePath), filePath)
      const tabs = page.locator('.tabs-container > li')
      await sendIpcToRenderer(app, 'mt::new-untitled-tab', false, 'Neighbor')
      await sendIpcToRenderer(app, 'mt::new-untitled-tab', false, '## Press target\n\nParagraph for the viewport.\n\n'.repeat(1600))
      await expect(tabs).toHaveCount(3)
      const id = await tabs.last().getAttribute('data-id')
      const target = from === 'tab bar' ? tabs.last() : page.locator(`.opened-files-list .opened-file[data-id="${id}"]`)
      await expect(target).toBeVisible()
      await target.evaluate(element => {
        Reflect.set(globalThis, '__AUTUMNMARK_TAB_PERF__', true)
        // Isolate the press from the optional 30 ms hover path even on a busy runner.
        element.addEventListener('pointerenter', event => event.stopImmediatePropagation(), { capture: true })
        element.addEventListener('click', () => requestAnimationFrame(() => {
          const body = document.querySelector<HTMLElement>('.document-body')
          Reflect.set(globalThis, 'firstTabFrame', {
            id: body?.dataset.documentId,
            selected: element.getAttribute('aria-current'),
            ready: !body?.inert && !document.querySelector('.document-loading') &&
              body?.querySelector('.editor-component h2')?.textContent?.includes('Press target')
          })
        }), { once: true })
      })
      await target.hover()
      const mark = 'mt:tab-prewarm:' + id
      expect(await page.evaluate(mark => performance.getEntriesByName(mark).length, mark)).toBe(0)
      await page.mouse.down()
      await page.waitForFunction(mark => performance.getEntriesByName(mark).length > 0, mark)
      await expect(tabs.first()).toHaveAttribute('aria-current', 'true')
      await expect(page.locator('.editor-component h1')).toContainText('Original')
      await expect(page.locator('.document-loading')).toHaveCount(0)
      await page.mouse.up()
      await expect.poll(() => page.evaluate(() => Reflect.get(globalThis, 'firstTabFrame')))
        .toEqual({ id, selected: 'true', ready: true })
    } finally {
      await app.close()
    }
  })
}

for (const { press, sidebar } of [{ press: true, sidebar: false }, { press: false, sidebar: true }]) {
  test(`hover prepares a detached first screen for a ${sidebar ? 'short sidebar' : 'paged'} tab until ${press ? 'press' : 'click'}`, async() => {
    const files = ['active', 'neighbor', 'target'].map(name => {
      const file = test.info().outputPath(name + '.md')
      const paragraphs = 'A **formatted** paragraph with [a link](#heading).\n\n'
      const lead = name === 'target' ? '- One\n- Two\n\n1. Step\n\n> Price $100\n\n---\n\n- [ ] Task\n\n' : ''
      writeFileSync(file, '# ' + name + '\n\n' + lead + paragraphs.repeat(!sidebar && name === 'target' ? 12000 : 3))
      return file
    })
    const { app, page } = await launchElectron(files, {
      preferences: { language: 'en', autoSave: false, openFilesInNewWindow: false, switchTabOnPress: press },
      windowLayout: { showTabBar: true }
    })
    try {
      await waitForMenuReady(app)
      if (sidebar) await openProjectFolder(app, page, path.dirname(files[0]), files[0])
      const tabs = page.locator('.tabs-container > li')
      await tabs.filter({ hasText: 'active.md' }).click()
      await expect(page.locator('.editor-component h1')).toContainText('active')
      await isolateGestureInput(app, page)
      const target = tabs.filter({ hasText: 'target.md' })
      const id = await target.getAttribute('data-id')
      const entry = sidebar ? page.locator(`.opened-files-list .opened-file[data-id="${id}"]`) : target
      await page.evaluate(() => Reflect.set(window, '__AUTUMNMARK_TAB_PERF__', true))
      const prepared = (count: number) => page.waitForFunction(({ id, count }) =>
        ['built', 'paused'].reduce((total, stage) =>
          total + performance.getEntriesByName(`mt:tab-hover:${stage}:${id}`).length, 0) >= count,
      { id, count }, { timeout: 5000 })
      await entry.hover()
      await prepared(1)
      await expect(page.locator('.editor-component h1')).toContainText('active')
      await expect(page.locator('.editor-component .mu-container')).toHaveCount(1)
      await entry.locator('button.close-icon').hover()
      await page.waitForFunction(id => performance.getEntriesByName('mt:tab-hover:disposed:' + id).length > 0, id)
      await expect(page.locator('.editor-component h1')).toContainText('active')
      await page.mouse.move(2, 2)
      await entry.hover()
      await prepared(2)
      await page.mouse.down()
      if (!press) await expect(page.locator('.editor-component h1')).toContainText('active')
      await page.mouse.up()
      await expect(page.locator('.editor-component h1')).toContainText('target')
      await page.waitForFunction(id => Reflect.get(window, '__tabSwitchPerfSamples')?.at(-1)?.toId === id, id)
      const sample = await page.evaluate(() => Reflect.get(window, '__tabSwitchPerfSamples').at(-1))
      expect(sample.trigger).toBe(press ? 'press' : 'click')
      expect(['dom', 'partial-dom']).toContain(sample.speculationStage)
      await expect(page.locator('.editor-component')).toContainText('$100')
      expect(await page.evaluate(id => performance.getEntriesByName('mt:tab-hover:disposed:' + id).length, id)).toBe(1)
    } finally {
      await app.close()
    }
  })
}

test('adopts a table and paragraphs on both sides of a deferred formula in document order', async() => {
  const { app, page } = await launchWithMarkdown('# Original\n', {
    windowLayout: { showTabBar: true }, preferences: { switchTabOnPress: false }
  })
  try {
    await waitForMenuReady(app)
    const markdown = '# Mixed\n\nLeft\n\n$x^2$\n\n| A | B |\n| --- | --- |\n| cell | text |\n\nRight\n'
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', false, markdown)
    const tabs = page.locator('.tabs-container > li')
    await expect(tabs).toHaveCount(2)
    await isolateGestureInput(app, page)
    await page.evaluate(() => Reflect.set(window, '__AUTUMNMARK_TAB_PERF__', true))
    const target = tabs.last()
    const id = await target.getAttribute('data-id')
    await target.hover()
    await page.waitForFunction(id => performance.getEntriesByName('mt:tab-hover:built:' + id).length > 0 ||
      performance.getEntriesByName('mt:tab-hover:paused:' + id).length > 0, id, { timeout: 5000 })
    const editor = page.locator('.editor-component')
    await expect(editor.locator('h1')).toContainText('Original')
    await expect(editor.locator('table, .katex')).toHaveCount(0)
    await target.click()
    await page.waitForFunction(id => Reflect.get(window, '__tabSwitchPerfSamples')?.at(-1)?.toId === id, id)
    expect(await page.evaluate(() => Reflect.get(window, '__tabSwitchPerfSamples').at(-1).speculationStage)).toBe('partial-dom')
    await expect(editor.locator('.katex')).toHaveCount(1)
    await expect(editor.locator('table')).toContainText('cell')
    await expect(editor).toContainText(/Left[\s\S]*cell[\s\S]*Right/)
  } finally {
    await app.close()
  }
})

test('hovering a media document leaves remote images alone and can switch directly to its source', async() => {
  const { app, page } = await launchWithMarkdown('# Original\n', { windowLayout: { showTabBar: true } })
  try {
    await waitForMenuReady(app)
    const requests: string[] = []
    await page.route('https://images.invalid/**', route => {
      requests.push(route.request().url())
      return route.abort()
    })
    const markdown = '# Media\n\n![media](https://images.invalid/not-requested.png)\n\n' +
      'A paragraph with an **emphasized** word.\n\n'.repeat(4000)
    const tabs = page.locator('.tabs-container > li')
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', false, '# Next')
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', false, markdown)
    await expect(tabs).toHaveCount(3)
    await isolateGestureInput(app, page)
    const id = await tabs.last().getAttribute('data-id')
    await page.evaluate(() => Reflect.set(window, '__AUTUMNMARK_TAB_PERF__', true))
    await tabs.last().hover()
    const mark = 'mt:tab-prewarm:' + id
    await page.waitForFunction(mark => performance.getEntriesByName(mark).length > 0, mark, { timeout: 5000 })
    await page.waitForFunction(id => performance.now() - performance.getEntriesByName('mt:tab-hover:started:' + id)[0].startTime > 150, id)
    await expect(page.locator('.editor-component h1')).toContainText('Original')
    expect(requests).toEqual([])
    // The surrounding heading and paragraphs are safe even though the image is not.
    await page.waitForFunction(id => performance.getEntriesByName('mt:tab-hover:built:' + id).length > 0 ||
      performance.getEntriesByName('mt:tab-hover:paused:' + id).length > 0, id, { timeout: 5000 })
    expect(requests).toEqual([])
    await page.mouse.move(2, 2)
    await enterSourceMode(page, app)
    await page.evaluate(mark => performance.clearMarks(mark), mark)
    await tabs.last().hover()
    await page.waitForFunction(mark => performance.getEntriesByName(mark).length > 0, mark, { timeout: 5000 })
    await tabs.last().click()
    await expect(page.locator('.source-code .CodeMirror-line').first()).toContainText('# Media')
    await page.waitForFunction(id => Reflect.get(window, '__tabSwitchPerfSamples')?.at(-1)?.toId === id, id)
    expect(await page.evaluate(() => Reflect.get(window, '__tabSwitchPerfSamples').at(-1).speculationStage)).toBe('parsed')
  } finally {
    await app.close()
  }
})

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
        headingCount: document.querySelectorAll('.editor-component h2').length,
        loading: !!document.querySelector('.document-loading')
      }
    })
    expect(firstFrame).toMatchObject({ selected: 'true', documentId: id, hasContent: true, loading: false })
    expect(firstFrame.headingCount).toBeLessThan(20)
  } finally {
    await app.close()
  }
})

test('buffered tabs share one outline worker and release it with the last index', async() => {
  const names = ['First', 'Second', 'Third']
  const files = [...names, 'Short'].map(name => {
    const file = test.info().outputPath(name + '.md')
    const body = name === 'Short' ? '' : 'Paragraph between two headings.\n\n'.repeat(16000)
    writeFileSync(file, '# ' + name + '\n\n' + body + '## End of ' + name + '\n')
    return file
  })
  const { app, page } = await launchElectron(files, {
    preferences: { openFilesInNewWindow: false }, windowLayout: { showTabBar: true }
  })
  try {
    await showOutline(app, page)
    const labels = page.locator('#sidebar-panel-outline .el-tree-node__label')
    const workerCount = () => page.workers().filter(worker => worker.url().includes('bufferedOutline.worker')).length
    const tabs = page.locator('.tabs-container > li')
    await expect(tabs).toHaveCount(files.length)
    for (const index of [0, 1, 2, 1, 0]) {
      await sendIpcToRenderer(app, 'mt::switch-tab-by-file_path', files[index])
      await expect(labels).toHaveText([names[index], 'End of ' + names[index]])
      expect(workerCount()).toBe(1)
    }
    for (const index of [0, 1, 2]) {
      await sendIpcToRenderer(app, 'mt::switch-tab-by-file_path', files[index])
      await expect(labels).toHaveText([names[index], 'End of ' + names[index]])
      await sendIpcToRenderer(app, 'mt::editor-close-tab')
      await expect(tabs).toHaveCount(3 - index)
    }
    await expect(labels).toHaveText(['Short', 'End of Short'])
    await expect.poll(workerCount).toBe(0)
  } finally {
    await app.close()
  }
})

test('returning to a viewport across a page boundary restores the same blocks in the first frame', async() => {
  const short = test.info().outputPath('short.md')
  const long = test.info().outputPath('long.md')
  writeFileSync(short, '# Short document\n')
  const paragraph = 'A regular paragraph with **bold text** and a [link](#section).\n\n'
  writeFileSync(long, '# Long document\n\n' + paragraph.repeat(66000))
  const { app, page } = await launchElectron([long, short], {
    preferences: { autoSave: false, language: 'en', openFilesInNewWindow: false },
    windowLayout: { showTabBar: true }
  })
  try {
    const tabs = page.locator('.tabs-container > li')
    const target = tabs.filter({ hasText: 'long.md' })
    await target.click()
    await expect(page.locator('.editor-component h1')).toContainText('Long document')
    await isolateGestureInput(app, page)
    const bar = page.locator('.large-file-scrollbar')
    await bar.evaluate(element => { element.scrollTop = (element.scrollHeight - element.clientHeight) / 2 })
    await expect(page.locator('.editor-component h1')).toHaveCount(0)
    await expect(page.locator('.large-file-scroll-control')).toHaveAttribute('aria-valuenow', '50')
    const before = await page.locator('.editor-component .mu-container > p').first().evaluate(block => {
      block.setAttribute('data-saved-block', '')
      return block.getBoundingClientRect().top
    })
    await tabs.filter({ hasText: 'short.md' }).click()
    await expect(page.locator('.editor-component h1')).toContainText('Short document')
    const frame = await target.evaluate(async element => {
      if (!(element instanceof HTMLElement)) throw new Error('Expected a tab')
      element.click()
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      const body = document.querySelector<HTMLElement>('.document-body')
      const block = body?.querySelector('[data-saved-block]')
      return {
        ready: !!body && body.dataset.documentId === element.dataset.id && !body.inert && !document.querySelector('.document-loading'),
        top: block?.getBoundingClientRect().top
      }
    })
    expect(frame.ready).toBe(true)
    expect(frame.top).toBeDefined()
    expect(Math.abs((frame.top ?? Infinity) - before)).toBeLessThan(2)
    await expect(page.locator('.large-file-scroll-control')).toHaveAttribute('aria-valuenow', '50')
  } finally {
    await app.close()
  }
})

test('recent Markdown windows promote a returning tab before evicting a neighbor', async() => {
  const directory = mkdtempSync(path.join(tmpdir(), 'autumnmark-recent-tabs-'))
  const files = ['first', 'second', 'third'].map(name => {
    const pathname = path.join(directory, name + '.md')
    writeFileSync(pathname, '# ' + name)
    return pathname
  })
  const { app, page } = await launchElectron(files, {
    preferences: { openFilesInNewWindow: false }, windowLayout: { showTabBar: true }
  })
  try {
    const heading = page.locator('.editor-component h1')
    await expect(heading).toBeVisible()
    const active = page.locator('.tabs-container > li[aria-current="true"]')
    const label = await active.innerText()
    const original = files.find(file => label.includes(path.basename(file)))
    const tabId = await active.getAttribute('data-id')
    if (!original || !tabId) throw new Error('Expected the initial document')
    await app.evaluate(({ ipcMain }, id) => {
      type Handler = (...args: unknown[]) => Promise<unknown>
      const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, Handler> })._invokeHandlers
      const read = handlers.get('mt::large-file::window')
      if (!read) throw new Error('Missing viewport request handler')
      let reads = 0
      Reflect.set(globalThis, 'originalReads', () => reads)
      handlers.set('mt::large-file::window', (...args) => {
        if (args[1] === id) reads++
        return read(...args)
      })
    }, tabId)
    for (const other of files.filter(file => file !== original)) {
      await sendIpcToRenderer(app, 'mt::switch-tab-by-file_path', other)
      await expect(heading).toContainText(path.basename(other, '.md'))
      await sendIpcToRenderer(app, 'mt::switch-tab-by-file_path', original)
      await expect(heading).toContainText(path.basename(original, '.md'))
    }
    expect(await app.evaluate(() => Reflect.get(globalThis, 'originalReads')())).toBe(0)
  } finally {
    await app.close()
    rmSync(directory, { recursive: true, force: true })
  }
})

async function requireColdWindow(page: Page, id: string) {
  await page.evaluate(id => {
    const root = document.querySelector('#app') as Element & {
      __vue_app__?: {
        config: { globalProperties: { $pinia: { _s: Map<string, { tabs: IFileState[] }> } } }
      }
    }
    const tab = root.__vue_app__?.config.globalProperties.$pinia._s.get('editor')?.tabs.find(file => file.id === id)
    if (!tab?.largeFileVersion || tab.largeFileEdits !== '') throw new Error('Expected a clean disk-backed tab')
    // Disk windows are keyed by file version and draft. An empty draft invalidates idle reads without changing text.
    tab.largeFileEdits = JSON.stringify({ version: tab.largeFileVersion, pages: [] })
  }, id)
}

test('opening an already listed file cancels a hover prewarm still reading pages', async() => {
  const directory = mkdtempSync(path.join(tmpdir(), 'autumnmark-prewarm-cancel-'))
  const files = ['first', 'second'].map(name => {
    const pathname = path.join(directory, name + '.md')
    writeFileSync(pathname, '# Body of ' + name + '\n\n' + 'A paragraph for the partial document window.\n\n'.repeat(8000))
    return pathname
  })
  const { app, page } = await launchElectron(files, {
    preferences: { language: 'en', autoSave: false, openFilesInNewWindow: false },
    windowLayout: { showTabBar: true }
  })
  try {
    const tabs = page.locator('.tabs-container > li')
    await expect(tabs).toHaveCount(2)
    const heading = page.locator('.editor-component h1')
    await expect(heading).toBeVisible()
    const active = await heading.textContent()
    const name = active?.includes('first') ? 'second' : 'first'
    const pathname = path.join(directory, name + '.md')
    const tab = tabs.filter({ hasText: name + '.md' })
    const id = await tab.getAttribute('data-id')
    if (!id) throw new Error('Missing target tab')
    await isolateGestureInput(app, page)
    await requireColdWindow(page, id)
    await app.evaluate(({ ipcMain }, documentId) => {
      type Handler = (...args: unknown[]) => Promise<unknown>
      const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, Handler> })._invokeHandlers
      const gates = { reads: 0, contexts: 0, hoverDone: false, releaseHover: undefined as undefined | (() => void) }
      Reflect.set(globalThis, 'tabReadGates', gates)
      const read = handlers.get('mt::large-file::window')
      const context = handlers.get('mt::large-file::context')
      if (!read || !context) throw new Error('Missing viewport request handlers')
      handlers.set('mt::large-file::window', async(...args) => {
        if (args[1] !== documentId) return read(...args)
        gates.reads++
        if (gates.reads !== 1) return read(...args)
        await new Promise<void>(resolve => { gates.releaseHover = resolve })
        const result = await read(...args)
        gates.hoverDone = true
        return result
      })
      handlers.set('mt::large-file::context', (...args) => {
        if (args[1] === documentId) gates.contexts++
        return context(...args)
      })
    }, id)
    await tab.hover()
    await expect.poll(() => app.evaluate(() => !!Reflect.get(globalThis, 'tabReadGates').releaseHover)).toBe(true)
    await sendIpcToRenderer(app, 'mt::switch-tab-by-file_path', pathname)
    await expect(heading).toContainText('Body of ' + name)
    await app.evaluate(() => Reflect.get(globalThis, 'tabReadGates').releaseHover())
    await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'tabReadGates').hoverDone)).toBe(true)
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    expect(await app.evaluate(() => Reflect.get(globalThis, 'tabReadGates').contexts)).toBe(1)
    await expect(page.locator('.document-loading')).toBeHidden()
  } finally {
    await app.close()
    rmSync(directory, { recursive: true, force: true })
  }
})

test('split tabs prewarm the preview and activate both panes together', async() => {
  const { app, page } = await launchWithMarkdown('# Current tab\n', {
    preferences: { language: 'en', editorLayout: 'split' },
    windowLayout: { showTabBar: true }
  })
  try {
    const tabs = page.locator('.tabs-container > li')
    const original = tabs.first()
    const preview = page.getByRole('region', { name: 'Markdown preview' })
    await expect(preview.getByRole('heading', { name: 'Current tab' })).toBeVisible()
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', false, '# Adjacent tab\n')
    await expect(tabs).toHaveCount(2)

    const section = `## Large split tab\n\n${'Paragraph with **formatting** for both panes. '.repeat(9)}\n\n`
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', false, section.repeat(180))
    await expect(tabs).toHaveCount(3)
    const target = tabs.last()
    const id = await target.getAttribute('data-id')
    if (!id) throw new Error('Expected a large tab ID')

    const cancelled = await target.evaluate(async tab => {
      const current = document.querySelector<HTMLElement>('.tabs-container > li[aria-current]')
      if (!(tab instanceof HTMLElement) || !current) throw new Error('Expected both tabs')
      const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      tab.click()
      await frame()
      const loading = !!document.querySelector('.document-loading')
      const outgoing = document.querySelector('.document-body')?.getAttribute('data-document-id')
      current.click()
      await frame()
      return { loading, stayedOnOriginal: outgoing === current.dataset.id }
    })
    expect(cancelled).toEqual({ loading: true, stayedOnOriginal: true })
    await expect(original).toHaveAttribute('aria-current', 'true')
    await expect(page.locator('.document-loading')).toHaveCount(0)

    await isolateGestureInput(app, page)
    await page.evaluate(() => {
      (globalThis as { __AUTUMNMARK_TAB_PERF__?: boolean }).__AUTUMNMARK_TAB_PERF__ = true
    })
    await target.hover()
    await page.waitForFunction(id => performance.getEntriesByName(`mt:tab-prewarm:${id}`, 'mark').length > 0, id)
    await page.waitForFunction(id => ['built', 'paused'].some(stage =>
      performance.getEntriesByName(`mt:tab-hover:${stage}:${id}`).length > 0), id, { timeout: 5000 })
    const firstFrame = await target.evaluate(async tab => {
      if (!(tab instanceof HTMLElement)) throw new Error('Expected an HTML tab')
      tab.click()
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      return {
        documentId: document.querySelector('.document-body')?.getAttribute('data-document-id'),
        source: document.querySelector('.source-virtual .CodeMirror-line')?.textContent?.trim(),
        preview: document.querySelector('.split-preview-pane[aria-busy="false"] h2')?.textContent?.includes('Large split tab'),
        loading: !!document.querySelector('.document-loading')
      }
    })
    expect(firstFrame).toEqual({ documentId: id, source: '## Large split tab', preview: true, loading: false })
    await page.waitForFunction(id => Reflect.get(window, '__tabSwitchPerfSamples')?.at(-1)?.toId === id, id)
    expect(['dom', 'partial-dom']).toContain(await page.evaluate(() => Reflect.get(window, '__tabSwitchPerfSamples').at(-1).speculationStage))
    expect(await page.evaluate(id => performance.getEntriesByName('mt:tab-hover:disposed:' + id).length, id)).toBe(0)

    await sendIpcToRenderer(app, 'mt::switch-tab-by-index', 0)
    await expect(preview.getByRole('heading', { name: 'Current tab' })).toBeVisible()
    await preview.locator('.mu-container').evaluate((element, tabId) => {
      const block = element as HTMLElement & { __MUYA_BLOCK__?: { muya: { evictDocument(id: string): void } } }
      if (!block.__MUYA_BLOCK__) throw new Error('Expected the preview engine')
      block.__MUYA_BLOCK__.muya.evictDocument(tabId)
    }, id)
    const sourceInput = page.locator('.source-code .cm-content')
    await sourceInput.focus()
    await sendIpcToRenderer(app, 'mt::switch-tab-by-index', 2)
    await expect(page.locator('.split-preview-pane')).toHaveAttribute('aria-busy', 'false')
    const headings = preview.getByRole('heading', { name: 'Large split tab' })
    await expect(headings.first()).toBeVisible()
    expect(await headings.count()).toBeLessThan(20)
    await expect(sourceInput).toBeFocused()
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
  writeFileSync(largePath, Array.from({ length: 55 }, (_, index) =>
    section.replace('## Section', `## Section ${index}`)).join('\n'))
  writeFileSync(smallPath, 'Small document\n\n'.repeat(1000))
  const { app, page } = await launchElectron([smallPath, largePath], { windowLayout: { showTabBar: true },
    verifiedStar: true,
    preferences: { openFilesInNewWindow: false, language: 'en', theme: 'liquid-glass-light', followSystemTheme: false }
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

    await sendIpcToRenderer(app, 'mt::glass::status', { surface: 'refraction', enabled: true, density: 0 })
    await expect(page.locator('html')).toHaveAttribute('data-glass-surface', 'refraction')
    await expect(documentBody).toHaveAttribute('data-document-id', smallId)
    await requireColdWindow(page, largeId)
    const interrupted = await page.evaluate(async({ largeId, smallId }) => {
      const tab = document.querySelector<HTMLElement>(`.tabs-container > li[data-id="${largeId}"]`)
      const small = document.querySelector<HTMLElement>(`.tabs-container > li[data-id="${smallId}"]`)
      const body = document.querySelector('.document-body')
      if (!tab || !small || !body) throw new Error('Expected both tabs and the editor')
      const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      const isLoading = () => !!document.querySelector('.document-loading')

      tab.click()
      await frame()
      const opening = document.querySelector('.document-opening')
      if (!opening) throw new Error('Expected a cold tab switch')
      const firstFrame = {
        selected: tab.getAttribute('aria-current'),
        documentId: body.getAttribute('data-document-id'),
        loading: opening.textContent?.trim(),
        background: getComputedStyle(opening).backgroundColor,
        outgoingOpacity: getComputedStyle(body).opacity,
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
      background: 'rgba(0, 0, 0, 0)',
      outgoingOpacity: '0',
      editorInert: true
    })
    expect(interrupted.wasBuilding).toBe(true)
    expect(interrupted.after).toEqual({ documentId: smallId, loading: false })
    await expect(documentBody).toHaveCSS('opacity', '1')

    const viewport = page.locator('.editor-component.mu-editor')
    const tables = viewport.locator('table')
    await largeTab.click()
    await expect(tables.first()).toBeInViewport()
    expect(await tables.count()).toBeLessThan(8)
    await expect(page.locator('.document-loading')).toHaveCount(0)
    await expect(documentBody).toHaveCSS('opacity', '1')

    const rail = page.locator('.large-file-scrollbar')
    await rail.evaluate(element => {
      element.scrollTop = 0.4 * (element.scrollHeight - element.clientHeight)
    })
    await expect(viewport.locator('h2').filter({ hasText: 'Section 0' })).toHaveCount(0)
    const readingPosition = () => viewport.evaluate(element => {
      const viewportTop = element.getBoundingClientRect().top
      const headings = [...element.querySelectorAll('h2')]
      const heading = headings.find(heading => heading.getBoundingClientRect().bottom > viewportTop) ?? headings[0]
      if (!heading) return null
      return { name: heading.textContent, offset: heading.getBoundingClientRect().top - viewportTop }
    })
    await expect.poll(readingPosition).not.toBeNull()
    const position = await readingPosition()
    if (!position) throw new Error('Expected a heading near the reading position')

    await smallTab.click()
    await expect(documentBody).toHaveAttribute('data-document-id', smallId)
    await expect(viewport).toContainText('Small document')
    const firstFrame = await largeTab.evaluate(async tab => {
      if (!(tab instanceof HTMLElement)) throw new Error('Expected an HTML tab')
      tab.click()
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      return {
        documentId: document.querySelector('.document-body')?.getAttribute('data-document-id'),
        tables: document.querySelectorAll('.editor-component table').length,
        loading: !!document.querySelector('.document-loading')
      }
    })
    expect(firstFrame).toMatchObject({ documentId: largeId, loading: false })
    expect(firstFrame.tables).toBeGreaterThan(0)
    expect(firstFrame.tables).toBeLessThan(8)
    await expect.poll(readingPosition).toMatchObject({ name: position.name })
    await expect.poll(async() => Math.abs(((await readingPosition())?.offset ?? Infinity) - position.offset)).toBeLessThan(35)

  } finally {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => {})
    rmSync(directory, { recursive: true, force: true })
  }
})

for (const { extension, saved } of [
  { extension: '.md', saved: false },
  { extension: '.md', saved: true },
  { extension: '.txt', saved: false },
  { extension: '.txt', saved: true }
]) {
  test(`edited paragraphs remain visible after returning to a ${saved ? 'saved' : 'dirty'} ${extension} tab (#53)`, async() => {
    const directory = mkdtempSync(path.join(tmpdir(), 'autumnmark-issue-53-'))
    const firstPath = path.join(directory, 'first' + extension)
    const secondPath = path.join(directory, 'second' + extension)
    writeFileSync(firstPath, '# First\n\nOriginal paragraph.\n')
    writeFileSync(secondPath, '# Second\n\nOther document.\n')
    const { app, page } = await launchElectron([firstPath, secondPath], {
      preferences: { language: 'en', autoSave: false, openFilesInNewWindow: false },
      windowLayout: { showTabBar: true }
    })
    try {
      await waitForMenuReady(app)
      const tabs = page.locator('.tabs-container > li')
      await expect(tabs).toHaveCount(2)
      const firstTab = tabs.filter({ hasText: 'first' + extension })
      const secondTab = tabs.filter({ hasText: 'second' + extension })
      const firstId = await firstTab.getAttribute('data-id')
      const secondId = await secondTab.getAttribute('data-id')
      if (!firstId || !secondId) throw new Error('Expected tab IDs')
      await firstTab.click()
      const documentBody = page.locator('.document-body')
      await expect(documentBody).toHaveAttribute('data-document-id', firstId)
      const editor = page.locator('.editor-component')
      const original = editor.locator('.mu-paragraph-content').filter({ hasText: 'Original paragraph.' })
      await expect(original).toBeVisible()
      await page.evaluate(() => {
        (globalThis as { __AUTUMNMARK_TAB_PERF__?: boolean }).__AUTUMNMARK_TAB_PERF__ = true
      })
      await original.click()
      await page.keyboard.press('End')
      await page.keyboard.press('Enter')
      await page.keyboard.insertText('Added first paragraph.')
      await page.keyboard.press('Enter')
      await page.keyboard.insertText('Added second paragraph.')
      await expect(editor.getByText('Added first paragraph.', { exact: true })).toBeVisible()
      await expect(editor.getByText('Added second paragraph.', { exact: true })).toBeVisible()
      if (saved) {
        await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
        await expect.poll(() => readFileSync(firstPath, 'utf8')).toContain('Added second paragraph.')
        await expect(firstTab).not.toHaveClass(/unsaved/)
      } else {
        await expect(firstTab).toHaveClass(/unsaved/)
      }

      await secondTab.click()
      await expect(documentBody).toHaveAttribute('data-document-id', secondId)
      await expect(editor.getByText('Other document.', { exact: true })).toBeVisible()
      if (!saved) {
        await page.evaluate(id => performance.clearMarks(`mt:tab-prewarm:${id}`), firstId)
        await firstTab.hover()
        await page.waitForFunction(id => performance.getEntriesByName(`mt:tab-prewarm:${id}`, 'mark').length > 0, firstId)
      }
      await firstTab.click()
      await expect(documentBody).toHaveAttribute('data-document-id', firstId)
      await expect(original).toBeVisible()
      await expect(editor.getByText('Added first paragraph.', { exact: true })).toBeVisible()
      await expect(editor.getByText('Added second paragraph.', { exact: true })).toBeVisible()
      const visibleParagraphs = await editor.locator('.mu-paragraph-content').allTextContents()
      const originalIndex = visibleParagraphs.findIndex(text => text.trim() === 'Original paragraph.')
      const firstIndex = visibleParagraphs.findIndex(text => text.trim() === 'Added first paragraph.')
      const secondIndex = visibleParagraphs.findIndex(text => text.trim() === 'Added second paragraph.')
      expect(originalIndex).toBeGreaterThanOrEqual(0)
      expect(firstIndex).toBeGreaterThan(originalIndex)
      expect(secondIndex).toBeGreaterThan(firstIndex)
      if (saved) await expect(firstTab).not.toHaveClass(/unsaved/)
      else await expect(firstTab).toHaveClass(/unsaved/)
    } finally {
      await app.close()
      rmSync(directory, { recursive: true, force: true })
    }
  })
}
