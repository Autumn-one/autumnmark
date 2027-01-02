import { expect, test } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import type { TabSwitchSample } from '@/services/tabSwitchPerf'
import { clickMenuById, enterSourceMode, launchElectron, openProjectFolder, waitForEditor, waitForMenuReady } from './helpers'

const launch = async(press = false, layout = 'wysiwyg', wrapped = false, names = ['alpha', 'beta', 'gamma']) => {
  const root = test.info().outputPath('tabs')
  await mkdir(root, { recursive: true })
  const files = await Promise.all(names.map(async name => {
    const file = test.info().outputPath('tabs', name + '.md')
    const lines = wrapped
      ? Array.from({ length: 18 }, (_, index) => 'Row ' + index + ' ' + 'a wrapped source line '.repeat(16) + '\n').join('')
      : 'More **text** and a [link](#end).\n\n'.repeat(90)
    await writeFile(file, '# ' + name + '\n\n' + name + ' content\n\n' + lines + '## End\n')
    return file
  }))
  const { app, page } = await launchElectron(files, {
    preferences: { autoSave: false, language: 'en', switchTabOnPress: press, openFilesInNewWindow: false, editorLayout: layout },
    windowLayout: { showTabBar: true }
  })
  await waitForMenuReady(app)
  await page.evaluate(() => { Reflect.set(window, '__AUTUMNMARK_TAB_PERF__', true) })
  const tab = (name: string) => page.locator('.tabs-container > li', { hasText: name + '.md' })
  return { app, page, tab, files, root }
}

test('round trips reuse the active slice without locking the body and save the first keystroke to its owner', async() => {
  const { app, page, tab, files } = await launch()
  try {
    await waitForEditor(page)
    const session = await page.context().newCDPSession(page)
    const heapBefore = await session.send('Runtime.getHeapUsage')
    const editor = page.locator('.editor-component.mu-editor')
    await tab('alpha').click()
    await editor.locator('.mu-paragraph-content').first().click()
    await page.keyboard.press('End')
    const paragraph = await editor.locator('.mu-paragraph-content').first().elementHandle()
    for (const name of ['beta', 'gamma', 'alpha']) {
      await tab(name).click()
      await expect(editor.locator('h1')).toContainText(name)
    }
    await page.evaluate(() => {
      const body = document.querySelector('.document-body')
      if (!body) throw new Error('Missing document container')
      const transitions: string[] = []
      const observer = new MutationObserver(records => {
        for (const change of records) {
          if (change.attributeName === 'inert' || change.oldValue?.includes('awaiting-mount')) transitions.push(change.attributeName ?? '')
        }
      })
      observer.observe(body, { attributes: true, attributeFilter: ['inert', 'class'], attributeOldValue: true })
      Reflect.set(window, 'tabTransitions', transitions)
    })
    const samples: TabSwitchSample[] = []
    for (const name of ['beta', 'gamma', 'alpha', 'beta', 'alpha']) {
      await tab(name).click()
      const id = await tab(name).getAttribute('data-id')
      await page.waitForFunction(id => Reflect.get(window, '__tabSwitchPerfSamples')?.at(-1)?.toId === id, id)
      samples.push(await page.evaluate(() => Reflect.get(window, '__tabSwitchPerfSamples').at(-1)))
      await expect(editor.locator('h1')).toContainText(name)
      await expect(page.locator('.mu-container')).toHaveCount(1)
    }
    expect(await page.evaluate(() => Reflect.get(window, 'tabTransitions'))).toEqual([])
    expect(await paragraph.evaluate(node => node.isConnected)).toBe(true)
    const heapAfter = await session.send('Runtime.getHeapUsage')
    const renderedHits = samples.filter(sample => sample.cache === 'rendered').length
    console.log(JSON.stringify({
      renderedHits, switches: samples.length, mountedMs: samples.map(sample => Math.round(sample.mountedMs)),
      retainedNodes: samples.at(-1)?.retainedNodes, heapDeltaBytes: heapAfter.usedSize - heapBefore.usedSize
    }))
    expect(renderedHits).toBe(samples.length)
    await tab('gamma').click()
    await tab('alpha').click()
    await page.keyboard.type('X')
    await expect(editor.locator('.mu-paragraph-content').first()).toHaveText('alpha contentX')
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(() => readFile(files[0], 'utf8')).toContain('alpha contentX')
    expect(await readFile(files[2], 'utf8')).not.toContain('contentX')
    await tab('beta').click()
    await tab('alpha').click()
    await expect(editor.locator('.mu-paragraph-content').first()).toHaveText('alpha contentX')
    await expect(editor).toBeFocused()
    await page.keyboard.press('ControlOrMeta+z')
    await expect(editor.locator('.mu-paragraph-content').first()).toHaveText('alpha content')
  } finally {
    await app.close()
  }
})

