import { expect, test, type FrameLocator } from '@playwright/test'
import { isAnimeTheme } from '../../src/shared/themeExperience'
import { featuredThemes } from '../../src/common/theme'
import { clickMenuById, expectNoRendererErrors, launchWithMarkdown, sendIpcToRenderer } from './helpers'

const markdown = Array.from({ length: 10 }, (_, i) => `# Heading ${i}\n\nParagraph ${i} about autumn.`).join('\n\n')

async function inspectSampleMedia(preview: FrameLocator): Promise<void> {
  const images = preview.locator('.mu-inline-image')
  await expect(images).toHaveCount(2)
  for (const image of await images.all()) {
    await image.evaluate(el => el.scrollIntoView({ block: 'center' }))
    await expect(image).toHaveClass(/mu-image-success/)
  }
  const tabs = preview.locator('.mu-content-tab')
  const diagrams = preview.locator('.mu-diagram-preview')
  await expect(diagrams).toHaveCount(4)
  for (const [i, diagram] of (await diagrams.all()).entries()) {
    await tabs.nth(i).click()
    await diagram.evaluate(el => el.scrollIntoView({ block: 'center' }))
    await expect(diagram.locator('svg')).toBeVisible({ timeout: 12_000 })
  }
}

test('only the inline Apply button commits a preview and closing discards the next one', async() => {
  const { app, page } = await launchWithMarkdown('# Autumn', {
    preferences: { language: 'zh-CN', theme: 'pine-ink', followSystemTheme: false }
  })
  try {
    const picker = page.locator('.theme-picker')
    const active = picker.locator('[data-theme-id="pine-ink"]')
    const letter = picker.locator('[data-theme-id="begonia-letter"]')
    const plane = picker.locator('[data-theme-id="airmail"]')
    const apply = picker.getByRole('button', { name: '应用', exact: true })
    const saved = async() => (await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))).theme
    await sendIpcToRenderer(app, 'mt::set-view-layout', { sideBarWidth: 220, rightColumn: 'outline' })
    await clickMenuById(app, 'previewThemes')
    await expect(picker).toHaveCSS('width', '220px')
    await active.click()
    await expect(apply).toHaveCount(0)
    const position = await letter.evaluate(el => ({ x: el.clientWidth - 30, y: el.clientHeight / 2 }))
    await letter.dblclick({ position })
    await expect(letter.locator('.preview-label')).toHaveText('正在预览')
    await expect(active.locator('.current')).toHaveText('使用中')
    await expect(apply).toBeVisible()
    await expect(picker.locator('.previewing .name')).toHaveText('海棠花笺')
    expect(await picker.locator('.themes').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await letter.click()
    await plane.click()
    await expect(letter.locator('.preview-label')).toHaveCount(0)
    await expect(plane.locator('.preview-label')).toBeVisible()
    await expect(apply).toHaveCount(1)
    await expect(page.locator('.theme-picker-notice')).toBeHidden()
    expect(await saved()).toBe('pine-ink')
    await picker.locator('.exit-preview').click()
    await expect(apply).toHaveCount(0)
    await expect(page.locator('.theme-picker-trigger')).toHaveText('松风明月')
    await letter.click()
    await apply.click()
    await expect(letter.locator('.current')).toBeVisible()
    await expect(apply).toHaveCount(0)
    expect(await saved()).toBe('begonia-letter')
    await plane.click()
    await expect(apply).toBeVisible()
    await picker.locator('.close-picker').click()
    await expect(page.locator('.theme-picker-trigger')).toHaveText('海棠花笺')
    expect(await saved()).toBe('begonia-letter')
  } finally {
    await app.close()
  }
})

