import { expect, test } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { selectEditorTheme, launchWithMarkdown, sendIpcToRenderer, waitForMenuReady } from './helpers'

test('standalone HTML follows the editor width and reveals nested tabs on screen and paper', async() => {
  test.setTimeout(90000)
  const markdown = [
    '# Guide', '[TOC]', '<!-- tabs -->', 'Introduction', '## | Windows', 'First panel',
    '## | Linux', '<!-- tabs -->', '### | Install', 'Install tools', '### | Setup', 'Configure tools',
    '<!-- /tabs -->', '## | ' + 'Long title '.repeat(20), 'Third panel', '<!-- /tabs -->', 'Outside'
  ].join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, { preferences: { editorLineWidth: '640px' } })
  try {
    const file = test.info().outputPath('tabs.html')
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async() => ({ canceled: false, filePath })
    }, file)
    await page.evaluate(() => {
      window.electron.ipcRenderer.on('mt::export-success', (_event, result) => {
        Reflect.set(window, 'lastExport', result.filePath)
      })
    })
    await sendIpcToRenderer(app, 'mt::show-export-dialog', 'styledHtml')
    await page.locator('.print-settings-dialog .button-primary').click()
    await expect.poll(() => page.evaluate(() => Reflect.get(window, 'lastExport'))).toBe(file)

    const opening = app.waitForEvent('window')
    await app.evaluate(({ BrowserWindow }) => {
      const win = new BrowserWindow({ show: false })
      return win.loadURL('about:blank')
    })
    const reader = await opening
    const url = pathToFileURL(file).href
    await reader.setViewportSize({ width: 1440, height: 900 })
    await reader.goto(url)
    const width = () => reader.locator('article > p').first().evaluate(p => p.clientWidth)
    expect(await width()).toBe(640)
    await expect(reader.getByText('First panel')).toBeVisible()
    await expect(reader.getByText('Install tools')).toBeHidden()
    await reader.getByRole('tab', { name: 'Linux' }).click()
    await expect(reader.getByText('Install tools')).toBeVisible()
    await reader.getByRole('tab', { name: 'Install' }).press('ArrowRight')
    await expect(reader.getByText('Configure tools')).toBeVisible()
    await reader.getByRole('tab', { name: 'Linux' }).press('Home')
    await expect(reader.getByText('First panel')).toBeVisible()
    await reader.locator('.toc-list a[href="#setup"]').click()
    await expect(reader.getByText('Configure tools')).toBeVisible()
    await reader.reload()
    await expect(reader.getByText('Configure tools')).toBeVisible()

    await reader.setViewportSize({ width: 360, height: 700 })
    const viewport = await reader.evaluate(() => document.documentElement.clientWidth)
    expect(await width()).toBe(viewport - 30)
    expect(await reader.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport)
    await reader.emulateMedia({ media: 'print' })
    await expect(reader.getByRole('tablist')).toHaveCount(0)
    for (const text of ['First panel', 'Install tools', 'Configure tools', 'Third panel']) {
      await expect(reader.getByText(text)).toBeVisible()
    }
    await expect(reader.locator('h3#setup')).toBeVisible()
  } finally {
    await app.close()
  }
})

