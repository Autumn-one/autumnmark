import { expect, test } from '@playwright/test'
import { expectNoRendererErrors, launchWithMarkdown } from './helpers'

const preferences = {
  theme: 'liquid-glass',
  followSystemTheme: false,
  titleBarStyle: 'custom',
  superSubScript: true,
  footnote: true,
  highlightSyntax: true,
  inlineDiff: true,
  githubAlerts: true,
  fancyLists: true
}

test('glass distinguishes heading levels and inline Markdown in both palettes and unloads on theme change', async() => {
  const { app, page } = await launchWithMarkdown([
    '# One', 'Two\n---', '### Three', '#### Four', '##### Five', '###### Six', 'Next chapter\n===',
    '**Bold** *italic* ==mark== ~~gone~~ [-old-] {+new+} H~2~O x^2^ `code` <kbd>Esc</kbd>',
    '[direct](https://example.org) [ref][x] <https://example.org> [^a] $x^2$',
    '![absent](unavailable.png)', '[x]: https://example.org', '[^a]: Footnote'
  ].join('\n\n'), { verifiedStar: true, preferences })
  try {
    const editor = page.locator('.mu-container')
    const switchTheme = async(theme: string) => {
      await page.evaluate(theme => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme }), theme)
    }
    for (const [theme, accent, row] of [['liquid-glass', 'rgb(139, 222, 255)', '100%'], ['liquid-glass-light', 'rgb(0, 94, 137)', '0%']]) {
      await switchTheme(theme)
      await expect(editor.locator('h5')).toHaveCSS('color', accent)
      const cover = editor.locator('h1').first()
      await expect(cover).toHaveCSS('background-image', /linear-gradient/)
      await expect.poll(() => cover.evaluate(el => getComputedStyle(el, '::after').backgroundImage.startsWith('url("data:image/webp'))).toBe(true)
      expect(await editor.locator('h1.mu-setext-heading').evaluate(el => getComputedStyle(el, '::after').content)).toBe('none')
      const levels = await editor.locator('h1,h2,h3,h4,h5,h6').evaluateAll(headings => headings.slice(0, 6).map(el => {
        const before = getComputedStyle(el, '::before')
        return {
          size: parseFloat(getComputedStyle(el).fontSize),
          pane: before.backgroundImage.includes('data:image/webp') ? before.backgroundPosition : '',
          border: before.borderTopStyle,
          radius: before.borderRadius
        }
      }))
      expect(levels.every(({ size }, i) => !i || size < levels[i - 1].size)).toBe(true)
      expect(levels.slice(1, 4).map(level => level.pane)).toEqual(['100% ' + row, '50% ' + row, '0% ' + row])
      expect(levels[4].border).toBe('solid')
      expect(levels[5].radius).toBe('50%')
      await expect(editor.locator('strong')).toHaveCSS('font-weight', '750')
      await expect(editor.locator('mark')).toHaveCSS('background-image', /linear-gradient/)
      await expect(editor.locator('.mu-inline-diff-deletion')).toHaveCSS('text-decoration-line', 'line-through')
      await expect(editor.locator('.mu-inline-diff-addition')).toHaveCSS('box-shadow', /inset/)
      await expect(editor.locator('code')).toHaveCSS('color', accent)
      await expect(editor.locator('kbd')).toHaveCSS('border-bottom-width', '2px')
      await expect(editor.locator('.mu-link')).toHaveCSS('text-decoration-style', 'solid')
      await expect(editor.locator('.mu-reference-link')).toHaveCSS('text-decoration-style', 'dashed')
      await expect(editor.locator('.mu-auto-link')).toHaveCSS('text-decoration-style', 'dotted')
      const missing = editor.locator('.mu-inline-image.mu-image-fail')
      await expect(missing).toBeVisible()
      const warning = await missing.evaluate(el => getComputedStyle(el, '::before').color)
      await expect(editor.locator('.mu-inline-diff-deletion')).toHaveCSS('color', warning)
      await expect(editor.locator('.mu-inline-footnote-identifier')).toHaveCSS('box-shadow', /inset/)
      await expect(editor.locator('.mu-footnote')).toHaveCSS('box-shadow', /inset/)
    }
    await switchTheme('light')
    await expect(editor.locator('h1').first()).toHaveCSS('background-image', 'none')
    await expect(editor.locator('h5')).not.toHaveCSS('color', 'rgb(0, 94, 137)')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('narrow glass titles wrap around the cover and follow the motion level', async() => {
  const { app, page } = await launchWithMarkdown([
    '沿着北岸的银杏林，等一束晨光落在湖心\n===',
    '## 从北岸出发，穿过湿润的树林，抵达雾中的旧渡口',
    '### 栈桥尽头的灯，是这片灰蓝色水面上最后一点暖色',
    '#### 风吹过芦苇丛', '##### 光线与倒影', '###### 补记与校对'
  ].join('\n\n'), { verifiedStar: true, preferences: { ...preferences, themeMotion: 'gentle', themeMotionReduce: false } })
  try {
    const editor = page.locator('.mu-container')
    await editor.evaluate(el => { el.style.maxWidth = '440px' })
    const title = editor.locator('h1.mu-setext-heading')
    const animation = () => title.evaluate(el => getComputedStyle(el, '::after').animationName)
    await expect.poll(animation).toBe('glass-leaf-float')
    await expect(page.locator('.theme-motion-scene .am-air')).toHaveCount(0)
    const metrics = await editor.locator('h1,h2,h3,h4,h5,h6').evaluateAll(elements => elements.map(el => ({
      width: el.clientWidth,
      content: el.scrollWidth,
      size: parseFloat(getComputedStyle(el).fontSize)
    })))
    expect(metrics).toHaveLength(6)
    expect(metrics.every(({ width, content }) => content <= width + 1)).toBe(true)
    expect(metrics.every(({ size }, i) => !i || size < metrics[i - 1].size)).toBe(true)
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { themeMotion: 'full' }))
    await expect(page.locator('.theme-motion-scene .am-air .am-haze')).toHaveCount(2)
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { themeMotion: 'off' }))
    await expect.poll(animation).toBe('none')
    await expect(page.locator('.theme-motion-scene')).toHaveCount(0)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('glass keeps the five alerts, nested quotes, list markers, tasks and table alignment distinct', async() => {
  const alerts = ['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION']
  const { app, page } = await launchWithMarkdown([
    '> Outer\n>\n> > Inner',
    ...alerts.map(kind => '> [!' + kind + ']\n> Body'),
    '---', '- One\n  - Sub', '1. First', 'a. Fancy', '- [x] Done\n- [ ] Later',
    '|Name|Value|\n|:---|---:|\n|North|1|'
  ].join('\n\n'), { verifiedStar: true, preferences: { ...preferences, theme: 'liquid-glass-light' } })
  try {
    const editor = page.locator('.mu-container')
    const titles = editor.locator('.mu-github-alert > .mu-alert-title')
    await expect(titles).toHaveCount(5)
    const colors = await titles.evaluateAll(nodes => nodes.map(el => getComputedStyle(el).color))
    expect(new Set(colors).size).toBe(5)
    await expect(editor.locator('blockquote blockquote')).toHaveCSS('border-inline-start-color', 'rgb(81, 64, 155)')
    const markers = await editor.locator('ol > li').evaluateAll(nodes => nodes.map(el => getComputedStyle(el, '::marker').color))
    expect(new Set(markers).size).toBe(2)
    await expect(editor.locator('.mu-checkbox-checked ~ .mu-paragraph')).toHaveCSS('text-decoration-line', 'line-through')
    await expect(editor.locator('.mu-task-list-item').last().locator('p')).toHaveCSS('text-decoration-line', 'none')
    const table = editor.locator('.mu-table-inner')
    await expect(table).toHaveCSS('border-radius', '14px')
    const divider = editor.locator('.mu-thematic-break')
    const line = await divider.evaluate(el => {
      const style = getComputedStyle(el, '::before')
      return { border: style.borderTopStyle, fill: style.backgroundImage }
    })
    expect(line.border).toBe('none')
    expect(line.fill).toContain('linear-gradient')
    expect(await divider.evaluate(el => getComputedStyle(el, '::after').backgroundImage.includes('data:image/webp'))).toBe(true)
    await expect(table.locator('td').first()).toHaveCSS('background-image', /linear-gradient/)
    await expect(table.locator('td').last()).toHaveCSS('text-align', 'right')
    await table.locator('td').last().click()
    await expect(table.locator('td.mu-active')).toHaveCSS('box-shadow', /2px inset/)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('glass styles extension blocks and keeps content tabs and folds interactive', async() => {
  const { app, page } = await launchWithMarkdown([
    '---\ntitle: Sky\n---', '[TOC]', '# Sky',
    '    indented code', '<u data-blank="answer">＿＿</u>', '```input\nYour answer\n```',
    '```ts title="sky.ts" {1}\nconst star = 1\n```', '$$\nx^2\n$$',
    '<!-- tabs -->', '### | Stars', 'Star chart', '### | Moon', 'Moon chart', '<!-- /tabs -->',
    '<!-- fold open -->', '**Details**', 'Log entry', '<!-- /fold -->'
  ].join('\n\n'), { verifiedStar: true, preferences })
  try {
    const editor = page.locator('.mu-container')
    await expect(editor.locator('.mu-frontmatter')).toHaveCSS('box-shadow', /inset/)
    await expect(editor.locator('.toc-container')).toHaveCSS('background-image', /linear-gradient/)
    await expect(editor.locator('.mu-indented-code')).toHaveCSS('box-shadow', /rgb\(112, 238, 227\) 3px/)
    await expect(editor.locator('.mu-inline-blank')).toHaveCSS('text-decoration-style', 'dotted')
    await expect(editor.locator('.mu-input-box [data-input-box]')).toHaveCSS('border-top-style', 'dashed')
    await expect(editor.locator('.mu-code-block-title')).toHaveCSS('background-image', /linear-gradient/)
    await expect(editor.locator('.mu-math-preview')).toHaveCSS('box-shadow', /inset/)
    const bar = editor.locator('.mu-content-tabs-bar')
    expect(await bar.evaluate(el => el.getBoundingClientRect().height)).toBeLessThanOrEqual(36)
    const second = editor.locator('.mu-content-tab').nth(1)
    await second.click()
    await expect(second).toHaveAttribute('aria-selected', 'true')
    await expect(second).toHaveCSS('box-shadow', /inset/)
    await expect(editor.getByText('Moon chart', { exact: true })).toBeVisible()
    const toggle = editor.locator('.mu-fold-block-toggle')
    await toggle.click()
    await expect(editor.locator('.mu-fold-block-open')).toHaveCount(0)
    await toggle.click()
    await expect(editor.locator('.mu-fold-block-open')).toBeVisible()
    await expect(editor.getByText('Log entry', { exact: true })).toBeVisible()
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