test('theme picker previews the whole editor window, keeps the reading position and groups each filter', async() => {
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'zh-CN', followSystemTheme: false, theme: 'pine-ink', titleBarStyle: 'custom' }
  })
  try {
    const picker = page.locator('.theme-picker')
    const anchor = page.locator('.mu-container .mu-paragraph').filter({ hasText: 'Paragraph 5 about' }).first()
    await anchor.evaluate(el => {
      el.scrollIntoView({ block: 'center' })
      const range = document.createRange()
      range.selectNodeContents(el)
      window.getSelection()?.removeAllRanges()
      window.getSelection()?.addRange(range)
    })
    const y = () => anchor.evaluate(el => el.getBoundingClientRect().top)
    const text = () => page.evaluate(() => window.getSelection()?.toString())
    const before = await y()
    const selection = await text()
    expect(selection).toContain('Paragraph 5')
    await clickMenuById(app, 'previewThemes')
    await expect(picker).toBeVisible()
    await expect(picker.locator('.sample-toggle')).toBeChecked()
    await expect(picker.locator('.compare')).toBeDisabled()
    const sidebar = picker.locator('aside')
    const titleBar = page.locator(process.platform === 'darwin' ? '.title-bar-editor-bg' : '.title-bar')
    const titleBackground = () => titleBar.evaluate(el => getComputedStyle(el).backgroundColor)
    const originalTitle = await titleBackground()
    await expect(sidebar).toHaveCSS('background-color', 'rgb(232, 238, 229)')
    const filters = picker.locator('.filters button')
    await expect(filters).toHaveText(['全部', '浅色', '深色'])
    const featured = picker.locator('.featured .theme-option')
    await expect(featured.locator('.ginkgo-leaf')).toHaveCount(featuredThemes.length)
    await expect(picker.locator('section:not(.featured) .theme-option .ginkgo-leaf')).toHaveCount(0)
    await filters.nth(1).click()
    await expect(featured.locator('.name')).toHaveText(featuredThemes.filter(theme => !theme.dark).map(theme => theme.name))
    await expect(picker.locator('[data-theme-id="nord"]')).toHaveCount(0)
    await filters.nth(2).click()
    await expect(featured.locator('.name')).toHaveText(featuredThemes.filter(theme => theme.dark).map(theme => theme.name))
    await expect(picker.locator('[data-theme-id="graphite"]')).toHaveCount(0)
    await expect(page.locator('.theme-sample')).toBeVisible()
    await featured.first().hover()
    await page.waitForTimeout(250)
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    await expect(featured.first()).toHaveAttribute('aria-pressed', 'false')
    await expect(page.frameLocator('.theme-sample iframe').locator('h1')).toContainText('松间借宿')
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await expect(sidebar).toHaveCSS('background-color', 'rgb(26, 23, 35)')
    await expect(sidebar).toHaveCSS('color', 'rgb(200, 184, 210)')
    await expect(featured.first()).toHaveCSS('color', 'rgb(239, 171, 200)')
    await expect(titleBar).not.toHaveCSS('background-color', originalTitle)
    const previewTitle = await titleBackground()
    // Chromium omits inert text from Selection.toString() while the sample covers the original.
    expect(await page.evaluate(() => window.getSelection()?.getRangeAt(0).toString())).toBe(selection)
    await picker.locator('.sample-toggle').click()
    await expect(page.locator('.theme-sample')).toBeHidden()
    await expect.poll(async() => Math.abs(await y() - before)).toBeLessThan(4)
    expect(await text()).toBe(selection)
    await picker.locator('.sample-toggle').click()
    await expect(page.locator('.theme-sample')).toBeVisible()
    const saved = await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    expect(saved.theme).toBe('pine-ink')
    await page.keyboard.down('Space')
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    await expect(sidebar).toHaveCSS('background-color', 'rgb(232, 238, 229)')
    await expect(titleBar).toHaveCSS('background-color', originalTitle)
    await page.keyboard.up('Space')
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await expect(sidebar).toHaveCSS('background-color', 'rgb(26, 23, 35)')
    await expect(titleBar).toHaveCSS('background-color', previewTitle)
    await page.keyboard.press('Escape')
    await expect(picker).toBeVisible()
    await expect(sidebar).toHaveCSS('background-color', 'rgb(232, 238, 229)')
    await expect(titleBar).toHaveCSS('background-color', originalTitle)
    await picker.locator('aside header .close-picker').click()
    await expect(picker).toBeHidden()
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    expect(await text()).toBe(selection)
    await expect.poll(async() => Math.abs(await y() - before)).toBeLessThan(4)
    await page.locator('.theme-picker-trigger').click()
    await expect(picker.locator('.sample-toggle')).toBeChecked()
    await page.keyboard.press('ArrowDown')
    await expect(sidebar).toHaveCSS('background-color', 'rgb(246, 234, 225)')
    await expect(titleBar).not.toHaveCSS('background-color', originalTitle)
    await page.keyboard.press('Enter')
    await expect(picker.locator('[data-theme-id="pine-ink"] .current')).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(picker.locator('.apply-theme')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('.theme-picker-trigger')).toContainText('海棠花笺')
    await expect(picker).toBeVisible()
    await expect(sidebar).toHaveCSS('background-color', 'rgb(246, 234, 225)')
    await page.locator('.theme-picker-notice button').first().click()
    await expect(page.locator('.theme-picker-trigger')).toContainText('松风明月')
    await expect(sidebar).toHaveCSS('background-color', 'rgb(232, 238, 229)')
    await expect(titleBar).toHaveCSS('background-color', originalTitle)
    await picker.locator('aside header .close-picker').click()
    await expect(picker).toBeHidden()
  } finally {
    await app.close()
  }
})

test('rapid navigation paints only the final candidate and saving it does not repaint it', async() => {
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'zh-CN', theme: 'pine-ink', followSystemTheme: false, themeMotion: 'gentle', themeMotionReduce: false }
  })
  try {
    const picker = page.locator('.theme-picker')
    await page.locator('.theme-picker-trigger').click()
    const sample = page.frameLocator('.theme-sample iframe')
    await expect(sample.locator('h1')).toBeInViewport()
    const updates = await page.evaluateHandle(() => {
      const changes = { styles: 0, previews: [] as string[] }
      const sheet = document.querySelector('#ag-theme')
      const frame = document.querySelector<HTMLIFrameElement>('.theme-sample iframe')?.contentWindow
      if (!sheet || !frame) throw new Error('Theme preview has not mounted')
      new MutationObserver(records => { changes.styles += records.length }).observe(sheet, { childList: true })
      frame.addEventListener('message', event => {
        if (event.data?.type === 'theme-preview') changes.previews.push(event.data.theme)
      })
      return changes
    })
    await picker.evaluate(el => {
      const items = [...el.querySelectorAll<HTMLElement>('.theme-option')]
      const steps = items.findIndex(item => item.dataset.themeId === 'violet-diary')
      for (let i = 0; i < steps; i++) {
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
      }
    })
    const last = picker.locator('[data-theme-id="violet-diary"]')
    await expect(last).toHaveAttribute('aria-pressed', 'true')
    await expect(sample.locator('h1')).toContainText('暮色留声')
    await expect(sample.locator('main')).toHaveAttribute('data-motion-theme', 'violet-diary')
    await picker.locator('.apply-theme').click()
    await expect(last.locator('.current')).toBeVisible()
    await expect(last).toBeEnabled()
    await expect(page.locator('.theme-picker-notice')).toBeVisible()
    expect(await updates.jsonValue()).toEqual({ styles: 1, previews: ['violet-diary'] })
    await picker.evaluate(el => {
      for (const key of ['ArrowDown', 'Escape']) {
        el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      }
    })
    await page.waitForTimeout(150)
    await expect(last).toHaveAttribute('aria-pressed', 'true')
    expect(await updates.jsonValue()).toEqual({ styles: 1, previews: ['violet-diary'] })
  } finally {
    await app.close()
  }
})

