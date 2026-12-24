import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown } from './helpers'

const theme = 'fujihana'
const options = { ...defaults(theme), writing: true }
const preferences = {
  theme, followSystemTheme: false, language: 'zh-CN', themeMotion: 'full', themeMotionPauseBackground: false,
  themeMotionPauseTyping: false, themeExperiences: [options], autoSave: false
}

test('Fujihana keeps effects and chapter accents aligned with the pinned cover', async() => {
  const markdown = '序\n\n# 藤花夜行\n\n### 修行\n\n雾气散开。\n\n# 蝶屋\n\n### 月色'
  const { app, page, filePath } = await launchWithMarkdown(markdown, { preferences })
  try {
    await page.bringToFront()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const ambient = host.locator('canvas.am-fujihana')
    const headings = host.locator('.mu-container > h3')
    await expect(ambient.first()).toBeVisible()
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
    await expect(headings.first()).toHaveCSS('color', 'rgb(119, 214, 223)')
    await page.locator('.covers-trigger').click()
    const menu = page.locator('.covers-menu:popover-open')
    await menu.locator('select').selectOption({ index: 1 })
    await expect(menu.locator('[data-cover]')).toHaveText(['水纹狐面', '炎车破夜', '霹雳一闪', '蝶屋月影', '藤袭破晓'])
    await menu.locator('[data-cover="4"]').click()
    await menu.locator('.done').click()
    const art = host.locator('canvas.am-fujihana[data-slot="4"]')
    await expect(art).toBeVisible()
    await expect(art).toHaveCSS('pointer-events', 'none')
    await expect(headings.first()).toHaveCSS('color', 'rgb(210, 170, 247)')
    await expect(headings.last()).toHaveCSS('color', 'rgb(255, 155, 97)')
    const frame = await art.boundingBox()
    if (!frame) throw new Error('Missing butterfly cover')
    await page.bringToFront()
    await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(true)
    const x = frame.x + frame.width * 0.51
    const y = frame.y + frame.height * 0.7
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + frame.width * 0.25, y - frame.height * 0.4, { steps: 5 })
    await page.mouse.up()
    await expect(page.locator('canvas[data-response="scene"]')).toHaveCount(1)
    await expect(page.locator('canvas[data-response="cut"]')).toHaveCount(1)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(ambient).toHaveCount(0)
    await page.mouse.click(x, y)
    await expect(page.locator('.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(markdown)
  } finally {
    await app.close()
  }
})

test('Fujihana preserves selection and respects typing and checklist preferences', async() => {
  const { app, page } = await launchWithMarkdown('Notes\n\n# 水纹狐面\n\nWater on stone.\n\n- [ ] First\n- [ ] Last', {
    preferences
  })
  try {
    await page.bringToFront()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const editor = page.locator('.editor-wrapper .mu-container')
    const text = editor.locator('.mu-paragraph').filter({ hasText: 'Water on stone.' })
    const stamp = page.locator('canvas[data-response="stamp"]')
    const typed = page.locator('canvas[data-response="type"]')
    const tasks = editor.locator('.mu-task-list-checkbox')
    await expect(tasks).toHaveCount(2)
    await tasks.first().click()
    await expect(page.locator('canvas[data-response="cut"]')).toHaveCount(1)
    await expect(stamp).toHaveCount(0)
    await tasks.last().click()
    await expect(stamp).toBeVisible()
    await expect(stamp).toHaveCSS('pointer-events', 'none')
    await expect(page.locator('.theme-response')).toHaveCount(0)
    await page.bringToFront()
    await text.scrollIntoViewIfNeeded()
    const { x, y } = await text.evaluate(el => {
      const range = document.createRange()
      range.selectNodeContents(el.querySelector('.mu-plain-text') ?? el)
      const box = range.getBoundingClientRect()
      return { x: box.left + 6, y: box.top + box.height / 2 }
    })
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 60, y, { steps: 6 })
    await page.mouse.up()
    await expect.poll(() => page.evaluate(() => document.getSelection()?.toString())).toContain('ater')
    await expect(page.locator('.theme-response')).toHaveAttribute('data-response', 'selection')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowRight' : 'End')
    await page.bringToFront()
    await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(true)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.imeSetComposition', { text: '藤', selectionStart: 1, selectionEnd: 1 })
    await expect(text).toContainText('藤')
    await expect(typed).toHaveCount(0)
    await cdp.send('Input.insertText', { text: '藤花' })
    await expect(text).toHaveText('Water on stone.藤花')
    await expect(typed).toBeVisible()
    await cdp.detach()
    await page.keyboard.type(' More')
    await expect(text).toHaveText('Water on stone.藤花 More')
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { themeMotionPauseTyping: true }))
    await expect(typed).toHaveCount(0)
    await page.keyboard.type(' ink')
    await expect(text).toHaveText('Water on stone.藤花 More ink')
    await expect(typed).toHaveCount(0)
    await expect(editor.locator('canvas')).toHaveCount(0)
  } finally {
    await app.close()
  }
})
