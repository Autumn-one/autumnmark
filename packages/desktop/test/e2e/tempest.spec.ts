import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { expectNoRendererErrors, launchWithMarkdown } from './helpers'

const preferences = {
  language: 'zh-CN', theme: 'tempest', followSystemTheme: false, autoSave: false,
  themeMotion: 'full', themeMotionReduce: true, themeMotionPauseTyping: false,
  themeExperiences: [{ ...defaults('tempest'), pause: false }]
}

test('Tempest rotates three covers and keeps its light paper and gallery outside Markdown', async() => {
  test.setTimeout(60000)
  const content = ['# 绝园的暴风雨', '孤岛的来信\n---', '潮水退去时，沙滩上多了一只玻璃瓶。', '> 隔着一片海，我们听见的，也许并不是同一刻的潮声。',
    '## 黑铁色的蝶群', '# Two', '# Three', '# Four'].join('\n\n')
  const { app, page, filePath } = await launchWithMarkdown(content, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const titles = host.locator('.mu-container > h1')
    const slots = () => titles.evaluateAll(nodes => nodes.map(el => Number(getComputedStyle(el).getPropertyValue('--am-slot'))))
    await expect.poll(slots).toEqual([1, 2, 3, 1])
    await expect(host.locator('.am-tempest[data-slot="1"]').first()).toBeVisible()
    await expect(host.locator('.mu-container > h2').first()).toHaveCSS('counter-increment', /tempest-chapter/)
    const menu = page.locator('.covers-menu:popover-open')
    await page.locator('.covers-trigger').click()
    await expect(menu.locator('[data-cover]')).toHaveCount(3)
    await menu.locator('[data-cover="1"]').click()
    await expect.poll(slots).toEqual([2, 3, 2, 3])
    await menu.locator('footer button:not(.done, .effects-trigger)').click()
    await expect.poll(slots).toEqual([1, 2, 3, 1])
    await menu.locator('input[type=checkbox]').check()
    await expect(host).toHaveCSS('background-color', 'rgb(249, 245, 236)')
    await menu.locator('.effects-trigger').click()
    const gallery = page.locator('dialog.tempest-gallery')
    await expect(gallery).toBeVisible()
    const effects = gallery.locator('.effects button')
    await expect(effects).toHaveCount(20)
    for (let i = 0; i < 20; i++) {
      await effects.nth(i).click()
      await gallery.locator('input').evaluate((input: HTMLInputElement) => {
        input.value = '0.45'
        input.dispatchEvent(new Event('input'))
      })
      const painted = await gallery.locator('canvas').evaluate((canvas: HTMLCanvasElement) =>
        canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data.some(v => v !== 0))
      expect(painted).toBe(true)
    }
    await page.keyboard.press('Escape')
    await expect(gallery).not.toBeVisible()
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(content)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('Tempest responds to editor gestures and releases transient layers on reduced motion', async() => {
  test.setTimeout(60000)
  const { app, page } = await launchWithMarkdown('# 绝园的暴风雨\n\n## 孤岛的来信\n\n沿海岸走。\n\n- [ ] 写回信', { preferences })
  try {
    await page.bringToFront()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const effect = (kind: string) => page.locator(`canvas.theme-response[data-response="${kind}"]`).last()
    await host.locator('.mu-container > h2').click()
    await expect(effect('chapter')).toBeVisible()
    const text = host.locator('.mu-container > .mu-paragraph').first()
    await text.click({ delay: 180 })
    await expect(effect('click')).toBeVisible()
    const rect = await text.boundingBox()
    if (!rect) throw new Error('Missing paragraph')
    const x = rect.x + rect.width / 2
    const y = rect.y + rect.height / 2
    await page.mouse.move(x, y)
    await expect(effect('hover')).toBeVisible()
    await page.mouse.down()
    await expect(effect('charge')).toBeVisible()
    await page.mouse.up()
    await expect(effect('release')).toBeVisible()
    await page.mouse.click(x, y, { button: 'middle' })
    await expect(effect('middle')).toBeVisible()
    await page.keyboard.press('Escape')
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI * i / 12
      await page.mouse.move(x + 48 * Math.cos(a), y + 48 * Math.sin(a))
    }
    await expect(effect('circle')).toBeVisible()
    await page.mouse.move(x, 3)
    await expect(effect('departure')).toBeVisible()
    await page.mouse.move(x, y)
    await expect(effect('arrival')).toBeVisible()
    await host.locator('.mu-task-list-checkbox').click()
    await expect(effect('reward')).toBeVisible()
    await text.click({ button: 'right' })
    await expect(effect('context')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('.theme-response, .am-tempest')).toHaveCount(0)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
