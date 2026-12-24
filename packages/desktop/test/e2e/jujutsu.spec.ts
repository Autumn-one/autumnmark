import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { defaults } from '../../src/shared/themeExperience'
import { clickMenuById, launchWithMarkdown, sendIpcToRenderer } from './helpers'

test('the studio library finds Unlimited Void by series and copies its illustrated sample', async() => {
  test.setTimeout(90000)
  const { app, page } = await launchWithMarkdown('# 站台', {
    preferences: { language: 'zh-CN', theme: 'light', followSystemTheme: false }
  })
  try {
    const opening = app.waitForEvent('window')
    await clickMenuById(app, 'createThemeFromCurrent')
    const studio = await opening
    await studio.getByRole('button', { name: '主题库', exact: true }).click()
    const library = studio.getByRole('dialog', { name: '主题库', exact: true })
    await library.getByRole('searchbox').fill('咒术回战')
    const featured = library.getByRole('region', { name: '精选主题' })
    await expect(featured.getByRole('listitem')).toHaveCount(1)
    await expect.poll(() => featured.locator('img').evaluate(el =>
      el instanceof HTMLImageElement && el.naturalWidth > 0)).toBe(true)
    await featured.getByRole('button', { name: '应用 · 无量空处' }).click()
    await expect(page.locator('.editor-wrapper .mu-container > h1')).toHaveCSS('--am-slot', '1')
    await expect(featured.getByRole('button', { name: '使用中 · 无量空处' })).toBeDisabled()
    await featured.getByRole('button', { name: '创建副本 · 无量空处' }).click()
    await expect(studio.locator('.base-control select')).toHaveValue('jujutsu')
    await expect(studio.frameLocator('iframe').locator('h1')).toContainText('无量空处')
  } finally {
    await app.close()
  }
})

test('Jujutsu tracks pins, words, tasks and saves without inserting decorations into Markdown', async() => {
  test.setTimeout(75000)
  const original = [
    '涩谷站', '# 无量空处', '## 无下限术式', '试试「苍」、 「赫」和「茈」。',
    '> 雨还在下。只是这一滴，永远落不到他身上。', '- [ ] 降下帐', '记录'
  ].join('\n\n')
  const options = { ...defaults('jujutsu'), writing: true }
  const { app, page, filePath } = await launchWithMarkdown(original, {
    preferences: {
      theme: options.id, followSystemTheme: false, autoSave: false, themeMotion: 'full',
      themeMotionPauseTyping: false, themeMotionPauseBackground: false, themeExperiences: [options]
    }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.bringToFront()
    const host = page.locator('.editor-wrapper')
    const title = host.locator('.mu-container > h1')
    const quote = host.locator('.mu-container > blockquote')
    const text = host.locator('.mu-container > .mu-paragraph').filter({ hasText: '试试' })
    const response = (kind: string) => page.locator(`canvas[data-response="${kind}"]`)
    await expect(host.locator('.am-title-fx .am-glint').first()).toBeVisible()
    await expect(quote).toHaveCSS('--jjk-chapter', '1')
    const first = await quote.evaluate(el => getComputedStyle(el).backgroundImage)
    await title.click({ position: { x: 48, y: 70 } })
    await expect(page.locator('canvas[data-technique="void"]')).toHaveCount(1)

    await page.locator('.covers-trigger').click()
    const menu = page.locator('.covers-menu:popover-open')
    await menu.locator('select').selectOption({ index: 1 })
    await menu.locator('[data-cover="4"]').click()
    await menu.locator('.done').click()
    await expect(quote).toHaveCSS('--jjk-chapter', '4')
    expect(await quote.evaluate(el => getComputedStyle(el).backgroundImage)).not.toBe(first)
    await title.click({ position: { x: 48, y: 70 } })
    await expect(page.locator('canvas[data-technique="nail"]')).toHaveCount(1)
    await text.scrollIntoViewIfNeeded()
    for (const [name, kind] of [['苍', 'blue'], ['赫', 'red'], ['茈', 'purple']]) {
      const point = await text.evaluate((el, term) => {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        let node = walker.nextNode()
        while (node && !node.textContent?.includes(term)) node = walker.nextNode()
        if (!node || !node.textContent) throw new Error('Missing technique')
        const start = node.textContent.indexOf(term)
        const range = document.createRange()
        range.setStart(node, start)
        range.setEnd(node, start + 1)
        const box = range.getBoundingClientRect()
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      }, name)
      await page.mouse.click(point.x, point.y, { delay: 175 })
      await expect(response(kind)).toHaveCount(1)
      await expect(response(kind)).toHaveCSS('pointer-events', 'none')
    }
    await expect(host.locator('canvas.theme-response')).toHaveCount(0)
    expect(readFileSync(filePath, 'utf8')).toBe(original)
    await host.locator('.mu-container > .mu-paragraph').last().click()
    await page.keyboard.press('End')
    await page.keyboard.type('x')
    await expect(response('dust')).toHaveCount(1)
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save')
    await expect(response('stamp')).toHaveCount(1)
    await expect.poll(() => readFileSync(filePath, 'utf8').trim()).toBe(original + 'x')
    const task = host.locator('.mu-task-list-checkbox')
    await task.check()
    await expect(response('flash')).toHaveCount(1)
    await expect(task).toBeChecked()
    await task.uncheck()
    await expect(task).not.toBeChecked()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(host.locator('.theme-motion-scene')).toHaveCount(0)
    await quote.click()
    await expect(page.locator('.theme-response')).toHaveCount(0)
  } finally {
    await app.close()
  }
})
