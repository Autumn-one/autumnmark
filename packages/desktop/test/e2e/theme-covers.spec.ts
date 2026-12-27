import { expect, test } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import type { Locator } from 'playwright'
import { expectNoRendererErrors, launchWithMarkdown, selectEditorTheme, sendIpcToRenderer, setSourceMarkdown } from './helpers'

const content = ['# One', 'Text', '## Subheading', 'Two\n===', '# Three', '# Four', '# Five', '# Six'].join('\n\n')
const preferences = { language: 'en', theme: 'valley-reunion', followSystemTheme: false }

function sequence(titles: Locator) {
  return titles.evaluateAll(nodes => nodes.map(el => Number(getComputedStyle(el).getPropertyValue('--am-slot'))))
}

function distinctIllustrations(titles: Locator, layer: 'original' | 'panorama' = 'original') {
  return titles.evaluateAll((nodes, layer) => new Set(nodes.map(el => {
    const image = layer === 'original'
      ? getComputedStyle(el, '::before').backgroundImage
      : getComputedStyle(el).getPropertyValue('--am-panorama')
    return image.match(/url\("data:image\/webp[^"]+"/)?.[0]
  }).filter(Boolean)).size, layer)
}

test('the sidebar previews every H1 cover without changing the document cycle or applying a theme', async() => {
  test.setTimeout(60000)
  const { app, page } = await launchWithMarkdown(content, {
    preferences: { ...preferences, language: 'zh-CN', theme: 'seven-gods', themeMotion: 'full', themeMotionReduce: false },
    suppressErrorDialog: true
  })
  try {
    const picker = page.locator('.theme-picker')
    const gallery = picker.locator('.heading-gallery')
    const sample = page.locator('.theme-sample')
    const preview = sample.frameLocator('iframe')
    const titles = preview.locator('.mu-read-only .mu-container > h1')
    const documentTitles = page.locator('.editor-wrapper .mu-container > h1')
    const cycle = [1, 2, 3, 4, 5, 1]
    await expect.poll(() => sequence(documentTitles)).toEqual(cycle)
    await sendIpcToRenderer(app, 'mt::set-view-layout', { sideBarWidth: 220, rightColumn: 'outline' })
    await page.locator('.theme-picker-trigger').click()
    await expect(gallery).toContainText('全部一级标题')
    await expect(gallery.locator('small')).toHaveText('8')
    await expect(titles).toHaveCount(1)
    await titles.evaluate(() => window.scrollTo(0, 350))
    await gallery.click()
    await expect(gallery).toHaveAttribute('aria-expanded', 'true')
    await expect.poll(() => sequence(titles)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    await expect.poll(() => distinctIllustrations(titles)).toBe(8)
    await expect(titles.first()).toBeInViewport()
    await expect(titles.last()).toContainText('柳枝引归')
    await titles.last().scrollIntoViewIfNeeded()
    await gallery.click()
    await expect(titles).toHaveCount(1)
    await expect.poll(() => titles.evaluate(() => window.scrollY)).toBe(350)
    await gallery.click()
    await picker.locator('[data-theme-id="haku"]').click()
    await expect.poll(() => sequence(titles)).toEqual([1, 2, 3, 4, 5, 6])
    await expect.poll(() => distinctIllustrations(titles)).toBe(6)
    await titles.last().scrollIntoViewIfNeeded()
    await expect(preview.locator('canvas.am-haku[data-slot="6"]')).toBeVisible()
    await titles.last().click()
    await page.keyboard.press('Escape')
    await expect(titles).toHaveCount(1)
    await expect(gallery).toHaveAttribute('aria-expanded', 'false')
    await expect(picker.locator('.apply-theme')).toBeVisible()
    await picker.locator('[data-theme-id="monv"]').click()
    await expect(gallery.locator('small')).toHaveText('5')
    await gallery.click()
    await expect.poll(() => sequence(titles)).toEqual([1, 2, 3, 4, 5])
    await expect.poll(() => distinctIllustrations(titles)).toBe(5)
    await expect(titles.last()).toContainText('镇神珠')
    await gallery.click()
    await picker.locator('[data-theme-id="huang-tiandi"]').click()
    await gallery.click()
    await expect(titles).toHaveCount(3)
    await expect(titles.first().locator('.mu-content')).toHaveCSS('background-image', /data:image\/webp/)
    await gallery.click()
    await picker.locator('.sample-toggle').click()
    await gallery.click()
    await expect(titles).toHaveCount(3)
    await expect(gallery).toContainText('返回文档')
    await page.keyboard.press('Escape')
    await expect(sample).toBeHidden()
    await picker.locator('[data-theme-id="light"]').click()
    await expect(gallery).toHaveCount(0)
    await picker.locator('.close-picker').click()
    await expect.poll(() => sequence(documentTitles)).toEqual(cycle)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('comparing a single-style theme temporarily leaves the H1 gallery', async() => {
  const { app, page } = await launchWithMarkdown('# Original', {
    preferences: { ...preferences, theme: 'light' }
  })
  try {
    await page.locator('.theme-picker-trigger').click()
    const picker = page.locator('.theme-picker')
    const preview = page.frameLocator('.theme-sample iframe')
    const titles = preview.locator('.mu-container > h1')
    await picker.locator('[data-theme-id="itachi"]').click()
    await picker.getByRole('button', { name: 'All H1 styles' }).click()
    await expect(titles).toHaveCount(2)
    await expect.poll(() => titles.evaluateAll(nodes => new Set(nodes.map(el => getComputedStyle(el).backgroundImage)).size)).toBe(2)
    await page.keyboard.down('Space')
    await expect(titles).toContainText('Autumn Ridge Almanac')
    await page.keyboard.up('Space')
    await expect(titles).toHaveCount(2)
    await picker.locator('[data-theme-id="light"]').click()
    await expect(titles).toContainText('Autumn Ridge Almanac')
    await picker.locator('[data-theme-id="itachi"]').click()
    await expect(titles).toContainText('Crows in the Moonlight')
    await expect(picker.locator('.heading-gallery')).toHaveAttribute('aria-expanded', 'false')
  } finally {
    await app.close()
  }
})

test('cover choices follow a document across themes and reopening, independently of Markdown', async() => {
  test.setTimeout(90000)
  const { app, page, filePath } = await launchWithMarkdown(content, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const titles = page.locator('.editor-wrapper .mu-container > h1')
    const menu = page.locator('.covers-menu:popover-open')
    const cycle = page.locator('.covers-trigger')
    const slot = (n: number) => menu.locator(`[data-cover="${n}"]`)
    const done = () => menu.locator('.done').click()
    await expect(titles).toHaveCount(6)
    await expect.poll(() => sequence(titles)).toEqual([1, 2, 3, 4, 5, 1])
    await expect.poll(() => distinctIllustrations(titles)).toBe(5)
    await titles.nth(1).hover()
    await page.locator('.covers-change').click()
    await slot(4).click()
    await done()
    await expect.poll(() => sequence(titles)).toEqual([1, 4, 3, 4, 5, 1])
    await cycle.click()
    for (const n of [1, 2, 3, 4]) await slot(n).click()
    await expect(slot(5)).toBeDisabled()
    await slot(3).click()
    await done()
    const custom = [5, 4, 5, 3, 5, 3]
    await expect.poll(() => sequence(titles)).toEqual(custom)
    expect(await distinctIllustrations(titles, 'panorama')).toBe(3)
    await expect.poll(() => titles.first().evaluate(el => getComputedStyle(el, '::before').animationName)).toBe('am-cover-glow')
    await expect(page.locator('.editor-wrapper .am-title-fx')).toBeHidden()
    await selectEditorTheme(page, 'shonan-summer')
    await expect.poll(() => sequence(titles)).toEqual([1, 2, 3, 4, 5, 1])
    await selectEditorTheme(page, preferences.theme)
    await expect.poll(() => sequence(titles)).toEqual(custom)
    await page.reload()
    await expect.poll(() => sequence(titles), { timeout: 15000 }).toEqual(custom)
    expect(readFileSync(filePath, 'utf8')).toBe(content)
    await setSourceMarkdown(page, app, '# Intro\n\n' + content)
    await expect.poll(() => sequence(titles)).toEqual([5, 3, 4, 3, 5, 3, 5])
    await cycle.click()
    await menu.locator('select').selectOption({ index: 3 })
    await menu.locator('footer button').first().click()
    await done()
    await expect.poll(() => sequence(titles)).toEqual([5, 3, 5, 3, 5, 3, 5])
  } finally {
    await app.close()
  }
})

test('Seven Gods starts with five scenes and persists optional covers without touching Markdown', async() => {
  const markdown = content.replace('# One', '# 独战七神')
  const { app, page, filePath } = await launchWithMarkdown(markdown, {
    preferences: { ...preferences, theme: 'seven-gods', language: 'zh-CN' }
  })
  try {
    const headings = page.locator('.editor-wrapper .mu-container > h1')
    const menu = page.locator('.covers-menu:popover-open')
    const cycle = page.locator('.covers-trigger')
    const initial = [1, 2, 3, 4, 5, 1]
    await expect.poll(() => sequence(headings)).toEqual(initial)
    await page.locator('.editor-wrapper .mu-paragraph').first().click()
    await expect(headings.first().locator('.mu-content')).toHaveCSS('writing-mode', 'vertical-rl')
    await expect(headings.nth(1).locator('.mu-content')).toHaveCSS('writing-mode', 'horizontal-tb')
    await cycle.click()
    await expect(menu.locator('[data-cover]')).toHaveCount(8)
    await expect(menu.locator('[aria-pressed=true]')).toHaveCount(5)
    await expect(menu.locator('[data-cover="1"]')).toContainText('七火临城')
    await expect(menu.locator('[data-cover="3"]')).toContainText('皇道龙气')
    await expect(menu.locator('[data-cover="7"]')).toContainText('破空截蟒')
    await menu.locator('[data-cover="8"]').click()
    await menu.locator('select').selectOption({ index: 3 })
    await menu.locator('[data-cover="7"]').click()
    await menu.locator('.done').click()
    const chosen = [1, 2, 7, 4, 5, 8]
    await expect.poll(() => sequence(headings)).toEqual(chosen)
    await expect.poll(() => distinctIllustrations(headings)).toBe(6)
    await page.reload()
    await expect.poll(() => sequence(headings), { timeout: 15000 }).toEqual(chosen)
    await cycle.click()
    await menu.getByRole('button', { name: '恢复默认顺序' }).click()
    await menu.locator('select').selectOption({ index: 3 })
    await menu.getByRole('button', { name: '跟随全文' }).click()
    await menu.locator('.done').click()
    await expect.poll(() => sequence(headings)).toEqual(initial)
    expect(readFileSync(filePath, 'utf8')).toBe(markdown)
  } finally {
    await app.close()
  }
})

for (const theme of [preferences.theme, 'jujutsu', 'kimimaro', 'berserk', 'twin-shi', 'shi-yi', 'huo-linger', 'double-pupils', 'huang-tiandi', 'willow-god', 'xianni-danxin', 'sand-bone', 'valley-scar', 'hinata', 'seven-gods', 'fujihana', 'bleach', 'inuyasha', 'attack-on-titan', 'eren', 'mar-heaven', 'dorothy', 'parasyte', 'tempest', 'code-geass', 'haku', 'madara']) {
  test(`split preview and standalone themed HTML retain individual cover choices for ${theme}`, async() => {
    const { app, page } = await launchWithMarkdown(content, { preferences: { ...preferences, theme, editorLayout: 'split' } })
    try {
      const titles = page.locator('.split-preview-pane .mu-container > h1')
      await expect(titles).toHaveCount(6)
      await page.locator('.covers-trigger').click()
      const menu = page.locator('.covers-menu:popover-open')
      await menu.locator('select').selectOption({ index: 2 })
      const threeCovers = ['tempest', 'twin-shi', 'shi-yi', 'huo-linger', 'huang-tiandi', 'willow-god', 'berserk', 'madara'].includes(theme)
      await menu.locator(threeCovers ? '[data-cover="3"]' : '[data-cover="5"]').click()
      await menu.locator('.done').click()
      const expected = threeCovers ? [1, 3, 3, 1, 2, 3] : [1, 5, 3, 4, 5, 1]
      await expect.poll(() => sequence(titles)).toEqual(expected)
      const file = test.info().outputPath('covers.html')
      await app.evaluate(({ dialog }, filePath) => {
        dialog.showSaveDialog = async() => ({ canceled: false, filePath })
      }, file)
      await sendIpcToRenderer(app, 'mt::show-export-dialog', 'styledHtml')
      await page.locator('.print-settings-dialog .button-primary').click()
      await expect.poll(() => existsSync(file)).toBe(true)
      const opening = app.waitForEvent('window')
      await app.evaluate(({ BrowserWindow }) => new BrowserWindow({ show: false }).loadURL('about:blank'))
      const reader = await opening
      await reader.goto(pathToFileURL(file).href)
      const exported = reader.locator('.mu-container > h1')
      expect(await sequence(exported)).toEqual(expected)
      expect(await distinctIllustrations(exported)).toBe(new Set(expected).size)
      expect(await distinctIllustrations(exported, 'panorama')).toBe(new Set(expected).size)
      await expect(reader.locator('.covers-trigger, .covers-change')).toHaveCount(0)
      if (theme !== preferences.theme) {
        await reader.emulateMedia({ media: 'print' })
        const ornament = await reader.locator('.mu-container > h2').evaluate((el, themeId) => {
          const raster = themeId === 'huo-linger' || themeId === 'parasyte' || themeId === 'tempest' || themeId === 'code-geass'
          const style = getComputedStyle(el, raster || themeId === 'sand-bone' ? '::after' : '::before')
          const mime = raster ? 'data:image/webp' : 'data:image/svg+xml'
          return { embedded: style.backgroundImage.includes(mime), animation: style.animationName }
        }, theme)
        expect(ornament).toEqual({ embedded: true, animation: 'none' })
      }
    } finally {
      await app.close()
    }
  })
}

test('illustrated themes keep a full 3:1 picture behind a wrapping title', async() => {
  test.setTimeout(120000)
  const { app, page } = await launchWithMarkdown('# 那场雨停以后我们在终结谷里又一次并肩而立\n\n' + content, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const editor = page.locator('.editor-wrapper .mu-container')
    const titles = editor.locator(':scope > h1')
    for (const theme of ['valley-reunion', 'valley-rift', 'valley-scar', 'shonan-summer', 'august-story', 'merry-voyage',
      'xianni-teng', 'xianni-heaven', 'xianni-moon', 'jujutsu', 'kimimaro', 'hinata',
      'marineford-embers', 'seven-gods', 'rain-bells', 'namek-awakening', 'kikyo-starlight', 'tianya-dance', 'fujihana', 'haku',
      'bleach', 'inuyasha', 'attack-on-titan']) {
      if (theme !== preferences.theme) {
        await page.evaluate(next => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: next }), theme)
        await expect(page.locator('.editor-wrapper')).toHaveAttribute('data-motion-theme', theme)
      }
      await expect.poll(() => distinctIllustrations(titles), { message: theme }).toBe(5)
      for (const [width, height] of [[500, 150], [760, 190], [1200, 210], [2045, 210], [2560, 256]]) {
        await editor.evaluate((el, px) => {
          el.style.boxSizing = 'content-box'
          el.style.maxWidth = 'none'
          el.style.width = px + 'px'
        }, width)
        const frame = await titles.first().evaluate(el => {
          const style = getComputedStyle(el, '::before')
          const background = getComputedStyle(el)
          const text = el.querySelector('.mu-content')?.getBoundingClientRect()
          if (!text) throw new Error('Missing title')
          return {
            width: parseFloat(style.width), height: parseFloat(style.height),
            heading: el.clientHeight, text: text.height,
            hasBackdrop: background.backgroundImage.includes('data:image/webp'),
            size: background.backgroundSize.split(', ').at(-1),
            align: background.backgroundPositionX.split(', ').at(-1)
          }
        })
        expect(frame.height, theme).toBeCloseTo(height, 0)
        expect(frame.width, theme).toBeCloseTo(frame.height * 3, 0)
        expect(frame.heading, theme).toBeGreaterThanOrEqual(frame.text - 1)
        expect(frame.heading, theme).toBeLessThanOrEqual(height + 1)
        if (width >= 1200) {
          expect(frame.hasBackdrop, theme).toBe(true)
          expect(frame.size, theme).toBe(`auto ${height}px`)
          expect(frame.align, theme).toBe(theme === 'valley-rift' || theme === 'valley-reunion' ? '50%' : '100%')
        }
      }
    }
    await selectEditorTheme(page, 'pine-ink')
    await expect(page.locator('.covers-trigger')).toHaveCount(0)
    await expect.poll(() => sequence(titles)).toEqual(Array(7).fill(0))
  } finally {
    await app.close()
  }
})

test('Hinata follows the visible heading, its pinned art and the motion preferences', async() => {
  const { app, page, filePath } = await launchWithMarkdown(content, {
    preferences: { ...preferences, theme: 'hinata', themeMotion: 'gentle', themeMotionPauseBackground: false }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const effects = host.locator('.theme-motion-scene canvas.am-hinata')
    const headings = host.locator('.mu-container > h1')
    const first = host.locator('.am-hinata[data-slot="1"]').first()
    await expect(first).toBeVisible()
    await expect(first).toHaveCSS('pointer-events', 'none')
    await expect(host.locator('.mu-container canvas, .am-air')).toHaveCount(0)
    await page.locator('.covers-trigger').click()
    const menu = page.locator('.covers-menu:popover-open')
    await menu.locator('select').selectOption({ index: 1 })
    await expect(menu.locator('[data-cover]')).toHaveText([
      'A Glance Back', 'Byakugan', 'In His Defense', 'Twin Lion Fists', 'Holding On'
    ])
    await menu.locator('[data-cover="4"]').click()
    await menu.locator('.done').click()
    await expect.poll(() => sequence(headings)).toEqual([4, 2, 3, 4, 5, 1])
    const overlay = host.locator('.am-hinata[data-slot="4"]').first()
    await expect(overlay).toBeVisible()
    const pixels = () => overlay.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())
    const before = await pixels()
    await expect.poll(async() => (await pixels()) !== before).toBe(true)
    await expect.poll(async() => {
      const box = await headings.first().boundingBox()
      const layer = await overlay.boundingBox()
      return box && layer && Math.abs(box.x - layer.x) < 2 && Math.abs(box.y - layer.y) < 2 && layer.width < box.width * 0.6
    }).toBe(true)
    await headings.nth(4).scrollIntoViewIfNeeded()
    await expect(host.locator('.am-hinata[data-slot="5"]')).toBeVisible()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(effects).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(content)
  } finally {
    await app.close()
  }
})

test('Namek keeps its animated covers aligned with the chosen illustration', async() => {
  const markdown = 'Golden Awakening\n===\n\nText'
  const { app, page, filePath } = await launchWithMarkdown(markdown, {
    preferences: { ...preferences, theme: 'namek-awakening', themeMotion: 'full', themeMotionReduce: true, themeMotionPauseBackground: false }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const title = host.locator('.mu-container > h1')
    const overlay = host.locator('canvas.am-namek-awakening')
    const pixels = () => overlay.evaluate((el: HTMLCanvasElement) => {
      const context = el.getContext('2d')
      if (!context) throw new Error('Missing cover canvas context')
      const data = context.getImageData(Math.floor(el.width * 0.5), 0, Math.floor(el.width * 0.4), el.height).data
      return data.reduce((sum, byte) => sum + byte, 0)
    })
    const choose = async(slot: number) => {
      await title.hover()
      await page.locator('.covers-change').click()
      const menu = page.locator('.covers-menu:popover-open')
      await menu.locator(`[data-cover="${slot}"]`).click()
      await menu.locator('.done').click()
      await expect(overlay).toHaveAttribute('data-slot', String(slot))
    }
    await expect(overlay).toHaveAttribute('data-slot', '1')
    await expect(overlay).toHaveCSS('pointer-events', 'none')
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
    for (const slot of [1, 5]) {
      if (slot === 5) await choose(slot)
      await expect.poll(pixels).toBeGreaterThan(0)
      const before = await pixels()
      await expect.poll(pixels).not.toBe(before)
      const width = await title.evaluate(el => parseFloat(getComputedStyle(el, '::before').width))
      await expect.poll(() => overlay.evaluate(el => el.getBoundingClientRect().width)).toBeCloseTo(width, 0)
    }
    await choose(2)
    await expect.poll(pixels).toBe(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(overlay).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(markdown)
  } finally {
    await app.close()
  }
})

test('Valley Scar keeps its weather aligned when the first cover is replaced', async() => {
  const { app, page, filePath } = await launchWithMarkdown(content, {
    preferences: { ...preferences, theme: 'valley-scar', themeMotion: 'full', themeMotionReduce: true }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const canvas = host.locator('.am-title-fx canvas.am-storm')
    const title = host.locator('.mu-container > h1').first()
    await expect(canvas).toBeVisible()
    await expect(host.locator('.mu-container canvas.am-storm')).toHaveCount(0)
    await page.locator('.covers-trigger').click()
    const menu = page.locator('.covers-menu:popover-open')
    await menu.locator('select').selectOption({ index: 1 })
    await menu.locator('[data-cover="4"]').click()
    await menu.locator('.done').click()
    await expect.poll(() => sequence(title)).toEqual([4])
    await expect(canvas).toBeVisible()
    const width = await title.evaluate(el => parseFloat(getComputedStyle(el, '::before').width))
    await expect.poll(() => canvas.evaluate(el => el.getBoundingClientRect().width)).toBeCloseTo(width, 0)
    await expect(canvas).toHaveCSS('pointer-events', 'none')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(canvas).toHaveCount(0)
    await expect.poll(() => sequence(title)).toEqual([4])
    expect(readFileSync(filePath, 'utf8')).toBe(content)
  } finally {
    await app.close()
  }
})