test('returning to a long original restores the selection and shows covers as they enter view', async() => {
  // Keep both distant covers mounted even when the editor pages longer files.
  const titles = Array.from({ length: 18 }, (_, i) => `# Title ${i}`)
  titles.splice(9, 0, 'Anchor paragraph.')
  const { app, page } = await launchWithMarkdown(titles.join('\n\n'), {
    preferences: { theme: 'pine-ink', followSystemTheme: false }
  })
  try {
    const picker = page.locator('.theme-picker')
    const paragraph = page.locator('.editor-component .mu-paragraph')
    const before = await paragraph.evaluate(el => {
      el.scrollIntoView({ block: 'center' })
      window.getSelection()?.selectAllChildren(el)
      return el.getBoundingClientRect().top
    })
    await page.locator('.theme-picker-trigger').click()
    await expect(page.locator('.theme-sample')).toBeVisible()
    for (const id of ['valley-rift', 'valley-reunion']) {
      await picker.locator(`[data-theme-id="${id}"]`).click()
      await picker.locator('.apply-theme').click()
      await expect(picker.locator(`[data-theme-id="${id}"] .current`)).toBeVisible()
    }
    await picker.locator('.sample-toggle').click()
    await expect.poll(() => paragraph.evaluate((el, y) => Math.abs(el.getBoundingClientRect().top - y), before)).toBeLessThan(4)
    expect(await page.evaluate(() => window.getSelection()?.toString())).toContain('Anchor paragraph.')
    const headings = page.locator('.editor-component .mu-container > h1')
    const hasArt = (i: number) => headings.nth(i).evaluate(el => getComputedStyle(el, '::before').backgroundImage.includes('data:image/webp'))
    await expect.poll(() => hasArt(8)).toBe(true)
    await expect.poll(() => hasArt(0)).toBe(false)
    await headings.first().evaluate(el => el.scrollIntoView())
    await expect.poll(() => hasArt(0)).toBe(true)
    await picker.locator('.close-picker').click()
    await expect.poll(() => hasArt(8)).toBe(true)
  } finally {
    await app.close()
  }
})

