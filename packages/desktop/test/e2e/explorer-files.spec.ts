import { expect, test } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { clickMenuById, expectDisabledFormatToolbar, launchElectron } from './helpers'

for (const name of ['server output.log', 'README']) {
  test('Explorer opens and saves plain text in ' + name, async() => {
    const path = test.info().outputPath(name)
    const text = '# literal heading\n    **not bold**\n'
    writeFileSync(path, text)
    const { app, page } = await launchElectron(['--reuse-window', path], { preferences: { topFormatToolbarExpanded: true } })
    try {
      const source = page.locator('.source-code .cm-content')
      await expect(source).toBeVisible()
      await expect(source).toContainText('**not bold**')
      await expect(source.locator('.cm-header, .cm-strong')).toHaveCount(0)
      await expectDisabledFormatToolbar(page)
      await source.click()
      await page.keyboard.press('ControlOrMeta+Home')
      await page.keyboard.insertText('new line\n')
      await clickMenuById(app, 'fileSaveMenuItem')
      await expect.poll(() => readFileSync(path, 'utf8').replaceAll('\r\n', '\n')).toBe('new line\n' + text)
    } finally {
      await app.close()
    }
  })
}
