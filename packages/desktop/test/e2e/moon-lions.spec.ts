import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { clickMenuById, launchWithMarkdown, sendIpcToRenderer } from './helpers'

const theme = 'moon-lions'
const source = '# 月下双狮\n\n## 白眼之下\n\nA single leaf.\n\n> 这一次，换我来保护你。\n\n# 白眼凝望\n\n# 柔步双狮拳'

test('Moonlit Lions previews the night edition separately from Facing the Sun', async() => {
  const { app, page } = await launchWithMarkdown('# 我的原稿', {
    preferences: { language: 'zh-CN', theme: 'hinata', followSystemTheme: false, themeMotion: 'full', themeMotionReduce: false }
  })
  try {
    await clickMenuById(app, 'previewThemes')
    const picker = page.locator('.theme-picker')
    await picker.locator('[data-theme-id="moon-lions"]').click()
    await expect(picker.locator('[data-theme-id="hinata"] .current')).toBeVisible()
    const sample = page.frameLocator('.theme-sample iframe')
    const heading = sample.locator('.mu-container > h1')
    await expect(heading).toContainText('月下双狮')
    await expect(heading).toHaveCSS('background-image', /data:image\/webp/)
    expect(await heading.evaluate(el => el.clientHeight)).toBeLessThanOrEqual(211)
    const gallery = picker.locator('.heading-gallery')
    await gallery.click()
    await expect(heading).toHaveCount(3)
    await expect(heading.last()).toContainText('柔步双狮拳')
    await gallery.click()
    await picker.getByRole('button', { name: '应用', exact: true }).click()
    await picker.locator('.close-picker').click()
    await expect(page.locator('.editor-wrapper')).toHaveAttribute('data-motion-theme', theme)
    await expect(page.locator('.editor-wrapper h1')).toContainText('我的原稿')
  } finally {
    await app.close()
  }
})

test('Moonlit Lions keeps the three covers and all gesture surfaces outside editable content', async() => {
  test.setTimeout(60000)
  const { app, page, filePath } = await launchWithMarkdown(source, {
    preferences: {
      theme, followSystemTheme: false, autoSave: false, themeMotion: 'full', themeMotionReduce: true,
      themeExperiences: [{ ...defaults(theme), level: 'full' }]
    }
  })
  try {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await page.bringToFront()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const editor = host.locator('.mu-container')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    await expect(editor.locator('.mu-block-quote')).toHaveCSS('background-image', /data:image\/webp/)
    await expect(editor.locator('h1').first().locator('.mu-content')).toHaveCSS('background-image', /data:image\/webp/)
    const slots = await editor.locator('h1').evaluateAll(nodes =>
      nodes.map(el => getComputedStyle(el).getPropertyValue('--am-slot').trim()))
    expect(slots).toEqual(['1', '2', '3'])
    const box = await host.boundingBox()
    if (!box) throw new Error('Missing editor')
    const x = Math.round(box.x + box.width / 2)
    const y = Math.round(box.y + box.height / 2)
    const response = (kind: string) =>
      page.locator(`canvas[data-response="${kind}"]:is([data-design="moonLions"], [data-arc="moonLions"])`).last()
    const now = Date.now()
    await page.clock.install({ time: now })
    await page.clock.pauseAt(now + 1000)
    await page.clock.fastForward(3000)
    await sendIpcToRenderer(app, 'mt::window-active-status', { status: true })
    const painted = async(kind: string, peak: number) => {
      const canvas = response(kind)
      await expect(canvas).toHaveCSS('pointer-events', 'none', { timeout: 2000 })
      await page.clock.fastForward(peak)
      const ink = await canvas.evaluate((node: HTMLCanvasElement) => {
        const pixels = node.getContext('2d')?.getImageData(0, 0, node.width, node.height).data
        return pixels?.some((v, i) => i % 4 === 3 && v > 50)
      })
      expect(ink, kind).toBe(true)
    }
    const pointer = (type: string, button = 0) => host.dispatchEvent(type, {
      pointerType: 'mouse', pointerId: 1, isPrimary: true, clientX: x, clientY: y, button,
      buttons: type === 'pointerdown' ? (button === 1 ? 4 : 1) : 0
    })
    await pointer('pointerenter')
    await painted('arrival', 330)
    await pointer('pointermove')
    await page.clock.fastForward(20)
    await host.dispatchEvent('pointermove', {
      pointerType: 'mouse', pointerId: 1, isPrimary: true, clientX: x + 15, clientY: y + 7
    })
    await painted('hover', 20)
    await pointer('pointerdown')
    await pointer('pointerup')
    await host.dispatchEvent('click', { clientX: x, clientY: y, button: 0, detail: 1 })
    await painted('click', 120)
    await page.mouse.click(x, y, { button: 'right' })
    await painted('context', 170)
    await page.keyboard.press('Escape')
    await pointer('pointerdown', 1)
    await pointer('pointerup', 1)
    await painted('middle', 210)
    await page.clock.fastForward(600)
    await host.evaluate((el, { x, y }) => {
      for (let i = 0; i <= 32; i++) {
        const angle = i * Math.PI / 16
        el.dispatchEvent(new PointerEvent('pointermove', {
          isPrimary: true, pointerType: 'mouse',
          clientX: x + 84 * Math.cos(angle), clientY: y + 84 * Math.sin(angle)
        }))
      }
    }, { x, y })
    await painted('circle', 420)
    await page.clock.fastForward(1000)
    await pointer('pointerleave')
    await painted('departure', 420)
    await pointer('pointerdown')
    await page.clock.fastForward(430)
    await painted('charge', 540)
    await pointer('pointerup')
    await painted('release', 300)
    await expect(response('release')).toHaveCSS('background-image', 'none')
    // Pointer timestamps come from Chromium's input clock, independently of the test frame clock.
    await host.evaluate((el, { x, y }) => {
      for (const [type, time] of [['pointerdown', 100], ['pointerup', 1620]] as const) {
        const event = new PointerEvent(type, {
          isPrimary: true, pointerType: 'mouse', pointerId: 1, button: 0, clientX: x, clientY: y
        })
        Object.defineProperty(event, 'timeStamp', { value: time })
        el.dispatchEvent(event)
      }
    }, { x, y })
    await painted('release', 215)
    await expect(response('release')).toHaveCSS('background-image', /data:image\/webp/)
    await expect(editor.locator('.theme-response')).toHaveCount(0)
    await page.clock.resume()
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# Another chapter')
    await expect(response('leave')).toHaveCSS('background-image', /data:image\/webp/)
    await expect(response('open')).toHaveCSS('background-image', /data:image\/webp/)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    await pointer('pointerdown', 1)
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(source)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
