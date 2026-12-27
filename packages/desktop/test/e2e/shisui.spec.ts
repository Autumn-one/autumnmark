import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { clickMenuById, launchWithMarkdown, sendIpcToRenderer } from './helpers'

const theme = 'shisui'
const source = '# 瞬身止水\n\n## 南贺川的风\n\n落叶在水面上打了个转。\n\n> 比上次快了半步。\n\n# 静水\n\n# 叠影\n\n# 日晕舞\n\n# 须佐能乎'

test('Shisui previews all five covers and applies without replacing the current document', async() => {
  const { app, page } = await launchWithMarkdown('# 我的原稿', {
    preferences: { language: 'zh-CN', theme: 'itachi', followSystemTheme: false, themeMotion: 'full', themeMotionReduce: false }
  })
  try {
    await clickMenuById(app, 'previewThemes')
    const picker = page.locator('.theme-picker')
    await picker.locator('[data-theme-id="shisui"]').click()
    await expect(picker.locator('[data-theme-id="itachi"] .current')).toBeVisible()
    const heading = page.frameLocator('.theme-sample iframe').locator('.mu-container > h1')
    await expect(heading).toContainText('瞬身止水')
    await expect(heading).toHaveCSS('background-image', /data:image\/webp/)
    const gallery = picker.locator('.heading-gallery')
    await gallery.click()
    await expect(heading).toHaveCount(5)
    await expect(heading.last()).toContainText('须佐能乎')
    await gallery.click()
    await picker.getByRole('button', { name: '应用', exact: true }).click()
    await picker.locator('.close-picker').click()
    await expect(page.locator('.editor-wrapper')).toHaveAttribute('data-motion-theme', theme)
    await expect(page.locator('.editor-wrapper h1')).toContainText('我的原稿')
  } finally {
    await app.close()
  }
})

test('Shisui preserves native editing, separates charge and release, and cancels effects on reduced motion', async() => {
  test.setTimeout(60000)
  const { app, page, filePath } = await launchWithMarkdown(source, {
    preferences: {
      theme, followSystemTheme: false, autoSave: false, themeMotion: 'full', themeMotionReduce: true,
      themeExperiences: [{ ...defaults(theme), level: 'full', pause: false }]
    }
  })
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.bringToFront()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const editor = host.locator('.mu-container')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    await expect(editor.locator('h1').first()).toHaveCSS('background-image', /data:image\/webp/)
    const covers = await editor.locator('h1').evaluateAll(nodes => nodes.map(node =>
      getComputedStyle(node, '::before').backgroundImage))
    expect(covers.every(image => image.includes('data:image/webp'))).toBe(true)
    expect(new Set(covers).size).toBe(5)
    const widths = await editor.locator('h1').evaluateAll(nodes =>
      nodes.map(node => parseFloat(getComputedStyle(node, '::before').width) - node.getBoundingClientRect().width))
    expect(Math.max(...widths)).toBeLessThan(1)
    const box = await host.boundingBox()
    if (!box) throw new Error('Missing editor')
    const x = Math.round(box.x + box.width / 2)
    const y = Math.round(box.y + box.height / 2)
    const now = Date.now()
    await page.clock.install({ time: now })
    await page.clock.pauseAt(now + 1000)
    await page.clock.fastForward(3200)
    await sendIpcToRenderer(app, 'mt::window-active-status', { status: true })
    const response = (kind: string) =>
      page.locator(`canvas[data-response="${kind}"]:is([data-design="shisui"], [data-arc="shisui"])`).last()
    const painted = async(kind: string, ms: number) => {
      const canvas = response(kind)
      await expect(canvas).toHaveCSS('pointer-events', 'none', { timeout: 2000 })
      await page.clock.fastForward(ms)
      const ink = await canvas.evaluate((node: HTMLCanvasElement) => {
        const pixels = node.getContext('2d')?.getImageData(0, 0, node.width, node.height).data
        return pixels?.some((v, i) => i % 4 === 3 && v > 50)
      })
      expect(ink, kind).toBe(true)
    }
    const pointer = (type: string, button = 0, shiftKey = false) => host.dispatchEvent(type, {
      isPrimary: true, pointerType: 'mouse', pointerId: 1, button, shiftKey, clientX: x, clientY: y,
      buttons: type === 'pointerdown' ? (button === 1 ? 4 : 1) : 0
    })
    await pointer('pointerenter')
    await painted('arrival', 150)
    await pointer('pointermove')
    await page.clock.fastForward(24)
    await painted('hover', 22)
    await pointer('pointerdown')
    await pointer('pointerup')
    await host.dispatchEvent('click', { clientX: x, clientY: y, button: 0, detail: 1 })
    await painted('click', 114)
    await page.mouse.click(x, y, { button: 'right' })
    await painted('context', 185)
    await page.keyboard.press('Escape')
    for (const guard of [false, true]) {
      await pointer('pointerdown', 1, guard)
      await pointer('pointerup', 1, guard)
      await painted('middle', 390)
      await expect(response('middle')).toHaveCSS('mix-blend-mode', 'screen')
      await page.clock.fastForward(1550)
    }
    await pointer('pointerdown')
    await page.clock.fastForward(450)
    await painted('charge', 530)
    await pointer('pointerup')
    await painted('release', 200)
    await expect(response('release')).toHaveCSS('mix-blend-mode', 'screen')
    await host.evaluate((el, { x, y }) => {
      for (const [type, time] of [['pointerdown', 100], ['pointerup', 1620]] as const) {
        const event = new PointerEvent(type, {
          isPrimary: true, pointerType: 'mouse', pointerId: 1, button: 0, clientX: x, clientY: y
        })
        Object.defineProperty(event, 'timeStamp', { value: time })
        el.dispatchEvent(event)
      }
    }, { x, y })
    await painted('release', 485)
    await expect(response('release')).toHaveCSS('mix-blend-mode', 'normal')
    await page.clock.fastForward(1510)
    await host.evaluate((el, { x, y }) => {
      for (let i = 0; i <= 32; i++) {
        const a = i * Math.PI / 16
        el.dispatchEvent(new PointerEvent('pointermove', {
          pointerType: 'mouse', isPrimary: true, clientX: x + 90 * Math.cos(a), clientY: y + 90 * Math.sin(a)
        }))
      }
    }, { x, y })
    await painted('circle', 532)
    await page.clock.fastForward(2300)
    await pointer('pointerleave')
    await painted('departure', 195)
    await expect(editor.locator('.theme-response')).toHaveCount(0)
    await page.clock.resume()
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# New document')
    await expect(response('leave')).toBeAttached()
    await expect(response('open')).toBeAttached()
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
