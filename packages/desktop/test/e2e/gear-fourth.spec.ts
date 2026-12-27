import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { clickMenuById, launchWithMarkdown, sendIpcToRenderer } from './helpers'

const theme = 'gear-fourth'
const source = '# 四档\n\n> 整座城仿佛屏住了呼吸。\n\n## 弹跳人\n\n握拳，蓄力，弹射。\n\n# 大猿王枪\n\n# 坦克人\n\n# 蛇人\n\n# 自己的标题'

test('Gear Fourth offers five covers without replacing the document in the theme picker', async() => {
  const { app, page } = await launchWithMarkdown('# 我的手记', {
    preferences: { language: 'zh-CN', theme: 'light', followSystemTheme: false }
  })
  try {
    await clickMenuById(app, 'previewThemes')
    const picker = page.locator('.theme-picker')
    await picker.locator('[data-theme-id="gear-fourth"]').click()
    const h1 = page.frameLocator('.theme-sample iframe').locator('.mu-container > h1')
    await expect(h1).toContainText('四档')
    await picker.locator('.heading-gallery').click()
    await expect(h1).toHaveText(['# 四档', '# 大猿王枪', '# 坦克人', '# 蛇人', '# 王蛇'])
    await picker.locator('.heading-gallery').click()
    await picker.getByRole('button', { name: '应用', exact: true }).click()
    await picker.locator('.close-picker').click()
    await expect(page.locator('.editor-wrapper h1')).toContainText('我的手记')
    await page.locator('.covers-trigger').click()
    await page.locator('.effects-trigger').click()
    const gallery = page.locator('.gear-fourth-gallery')
    await expect(gallery.locator('.effects button')).toHaveCount(21)
    await gallery.getByRole('button', { name: /中键.*四档变身/ }).click()
    await expect(gallery.locator('.effects button[aria-pressed=true]')).toContainText('四档变身')
    await gallery.locator('input[type=range]').evaluate((slider: HTMLInputElement) => {
      slider.value = '0.47'
      slider.dispatchEvent(new Event('input'))
    })
    await expect(gallery.locator('input[type=range]')).toHaveValue('0.47')
    await gallery.getByRole('button', { name: /Shift.*中键.*狮子火箭炮/ }).click()
    await expect(gallery.locator('.effects button[aria-pressed=true]')).toContainText('狮子火箭炮')
  } finally {
    await app.close()
  }
})

test('Gear Fourth paints punches, palms and transitions outside editable text', async() => {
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
    const titles = editor.locator('h1')
    await expect(titles).toHaveCount(5)
    await expect.poll(() => titles.evaluateAll(nodes =>
      nodes.map(el => getComputedStyle(el).getPropertyValue('--am-slot').trim())))
      .toEqual(['1', '2', '3', '4', '5'])
    await expect.poll(() => titles.first().evaluate(el => getComputedStyle(el, '::before').maskImage)).toBe('none')
    await expect(titles.last().locator('.mu-content')).not.toHaveCSS('-webkit-text-fill-color', 'rgba(0, 0, 0, 0)')
    await expect.poll(() => titles.first().evaluate(el => getComputedStyle(el, '::before').backgroundImage))
      .toContain('data:image/webp')
    const box = await host.boundingBox()
    if (!box) throw new Error('Missing editor')
    const x = Math.round(box.x + box.width / 2)
    const y = Math.round(box.y + box.height / 2)
    const response = (kind: string) => page.locator('canvas[data-response="' + kind +
      '"]:is([data-design="gearFourth"],[data-arc="gearFourth"])').last()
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
    const pointer = (type: string, button = 0, shiftKey = false) => host.dispatchEvent(type, {
      shiftKey,
      pointerType: 'mouse', pointerId: 1, isPrimary: true, clientX: x, clientY: y, button,
      buttons: type === 'pointerdown' ? (button === 1 ? 4 : 1) : 0
    })
    await pointer('pointerenter')
    await painted('arrival', 170)
    await pointer('pointermove')
    await page.clock.fastForward(20)
    await host.dispatchEvent('pointermove', {
      pointerType: 'mouse', pointerId: 1, isPrimary: true, clientX: x + 25, clientY: y + 10
    })
    await painted('hover', 30)
    await pointer('pointerdown')
    await pointer('pointerup')
    await host.dispatchEvent('click', { clientX: x, clientY: y, button: 0, detail: 1 })
    await painted('click', 390)
    await page.mouse.click(x, y, { button: 'right' })
    await painted('context', 780)
    await page.keyboard.press('Escape')
    await pointer('pointerdown', 1)
    await pointer('pointerup', 1)
    await painted('middle', 720)
    await pointer('pointermove')
    await painted('middle', 1950)
    await expect(response('dwell')).toHaveCount(0)
    await page.clock.fastForward(700)
    await expect(response('middle')).toHaveCount(0)
    await pointer('pointerdown', 1, true)
    await pointer('pointerup', 1, true)
    await painted('middle', 720)
    await page.clock.fastForward(1100)
    await expect(response('middle')).toHaveCount(0)
    await host.evaluate((el, { x, y }) => {
      for (let i = 0; i <= 32; i++) {
        const angle = i * Math.PI / 16
        el.dispatchEvent(new PointerEvent('pointermove', {
          isPrimary: true, pointerType: 'mouse',
          clientX: x + 84 * Math.cos(angle), clientY: y + 84 * Math.sin(angle)
        }))
      }
    }, { x, y })
    await painted('circle', 1060)
    await page.clock.fastForward(1400)
    await pointer('pointerleave')
    await painted('departure', 220)
    await pointer('pointerdown')
    await page.clock.fastForward(430)
    await painted('charge', 1030)
    await pointer('pointerup')
    await painted('release', 560)
    await expect(editor.locator('.theme-response')).toHaveCount(0)
    await page.clock.resume()
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# Another chapter')
    await expect(response('leave')).toBeAttached()
    await expect(response('open')).toBeAttached()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(source)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
