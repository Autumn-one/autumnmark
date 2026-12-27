import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { clickMenuById, launchWithMarkdown, sendIpcToRenderer } from './helpers'

const theme = 'bijuu'
const names = ['九喇嘛', '守鹤', '又旅', '矶抚', '孙悟空', '穆王', '犀犬', '重明', '牛鬼']
const preferences = {
  language: 'zh-CN', theme, followSystemTheme: false, autoSave: false,
  themeMotion: 'full', themeMotionReduce: true, themeMotionPauseTyping: false,
  themeExperiences: [{ ...defaults(theme), level: 'full', pause: false }]
}

test('Bijuu previews all nine chapter illustrations before applying the theme', async() => {
  test.setTimeout(90000)
  const { app, page } = await launchWithMarkdown('# My draft', { preferences: { ...preferences, theme: 'light' } })
  try {
    await clickMenuById(app, 'previewThemes')
    const picker = page.locator('.theme-picker')
    await picker.locator('[data-theme-id="bijuu"]').click()
    const sample = page.frameLocator('.theme-sample iframe')
    const titles = sample.locator('.mu-container > h1')
    await expect(titles).toContainText('九喇嘛')
    await expect(titles).toHaveCSS('background-image', /data:image\/webp/)
    await picker.locator('.heading-gallery').click()
    await expect(titles).toHaveText(names.map(name => '# ' + name))
    const images = await titles.evaluateAll(els => els.map(el => getComputedStyle(el, '::before').backgroundImage))
    expect(new Set(images).size).toBe(9)
    expect(images.every(image => image.includes('data:image/webp'))).toBe(true)
    await picker.locator('.heading-gallery').click()
    await picker.getByRole('button', { name: '应用', exact: true }).click()
    await picker.locator('.close-picker').click()
    await expect(page.locator('.editor-wrapper')).toHaveAttribute('data-motion-theme', theme)
    await expect(page.locator('.editor-wrapper h1')).toContainText('My draft')
  } finally {
    await app.close()
  }
})

