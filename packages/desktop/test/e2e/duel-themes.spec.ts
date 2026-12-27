import { readFileSync } from 'node:fs'
import { expect, test, type Locator } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

async function hasInk(target: Locator) {
  return target.evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')
    return ctx?.getImageData(0, 0, canvas.width, canvas.height).data.some((value, i) => i % 4 === 3 && value > 0)
  }, undefined, { timeout: 1300 })
}

test('huang-tiandi follows real scroll travel and keeps the sword on the paged scrollbar', async() => {
  const theme = 'huang-tiandi'
  const source = '# 荒天帝\n\n' + '石昊回望界海，恍惚又看见了石村。\n\n'.repeat(140)
  const { app, page, filePath } = await launchWithMarkdown(source, {
    preferences: {
      theme, followSystemTheme: false, themeMotionReduce: true,
      themeExperiences: [{ ...defaults(theme), level: 'full', pause: false }]
    }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const editor = page.locator('.editor-component.am-huang-scroll')
    const sword = page.locator('.large-file-scroll-thumb')
    const tide = page.locator('canvas[data-design="huang"][data-response="wheel"]')
    const tint = () => tide.evaluate((canvas: HTMLCanvasElement) => {
      const pixel = canvas.getContext('2d')?.getImageData(0, 0, canvas.width * 0.06, canvas.height * 0.55).data
      if (!pixel) return 0
      let sum = 0
      for (let i = 0; i < pixel.length; i += 4) sum += (pixel[i] - pixel[i + 2]) * pixel[i + 3]
      return Math.sign(sum)
    }, undefined, { timeout: 1200 })
    await expect(editor.locator('h1')).toHaveText(/荒天帝/)
    await expect(sword).toHaveCSS('background-image', /data:image\/svg\+xml/)
    await editor.hover({ position: { x: 180, y: 145 } })
    await page.mouse.wheel(0, 240)
    await expect.poll(tint, { intervals: [30, 60] }).toBe(1)
    await expect(tide).toHaveCSS('pointer-events', 'none')
    await page.mouse.wheel(0, -100)
    await expect.poll(tint, { intervals: [30, 60] }).toBe(-1)
    await expect(tide).toHaveCount(0)
    const thumb = await sword.boundingBox()
    if (!thumb) throw new Error('Missing sword thumb')
    const x = thumb.x + thumb.width / 2
    await page.mouse.move(x, thumb.y + 8)
    await page.mouse.down()
    await page.mouse.move(x, thumb.y + 220, { steps: 8 })
    await page.mouse.up()
    await expect.poll(() => hasInk(tide)).toBe(true)
    await expect(editor.locator('.mu-container canvas')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(tide).toHaveCount(0)
    await page.evaluate(() => window.electron.ipcRenderer.invoke('mt::preferences::update', { theme: 'light' }))
    await expect(page.locator('[data-huang-scroll], .am-huang-scroll')).toHaveCount(0)
    await expect(sword).toHaveCSS('background-image', 'none')
    expect(readFileSync(filePath, 'utf8')).toBe(source)
  } finally {
    await app.close()
  }
})

for (const { theme, arc, covers, story } of [
  {
    theme: 'huang-tiandi', arc: 'huang', covers: [/独断万古/, /鲲鹏出海/, /一剑断界海/],
    story: '# 荒天帝\n\n石村的灯火\n---\n\n石昊回望界海，恍惚又看见了石村。\n\n> 他把那片金羽夹在了书里。'
  },
  {
    theme: 'xianni-danxin', arc: 'danxin', covers: [/雾海赠简/, /婉儿守阵/, /王林结丹/, /剑破斗龙/, /临别信物/],
    story: '# 雾海丹心\n\n一炉丹火\n---\n\n李慕婉递出一枚青龙玉简。\n\n> 送她回家。'
  },
  {
    theme: 'willow-god', arc: 'willow', covers: [/一叶三千界/, /枯木逢春/, /万界归叶/],
    story: '# 柳神\n\n石村夜雨\n---\n\n一根柳枝从焦黑的树桩上垂下。\n\n> 露珠里倒映着整个村庄。'
  },
  {
    theme: 'shi-yi', arc: 'shiYi', covers: [/重瞳者/, /麒麟九踏/, /天门初启/],
    story: '# 重瞳开天\n\n一眼洞穿虚妄\n---\n\n石毅抬眼，云海里浮起两道影子。\n\n> 若这一眼能望尽来路。'
  },
  {
    theme: 'huo-linger', arc: 'fireMulberry', covers: [/掌心花/, /火桑林/, /月下回眸/],
    story: '# 火桑花开\n\n火桑林的春天\n---\n\n一片花瓣落进了领口。\n\n> 要是他今天回来，正好能赶上这一树花。'
  },
  {
    theme: 'twin-shi', arc: 'twinShi', covers: [/交锋/, /对峙/, /重瞳/],
    story: '# 双石大战\n\n天空战场\n---\n\n战戟压下，石昊横过断剑。\n\n> 这一战，他要亲手给年少时的自己一个交代。'
  },
  {
    theme: 'monv', arc: 'jietian', covers: [/黑衣/, /真身/, /北海初逢/, /天狐仙子/, /镇神珠/],
    story: '# 魔女\n\n北海初逢\n---\n\n十指一扬，虹芒照亮了祭坛。\n\n> 珠上尘埃散尽。'
  },
  {
    theme: 'dorothy', arc: 'westWind', covers: [/西风魔女/, /越过云海/, /次元藏室/, /雨犬托托/, /月下归途/],
    story: '# 西风魔女\n\n风从指间来\n---\n\n一枚陌生的 ÄRM 正在云层里发光。\n\n> 风向变了。正好，今晚我也想绕个远。\n\n## 雨里的脚印'
  },
  {
    theme: 'double-pupils', arc: 'doublePupils', covers: [/天生重瞳/, /麒麟踏天/, /上苍劫光/, /补天之术/, /一眼万年/],
    story: '# 重瞳者\n\n虚神界上，重瞳初开\n---\n\n他向前迈了一步。\n\n> 众人只见云开，他却看见风从何处起。'
  },
  {
    theme: 'berserk', arc: 'berserk', covers: [/黑色剑士/, /蚀日战场/, /篝火之梦/],
    story: '# 剑风传奇\n\n黑色剑士\n---\n\n天亮以前，格斯又磨了一遍刀。**屠龙剑**太宽，搁在膝上，正好挡住火堆最后一点光。每磨过一道豁口，他就想起一个人的名字。\n\n> 最先忘掉的，是他们笑起来的声音。\n\n## 铁腕余烟\n\n他把左臂的铁扣拉紧。'
  }
]) {
  test.describe(theme, () => {
    const preferences = {
      language: 'zh-CN', theme, followSystemTheme: false, autoSave: false,
      themeMotion: 'full', themeMotionPauseBackground: false, themeMotionReduce: true, themeMotionPauseTyping: false,
      themeExperiences: [{ ...defaults(theme), level: 'full', pause: false }]
    }

    test('replays all techniques and keeps the cover outside the document', async() => {
      test.setTimeout(90000)
      const source = story
      const { app, page, filePath } = await launchWithMarkdown(source, { preferences })
      try {
        await page.emulateMedia({ reducedMotion: 'no-preference' })
        const host = page.locator('.editor-wrapper')
        const decoration = theme === 'xianni-danxin' ? '.am-title-fx .am-glint' : `.am-${theme}[data-slot="1"]`
        await expect(host.locator(decoration).first()).toBeVisible({ timeout: 15000 })
        const title = host.locator('.mu-container > h1')
        const box = await title.boundingBox()
        if (!box) throw new Error('Missing duel cover')
        await title.click({ position: { x: box.width * 0.72, y: box.height * 0.41 } })
        await expect(page.locator(`canvas[data-arc="${arc}"][data-response="scene"]`)).toHaveAttribute('data-slot', '1')
        await page.locator('.covers-trigger').click()
        const menu = page.locator('.covers-menu:popover-open')
        await expect(menu.locator('[data-cover]')).toHaveText(covers)
        if (theme === 'monv') {
          const artwork = () => title.evaluate(el => getComputedStyle(el, '::before').backgroundImage)
          const black = await artwork()
          expect(black).toContain('data:image/webp')
          await menu.locator('[data-cover="1"]').click()
          await expect(host.locator('.am-monv[data-slot="2"]')).toBeVisible()
          await expect(title).toHaveCSS('color', 'rgb(255, 225, 207)')
          const trueForm = await artwork()
          expect(trueForm).toContain('data:image/webp')
          expect(trueForm).not.toBe(black)
          await expect(title).toHaveText(/魔女/)
        }
        await menu.locator('.effects-trigger').click()
        const dialog = page.locator(`dialog.${theme}-gallery`)
        const effects = dialog.locator('.effects button')
        await expect(effects).toHaveCount(theme === 'double-pupils' ? 24 : 18)
        for (const button of await effects.all()) {
          await button.click()
          await dialog.locator('input').evaluate((slider: HTMLInputElement) => {
            slider.value = '0.45'
            slider.dispatchEvent(new Event('input'))
          })
          expect(await hasInk(dialog.locator('canvas')), await button.textContent() ?? '').toBe(true)
        }
        await page.keyboard.press('Escape')
        await expect(dialog).not.toBeVisible()
        await expect(host.locator('.mu-container canvas')).toHaveCount(0)
        expect(readFileSync(filePath, 'utf8')).toBe(source)
      } finally {
        await app.close()
      }
    })

    test('keeps writing, checkmarks and saves independent of the effects layer', async() => {
      const { app, page, filePath } = await launchWithMarkdown('Watch\n\n- [ ] Pack', { preferences })
      try {
        await page.emulateMedia({ reducedMotion: 'no-preference' })
        await page.bringToFront()
        const host = page.locator('.editor-wrapper')
        const layer = (kind: string) => page.locator(`canvas[data-arc="${arc}"][data-response="${kind}"]`).last()
        const text = host.locator('.mu-paragraph').filter({ hasText: 'Watch' })
        await text.click()
        await page.keyboard.press('End')
        await page.keyboard.type('!')
        await expect(layer('type')).toBeVisible()
        await expect(text).toHaveText('Watch!')
        const task = host.locator('.mu-task-list-checkbox')
        await task.click({ delay: 180 })
        await expect(task).toBeChecked()
        await expect(layer('reward')).toBeVisible()
        await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
        await expect(layer('save')).toBeVisible()
        await expect.poll(() => readFileSync(filePath, 'utf8')).toMatch(/^Watch!\s+- \[x\] Pack\s*$/i)
        await expect(host.locator('.mu-container canvas')).toHaveCount(0)
      } finally {
        await app.close()
      }
    })

    test('distinguishes hold, release, middle click, circle, right click and tab transitions', async() => {
      test.setTimeout(90000)
      const source = 'A quiet line in the editor.'
      const { app, page, filePath } = await launchWithMarkdown(source, { preferences })
      try {
        await page.emulateMedia({ reducedMotion: 'no-preference' })
        await page.bringToFront()
        const host = page.locator('.editor-wrapper')
        await expect(host).toHaveAttribute('data-motion-theme', theme)
        const box = await host.boundingBox()
        if (!box) throw new Error('Missing editor')
        const x = Math.round(box.x + box.width / 2)
        const y = Math.round(box.y + box.height / 2)
        const painted = async(kind: string) => {
          const layer = page.locator(`canvas:is([data-design="${arc}"],[data-arc="${arc}"])[data-response="${kind}"]`).last()
          await expect(layer).toHaveCSS('pointer-events', 'none', { timeout: 2000 })
          await expect.poll(() => hasInk(layer), { message: kind, timeout: 1800, intervals: [30, 60] }).toBe(true)
        }
        await page.mouse.move(x, y)
        await page.mouse.down()
        await painted('charge')
        await page.mouse.up()
        await painted('release')
        await page.mouse.click(x, y, { button: 'middle' })
        await painted('middle')
        await page.keyboard.press('Escape')
        await host.evaluate((el, { x, y }) => {
          for (let i = 0; i <= 30; i++) {
            const angle = i * Math.PI / 15
            el.dispatchEvent(new PointerEvent('pointermove', {
              isPrimary: true, pointerType: 'mouse', clientX: x + 68 * Math.cos(angle), clientY: y + 68 * Math.sin(angle)
            }))
          }
        }, { x, y })
        await painted('circle')
        await page.mouse.click(x, y, { button: 'right' })
        await painted('context')
        await page.keyboard.press('Escape')
        await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# 新卷')
        await painted('leave')
        await painted('open')
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await expect(page.locator('.theme-response')).toHaveCount(0)
        await page.mouse.click(x, y)
        await expect(page.locator('.theme-response')).toHaveCount(0)
        expect(readFileSync(filePath, 'utf8')).toBe(source)
      } finally {
        await app.close()
      }
    })
  })
}