test('the read-only sample compares themes without replacing or closing the original document', async() => {
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: { language: 'zh-CN', theme: 'light', followSystemTheme: false, autoSave: false }
  })
  try {
    const picker = page.locator('.theme-picker')
    const toggle = picker.getByRole('switch', { name: '示例', exact: true })
    const original = page.locator('.editor-component .mu-paragraph').first()
    await original.click()
    await page.keyboard.press('End')
    await page.keyboard.type(' draft')
    await page.locator('.theme-picker-trigger').click()
    await expect(toggle).toBeChecked()
    await toggle.click()
    await expect(toggle).not.toBeChecked()
    const anchor = page.locator('.editor-component h1').filter({ hasText: 'Heading 5' })
    await anchor.evaluate(el => el.scrollIntoView({ block: 'center' }))
    const position = () => anchor.evaluate(el => el.getBoundingClientRect().top)
    const before = await position()
    await toggle.click()
    const sample = page.locator('.theme-sample')
    const preview = sample.frameLocator('iframe')
    await expect(toggle).toBeChecked()
    await expect(sample.locator('.sample-tab')).toContainText('秋岭观星志.md')
    await expect(preview.locator('.mu-read-only h1')).toContainText('秋岭观星志')
    await expect(preview.locator('.mu-container > :nth-child(-n+6)')).toHaveCount(6)
    expect(await preview.locator('.mu-container > :nth-child(-n+6)').evaluateAll(els => els.map(el => el.tagName)))
      .toEqual(['H1', 'H2', 'H3', 'H4', 'H5', 'H6'])
    await expect(preview.locator('.sample-level')).toHaveText(['H1', 'H2', 'H3', 'H4', 'H5', 'H6'])
    await expect(preview.locator('.mu-table').first().locator('.mu-table-row')).toHaveCount(5)
    await expect(preview.locator('.mu-task-list-item')).toHaveCount(7)
    await expect(preview.locator('.mu-math-block')).toHaveCount(2)
    await expect(preview.locator('.mu-github-alert')).toHaveCount(5)
    await expect(preview.locator('.mu-content-tabs-bar').getByRole('tab')).toHaveCount(5)
    await preview.locator('h1').evaluate(() => window.scrollTo(0, 500))
    await picker.locator('[data-theme-id="violet-diary"]').click()
    await expect(picker.locator('[data-theme-id="violet-diary"] .preview-label')).toBeVisible()
    await expect(preview.locator('body')).toHaveClass(/\bdark\b/)
    await expect(sample.locator('.sample-tab')).toContainText('暮色留声.md')
    await expect(preview.locator('h1')).toContainText('暮色留声')
    await expect(preview.locator('h1')).toBeInViewport()
    await picker.locator('.compare').hover()
    await page.mouse.down()
    await expect(preview.locator('h1')).toContainText('秋岭观星志')
    await expect(preview.locator('body')).not.toHaveClass(/\bdark\b/)
    await page.mouse.up()
    await expect(preview.locator('h1')).toContainText('暮色留声')
    await expect(preview.locator('body')).toHaveClass(/\bdark\b/)
    await page.keyboard.press('Escape')
    await expect(picker.locator('.apply-theme')).toHaveCount(0)
    await expect(preview.locator('body')).not.toHaveClass(/\bdark\b/)
    await sample.locator('.original').click()
    await expect(sample).toBeHidden()
    await expect(toggle).not.toBeChecked()
    await expect.poll(async() => Math.abs(await position() - before)).toBeLessThan(4)
    await toggle.click()
    await expect(sample).toBeVisible()
    await sendIpcToRenderer(app, 'mt::editor-close-tab')
    await expect(sample).toBeHidden()
    await expect(original).toContainText('draft')
    await toggle.click()
    await expect(sample).toBeVisible()
    await picker.locator('.close-picker').click()
    await expect(sample).toHaveCount(0)
    await expect(original).toContainText('draft')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('the first visible sample frame has the current theme and reuses the preview until the picker closes', async() => {
  const { app, page } = await launchWithMarkdown('# Original', {
    preferences: { language: 'zh-CN', theme: 'violet-diary', followSystemTheme: false }
  })
  try {
    const picker = page.locator('.theme-picker')
    const toggle = picker.locator('.sample-toggle')
    const sample = page.locator('.theme-sample')
    const frames = await page.evaluateHandle(() => {
      const firstFrames: Array<{ title?: string | null; dark?: boolean }> = []
      let visible = false
      function observe(): void {
        const sample = document.querySelector('.theme-sample')
        const shown = !!sample && getComputedStyle(sample).visibility === 'visible'
        if (shown && !visible) {
          const frame = sample.querySelector('iframe')
          const content = frame?.contentDocument
          firstFrames.push({ title: content?.querySelector('h1')?.textContent, dark: content?.body.classList.contains('dark') })
        }
        visible = shown
        if (firstFrames.length < 3) requestAnimationFrame(observe)
      }
      requestAnimationFrame(observe)
      return firstFrames
    })
    const firstFrames = () => frames.jsonValue()
    await page.locator('.theme-picker-trigger').click()
    const dark = { title: expect.stringContaining('暮色留声'), dark: true }
    await expect.poll(firstFrames).toEqual([dark])
    const frame = await sample.locator('iframe').elementHandle()
    await expect(sample.frameLocator('iframe').locator('.code-editor-host')).toHaveCount(0)
    await toggle.click()
    await expect(sample).toBeHidden()
    await toggle.click()
    await expect.poll(firstFrames).toEqual([dark, dark])
    await toggle.click()
    await picker.locator('[data-theme-id="pine-ink"]').click()
    await expect(picker.locator('[data-theme-id="pine-ink"] .preview-label')).toBeVisible()
    await expect(sample).toBeHidden()
    await toggle.click()
    await expect.poll(firstFrames).toEqual([dark, dark, { title: expect.stringContaining('松间借宿'), dark: false }])
    expect(await frame.evaluate(el => el.isConnected)).toBe(true)
    await toggle.click()
    await picker.locator('.close-picker').click()
    await expect(sample).toHaveCount(0)
    await page.locator('.theme-picker-trigger').click()
    await expect(toggle).toBeChecked()
    await expect(sample).toBeVisible()
  } finally {
    await app.close()
  }
})

test('the sample switch follows keyboard previews and applied themes, including both valley covers', async() => {
  const { app, page } = await launchWithMarkdown('# 我的原稿', {
    preferences: { language: 'zh-CN', theme: 'pine-ink', followSystemTheme: false, themeMotion: 'gentle', themeMotionReduce: false }
  })
  try {
    await clickMenuById(app, 'previewThemes')
    const picker = page.locator('.theme-picker')
    const toggle = picker.getByRole('switch', { name: '示例' })
    const sample = page.locator('.theme-sample')
    const preview = sample.frameLocator('iframe')
    const heading = preview.locator('h1')
    await expect(toggle).toBeChecked()
    await toggle.focus()
    await page.keyboard.press('Space')
    await expect(toggle).not.toBeChecked()
    await page.keyboard.press('Space')
    await expect(heading).toContainText('松间借宿')
    await expect(preview.locator('.mu-frontmatter')).toContainText('松关')
    await expect(preview.locator('.mu-diagram-preview svg')).toHaveCount(0)
    await inspectSampleMedia(preview)
    await expect(preview.locator('.mu-github-alert')).toHaveCount(5)
    await preview.locator('.mu-link[href="#pine-ink"]').click()
    await expect(preview.locator('.mu-table')).toBeInViewport()
    await toggle.focus()
    await page.keyboard.press('ArrowDown')
    await expect(heading).toContainText('海棠寄远')
    for (const [id, title, ending] of [
      ['valley-rift', '山河两断', '两枚石子挨在一起'],
      ['valley-reunion', '和解之印', '佐助伸手接住']
    ]) {
      await picker.locator(`[data-theme-id="${id}"]`).click()
      await picker.locator('.apply-theme').click()
      await expect(picker.locator(`[data-theme-id="${id}"] .current`)).toBeVisible()
      await expect(toggle).toBeChecked()
      await expect(sample.locator('.sample-tab')).toContainText(title + '.md')
      await expect(heading).toContainText(title)
      await expect(heading).toHaveCSS('background-image', /data:image\/webp/)
      await expect(preview.locator('.mu-container')).toContainText(ending)
      await expect(preview.locator('.am-valley')).toBeVisible()
      await expect(preview.locator('.am-strand').first()).toHaveCSS('animation-name', 'am-gust')
      for (const label of await preview.locator('.sample-level').all()) {
        expect(await label.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThan(0)
      }
    }
    await picker.locator('[data-theme-id="nord"]').click()
    await expect(heading).toContainText('秋岭观星志')
    await toggle.click()
    await expect(sample).toBeHidden()
    await expect(page.locator('.editor-component h1')).toContainText('我的原稿')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

for (const language of ['zh-CN', 'en']) {
  test(`Tempest preview shows all chapters and local illustrations in ${language}`, async() => {
    test.setTimeout(90000)
    const { app, page } = await launchWithMarkdown('# Original', {
      preferences: { language, theme: 'light', followSystemTheme: false, themeMotion: 'full', themeMotionReduce: false },
      suppressErrorDialog: true
    })
    try {
      await clickMenuById(app, 'previewThemes')
      await page.locator('.theme-picker [data-theme-id="tempest"]').click()
      const preview = page.frameLocator('.theme-sample iframe')
      await expect(preview.locator('main')).toHaveAttribute('data-motion-theme', 'tempest')
      await expect(preview.locator('h1')).toHaveCSS('background-image', /data:image\/webp/)
      await expect(preview.locator('h6')).toContainText(language === 'zh-CN' ? '窗台上的红叶' : 'A leaf on the sill')
      await expect(preview.locator('.am-title-fx .am-tempest').first()).toBeVisible()
      await inspectSampleMedia(preview)
      await expect(preview.locator('.mu-github-alert')).toHaveCount(5)
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })

  const stories = [
    ['valley-scar', '.am-storm', '雨还在下', 'Still raining'],
    ['eren', '.am-eren', '山丘上的树', 'The tree on the hill'],
    ['dorothy', '.am-dorothy', '寄给明天的风', 'Wind for tomorrow'],
    ['mar-heaven', '.am-mar-heaven', '留给明天的一页', 'A page for tomorrow'],
    ['code-geass', '.am-code-geass', '面具之后', 'Behind the mask'],
    ['parasyte', '.am-parasyte', '掌心的铅笔印', 'A pencil mark'],
    ['bleach', '.am-anime', '归途的蝶', 'A butterfly going home'],
    ['inuyasha', '.am-anime', '一起回去', 'Home together'],
    ['attack-on-titan', '.am-anime', '地图的尽头', 'At the edge of the map'],
    ['hinata', '.am-hinata', '同样的忍道', 'The same ninja way'],
    ['haku', '.am-haku', '桥上同行', 'Across the bridge'],
    ['fujihana', '.am-fujihana', '归途', 'The way home'],
    ['shonan-summer', '.am-crossing', '第二百颗星', 'Star number two hundred'],
    ['august-story', '.am-pixel', '第二声哨响', 'The second whistle'],
    ['merry-voyage', '.am-beacon', '回信', 'A reply'],
    ['xianni-teng', '.am-red-arc', '故园', 'Home ground'],
    ['xianni-heaven', '.am-golden-wheel', '十八年之约', 'Eighteen years'],
    ['madara', '.am-ember', '南贺川的约定', 'A promise on the Naka'],
    ['jujutsu', '.am-glint', '末班车之后', 'After the last train'],
    ['xianni-danxin', '.am-glint', '雾散之后', 'After the mist'],
    ['xianni-moon', '.am-meteor', '生死轮回', 'The wheel turns'],
    ['berserk', '.am-berserk', '黎明之前', 'Before Dawn'],
    ['huang-tiandi', '.am-huang-tiandi', '归途', 'The Road Home'],
    ['willow-god', '.am-willow-god', '卷末拾遗', 'A Boat Comes Home'],
    ['double-pupils', '.am-double-pupils', '一眼万年', 'A thousand years'],
    ['shi-yi', '.am-shi-yi', '第九级石阶', 'The Ninth Step'],
    ['huo-linger', '.am-huo-linger', '山口的灯', 'A light at the pass'],
    ['twin-shi', '.am-twin-shi', '云海无声', 'Silence Above the Clouds'],
    ['sand-bone', '.am-sand-bone', '落日砂海', 'Sunset Dunes'],
    ['kimimaro', '.am-water-ring', '早蕨之舞', 'Dance of the Seedling Fern'],
    ['marineford-embers', '.am-dot', '红发止战', 'Red Hair arrives'],
    ['seven-gods', '.am-glint', '柳下归途', 'Home by the willow'],
    ['rain-bells', '.am-bell-rain', '空椅与银匙', 'The empty chair'],
    ['namek-awakening', 'canvas.am-namek-awakening', '星球倒数', 'Countdown'],
    ['kikyo-starlight', '.am-dot', '花开如故', 'Bellflowers again'],
    ['tianya-dance', '.am-petal', '曲终人远', 'After the dance'],
    ['youji', '.am-ember', '灯火未熄', 'The lamp still burns'],
    ['six-paths', '.am-bell-rain', '雨停的那一刻', 'When the rain stops']
  ]
  // Each preview renders four diagrams. Bound the work per Electron session as the catalog grows.
  const batchSize = 11
  for (let first = 0; first < stories.length; first += batchSize) {
    const batch = stories.slice(first, first + batchSize)
    test(`selectable covers and illustrated stories follow the selected theme in ${language} from ${batch[0][0]}`, async() => {
      test.setTimeout(180000)
      const { app, page } = await launchWithMarkdown('# Original', {
        preferences: { language, theme: 'light', followSystemTheme: false, themeMotion: 'full', themeMotionReduce: false },
        suppressErrorDialog: true
      })
      try {
        await clickMenuById(app, 'previewThemes')
        const preview = page.frameLocator('.theme-sample iframe')
        for (const [id, effect, chinese, english] of batch) {
          await page.locator(`.theme-picker [data-theme-id="${id}"]`).click()
          await expect(preview.locator('main')).toHaveAttribute('data-motion-theme', id)
          await expect(preview.locator('h1')).toHaveCSS('background-image', /data:image\/webp/)
          if (id === 'huang-tiandi' && language === 'zh-CN') {
            const lettering = preview.locator('h1 > .mu-content').first()
            await expect(lettering).toHaveCSS('background-image', /data:image\/webp/)
            await expect(lettering).toHaveText(/荒天帝/)
          }
          await expect(preview.locator('h6')).toContainText(language === 'zh-CN' ? chinese : english)
          await expect(preview.locator('.am-title-fx ' + effect).first()).toBeVisible()
          await inspectSampleMedia(preview)
          await expect(preview.locator('.mu-github-alert')).toHaveCount(5)
        }
        await page.locator('.theme-picker .sample-toggle').click()
        await expect(page.locator('.editor-component h1')).toContainText('Original')
        await expectNoRendererErrors(app)
      } finally {
        await app.close()
      }
    })
  }
}

test('sample opens from an empty editor and yields to a new document', async() => {
  const { app, page } = await launchWithMarkdown('', { preferences: { language: 'en', theme: 'light', followSystemTheme: false } })
  try {
    await clickMenuById(app, 'previewThemes')
    const toggle = page.locator('.theme-picker .sample-toggle')
    await expect(toggle).toBeChecked()
    const sample = page.locator('.theme-sample')
    await expect(sample.frameLocator('iframe').locator('h1')).toContainText('Autumn Ridge Almanac')
    await page.locator('.theme-picker [data-theme-id="valley-reunion"]').click()
    await expect(sample.frameLocator('iframe').locator('h1')).toContainText('The Unison Sign')
    await toggle.click()
    await expect(sample).toBeHidden()
    await toggle.click()
    await expect(sample).toBeVisible()
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# Another note')
    await expect(sample).toBeHidden()
    await expect(page.locator('.mu-container h1')).toContainText('Another note')
    await expect(toggle).not.toBeChecked()
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('the picker replaces the full sidebar until explicitly closed, even while editing', async() => {
  const { app, page } = await launchWithMarkdown('Autumn', {
    preferences: { theme: 'pine-ink', followSystemTheme: false, autoSave: false },
    windowLayout: { showSideBar: false }
  })
  try {
    const sidebar = page.locator('.side-bar-left')
    const toggle = page.locator('.sidebar-toggle')
    const themeButton = page.locator('.theme-picker-trigger')
    const picker = page.locator('.theme-picker')
    await sendIpcToRenderer(app, 'mt::set-view-layout', { sideBarWidth: 330, rightColumn: 'outline' })
    await expect(page.locator('#sidebar-panel-outline')).toBeVisible()
    await expect(sidebar).toHaveCSS('width', '330px')
    const originalSidebar = await sidebar.boundingBox()
    const illustration = await sidebar.evaluate(el => getComputedStyle(el, '::before').backgroundImage)
    expect(illustration).toContain('data:image/svg+xml')
    const editor = page.locator('.editor-middle')
    const originalEditor = await editor.boundingBox()
    await themeButton.click()
    await expect(themeButton).toHaveAttribute('aria-expanded', 'true')
    await expect(sidebar).toBeHidden()
    await expect(toggle).toBeDisabled()
    expect(await picker.boundingBox()).toEqual(originalSidebar)
    const previewArt = () => picker.locator('aside').evaluate(el => getComputedStyle(el, '::before').backgroundImage)
    await expect.poll(previewArt).toBe(illustration)
    expect(await editor.boundingBox()).toEqual(originalEditor)
    await picker.locator('.sample-toggle').click()
    await picker.locator('.filters button').last().click()
    await expect(picker.locator('.sample-toggle')).not.toBeChecked()
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await expect.poll(previewArt).not.toBe(illustration)
    const paragraphs = page.locator('.mu-container .mu-paragraph')
    await paragraphs.first().click()
    await page.keyboard.press('End')
    await page.keyboard.type(' sky')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Blue')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('End')
    await page.keyboard.type('!')
    await page.keyboard.press('Escape')
    await expect(paragraphs).toHaveText(['Autumn sky!', 'Blue'])
    await expect(picker).toBeVisible()
    await sendIpcToRenderer(app, 'mt::toggle-view-layout-entry', 'showSideBar')
    await expect(sidebar).toBeHidden()
    expect(await editor.boundingBox()).toEqual(originalEditor)
    const win = await app.browserWindow(page)
    await win.evaluate(window => window.setContentSize(720, 470))
    await page.waitForFunction(() => window.innerWidth <= 720)
    const compactPicker = await picker.boundingBox()
    const compactEditor = await editor.boundingBox()
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await themeButton.click()
    await expect(themeButton).toHaveAttribute('aria-expanded', 'false')
    await expect(picker).toBeHidden()
    await expect(toggle).toBeEnabled()
    await expect(page.locator('#sidebar-panel-outline')).toBeVisible()
    expect(await sidebar.boundingBox()).toEqual(compactPicker)
    expect(await editor.boundingBox()).toEqual(compactEditor)
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    await expect(paragraphs).toHaveText(['Autumn sky!', 'Blue'])
    await toggle.click()
    await expect(sidebar).toBeHidden()
    await themeButton.click()
    expect(await picker.boundingBox()).toEqual(compactPicker)
    await picker.locator('aside header .close-picker').click()
    await expect(sidebar).toBeHidden()
  } finally {
    await app.close()
  }
})

test('command palette preview stays open across documents and leaves other windows unchanged', async() => {
  const { app, page } = await launchWithMarkdown('# Autumn', {
    preferences: { language: 'en', theme: 'pine-ink', followSystemTheme: false },
    suppressErrorDialog: true
  })
  try {
    const opened = app.waitForEvent('window')
    await clickMenuById(app, 'openThemeSettings')
    const settings = await opened
    await expect(settings.locator('.theme-slot strong')).toHaveText('松风明月')
    const editor = await app.browserWindow(page)
    await editor.evaluate(win => {
      win.focus()
      win.webContents.send('mt::show-command-palette')
    })
    const input = page.locator('.command-palette input.search')
    await expect(input).toBeVisible()
    await input.fill('Change Theme')
    await page.locator('.command-palette .command-item').filter({ hasText: 'Change Theme' }).first().click()
    await expect(input).toBeHidden()
    const picker = page.locator('.theme-picker')
    await picker.locator('.filters button').last().click()
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await expect(settings.locator('body')).not.toHaveClass(/\bdark\b/)
    await expect(settings.locator('.theme-slot strong')).toHaveText('松风明月')
    await editor.evaluate(win => win.webContents.send('mt::new-untitled-tab', true, '# Another note'))
    await expect(page.locator('.mu-container h1')).toContainText('Another note')
    await expect(picker).toBeVisible()
    await expect(page.locator('body')).toHaveClass(/\bdark\b/)
    await picker.locator('aside header .close-picker').click()
    await expect(picker).toBeHidden()
    await expect(page.locator('body')).not.toHaveClass(/\bdark\b/)
    await expect(page.locator('.theme-picker-trigger')).toContainText('松风明月')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('following the system distinguishes assigning a theme from switching now', async() => {
  const { app, page } = await launchWithMarkdown('# Autumn', {
    preferences: { language: 'en', followSystemTheme: true, lightModeTheme: 'pine-ink', darkModeTheme: 'violet-diary' }
  })
  try {
    const prefs = () => page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::get'))
    const before = await prefs()
    const dark = before.theme === 'violet-diary'
    const picker = page.locator('.theme-picker')
    const menu = dark ? 'previewLightThemes' : 'previewDarkThemes'
    const other = dark ? 'airmail' : 'night-orbit'
    const slot = dark ? 'lightModeTheme' : 'darkModeTheme'
    const current = dark ? 'grand-theatre' : 'begonia-letter'
    await clickMenuById(app, menu)
    await expect(picker.locator('.filters [aria-pressed="true"]')).toHaveText(dark ? 'Light' : 'Dark')
    await picker.locator(`[data-theme-id="${other}"]`).click()
    await expect(picker.locator('.decision')).toBeHidden()
    await picker.locator('.apply-theme').click()
    await expect(picker.locator('.decision')).toBeVisible()
    expect(await prefs()).toMatchObject({ theme: before.theme, followSystemTheme: true, [slot]: before[slot] })
    await picker.locator('.assign').click()
    await expect(picker.locator('.decision')).toBeHidden()
    await expect(picker).toBeVisible()
    expect(await prefs()).toMatchObject({ theme: before.theme, followSystemTheme: true, [slot]: other })
    const label = await app.evaluate(({ Menu }, id) => Menu.getApplicationMenu()?.getMenuItemById(id)?.label, menu)
    expect(label).toContain(dark ? '晴空航邮' : '星轨夜航')
    await clickMenuById(app, 'previewThemes')
    await picker.locator(`[data-theme-id="${current}"]`).click()
    expect(await prefs()).toMatchObject({ theme: before.theme, followSystemTheme: true, [slot]: other })
    await picker.locator('.apply-theme').click()
    await expect(picker.locator(`[data-theme-id="${current}"] .current`)).toBeVisible()
    expect(await prefs()).toMatchObject({ theme: current, followSystemTheme: true, [slot]: other })
    await clickMenuById(app, menu)
    await picker.locator(`[data-theme-id="${other}"]`).click()
    await picker.locator('.apply-theme').click()
    await expect(picker.locator('.assign')).toBeDisabled()
    await picker.locator('.fix').click()
    await expect(picker.locator(`[data-theme-id="${other}"] .current`)).toBeVisible()
    await picker.locator('aside header .close-picker').click()
    await expect(picker).toBeHidden()
    expect(await prefs()).toMatchObject({ theme: other, followSystemTheme: false })
    await clickMenuById(app, 'follow-system-theme')
    await expect.poll(prefs).toMatchObject({ theme: current, followSystemTheme: true })
    await clickMenuById(app, 'fixed-theme')
    await expect.poll(prefs).toMatchObject({ theme: current, followSystemTheme: false })
  } finally {
    await app.close()
  }
})

test('each featured preview shows its sidebar, animated margins and four painted gestures', async() => {
  test.setTimeout(240000)
  const { app, page } = await launchWithMarkdown('# Original', {
    preferences: { theme: 'light', followSystemTheme: false, themeMotion: 'gentle', themeMotionReduce: true }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    await clickMenuById(app, 'previewThemes')
    const picker = page.locator('.theme-picker')
    const sidebar = picker.locator('aside')
    const sample = page.frameLocator('.theme-sample iframe')
    const main = sample.locator('main')
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const pictures = new Set<string>()
    for (const { id } of featuredThemes) {
      await picker.locator(`[data-theme-id="${id}"]`).click()
      await expect(main).toHaveAttribute('data-motion-theme', id)
      await expect(sample.locator('.am-air')).toBeVisible()
      await expect(sample.locator('.am-air > *').first()).toBeAttached()
      await expect.poll(() => sidebar.evaluate(el => {
        const style = getComputedStyle(el, '::before')
        return style.backgroundImage.includes('data:image/') && parseFloat(style.height) > 0
      }), { message: id }).toBe(true)
      const picture = await sidebar.evaluate(el => getComputedStyle(el, '::before').backgroundImage)
      expect(pictures.has(picture), id).toBe(false)
      pictures.add(picture)
      const heading = sample.locator('.mu-container > h1').first()
      // These two themes put the divider and editable title below the illustration.
      const frame = await heading.evaluate((el, theme) => {
        const art = getComputedStyle(el, '::before')
        const separate = theme === 'monv' || theme === 'youji'
        return {
          height: separate ? parseFloat(art.height) : el.clientHeight,
          width: parseFloat(art.width),
          headingWidth: el.getBoundingClientRect().width
        }
      }, id)
      expect(frame.height, id).toBeGreaterThan(0)
      if (id === 'monv' || id === 'youji') expect(frame.width, id).toBeCloseTo(frame.headingWidth, 0)
      if (id === 'monv') expect(frame.height).toBeCloseTo(frame.width / 3, 0)
      else expect(frame.height, id).toBeLessThanOrEqual(211)

      const painted = async(name: string) => {
        const response = isAnimeTheme(id) ? id + '-' + name : name
        await expect.poll(() => sample.locator('body').evaluate((root, response) => {
          const el = [...root.querySelectorAll<HTMLCanvasElement>(`canvas[data-response="${response}"]`)].at(-1)
          if (!el?.width || !el.height) return false
          const pixels = el.getContext('2d')?.getImageData(0, 0, el.width, el.height)
          return pixels?.data.some((value, i) => i % 4 === 3 && value > 0)
        }, response), { message: id + ' ' + name }).toBe(true)
      }
      const position = { x: 44, y: 186 }
      await main.hover({ position: { x: 44, y: 102 } })
      const pane = await main.boundingBox()
      if (!pane) throw new Error('Missing sample pane for ' + id)
      await page.mouse.move(pane.x + position.x, pane.y + position.y, { steps: 6 })
      await painted(isAnimeTheme(id) ? 'trail' : id === 'kimimaro' ? 'spine' : id === 'jujutsu' ? 'dust' : 'hover')
      await main.click({ position })
      await painted(id === 'kimimaro' ? 'spikes' : id === 'hinata' ? 'twin-lions' : id === 'jujutsu' ? 'tap' : 'click')
      // Starting outside the previous tap’s 32px radius avoids turning this into a triple-click combo.
      await main.dblclick({ position: { x: position.x, y: position.y + 50 } })
      await painted(id === 'kimimaro' ? 'forest' : id === 'eight-gates' ? 'combo' : 'double')
      await main.click({ position, button: 'right' })
      await painted('context')
      await expect(sample.locator('.mu-container .theme-response')).toHaveCount(0)
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(sample.locator('.theme-response, .am-air')).toHaveCount(0)
    await picker.locator('[data-theme-id="light"]').click()
    await expect.poll(() => sidebar.evaluate(el => getComputedStyle(el, '::before').content)).toBe('none')
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