test('five small Markdown tabs retain their viewports including built-in block icons', async() => {
  const names = ['alpha', 'beta', 'gamma', 'delta', 'epsilon']
  const { app, page, tab } = await launch(false, 'wysiwyg', false, names)
  try {
    await waitForEditor(page)
    for (const name of names) {
      await tab(name).click()
      await expect(page.locator('.editor-component h1')).toContainText(name)
    }
    for (const name of names) {
      const id = await tab(name).getAttribute('data-id')
      await tab(name).click()
      await page.waitForFunction(id => Reflect.get(window, '__tabSwitchPerfSamples')?.at(-1)?.toId === id, id)
      expect(await page.evaluate(() => Reflect.get(window, '__tabSwitchPerfSamples').at(-1).cache)).toBe('rendered')
      await expect(page.locator('.editor-component h1')).toContainText(name)
    }
  } finally {
    await app.close()
  }
})

test('press activation survives a canceled drag and does not swallow a double click', async() => {
  const { app, page, tab, root, files } = await launch(true)
  try {
    await waitForEditor(page)
    await tab('beta').hover()
    await page.mouse.down()
    await expect(tab('beta')).toHaveAttribute('aria-current', 'true')
    await expect(page.locator('.editor-component h1')).toContainText('beta')
    const to = await tab('gamma').boundingBox()
    if (!to) throw new Error('Missing drag destination')
    await page.mouse.move(to.x + 12, to.y + 10, { steps: 5 })
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await expect(tab('beta')).toHaveAttribute('aria-current', 'true')
    await tab('alpha').click()
    await tab('gamma').click()
    await expect(page.locator('.tabs-container > li')).toHaveCount(3)
    await tab('beta').dblclick()
    await expect(tab('beta')).toHaveCount(0)
    await openProjectFolder(app, page, root, files[0])
    await tab('alpha').click()
    const id = await tab('gamma').getAttribute('data-id')
    await page.locator(`.opened-files-list .opened-file[data-id="${id}"]`).hover()
    await page.mouse.down()
    await expect(tab('gamma')).toHaveAttribute('aria-current', 'true')
    await page.mouse.up()
    await expect(page.locator('.editor-component h1')).toContainText('gamma')
  } finally {
    await app.close()
  }
})

for (const layout of ['wysiwyg', 'split']) {
  const mode = layout === 'split' ? 'split' : 'source'
  test(`restores the wrapped line and its inset on a cached ${mode} tab`, async() => {
    const { app, page, tab } = await launch(false, layout, true)
    try {
      if (mode === 'source') await enterSourceMode(page, app)
      const source = page.locator('.source-code .cm-scroller')
      await expect(source.locator('.cm-line').first()).toContainText('alpha')
      const sample = () => source.evaluate(async element => {
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
        const top = element.getBoundingClientRect().top
        const line = Array.from(element.querySelectorAll('.cm-line')).find(item =>
          item.getBoundingClientRect().bottom > top + 2 && item.textContent?.includes('Row '))
        const box = line?.getBoundingClientRect()
        return { row: line?.textContent?.split(' ').slice(0, 2).join(' '), y: (box?.top ?? 0) - top, height: box?.height ?? 0 }
      })
      await source.evaluate(element => { element.scrollTop = (element.scrollHeight - element.clientHeight) * 0.48 })
      const before = await sample()
      expect(before.height).toBeGreaterThan(50)
      await tab('beta').click()
      await expect(source.locator('.cm-line').first()).toContainText('beta')
      const id = await tab('alpha').getAttribute('data-id')
      await tab('alpha').click()
      await page.waitForFunction(id => Reflect.get(window, '__tabSwitchPerfSamples')?.at(-1)?.toId === id, id, { timeout: 3000 })
      expect(await page.evaluate(() => Reflect.get(window, '__tabSwitchPerfSamples').at(-1).cache)).toBe('source')
      const after = await sample()
      expect(after.row).toBe(before.row)
      expect(Math.abs(after.y - before.y)).toBeLessThan(3)
    } finally {
      await app.close()
    }
  })
}

test('split mode restores matching source and preview revisions on a three-tab cycle', async() => {
  const { app, page, tab } = await launch(false, 'split')
  try {
    for (const name of ['beta', 'gamma', 'alpha', 'beta']) {
      await tab(name).click()
      await expect(page.locator('.source-code .cm-content')).toContainText('# ' + name)
      await expect(page.locator('.split-preview-pane[aria-busy="false"] h1')).toContainText(name)
    }
    const id = await tab('beta').getAttribute('data-id')
    await page.waitForFunction(id => Reflect.get(window, '__tabSwitchPerfSamples')?.at(-1)?.toId === id, id, { timeout: 3000 })
    expect(await page.evaluate(() => Reflect.get(window, '__tabSwitchPerfSamples').at(-1).cache)).toBe('source')
  } finally {
    await app.close()
  }
})
