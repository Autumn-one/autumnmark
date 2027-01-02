import { expect, test } from '@playwright/test'
import type { ElectronApplication } from 'playwright'
import { clickMenuById, expectNoRendererErrors, launchWithMarkdown } from './helpers'

const installClipboardSpy = async(app: ElectronApplication) => {
  await app.evaluate(({ clipboard }) => {
    clipboard.read = async() => []
    clipboard.write = async items => {
      const blob = await items[0].getType('image/png')
      Reflect.set(globalThis, 'pngCopy', Buffer.from(await blob.arrayBuffer()))
    }
  })
}

test('document and window PNGs support each destination and capture the full intended area', async() => {
  test.setTimeout(90000)
  const { app, page } = await launchWithMarkdown('# First\n\n' + 'Paragraph\n\n'.repeat(115) + '# Last', {
    preferences: { language: 'en', autoSave: false }, suppressErrorDialog: true
  })
  try {
    await installClipboardSpy(app)
    for (const target of ['png', 'window-png']) {
      for (const action of ['Save and copy', 'Copy only', 'Save']) {
        const file = test.info().outputPath(target + '-' + action + '.png')
        await app.evaluate(({ dialog }, filePath) => {
          Reflect.deleteProperty(globalThis, 'pngCopy')
          Reflect.set(globalThis, 'saveCount', 0)
          dialog.showSaveDialog = async() => {
            Reflect.set(globalThis, 'saveCount', Reflect.get(globalThis, 'saveCount') + 1)
            return { canceled: false, filePath }
          }
        }, file)
        await clickMenuById(app, 'file.export-file-' + target)
        const panel = page.locator('.print-settings-dialog')
        await expect(panel.locator('.png-actions')).toBeVisible()
        await expect(panel.getByRole('tab')).toHaveCount(target === 'png' ? 3 : 0)
        const button = panel.getByRole('button', { name: action, exact: true })
        if (action === 'Save and copy') {
          // Both clicks target the same button before the leave animation can unmount it.
          await button.evaluate((node: HTMLButtonElement) => {
            node.click()
            node.click()
          })
        } else {
          await button.click()
        }
        await expect(panel.locator('.png-actions')).toBeHidden()
        await expect.poll(() => app.evaluate(({ nativeImage }, { file, action }) => {
          const copy = Reflect.get(globalThis, 'pngCopy') as Buffer | undefined
          if (action !== 'Save' && !copy) return false
          if (action !== 'Copy only' && nativeImage.createFromPath(file).isEmpty()) return false
          return true
        }, { file, action }), { timeout: 20000 }).toBe(true)
        const result = await app.evaluate(({ nativeImage, BrowserWindow }, file) => {
          const copy = Reflect.get(globalThis, 'pngCopy') as Buffer | undefined
          const disk = nativeImage.createFromPath(file)
          const png = copy ? nativeImage.createFromBuffer(copy) : disk
          const win = BrowserWindow.getAllWindows()[0]
          return {
            copies: !!copy, saves: Reflect.get(globalThis, 'saveCount'), size: png.getSize(),
            same: disk.isEmpty() || png.toBitmap().equals(disk.toBitmap()),
            window: win.getContentSize()
          }
        }, file)
        expect(result.copies).toBe(action !== 'Save')
        expect(result.saves).toBe(action === 'Copy only' ? 0 : 1)
        expect(result.same).toBe(true)
        if (target === 'png') {
          expect(result.size.height).toBeGreaterThan(3072)
          expect(result.size.width).toBeGreaterThanOrEqual(1080)
        } else {
          expect(result.size.width / result.size.height).toBeCloseTo(result.window[0] / result.window[1], 2)
        }
      }
    }
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('code PNGs match the editor width, language label, optional title and code font', async() => {
  const markdown = '~~~ts\nconsole.log(123)\n~~~\n\n~~~ts title="demo.ts"\nconsole.log(123)\n~~~'
  const { app, page } = await launchWithMarkdown(markdown, {
    preferences: {
      theme: 'pine-ink', followSystemTheme: false, editorLineWidth: '560px', wrapCodeBlocks: false,
      codeBlockLineNumbers: false, codeFontFamily: 'DejaVu Sans Mono'
    }, suppressErrorDialog: true
  })
  try {
    await installClipboardSpy(app)
    const blocks = page.locator('.editor-component .mu-code-block')
    await expect(blocks).toHaveCount(2)
    for (const block of await blocks.all()) {
      await expect(block).toHaveAttribute('data-reading-language', 'TypeScript')
      await expect(block.locator('.token.number')).toBeVisible()
      const frame = await block.evaluate(async el => {
        await document.fonts.ready
        const box = el.getBoundingClientRect()
        const content = el.querySelector('.mu-codeblock-content')
        if (!content) throw new Error('Code block has no content')
        const range = document.createRange()
        range.selectNodeContents(content)
        return {
          width: box.width, height: box.height, end: range.getBoundingClientRect().right - box.left,
          titled: !!el.querySelector('.mu-code-block-title')
        }
      })
      const button = block.locator('.mu-code-copy-image')
      await button.click()
      await expect(button).toHaveClass(/mu-copy-success/, { timeout: 15000 })
      const result = await app.evaluate(({ nativeImage }, frame) => {
        const image = nativeImage.createFromBuffer(Reflect.get(globalThis, 'pngCopy'))
        const { width, height } = image.getSize()
        const pixels = image.toBitmap()
        // Pine Ink uses light text on a dark panel. Ignore antialiasing and the outer paper margin.
        const lastInk = (left: number, right: number, top: number, bottom: number) => {
          for (let x = Math.floor(right * 2) - 1; x >= left * 2; x--) {
            for (let y = top * 2; y < bottom * 2; y++) {
              const offset = ((y + 48) * width + x + 48) * 4
              if (pixels[offset + 1] > 150) return x / 2
            }
          }
          return 0
        }
        return {
          width, height, label: lastInk(5, frame.width / 3, 5, 30),
          title: lastInk(frame.width / 3, frame.width * 2 / 3, 5, 30),
          code: lastInk(5, frame.width - 5, 40, frame.height - 5)
        }
      }, frame)
      expect(result.width).toBe(2 * Math.ceil(frame.width + 48))
      expect(Math.abs(result.height - 2 * (frame.height + 48))).toBeLessThanOrEqual(3)
      expect(result.label).toBeGreaterThan(65)
      expect(result.title > 0).toBe(frame.titled)
      expect(Math.abs(result.code - frame.end)).toBeLessThan(5)
    }
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

for (const layout of ['wysiwyg', 'split']) {
  test(`copying a folded code block produces a complete PNG in ${layout}`, async() => {
    const markdown = '# Above\n\n~~~ts title="example.ts" {2}\n' +
      'const message = "' + 'a'.repeat(260) + '"\n' + 'const n = 1\n'.repeat(44) + '~~~\n\nBelow'
    const { app, page } = await launchWithMarkdown(markdown, {
      preferences: {
        language: 'en', editorLayout: layout, wrapCodeBlocks: false, codeBlockLineNumbers: true, compactCodeMaxLines: 5
      }, suppressErrorDialog: true
    })
    try {
      await installClipboardSpy(app)
      const host = page.locator(layout === 'split' ? '.split-preview' : '.editor-component')
      const button = host.locator('.mu-code-copy-image').first()
      await expect(button).toHaveAccessibleName('Copy as image')
      await button.click()
      await expect(button).toHaveClass(/mu-copy-success/, { timeout: 15000 })
      const size = await app.evaluate(({ nativeImage }) => nativeImage.createFromBuffer(Reflect.get(globalThis, 'pngCopy')).getSize())
      expect(size.height).toBeGreaterThan(1400)
      expect(size.width).toBeGreaterThan(1720)
      await expectNoRendererErrors(app)
    } finally {
      await app.close()
    }
  })
}
