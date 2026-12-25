import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { expectNoRendererErrors, launchWithMarkdown, sendIpcToRenderer } from './helpers'

const theme = 'mar-heaven'
const preferences = {
  language: 'zh-CN', theme, followSystemTheme: false, autoSave: false,
  themeMotion: 'full', themeMotionReduce: true, themeMotionPauseTyping: false,
  themeExperiences: [{ ...defaults(theme), level: 'full', pause: false }]
}

test('MÄR Heaven keeps chapter art out of Markdown and responds to editing gestures', async() => {
  test.setTimeout(150000)
  const original = [
    '# 魔兵传奇', '通往童话世界的门\n---',
    '又一次从梦里醒来时，银太已经记得城堡的每一扇窗。可这天早上，讲台前真的出现了一扇门。',
    '> 铃声还没响，银太就跨了过去。那边的风，比梦里还要大。',
    '## 会说话的魔兵', '- [ ] 收起魔石', '## 棋盘上的对手', '雪落在王冠上\n---', '## 再出发'
  ].join('\n\n')
  const { app, page, filePath } = await launchWithMarkdown(original, { preferences, suppressErrorDialog: true })
  try {
    await page.bringToFront()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const host = page.locator('.editor-wrapper')
    const title = host.locator('.mu-container > h1')
    const chapters = host.locator('.mu-container > h2')
    const motion = host.locator('canvas.am-mar-heaven[data-slot="1"]')
    await expect(motion).toBeVisible()
    await expect(motion).toHaveCSS('pointer-events', 'none')
    await expect(chapters.first()).toHaveCSS('counter-increment', /mar-chapter/)
    await expect.poll(() => chapters.evaluateAll(rows => {
      const images = rows.map(row => getComputedStyle(row, '::after').backgroundImage)
      return images.map(image => image.includes('data:image/webp') ? images.indexOf(image) : -1)
    })).toEqual([0, 1, 2, 3, 0])
    // Some bursts finish before the next Playwright round trip. Sample them in the renderer.
    const painted = await page.evaluateHandle(() => {
      const seen = new Set<string>()
      const observer = new MutationObserver(records => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (!(node instanceof HTMLCanvasElement) ||
              (node.dataset.arc !== 'magicStones' && node.dataset.design !== 'magicStones')) continue
            const kind = node.dataset.response
            if (!kind) continue
            const sample = () => {
              if (!node.isConnected || seen.has(kind)) return
              const pixels = node.getContext('2d')?.getImageData(0, 0, node.width, node.height)
              if (pixels?.data.some((v, i) => i % 4 === 3 && v > 0)) seen.add(kind)
              else requestAnimationFrame(sample)
            }
            requestAnimationFrame(sample)
          }
        }
      })
      observer.observe(document.body, { childList: true, subtree: true })
      return seen
    })
    async function expectPaint(name: string) {
      await expect.poll(() => painted.evaluate((seen, kind) => seen.has(kind), name), {
        message: 'Missing MÄR effect: ' + name, timeout: 8000
      }).toBe(true)
    }
    const box = await title.boundingBox()
    if (!box) throw new Error('Missing illustrated title')
    const x = box.x + box.width * 0.7
    const y = box.y + box.height / 2
    for (const event of ['pointerleave', 'pointerenter']) {
      await host.dispatchEvent(event, {
        pointerType: 'mouse', clientX: x, clientY: box.y, bubbles: false, buttons: 0
      })
      await expectPaint(event === 'pointerleave' ? 'departure' : 'arrival')
    }
    await page.mouse.move(x, y)
    await page.mouse.down()
    await expectPaint('charge')
    await page.mouse.up()
    await expectPaint('release')
    expect(await painted.evaluate(seen => seen.has('scene'))).toBe(false)
    await page.mouse.click(x, y, { button: 'middle' })
    await expectPaint('middle')
    await page.keyboard.press('Escape')
    // A single browser task keeps the circle inside the recognition window on slower runners.
    await title.evaluate((el, { x, y }) => {
      for (let i = 0; i <= 26; i++) {
        const angle = 2 * Math.PI * i / 26
        el.dispatchEvent(new PointerEvent('pointermove', {
          pointerType: 'mouse', isPrimary: true, bubbles: true,
          clientX: x + 54 * Math.cos(angle), clientY: y + 54 * Math.sin(angle)
        }))
      }
    }, { x, y })
    await expectPaint('circle')
    await page.mouse.click(x, y)
    await expectPaint('scene')
    await chapters.first().click({ delay: 180 })
    await expectPaint('chapter')
    await host.locator('.mu-container > .mu-paragraph').first().click({ delay: 180 })
    await expectPaint('click')
    await host.locator('.mu-container > .mu-paragraph').first().click({ button: 'right' })
    await expectPaint('context')
    await page.keyboard.press('Escape')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(motion).toHaveCount(0)
    await expect(page.locator('.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(original)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect(motion).toBeVisible()
    const task = host.locator('.mu-task-list-checkbox')
    await task.click()
    await expect(task).toBeChecked()
    await expectPaint('reward')
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expectPaint('save')
    await expect.poll(() => readFileSync(filePath, 'utf8')).toMatch(/\[x\] 收起魔石/i)
    await expect(host.locator('.mu-container canvas')).toHaveCount(0)
    await sendIpcToRenderer(app, 'mt::new-untitled-tab', true, '# 次元之门')
    await expectPaint('leave')
    await expectPaint('open')
    await expect(title).toContainText('次元之门')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
