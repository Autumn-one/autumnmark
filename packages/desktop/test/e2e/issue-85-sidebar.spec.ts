import { expect, test } from '@playwright/test'
import { isolateGestureInput, launchWithMarkdown, showOutline } from './helpers'

const models = ['Draft', 'Review'].map(id => ({
  id, model: id, baseUrl: 'http://127.0.0.1:12345/v1', encryptedKey: '',
  requestType: 'chat-completions', reasoningEffort: '', contextSize: 16_384, outputSize: 1024, inputTypes: []
}))

// Exercise both the regular tree and the virtual outline.
for (const [theme, count] of [['light', 1], ['night-orbit', 300]] as const) {
  test(`sidebar action spacing, outline hints and model picker in ${theme}`, async() => {
    const markdown = Array.from({ length: count }, (_, i) => `# Section ${i}\n`).join('\n')
    const { app, page } = await launchWithMarkdown(markdown, {
      windowLayout: { showSideBar: true },
      preferences: { language: 'en', theme, followSystemTheme: false, openedFilesInSidebar: true },
      userDataFiles: { 'theme-model.json': JSON.stringify(models) }
    })
    try {
      await isolateGestureInput(app, page)
      const header = page.locator('.opened-files > .title')
      await header.locator('.search-button').hover()
      await expect(header.locator('.section-action').last()).toHaveCSS('clip-path', 'none')
      const gaps = await header.locator('.section-action, .search-button').evaluateAll(buttons => {
        const [save, close, search] = buttons.map(button => button.getBoundingClientRect())
        return [close.left - save.right, search.left - close.right]
      })
      expect(gaps[0]).toBeGreaterThan(0)
      expect(gaps[1]).toBeCloseTo(gaps[0])

      await showOutline(app, page)
      const heading = page.locator('.side-bar-toc').getByText('Section 0', { exact: true })
      await heading.hover()
      await expect(heading).not.toHaveAttribute('title')
      const tooltip = page.locator('.mt-icon-tooltip:visible')
      await expect(tooltip).toHaveText('Section 0')
      const popupColor = await tooltip.evaluate(el => getComputedStyle(el).backgroundColor)

      await page.getByRole('tab', { name: 'AI', exact: true }).click()
      const model = page.getByRole('combobox', { name: 'Model', exact: true })
      await expect(model).toHaveCSS('appearance', 'base-select')
      await model.click()
      await expect(model.locator('option:checked')).toBeVisible()
      expect(await model.evaluate(el => getComputedStyle(el, '::picker(select)').backgroundColor)).toBe(popupColor)
      await model.getByRole('option', { name: 'Review' }).click()
      await expect(model).toHaveValue('Review')
    } finally {
      await app.close()
    }
  })
}
