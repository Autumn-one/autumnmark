import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { defaults } from '../../src/shared/themeExperience'
import { clickMenuById, expectNoRendererErrors, launchWithMarkdown, sendIpcToRenderer } from './helpers'

test('the Shanks gallery previews both chapters and preserves the open document', async() => {
  const { app, page } = await launchWithMarkdown('# 我的航海手记', {
    preferences: { language: 'zh-CN', theme: 'light', followSystemTheme: false }
  })
  try {
    await clickMenuById(app, 'previewThemes')
    const picker = page.locator('.theme-picker')
    await picker.locator('[data-theme-id="shanks"]').click()
    const headings = page.frameLocator('.theme-sample iframe').locator('.mu-container > h1')
    await expect(headings).toContainText('红发香克斯')
    await picker.locator('.heading-gallery').click()
    await expect(headings).toHaveCount(2)
    await expect(headings.last()).toContainText('神避')
    await expect.poll(() => headings.evaluateAll(nodes => new Set(nodes.map(node =>
      getComputedStyle(node, '::before').backgroundImage.match(/url\("data:image\/webp[^"]+"/)?.[0]
    ).filter(Boolean)).size)).toBe(2)
    await picker.locator('.heading-gallery').click()
    await picker.getByRole('button', { name: '应用', exact: true }).click()
    await picker.locator('.close-picker').click()
    const title = page.locator('.editor-wrapper .mu-container > h1')
    await expect(title).toContainText('我的航海手记')
    await expect(title).toHaveCSS('background-image', /data:image\/webp/)
  } finally {
    await app.close()
  }
})

test('Shanks keeps its covers editable and paints gestures outside the Markdown', async() => {
  test.setTimeout(60000)
  const source = [
    '# 红发香克斯', '## 风车村的约定',
    '那天，海风把码头上的酒桶吹得咕噜作响。路飞攥着拳头，冲着即将启航的**红发海贼团**喊出自己的梦想。',
    '> 等你成了出色的海贼，再把这顶帽子还给我。',
    '## 赌在新时代', '海风又起，==雷德·佛斯号==扬起了帆。',
    '# 神避', '> 从看见未来，到改写它，只隔着一剑。', '# 新世界'
  ].join('\n\n')
  const { app, page, filePath } = await launchWithMarkdown(source, {
    preferences: {
      theme: 'shanks', language: 'zh-CN', followSystemTheme: false,
      themeMotion: 'full', themeMotionReduce: true, themeMotionPauseTyping: false, autoSave: false,
      themeExperiences: [{ ...defaults('shanks'), level: 'full' }]
    },
    suppressErrorDialog: true
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    await expect(host).toHaveAttribute('data-motion-theme', 'shanks')
    const titles = host.locator('.mu-container > h1')
    await expect(titles).toHaveCount(3)
    const response = (name: string) => page.locator(`canvas.theme-response[data-response="${name}"]`).last()
    async function painted(name: string) {
      await expect(response(name)).toHaveCSS('pointer-events', 'none')
      await expect.poll(() => response(name).evaluate((canvas: HTMLCanvasElement) => {
        const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height)
        return pixels?.data.some((channel, index) => index % 4 === 3 && channel > 0)
      }, undefined, { timeout: 1200 }), { intervals: [20, 50], timeout: 2500, message: name }).toBe(true)
    }
    const paragraph = host.locator('.mu-container > .mu-paragraph').first()
    await paragraph.click({ delay: 170 })
    await painted('click')
    await expect.poll(() => titles.evaluateAll(items => items.map(item =>
      Number(getComputedStyle(item).getPropertyValue('--am-slot'))))).toEqual([1, 2, 1])
    const art = titles.locator(':scope > .mu-content')
    await expect(art.nth(0)).toHaveCSS('background-image', /data:image\/webp/)
    await expect(art.nth(1)).toHaveCSS('background-image', /data:image\/webp/)
    await expect(art.nth(2)).toHaveCSS('background-image', 'none')
    const frame = await paragraph.boundingBox()
    if (!frame) throw new Error('Missing text')
    const x = frame.x + frame.width / 2
    const y = frame.y + 10
    await page.mouse.move(x, y)
    const edge = { pointerType: 'mouse', isPrimary: true, buttons: 0, clientX: x, clientY: y }
    await host.dispatchEvent('pointerleave', edge)
    await painted('departure')
    await host.dispatchEvent('pointerenter', edge)
    await painted('arrival')
    await page.mouse.move(x + 80, y, { steps: 5 })
    await painted('hover')
    await page.mouse.move(x, y)
    await page.mouse.down()
    await painted('charge')
    await page.mouse.up()
    await painted('release')
    await page.mouse.move(x + 38, y, { steps: 4 })
    await expect(response('release')).toBeVisible()
    await expect(response('click')).toHaveCount(0)
    await page.mouse.click(x, y, { button: 'middle' })
    await painted('middle')
    await page.keyboard.press('Escape')
    await page.mouse.click(x, y, { button: 'right' })
    await painted('context')
    await page.keyboard.press('Escape')
    await paragraph.click({ delay: 170 })
    await page.mouse.move(x + 60, y)
    for (let i = 1; i <= 26; i++) {
      const a = 2 * Math.PI * i / 26
      await page.mouse.move(x + 60 * Math.cos(a), y + 60 * Math.sin(a))
    }
    await painted('circle')
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
    await page.mouse.click(x, y, { clickCount: 3, delay: 32 })
    await painted('combo')
    await page.mouse.wheel(0, 65)
    await painted('wheel')
    await titles.first().click()
    await expect(art.first()).toHaveCSS('background-image', 'none')
    await expect(art.first()).toContainText('红发香克斯')
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# 新世界')
    await painted('leave')
    await painted('open')
    await page.keyboard.press('End')
    await page.keyboard.type('a')
    await painted('type')
    await page.keyboard.press('Shift+ArrowLeft')
    await painted('selection')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('canvas.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(source)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