test('standalone HTML matches active editor theme styles across elements', async() => {
  test.setTimeout(90000)
  const markdown = [
    '# Theme Parity',
    '[TOC]',
    '---',
    '## Section Heading',
    'Body paragraph with **strong** and `inline`.',
    '> Quoted prose.',
    '> [!NOTE]\n> Alert text.',
    '| Left | Right |\n| --- | ---: |\n| Value | 42 |',
    '1. First ordered\n2. Second ordered',
    '- [x] Done task\n- [ ] Open task',
    '```js title="demo.js" {1}\nconst n = 1\n```',
    '<!-- fold -->\n\n### Fold title\n\nHidden detail\n\n<!-- /fold -->',
    '<!-- tabs -->\n\n## | Tab A\n\nPanel A\n\n## | Tab B\n\nPanel B\n\n<!-- /tabs -->'
  ].join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'en', theme: 'pine-ink', followSystemTheme: false, githubAlerts: true }
  })
  try {
    await waitForMenuReady(app)
    await page.evaluate(() => {
      window.electron.ipcRenderer.on('mt::export-success', (_event, result) => {
        Reflect.set(window, 'lastExport', result.filePath)
      })
    })
    const exportFile = async(themeId: string, filename: string) => {
      await selectEditorTheme(page, themeId)
      const file = test.info().outputPath(filename)
      await app.evaluate(({ dialog }, filePath) => {
        dialog.showSaveDialog = async() => ({ canceled: false, filePath })
      }, file)
      await page.evaluate(() => Reflect.set(window, 'lastExport', null))
      await sendIpcToRenderer(app, 'mt::show-export-dialog', 'styledHtml')
      await page.locator('.print-settings-dialog .button-primary').click()
      await expect.poll(() => page.evaluate(() => Reflect.get(window, 'lastExport'))).toBe(file)
      return file
    }

    const pineFile = await exportFile('pine-ink', 'pine-ink.html')
    const violetFile = await exportFile('violet-diary', 'violet-diary.html')

    const opening = app.waitForEvent('window')
    await app.evaluate(({ BrowserWindow }) => {
      const win = new BrowserWindow({ show: false })
      return win.loadURL('about:blank')
    })
    const reader = await opening
    await reader.setViewportSize({ width: 1280, height: 900 })

    const inspectFile = async(file: string) => {
      await reader.goto(pathToFileURL(file).href)
      const bar = reader.locator('.mu-export-tablist')
      expect(await bar.evaluate(el => el.getBoundingClientRect().height)).toBeLessThanOrEqual(36)
      const illustrations = await reader.evaluate(() => {
        const layers = [
          ['.mu-thematic-break', '::after'],
          ['.mu-table-inner th', '::after'],
          ['.mu-export-tablist > button[aria-selected="true"]', ''],
          ['.toc-title', '::after']
        ]
        return layers.map(([selector, pseudo]) => {
          const element = document.querySelector(selector)
          if (!element) throw new Error('Missing exported element ' + selector)
          const style = getComputedStyle(element, pseudo)
          return style.backgroundImage.includes('data:image/svg+xml') && style.animationName === 'none'
        })
      })
      expect(illustrations).toEqual([true, true, true, true])
      return await reader.evaluate(() => {
        const css = (selector: string, pseudo?: string) => {
          const el = document.querySelector(selector)
          return el ? getComputedStyle(el, pseudo) : null
        }
        const article = document.querySelector('article.markdown-body')
        const table = document.querySelector('table.mu-table-inner')
        const thLeft = document.querySelector('table.mu-table-inner th:first-child')
        const thRight = document.querySelector('table.mu-table-inner th:last-child')
        return {
          bodyBg: css('body')?.backgroundColor,
          h2Bg: css('h2.mu-atx-heading')?.backgroundImage,
          pColor: css('article > p.mu-paragraph')?.color,
          pSize: css('article > p.mu-paragraph')?.fontSize,
          tightListSize: css('ol.mu-order-list > li > p.mu-paragraph')?.fontSize,
          orderedBadgeBg: css('ol.mu-order-list > li', '::before')?.backgroundColor,
          tableFullWidth: !!table && !!article && Math.abs(table.getBoundingClientRect().width - article.clientWidth + parseFloat(getComputedStyle(article).paddingLeft) + parseFloat(getComputedStyle(article).paddingRight)) < 2,
          thBg: css('table.mu-table-inner th')?.backgroundColor,
          thLeftAlign: thLeft ? getComputedStyle(thLeft).textAlign : null,
          thRightAlign: thRight ? getComputedStyle(thRight).textAlign : null,
          thBorderLeft: css('table.mu-table-inner th', '::before')?.borderLeftWidth,
          thBorderTop: css('table.mu-table-inner th', '::before')?.borderTopWidth,
          quoteRadius: css('blockquote.mu-block-quote')?.borderRadius,
          alertMarginTop: css('.mu-github-alert')?.marginTop,
          codeBg: css('pre.mu-code-block')?.backgroundColor,
          codeColor: css('pre.mu-code-block')?.color,
          codeTitleText: document.querySelector('pre.mu-code-block > .mu-code-block-title')?.textContent,
          checkboxRadius: css('.mu-task-list-item > input.mu-task-list-checkbox', '::before')?.borderRadius,
          checkedBoxBg: css('.mu-task-list-item > input.mu-checkbox-checked', '::before')?.backgroundColor,
          foldHeadingSize: css('details.mu-export-fold > summary > h3')?.fontSize,
          foldSummarySize: css('details.mu-export-fold > summary')?.fontSize,
          activeTabColor: css('.mu-export-tablist > button[aria-selected="true"]')?.color
        }
      })
    }

    const pine = await inspectFile(pineFile)
    expect(pine).toMatchObject({
      bodyBg: 'rgb(250, 247, 239)',
      pColor: 'rgb(41, 55, 47)',
      tightListSize: pine.pSize,
      orderedBadgeBg: 'rgb(57, 105, 83)',
      tableFullWidth: true,
      thBg: 'rgb(220, 232, 217)',
      thLeftAlign: 'left',
      thRightAlign: 'right',
      thBorderLeft: '0px',
      quoteRadius: '7px',
      codeBg: 'rgb(27, 53, 47)',
      codeColor: 'rgb(243, 239, 221)',
      codeTitleText: 'demo.js',
      checkedBoxBg: 'rgb(57, 105, 83)',
      foldHeadingSize: pine.foldSummarySize,
      activeTabColor: 'rgb(57, 105, 83)'
    })
    expect(parseFloat(pine.thBorderTop ?? '0')).toBeGreaterThan(0)
    expect(pine.h2Bg).toContain('radial-gradient')
    expect(parseFloat(pine.alertMarginTop ?? '0')).toBeGreaterThan(0)

    const violet = await inspectFile(violetFile)
    expect(violet).toMatchObject({
      bodyBg: 'rgb(34, 30, 46)',
      pColor: 'rgb(229, 219, 234)',
      tightListSize: violet.pSize,
      tableFullWidth: true,
      thBg: 'rgb(50, 39, 57)',
      thLeftAlign: 'left',
      thRightAlign: 'right',
      quoteRadius: '12px',
      codeBg: 'rgb(42, 35, 55)',
      codeTitleText: 'demo.js',
      checkboxRadius: '50%',
      checkedBoxBg: 'rgb(239, 171, 200)',
      foldHeadingSize: violet.foldSummarySize,
      activeTabColor: 'rgb(239, 171, 200)'
    })
    expect(parseFloat(violet.thBorderLeft ?? '0')).toBeGreaterThan(0)
    expect(parseFloat(violet.thBorderTop ?? '0')).toBeGreaterThan(0)
  } finally {
    await app.close()
  }
})
