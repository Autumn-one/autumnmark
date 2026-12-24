import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

for (const [theme, heading] of [['bleach', '月牙天冲'], ['inuyasha', '穿越时空的思念'], ['attack-on-titan', '自由之翼']]) {
  test(`${theme} animates five covers and keeps native editing gestures intact`, async() => {
    test.setTimeout(60000)
    const original = ['# ' + heading, '## 归途的风', 'Willow branches in the rain.', '> 旅程还在继续。', '# Two', 'Three\n===', '# Four', '# Five'].join('\n\n')
    const { app, page, filePath } = await launchWithMarkdown(original, {
      preferences: { autoSave: false, theme, followSystemTheme: false, themeMotionReduce: true, themeMotion: 'full' }
    })
    try {
      await page.bringToFront()
      await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(true)
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      const host = page.locator('.editor-wrapper')
      const titles = host.locator('.mu-container > h1')
      const response = (kind: string) => page.locator(`canvas[data-response="${theme}-${kind}"]`)
      const active = host.locator('.am-anime[data-slot="1"]')
      await expect(active).toBeVisible()
      await expect(active).toHaveCSS('pointer-events', 'none')
      await expect.poll(() => titles.evaluateAll(items => {
        const pictures = items.map(el => getComputedStyle(el, '::before').backgroundImage)
        return new Set(pictures.filter(value => value.includes('data:image/webp'))).size
      })).toBe(5)
      await page.evaluate(() => document.fonts.ready)
      await expect(host).not.toHaveAttribute('data-motion-paused')
      await page.mouse.move(1, 1)
      await titles.first().hover({ position: { x: 72, y: 62 } })
      await expect(response('hover')).toBeVisible()
      const text = host.locator('.mu-container > .mu-paragraph').first()
      const { x, y } = await text.evaluate(el => {
        const range = document.createRange()
        range.selectNodeContents(el.querySelector('.mu-plain-text') ?? el)
        const rect = range.getBoundingClientRect()
        return { x: rect.left + 12, y: rect.top + rect.height / 2 }
      })
      await page.mouse.move(x + 130, y)
      await page.mouse.move(x, y, { steps: 12 })
      await expect(response('trail')).toBeVisible()
      const originalTrail = await response('trail').elementHandle()
      await page.mouse.move(x, y + 55, { steps: 8 })
      expect(await originalTrail?.evaluate(canvas => canvas.isConnected)).toBe(true)
      await page.mouse.move(1, 1)
      await expect(response('trail')).toHaveCount(0)
      await page.mouse.click(x, y)
      await expect(response('click')).toBeVisible()
      await expect(response('click')).toHaveCount(0)
      const extraClick = await page.evaluateHandle(id => {
        let singles = 0
        const observer = new MutationObserver(records => {
          for (const record of records) {
            for (const node of record.addedNodes) {
              if (node instanceof HTMLCanvasElement && node.dataset.response === id + '-click') singles++
            }
          }
        })
        observer.observe(document.body, { childList: true })
        return () => {
          observer.disconnect()
          return singles
        }
      }, theme)
      await page.mouse.dblclick(x, y)
      await expect(response('double')).toHaveCount(1)
      expect(await page.evaluate(() => document.getSelection()?.toString().trim())).toBe('Willow')
      if (theme === 'bleach') {
        const blade = response('double')
        await expect(blade).toHaveCSS('mix-blend-mode', 'lighten')
        await expect.poll(() => blade.evaluate((el: HTMLCanvasElement) => {
          const pixels = el.getContext('2d')?.getImageData(0, 0, el.width, el.height).data
          if (!pixels) return false
          let red = 0
          let white = 0
          for (let i = 0; i < pixels.length; i += 4) {
            if (pixels[i + 3] < 100 || pixels[i] < 210) continue
            if (pixels[i + 1] < 100) red++
            if (pixels[i + 1] > 210 && pixels[i + 2] > 180) white++
          }
          return red > 100 && white > 12
        }), { timeout: 1400, intervals: [80] }).toBe(true)
      }
      await expect(response('double')).toHaveCount(0)
      expect(await extraClick.evaluate(count => count())).toBe(0)
      await extraClick.dispose()
      await page.mouse.click(x, y, { button: 'right' })
      await expect(response('context')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(host.locator('.mu-container canvas')).toHaveCount(0)
      expect(readFileSync(filePath, 'utf8').trim()).toBe(original)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await expect(host.locator('.am-anime')).toHaveCount(0)
      await page.mouse.dblclick(x, y)
      await expect(page.locator('.theme-response')).toHaveCount(0)
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.keyboard.press('End')
      await page.keyboard.type(' More')
      await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
      await expect(response('save')).toBeVisible()
      await expect.poll(() => readFileSync(filePath, 'utf8')).toContain('rain. More')
      await page.evaluate(value => window.electron.ipcRenderer.invoke('mt::preferences::update', {
        themeExperiences: [{ ...value, level: 'off' }]
      }), defaults(theme))
      await expect(response('save')).toHaveCount(0)
      await page.mouse.dblclick(x, y)
      await expect(page.locator('.theme-response')).toHaveCount(0)
    } finally {
      await app.close()
    }
  })
}
