import { expect, test } from '@playwright/test'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

test('About shows the localized copyright with the current year and holder', async() => {
  const { app, page } = await launchWithMarkdown('# About', { preferences: { language: 'zh-CN' } })
  try {
    await sendIpcToRenderer(app, 'mt::about-dialog')
    const year = await page.evaluate(() => new Date().getFullYear())
    await expect(page.locator('.about-dialog').getByText(`Copyright © ${year} 木瓜太香`, { exact: true })).toBeVisible()
  } finally {
    await app.close()
  }
})
