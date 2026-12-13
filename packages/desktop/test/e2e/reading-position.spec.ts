import { writeFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { launchWithDoc } from './helpers'

const preferences = { language: 'en', editorLayout: 'wysiwyg', autoSave: false, autoGuessEncoding: false }

for (const input of ['wheel', 'ArrowDown']) {
  test(`reading a large TXT with ${input} keeps moving forward across soft line breaks`, async({}, testInfo) => {
    test.setTimeout(90000)
    const path = testInfo.outputPath('novel.txt')
    const lines = Array.from({ length: 24000 }, (_, i) => {
      const prose = '他回头望了望远处的灯火，沿着山路向下走去。'
      return '第' + i + '行　' + (i % 40 < 8 ? prose.repeat(15) : '“走吧。”')
    })
    await writeFile(path, lines.join('\r\n'))
    const { app, page } = await launchWithDoc(path, { preferences })
    try {
      const editor = page.locator('.editor-component[data-virtual-document]')
      const paragraph = editor.locator('.mu-paragraph-content').first()
      await expect(paragraph).toContainText('第0行')
      if (input === 'ArrowDown') await paragraph.click({ position: { x: 15, y: 12 } })
      else await editor.hover()

      // The native scroll offset resets when a new slice is mounted. Read the first visible numbered line instead.
      const monitor = await editor.evaluateHandle(element => {
        let previous = 0
        let largestDrop = 0
        let frame = 0
        const drops: string[] = []
        const sample = () => {
          const view = element.getBoundingClientRect()
          const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
          const range = document.createRange()
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const match = /第(\d+)行/.exec(node.textContent ?? '')
            if (!match) continue
            range.setStart(node, match.index)
            range.setEnd(node, match.index + 1)
            const top = range.getBoundingClientRect().top
            if (top < view.top || top >= view.bottom) continue
            const current = Number(match[1])
            if (current < previous) {
              largestDrop = Math.max(largestDrop, previous - current)
              drops.push(previous + ' -> ' + current)
            }
            previous = current
            break
          }
          frame = requestAnimationFrame(sample)
        }
        sample()
        return () => {
          cancelAnimationFrame(frame)
          return { previous, largestDrop, drops: drops.slice(0, 12) }
        }
      })
      const steps = input === 'wheel' ? 180 : 330
      for (let i = 0; i < steps; i++) {
        if (input === 'wheel') await page.mouse.wheel(0, 110)
        else await page.keyboard.press('ArrowDown')
      }
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
      const result = await monitor.evaluate(stop => stop())
      console.info(input, result)
      expect(result.largestDrop).toBeLessThanOrEqual(1)
      expect(result.previous).toBeGreaterThan(75)
    } finally {
      await app.close()
    }
  })
}
