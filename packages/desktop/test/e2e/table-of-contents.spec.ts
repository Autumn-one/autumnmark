import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { selectEditorTheme, expectNoRendererErrors, getMarkdownContent, launchWithMarkdown, sendIpcToRenderer } from './helpers'

test('a live TOC follows edits and preserves the marker in source mode', async() => {
  const markdown = ['# Guide', 'Insert here', '## Part', 'Body', '## Part'].join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, { suppressErrorDialog: true })
  try {
    const marker = page.locator('.mu-paragraph-content').first()
    await marker.click()
    await page.keyboard.press('Home')
    await page.keyboard.press('Shift+End')
    await page.keyboard.insertText('[TOC]')
    const links = page.locator('.mu-toc-list [role="link"]')
    await expect(links).toHaveText(['Guide', 'Part', 'Part'])
    const last = page.locator('.editor-component h2').last()
    await last.click()
    await page.keyboard.press('End')
    await page.keyboard.insertText(' two')
    await expect(links.last()).toHaveText('Part two')
    await marker.click()
    await page.keyboard.press('End')
    await page.keyboard.press('Backspace')
    await expect(links).toHaveCount(0)
    await page.keyboard.insertText(']')
    await expect(links).toHaveCount(3)
    const source = await getMarkdownContent(page, app)
    expect(source.trim()).toBe(markdown.replace('Insert here', '[TOC]') + ' two')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

for (const editorLayout of ['wysiwyg', 'split']) {
  test(`the ${editorLayout} TOC reaches an offscreen duplicate with the outline closed`, async() => {
    const markdown = ['[TOC]', '# Part', ...Array(100).fill('Body'), '# Part', 'Last paragraph'].join('\n\n')
    const { app, page } = await launchWithMarkdown(markdown, {
      preferences: { editorLayout }, windowLayout: { showSideBar: false }, suppressErrorDialog: true
    })
    try {
      const view = page.locator(editorLayout === 'split' ? '.split-preview' : '.editor-component')
      const links = view.locator('.mu-toc-list [role="link"]')
      await expect(links).toHaveText(['Part', 'Part'])
      await links.last().click()
      await expect(view.locator('.mu-paragraph-content', { hasText: 'Last paragraph' })).toBeInViewport()
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })
}

test('bookmarks follow the theme and collapse only their own section', async() => {
  const markdown = [
    '山行手记', '[TOC]', '## 出发之前', '### 选择进山的路线', '### 整理随身装备',
    '## 穿过针叶林', '### 辨认云杉与冷杉', '### 林间的光与雾', '## 沿着山脊', '### 等待最后一束光', '### 循旧道下山'
  ].join('\n\n')
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'zh-CN', theme: 'pine-ink', editorLineWidth: '640px', followSystemTheme: false }, suppressErrorDialog: true
  })
  try {
    const toc = page.locator('.editor-component .toc-container')
    const toggle = toc.locator('.toc-toggle').first()
    for (const [theme, color] of [['pine-ink', 'rgb(253, 251, 245)'], ['violet-diary', 'rgb(42, 35, 55)']]) {
      await selectEditorTheme(page, theme)
      await expect(toc).toHaveCSS('background-color', color)
      await expect(toc.locator('.toc-title')).toHaveText('目录')
      await expect(toc.locator('.toc-list > .toc-item')).toHaveCount(3)
      await toggle.click()
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      await expect(toc.getByText('选择进山的路线')).toBeHidden()
      await expect(toc.getByText('林间的光与雾')).toBeVisible()
      await toggle.click()
      await expect(toc.getByText('选择进山的路线')).toBeVisible()
      const link = toc.getByText('辨认云杉与冷杉')
      await link.click()
      await expect(link).toHaveAttribute('aria-current', 'location')
      await page.mouse.move(0, 0)
      await toc.screenshot({ path: test.info().outputPath(theme + '.png'), scale: 'css' })
    }
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

for (const theme of ['pine-ink', 'violet-diary']) {
  test(`HTML and PDF exports link the ${theme} TOC to distinct headings across pages`, async() => {
    test.setTimeout(90000)
    const markdown = [
      '# 使用指南', '[ToC]', '## **安装**', '#### Setup', ...Array(45).fill('Body'), '## 安装', 'End'
    ].join('\n\n')
    const { app, page } = await launchWithMarkdown(markdown, {
      preferences: { language: 'zh-CN', autoSave: false, theme, followSystemTheme: false }, suppressErrorDialog: true
    })
    try {
      await expect(page.locator('.mu-toc-list [role="link"]')).toHaveText(['使用指南', '安装', 'Setup', '安装'])
      await expect(page.locator('.mu-toc-list button strong')).toHaveText('安装')
      await page.locator('.mu-toc-list .toc-toggle').first().click()
      await expect(page.locator('.mu-toc-list .toc-children').first()).toBeHidden()
      await page.evaluate(() => {
        window.electron.ipcRenderer.on('mt::export-success', (_event, result) => {
          Reflect.set(window, 'lastExport', result.filePath)
        })
      })
      for (const type of ['styledHtml', 'pdf'] as const) {
        const file = test.info().outputPath(type === 'pdf' ? 'toc.pdf' : 'toc.html')
        await app.evaluate(({ dialog }, filePath) => {
          dialog.showSaveDialog = async() => ({ canceled: false, filePath })
        }, file)
        await sendIpcToRenderer(app, 'mt::show-export-dialog', type)
        await page.locator('.print-settings-dialog .button-primary').click()
        await expect.poll(() => page.evaluate(() => Reflect.get(window, 'lastExport')), { timeout: 30000 }).toBe(file)
        if (type === 'styledHtml') {
          const html = await readFile(file, 'utf8')
          const result = await page.evaluate(html => {
            const doc = new DOMParser().parseFromString(html, 'text/html')
            const links = [...doc.querySelectorAll('.toc-list a')]
            return {
              night: !!doc.querySelector('.toc-container.toc-night'),
              title: doc.querySelector('.toc-title')?.textContent,
              labels: links.map(a => a.textContent),
              targets: links.map(a => doc.getElementById(a.getAttribute('href')?.slice(1) ?? '')?.id),
              nested: doc.querySelector('.toc-list ul ul a')?.textContent
            }
          }, html)
          expect(result).toEqual({
            night: theme === 'violet-diary',
            title: '目录', labels: ['使用指南', '安装', 'Setup', '安装'],
            targets: ['使用指南', '安装', 'setup', '安装-1'], nested: 'Setup'
          })
          expect(html).not.toContain('[ToC]')
          expect(html).not.toMatch(/url\([^)]*toc-(mountains|sprout|stars)\.svg/)
        } else {
          const pdf = await readFile(file, 'latin1')
          expect(pdf.startsWith('%PDF-')).toBe(true)
          expect(pdf.match(/\/Subtype\s*\/Link\b/g)).toHaveLength(4)
          const destinations = [...pdf.matchAll(/\/Dest\s+\/([^\s>]+)/g)]
            .map(match => decodeURIComponent(match[1].replaceAll('#25', '%')))
          expect(destinations).toEqual(['使用指南', '安装', 'setup', '安装-1'])
        }
      }
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })
}
