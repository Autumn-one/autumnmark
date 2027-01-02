import { expect, test } from '@playwright/test'
import { clickMenuById, enterSourceMode, expectNoRendererErrors, getMarkdownContent, launchWithMarkdown, sendIpcToRenderer, showOutline } from './helpers'

const filler = '雾沿着山谷散开。\n\n'.repeat(32)
const markdown = '# 雾岭观测手记\n\n## 杉林口\n\n- 林间晨雾\n- 松针挂露\n\n' + filler +
  '听风垭\n------\n\n- 山风转向\n  - [x] 温度变化\n  - 短暂停留\n\n## 望云台\n\n- 云海初现\n- 全景记录\n\n## 返程小径\n\n- 溪谷水声\n- 路线复盘\n\n' + filler

for (const [theme, solid, overlay, rootInk] of [
  ['liquid-glass-light', 'rgb(219, 120, 232)', 'rgba(255, 255, 255, 0.34)', 'rgb(245, 250, 255)'],
  ['liquid-glass', 'rgb(36, 20, 56)', 'rgba(16, 18, 22, 0.42)', 'rgb(22, 37, 55)']
]) {
  test(`${theme} keeps the map grid transparent and the root legible across surface changes`, async() => {
    const { app, page } = await launchWithMarkdown(markdown, {
      verifiedStar: true,
      preferences: {
        theme, followSystemTheme: false, glassLightColor: '#db78e8', glassDarkColor: '#241438',
        titleBarStyle: 'custom', editorBottomBarStyle: 'bar'
      }
    })
    try {
      await page.locator('.mind-map-toggle').click()
      const map = page.locator('.mind-map-view')
      const root = map.locator('.root .node-label')
      await sendIpcToRenderer(app, 'mt::glass::status', { surface: 'refraction', enabled: true, density: 0 })
      await expect(map).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      await expect(map).toHaveCSS('background-image', /radial-gradient/)
      await expect(page.locator('.document-body')).toHaveCSS('visibility', 'hidden')
      await expect(root).toHaveCSS('color', rootInk)
      await expect(map.locator('.leaf .node-label').first()).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      for (const selector of ['.fold-node', '.map-tools']) {
        await expect(map.locator(selector).first()).toHaveCSS('background-color', overlay)
      }
      await sendIpcToRenderer(app, 'mt::glass::status', { surface: 'solid', enabled: false, density: 0 })
      await expect(map).toHaveCSS('background-color', solid)
      await expect(root).toHaveCSS('color', rootInk)
    } finally {
      await app.close()
    }
  })
}

