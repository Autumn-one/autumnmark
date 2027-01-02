import { expect, test, type Locator } from '@playwright/test'
import { getMarkdownContent, launchWithMarkdown, selectEditorTheme } from './helpers'

const note = [
  'Intro',
  '[TOC]',
  '---',
  '| Place | Time |\n| --- | ---: |\n| Pier | 10 |',
  '<!-- tabs -->',
  '## | One',
  'First panel',
  '## | Two',
  'Second panel',
  '<!-- /tabs -->',
  '## Route',
  '### Arrival'
].join('\n\n')

const layer = (item: Locator, pseudo: string) =>
  item.evaluate((node, type) => {
    const style = getComputedStyle(node, type)
    return {
      illustrated: style.backgroundImage.includes('data:image/svg+xml'),
      animation: style.animationName,
      state: style.animationPlayState,
      content: style.content,
      pointer: style.pointerEvents
    }
  }, pseudo)

const tabLayout = (editor: Locator) =>
  editor.locator('.mu-content-tabs-bar').evaluate((bar) => {
    const list = bar.querySelector('.mu-content-tabs-list')
    if (!list) throw new Error('Missing tab list')
    const origin = bar.getBoundingClientRect()
    const buttons = Array.from(bar.querySelectorAll('button'), (button) => {
      // A larger start inset can move the label without changing the button width.
      const label = document.createRange()
      label.selectNodeContents(button)
      return [button.getBoundingClientRect(), label.getBoundingClientRect()].map(
        ({ x, y, width, height }) => [x - origin.x, y - origin.y, width, height]
      )
    })
    return { buttons, width: list.scrollWidth, height: list.clientHeight, barHeight: origin.height }
  })

test('illustrations preserve live TOC, tab and divider editing and follow motion preferences', async() => {
  const { app, page } = await launchWithMarkdown(note, {
    preferences: {
      theme: 'airmail',
      fontSize: 16,
      followSystemTheme: false,
      themeMotion: 'gentle',
      themeMotionPauseBackground: false,
      themeMotionReduce: true,
      themeMotionPauseTyping: true
    }
  })
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const editor = page.locator('.editor-component .mu-container')
    const rule = editor.locator('.mu-thematic-break')
    const title = editor.locator('.toc-title')
    const cell = editor.locator('.mu-table-cell').first()
    await expect(title).toBeVisible()
    expect(await layer(title, '::after')).toMatchObject({ illustrated: true, pointer: 'none' })
    expect(await layer(cell, '::after')).toMatchObject({ illustrated: true, pointer: 'none' })
    expect(await layer(cell, '::before')).toMatchObject({ illustrated: false })
    for (const width of [280, 900]) {
      const rail = await rule.evaluate((node, px) => {
        node.style.width = px + 'px'
        const style = getComputedStyle(node, '::before')
        const settings = [style.backgroundSize, style.backgroundRepeat]
        node.style.removeProperty('width')
        return settings
      }, width)
      expect(rail).toEqual(['100px 10px', 'repeat-x'])
    }
    const corner = await editor
      .locator('.mu-table-inner tr')
      .first()
      .locator('.mu-table-cell')
      .last()
      .evaluate((el) => getComputedStyle(el, '::after').backgroundPositionY)
    expect(corner).toContain('100% - 2px')
    const toggle = editor.locator('.toc-toggle').first()
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await rule.hover()
    await expect
      .poll(() => layer(rule, '::after'))
      .toMatchObject({
        animation: 'am-ornament-reply',
        illustrated: true,
        pointer: 'none'
      })
    await editor.dispatchEvent('beforeinput', { inputType: 'insertText', bubbles: true })
    await expect.poll(() => layer(rule, '::after')).toMatchObject({ state: 'paused' })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect
      .poll(() => layer(rule, '::after'))
      .toMatchObject({ animation: 'none', illustrated: true })
    await rule.click()
    await expect(rule).toHaveClass(/mu-active/)
    expect(await layer(rule, '::after')).toMatchObject({ content: 'none' })
    await expect(rule.locator('.mu-thematic-break-content')).toHaveCSS('opacity', '1')
    const second = editor.getByRole('tab', { name: 'Two' })
    const layout = await tabLayout(editor)
    expect(layout.barHeight).toBeLessThanOrEqual(36)
    await editor.evaluate((node) => { node.style.lineHeight = '2.25' })
    expect((await tabLayout(editor)).barHeight).toBe(layout.barHeight)
    await editor.evaluate((node) => { node.style.removeProperty('line-height') })
    await second.hover()
    expect(await tabLayout(editor)).toEqual(layout)
    await second.click()
    await expect(second).toHaveAttribute('aria-selected', 'true')
    expect(await tabLayout(editor)).toEqual(layout)
    await expect(second).toHaveCSS('background-image', /data:image\/svg\+xml/)
    await expect(editor.getByText('Second panel', { exact: true })).toBeVisible()
    await expect(editor.getByText('First panel', { exact: true })).toBeHidden()
    await second.press('Enter')
    const input = editor.locator('.mu-content-tab-input')
    await input.fill('Updated')
    expect((await tabLayout(editor)).barHeight).toBe(layout.barHeight)
    await input.press('Enter')
    await expect(editor.getByRole('tab', { name: 'Updated' })).toBeFocused()
    expect((await getMarkdownContent(page, app)).trim()).toContain('## | Updated')
    await selectEditorTheme(page, 'graphite')
    expect(await layer(rule, '::after')).toMatchObject({ illustrated: false, animation: 'none' })
    await expect(editor.locator('.mu-content-tabs-end')).toHaveCSS('background-image', 'none')
  } finally {
    await app.close()
  }
})

test('narrow split previews retain a usable tab strip, navigation and static art', async() => {
  const { app, page } = await launchWithMarkdown(
    note.replace('## | Two', '## | ' + 'Long title '.repeat(10)),
    {
      preferences: {
        theme: 'violet-diary',
        followSystemTheme: false,
        editorLayout: 'split',
        themeMotion: 'off'
      }
    }
  )
  try {
    const preview = page.locator('.split-preview .mu-container')
    await expect(preview.locator('.toc-title')).toBeVisible()
    await preview.evaluate((el) => {
      el.style.boxSizing = 'content-box'
      el.style.width = '280px'
      el.style.paddingInline = '0'
    })
    const tabs = preview.locator('.mu-content-tabs-list')
    expect(await tabs.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
    await expect(preview.locator('.mu-content-tabs-add')).toBeHidden()
    expect(await preview.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    expect(await layer(preview.locator('.mu-thematic-break'), '::after')).toMatchObject({
      illustrated: true,
      animation: 'none'
    })
    await preview.locator('.toc-list [role=link]').first().click()
    await expect(preview.getByRole('tab', { name: 'One' })).toHaveAttribute('aria-selected', 'true')
    expect((await getMarkdownContent(page, app)).trim()).toContain('[TOC]')
  } finally {
    await app.close()
  }
})
