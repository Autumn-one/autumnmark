import { expect, test } from '@playwright/test'
import { clickMenuById, launchWithMarkdown, sendIpcToRenderer } from './helpers'

test('dual sidebar shows files and outline together and toggles the right pane independently', async() => {
  const { app, page } = await launchWithMarkdown('# First heading\n\n## Second heading\n', {
    preferences: { language: 'en' },
    windowLayout: { showSideBar: true }
  })
  try {
    const window = await app.browserWindow(page)
    await window.evaluate(win => win.setContentSize(1200, 750))
    const left = page.locator('[data-sidebar-side="left"]')
    const right = page.locator('[data-sidebar-side="right"]')
    const files = left.getByRole('tab', { name: 'Files', selected: true })
    await expect(files).toBeVisible()
    await expect(right).toBeHidden()

    await sendIpcToRenderer(app, 'mt::show-command-palette')
    await page.locator('.commands > li').filter({ hasText: 'Move Outline to Right Sidebar' }).click()
    await expect(files).toBeVisible()
    await expect(right.getByRole('tab', { name: 'Outline', selected: true })).toBeVisible()
    await expect(right.locator('.el-tree-node__label')).toHaveText(['First heading', 'Second heading'])

    await clickMenuById(app, 'rightSideBarMenuItem')
    await expect(right).toBeHidden()
    await expect(files).toBeVisible()
    await clickMenuById(app, 'rightSideBarMenuItem')
    await expect(right.getByRole('tab', { name: 'Outline', selected: true })).toBeVisible()
  } finally {
    await app.close()
  }
})