test('the footer map preserves the original document and navigates to the actual nested item', async() => {
  const { app, page } = await launchWithMarkdown(markdown, {
    suppressErrorDialog: true, preferences: { editorBottomBarStyle: 'bar', language: 'zh-CN' }
  })
  try {
    const toggle = page.locator('.source-toggle + .mind-map-toggle')
    const map = page.locator('.mind-map-view')
    const heading = page.locator('.mu-container > h1 .mu-content')
    await heading.click()
    await page.keyboard.press('End')
    await page.keyboard.insertText('（初稿）')
    await toggle.click()
    await expect(map.locator('.root')).toContainText('初稿')
    await expect(map.locator('.node-label').filter({ hasText: '温度变化' })).toContainText('☑')
    await expect(page.locator('.document-body')).toHaveAttribute('inert', '')
    await map.locator('.map-tools [aria-pressed]').click()
    await expect(map.locator('.node-label')).toHaveCount(5)
    await map.locator('.map-tools [aria-pressed]').click()
    await expect(map.locator('.node-label')).toHaveCount(14)
    await map.locator('.fold-node').first().click()
    await expect(map.locator('.node-label').filter({ hasText: '林间晨雾' })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(map).toHaveCount(0)
    await page.keyboard.insertText('！')
    await expect(heading).toContainText('（初稿）！')
    await toggle.click()
    await map.locator('.node-label').filter({ hasText: '温度变化' }).click()
    await expect(map).toHaveCount(0)
    await expect(page.locator('.mu-content').filter({ hasText: '温度变化' }).last()).toBeInViewport()
    const top = await page.locator('.mu-editor').first().evaluate(el => el.scrollTop)
    await toggle.click()
    await toggle.click()
    await expect(map).toHaveCount(0)
    await expect.poll(() => page.locator('.mu-editor').first().evaluate(el => el.scrollTop)).toBeCloseTo(top, -1)
    await toggle.click()
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, 'Plain paragraph')
    await expect(map).toHaveCount(0)
    await expect(page.locator('.mu-container > p').first()).toContainText('Plain paragraph')
    await toggle.click()
    await expect(map.locator('.map-message')).toBeVisible()
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('view menu works with a hidden footer and returns to the source line', async() => {
  const { app, page } = await launchWithMarkdown(markdown, {
    suppressErrorDialog: true, preferences: { editorBottomBarStyle: 'hidden' }
  })
  try {
    await enterSourceMode(page, app)
    const map = page.locator('.mind-map-view')
    await expect(page.locator('.mind-map-toggle')).toHaveCount(0)
    await clickMenuById(app, 'mindMapMenuItem')
    await expect(map.locator('.back')).toBeVisible()
    await map.locator('.back').click()
    await expect(map).toHaveCount(0)
    await showOutline(app, page)
    await clickMenuById(app, 'mindMapMenuItem')
    await expect(map).toBeVisible()
    await page.locator('.side-bar-toc [data-toc-key]').filter({ hasText: '听风垭' }).click()
    await expect(map.locator('.selected')).toContainText('听风垭')
    await map.locator('.node-label').filter({ hasText: '温度变化' }).click()
    await expect(map).toHaveCount(0)
    await expect(page.locator('.source-code .CodeMirror-line').filter({ hasText: '温度变化' })).toBeInViewport()
    const result = await getMarkdownContent(page, app)
    expect(result.trimEnd()).toBe(markdown.trimEnd())
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('split panes stay mounted and a list-only note remains unchanged', async() => {
  const note = '- [ ] Plan\n  - [x] Research\n- Review\n'
  const { app, page } = await launchWithMarkdown(note, {
    suppressErrorDialog: true, preferences: { editorLayout: 'split', editorBottomBarStyle: 'corner' }
  })
  try {
    const map = page.locator('.mind-map-view')
    await expect(page.locator('.split-preview-pane')).toBeVisible()
    await page.locator('.corner .mind-map-toggle').click()
    await expect(map.locator('.node-label').filter({ hasText: 'Research' })).toContainText('☑')
    await expect(map.locator('.node-label')).toHaveCount(4)
    await expect(map.locator('.root .node-label')).toBeDisabled()
    await map.locator('.map-tools .zoom + button').click()
    await expect(map.locator('.zoom')).toHaveText('120%')
    await clickMenuById(app, 'mindMapMenuItem')
    await expect(map).toHaveCount(0)
    await expect(page.locator('.split-preview-pane')).toBeVisible()
    expect(await getMarkdownContent(page, app)).toBe(note)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('the map uses the complete heading index when the sidebar is closed', async() => {
  const text = '# First\n\n' + 'Paragraphs between headings.\n\n'.repeat(40000) + '## Distant\n'
  const { app, page } = await launchWithMarkdown(text, {
    suppressErrorDialog: true, windowLayout: { showSideBar: false }, preferences: { editorBottomBarStyle: 'bar' }
  })
  try {
    await page.locator('.mind-map-toggle').click()
    const target = page.locator('.mind-map-view .node-label').filter({ hasText: 'Distant' })
    await expect(target).toBeVisible({ timeout: 10000 })
    await target.click()
    await expect(page.locator('.mu-container > h2').filter({ hasText: 'Distant' })).toBeInViewport()
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('a reading tab can navigate repeated headings without unlocking the editor', async() => {
  const { app, page } = await launchWithMarkdown('# Plan\n\n## Review\n\nFirst\n\n' + filler +
    '## Review\n\nSecond\n\n' + filler, {
    extraArgs: ['--read-only'], suppressErrorDialog: true, preferences: { editorBottomBarStyle: 'bar' }
  })
  try {
    await expect(page.locator('.mu-read-only')).toBeVisible()
    await page.locator('.mind-map-toggle').click()
    const nodes = page.locator('.mind-map-view .node-label').filter({ hasText: 'Review' })
    await expect(nodes).toHaveCount(2)
    await nodes.last().click()
    await expect(page.locator('.mu-read-only')).toBeVisible()
    await expect(page.locator('.mu-container > p').filter({ hasText: 'Second' })).toBeInViewport()
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