test('Bijuu pins a beast, compares chapter gestures and keeps the editor and source clean', async() => {
  test.setTimeout(120000)
  const source = '# 九喇嘛\n\n## 封印之门\n\n水面倒映着一道朱红的铁门。门后，**九条巨尾**缓缓铺开。\n\n> 铁门开了。一大一小两只拳头，终于碰在了一起。\n\n# 又旅\n\n蓝色火焰'
  const { app, page, filePath } = await launchWithMarkdown(source, { preferences })
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    const doc = host.locator('.mu-container')
    const titles = doc.locator('h1')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    await expect(titles).toHaveCount(2)
    await doc.locator('.mu-paragraph').first().click()
    await expect(doc.locator('.mu-block-quote')).toHaveCSS('background-image', /data:image\/webp/)
    const menu = page.locator('.covers-menu:popover-open')
    const gallery = page.locator('dialog.bijuu-gallery')
    await page.locator('.covers-trigger').click()
    await expect(menu.locator('[data-cover]')).toHaveCount(9)
    await menu.locator('select').selectOption({ index: 1 })
    await menu.locator('[data-cover="3"]').click()
    await expect.poll(() => titles.first().evaluate(el => getComputedStyle(el).getPropertyValue('--am-slot').trim())).toBe('3')
    await menu.locator('.compare-trigger').click()
    await expect(gallery).toBeVisible()
    await expect(gallery.locator('h2')).toContainText('猫爪焰斩')
    const gestures = gallery.locator('.kinds button')
    const entries = gallery.locator('.entries button')
    await expect(gestures).toHaveCount(5)
    await expect(entries).toHaveCount(9)
    const names = new Set<string | null>()
    for (const kind of await gestures.all()) {
      await kind.click()
      for (const entry of await entries.all()) {
        await entry.evaluate((button: HTMLButtonElement) => button.click())
        await gallery.locator('input').evaluate((slider: HTMLInputElement) => {
          slider.value = '0.43'
          slider.dispatchEvent(new Event('input'))
        })
        names.add(await gallery.locator('h2').textContent())
        const ink = await gallery.locator('canvas').evaluate((canvas: HTMLCanvasElement) =>
          canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data.some(v => v > 0))
        expect(ink).toBe(true)
      }
    }
    expect(names.size).toBe(45)
    await gallery.locator('.play-all').click()
    await expect(entries.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await gallery.locator('header button').first().click()
    await expect(entries).toHaveCount(17)
    await page.keyboard.press('Escape')
    await expect(gallery).toBeHidden()
    await expect(titles.first()).toContainText('九喇嘛')
    expect(readFileSync(filePath, 'utf8')).toBe(source)
    await expect(doc.locator('canvas.theme-response')).toHaveCount(0)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})

test('Bijuu follows the pinned chapter across gestures and tab changes without writing to Markdown', async() => {
  test.setTimeout(90000)
  const source = '# 九喇嘛\n\n封印之门\n\n> 铁门开了。'
  const { app, page, filePath } = await launchWithMarkdown(source, { preferences })
  try {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    const title = host.locator('h1')
    await expect(host).toHaveAttribute('data-motion-theme', theme)
    await page.locator('.covers-trigger').click()
    const menu = page.locator('.covers-menu:popover-open')
    await menu.locator('select').selectOption({ index: 1 })
    await menu.locator('[data-cover="3"]').click()
    await menu.locator('.done').click()
    await expect.poll(() => title.evaluate(el => getComputedStyle(el).getPropertyValue('--am-slot').trim())).toBe('3')
    const box = await host.boundingBox()
    if (!box) throw new Error('Missing editor')
    const x = Math.round(box.x + box.width / 2)
    const y = Math.round(box.y + box.height / 2)
    const pointer = (event: string, button = 0) => host.dispatchEvent(event, {
      pointerType: 'mouse', isPrimary: true, pointerId: 1, clientX: x, clientY: y, button,
      buttons: event === 'pointerdown' ? button === 1 ? 4 : 1 : 0
    })
    const response = (kind: string) => page.locator(`canvas.theme-response[data-response="${kind}"]`).last()
    const now = Date.now()
    await page.clock.install({ time: now })
    await page.clock.pauseAt(now + 1200)
    await sendIpcToRenderer(app, 'mt::window-active-status', { status: true })
    const painted = async(kind: string, elapsed: number, slot?: string) => {
      const layer = response(kind)
      await expect(layer).toHaveCSS('pointer-events', 'none', { timeout: 2000 })
      if (slot) await expect(layer).toHaveAttribute('data-slot', slot)
      await page.clock.fastForward(elapsed)
      const hasInk = await layer.evaluate((canvas: HTMLCanvasElement) =>
        canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data.some((v, i) => i % 4 === 3 && v > 40))
      expect(hasInk, kind).toBe(true)
    }
    await pointer('pointerenter')
    await painted('arrival', 310, '3')
    await pointer('pointermove')
    await page.clock.fastForward(20)
    await host.dispatchEvent('pointermove', { isPrimary: true, pointerType: 'mouse', clientX: x + 18, clientY: y + 7 })
    await painted('hover', 20)
    await host.evaluate((el, { x, y }) => {
      for (let i = 0; i < 7; i++) {
        const event = new PointerEvent('pointermove', { isPrimary: true, pointerType: 'mouse', clientX: x + i * 31, clientY: y })
        Object.defineProperty(event, 'timeStamp', { value: 3000 + i * 7 })
        el.dispatchEvent(event)
      }
    }, { x, y })
    await page.clock.fastForward(70)
    await painted('flick', 315, '3')
    await pointer('pointerleave')
    await painted('departure', 430, '3')
    await pointer('pointerdown')
    await pointer('pointerup')
    await host.dispatchEvent('click', { button: 0, detail: 1, clientX: x, clientY: y })
    await painted('click', 160)
    await host.dispatchEvent('dblclick', { button: 0, detail: 2, clientX: x, clientY: y })
    await painted('double', 310)
    await page.mouse.click(x, y, { button: 'right' })
    await painted('context', 265)
    await page.keyboard.press('Escape')
    await pointer('pointerdown', 1)
    await pointer('pointerup', 1)
    await painted('middle', 430)
    await page.clock.fastForward(2000)
    await host.evaluate((el, { x, y }) => {
      for (let k = 0; k <= 36; k++) {
        const a = Math.PI * k / 18
        el.dispatchEvent(new PointerEvent('pointermove', {
          isPrimary: true, pointerType: 'mouse', clientX: x + Math.cos(a) * 88, clientY: y + Math.sin(a) * 88
        }))
      }
    }, { x, y })
    await painted('circle', 520)
    await pointer('pointerdown')
    await page.clock.fastForward(440)
    await painted('charge', 720)
    await pointer('pointerup')
    await painted('release', 346)
    await page.clock.resume()
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# New document')
    await expect(response('leave')).toHaveAttribute('data-slot', '3')
    await expect(response('open')).toHaveAttribute('data-slot', '1')
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    await pointer('pointerenter')
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(source)
    expect(errors).toEqual([])
  } finally {
    await app.close()
  }
})
