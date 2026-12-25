import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

const preferences = {
  language: 'zh-CN', theme: 'parasyte', followSystemTheme: false, autoSave: false,
  themeMotion: 'full', themeMotionReduce: true, themeMotionPauseTyping: false,
  themeExperiences: [{ ...defaults('parasyte'), pause: false }]
}

test('Parasyte numbers both heading syntaxes and rotates the four margin drawings without editing text', async() => {
  const original = ['# 寄生兽', '右手里的另一个我\n---', '凌晨两点。', '### 观察记录',
    '## 两种心跳', '## 生存的边界', '天亮以后\n---', '## 再读一遍'].join('\n\n')
  const { app, page, filePath } = await launchWithMarkdown(original, { preferences })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const chapters = host.locator('.mu-container > h2')
    await expect(chapters).toHaveCount(5)
    await expect(chapters.first()).toHaveCSS('counter-increment', /parasyte-chapter/)
    const drawings = () => chapters.evaluateAll(rows => {
      const images = rows.map(row => getComputedStyle(row, '::after').backgroundImage)
      return images.map(image => image.includes('data:image/webp') ? images.indexOf(image) : -1)
    })
    await expect.poll(drawings).toEqual([0, 1, 2, 3, 0])
    const motion = host.locator('canvas.am-parasyte[data-slot="1"]')
    await expect(motion).toBeVisible()
    await expect(motion).toHaveCSS('pointer-events', 'none')
    await chapters.first().click()
    await expect(page.locator('canvas[data-response="nerve"]')).toBeVisible()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(motion).toHaveCount(0)
    await expect(page.locator('.theme-response')).toHaveCount(0)
    await expect.poll(drawings).toEqual([0, 1, 2, 3, 0])
    expect(readFileSync(filePath, 'utf8')).toBe(original)
  } finally {
    await app.close()
  }
})

test('Parasyte paints the chosen scene, writing feedback and save pulse outside Muya', async() => {
  test.setTimeout(60000)
  const { app, page, filePath } = await launchWithMarkdown('# 共生\n\nA notebook.\n\n- [ ] Read', { preferences })
  try {
    await page.bringToFront()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const title = host.locator('.mu-container > h1')
    const response = (kind: string) => page.locator(`canvas[data-arc="symbiosis"][data-response="${kind}"]`).last()
    for (let slot = 1; slot <= 5; slot++) {
      if (slot > 1) {
        await page.locator('.covers-trigger').click()
        const menu = page.locator('.covers-menu:popover-open')
        await menu.locator('select').selectOption({ index: 1 })
        await menu.locator(`[data-cover="${slot}"]`).click()
        await menu.locator('.done').click()
      }
      await expect(title).toHaveCSS('--am-slot', String(slot))
      await expect(host.locator(`.am-parasyte[data-slot="${slot}"]`)).toBeVisible()
      const bounds = await title.boundingBox()
      if (!bounds) throw new Error('Missing cover')
      await title.click({ position: { x: bounds.width * 0.75, y: bounds.height * 0.55 } })
      const scene = response('scene')
      await expect(scene).toHaveAttribute('data-slot', String(slot))
      await expect.poll(() => scene.evaluate((canvas: HTMLCanvasElement) => {
        const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height)
        return pixels?.data.some((v, j) => j % 4 === 3 && v > 0)
      })).toBe(true)
    }
    await host.locator('.mu-container > .mu-paragraph').first().click()
    await page.keyboard.press('End')
    await page.keyboard.type('!')
    await expect(response('type')).toBeVisible()
    await host.locator('.mu-task-list-checkbox').click({ delay: 180 })
    await expect(response('reward')).toBeVisible()
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect(response('save')).toBeVisible()
    await expect.poll(() => readFileSync(filePath, 'utf8')).toMatch(/\[x\] Read/i)
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
  } finally {
    await app.close()
  }
})
