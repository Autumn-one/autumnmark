import { expect, test } from '@playwright/test'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

test('window zoom shows the applied scale without moving the controls or taking editor focus', async() => {
  const { app, page } = await launchWithMarkdown('# Autumn\n\nOne paragraph.', {
    preferences: { language: 'en', zoom: 1.125, editorBottomBarStyle: 'hidden' },
    windowLayout: { showSideBar: true }
  })
  try {
    const win = await app.browserWindow(page)
    const factor = () => win.evaluate(browser => browser.webContents.getZoomFactor())
    const bar = page.locator('.window-zoom-bar')
    const output = bar.locator('output')
    await expect.poll(factor).toBeCloseTo(1.125)
    await expect(bar).toHaveCount(0)
    await page.locator('.mu-paragraph').first().click()
    // Playwright's pixel-only wheel events lack the discrete ticks Electron needs for zoom-changed.
    await win.evaluate(browser => browser.webContents.sendInputEvent({
      type: 'mouseWheel', x: 400, y: 240, modifiers: ['control'],
      deltaY: 120, wheelTicksY: 1, canScroll: true
    }))
    await expect(output).toHaveText('125%')
    await expect.poll(factor).toBeCloseTo(1.25)

    const geometry = () => bar.evaluate(el => {
      const rect = el.getBoundingClientRect()
      return [rect.width, rect.height, rect.left, innerHeight - rect.bottom].map(n => n * devicePixelRatio)
    })
    await expect(bar).toHaveCSS('opacity', '1')
    const before = await geometry()
    await bar.getByRole('button', { name: 'Zoom In' }).click()
    await expect(output).toHaveText('137.5%')
    await expect.poll(factor).toBeCloseTo(1.375)
    const after = await geometry()
    for (const [index, value] of after.entries()) expect(Math.abs(value - before[index])).toBeLessThan(2)
    await bar.getByRole('button', { name: 'Zoom Out' }).click()
    await expect(output).toHaveText('125%')
    const reset = bar.getByRole('button', { name: 'Reset Zoom' })
    await reset.click()
    await expect(output).toHaveText('100%')
    await expect(reset).toBeDisabled()
    await expect.poll(factor).toBeCloseTo(1)
    await expect.poll(() => page.evaluate(async() =>
      (await window.electron.ipcRenderer.invoke('mt::preferences::get')).zoom
    )).toBe(1)
    expect(await page.evaluate(() => !!document.activeElement?.closest('.editor-component'))).toBe(true)
    await page.mouse.move(20, 20)
    await expect(bar).toHaveCount(0)
    await sendIpcToRenderer(app, 'mt::user-preference', { zoom: 1.5 })
    await expect.poll(factor).toBeCloseTo(1.5)
    await expect(bar).toHaveCount(0)
  } finally {
    await app.close()
  }
})
