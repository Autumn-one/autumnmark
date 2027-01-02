import { test, expect } from '@playwright/test'
import type { Page } from 'playwright'
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { deflateSync } from 'node:zlib'
import { expectNoRendererErrors, launchElectron, launchWithMarkdown, openProjectFolder, sendIpcToRenderer } from './helpers'

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i]
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const tag = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([tag, data])), 0)
  return Buffer.concat([length, tag, data, crc])
}

function createSolidRgbaPng(width: number, height: number, rgba: [number, number, number, number]): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const stride = 1 + width * 4
  const raw = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride
    raw[rowStart] = 0
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 4
      raw[px] = rgba[0]
      raw[px + 1] = rgba[1]
      raw[px + 2] = rgba[2]
      raw[px + 3] = rgba[3]
    }
  }
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

const SAMPLE_GIF = Buffer.from(
  '47494638396102000200800000ff0000ffffff21f90401000001002c00000000020002000002024c01003b',
  'hex'
)

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">
  <script>window.__svgScriptExecuted = true</script>
  <rect width="320" height="200" fill="#15ac8e" fill-opacity="0.35" rx="16"/>
  <circle cx="160" cy="100" r="56" fill="#15ac8e"/>
</svg>`

async function expectImageReady(page: Page) {
  await expect(page.locator('.image-reader:visible .iv-photo.is-ready')).toHaveCount(1, { timeout: 12000 })
}

test('images open in read-only tabs with special paths, zoom/rotate/copy/fullscreen and theme metadata', async() => {
  test.setTimeout(60000)
  const { app, page, filePath } = await launchWithMarkdown('# Field notes\n\nAutumn trail.\n', {
    suppressErrorDialog: true,
    preferences: { language: 'en', showTopFormatToolbar: true, theme: 'pine-ink', followSystemTheme: false },
    windowLayout: { showTabBar: true }
  })
  const dir = dirname(filePath)
  const specialPngName = '01 湖畔 #1 %20.png'
  const jpegName = '02 湖景.jpg'
  const svgName = '03 银杏.svg'
  const gifName = '04 动图.gif'
  const brokenName = '05 损坏.png'
  const specialPngPath = join(dir, specialPngName)
  const pngBytes = createSolidRgbaPng(1200, 800, [21, 172, 142, 180])
  writeFileSync(specialPngPath, pngBytes)
  const jpegBase64 = await app.evaluate(({ nativeImage }, b64) => {
    return nativeImage.createFromBuffer(Buffer.from(b64, 'base64')).toJPEG(90).toString('base64')
  }, createSolidRgbaPng(640, 480, [196, 120, 64, 255]).toString('base64'))
  writeFileSync(join(dir, jpegName), Buffer.from(jpegBase64, 'base64'))
  writeFileSync(join(dir, svgName), SAMPLE_SVG, 'utf8')
  writeFileSync(join(dir, gifName), SAMPLE_GIF)
  writeFileSync(join(dir, brokenName), 'not a valid png file', 'utf8')

  const readClipboardImageSize = () => app.evaluate(async({ clipboard, nativeImage }) => {
    const items = await clipboard.read()
    const item = items.find(entry => entry.types.includes('image/png'))
    if (!item) return null
    const blob = await item.getType('image/png')
    const img = nativeImage.createFromBuffer(Buffer.from(await blob.arrayBuffer()))
    return img.isEmpty() ? null : img.getSize()
  })

  try {
    // Open via Markdown local image link with encoded spaces, #, % and Unicode.
    await page.evaluate(({ folder, link }) => window.electron.ipcRenderer.send('mt::format-link-click', {
      data: { href: link }, dirname: folder
    }), { folder: dir, link: encodeURIComponent(specialPngName) })

    await expectImageReady(page)

    const tab = page.locator('.tabs-container li.active')
    await expect(tab).toContainText(specialPngName)
    await expect(tab.locator('.image-icon')).toBeVisible()
    await expect(tab.locator('.reading-lock')).toHaveCount(0)
    await expect(page.locator('.document-statistics-trigger')).toHaveCount(0)
    await expect(page.locator('.bottom-controls .theme-picker-trigger')).toBeVisible()
    await expect(page.locator('.bottom-controls .image-meta')).toContainText('PNG')
    await expect(page.locator('.bottom-controls .image-meta')).toContainText('1200 × 800 px')

    const photo = page.locator('.image-reader:visible .iv-photo')
    await expect(photo).toHaveClass(/checker/)
    await expect(photo).toHaveAttribute('src', /^am-photo:\/\//)
    await expect(page.locator('.image-reader:visible .iv-index')).toHaveText('1 / 5')

    const tabId = await tab.getAttribute('data-id')
    if (!tabId) throw new Error('Missing image tab id')

    // Read-only protection in main process and application menu.
    const locked = await page.evaluate(async documentId => {
      try {
        await window.electron.ipcRenderer.invoke('mt::set-document-read-only', documentId, false)
        return false
      } catch {
        return true
      }
    }, tabId)
    expect(locked).toBe(true)

    const menu = await app.evaluate(({ Menu }) => {
      const appMenu = Menu.getApplicationMenu()
      if (!appMenu) throw new Error('Missing application menu')
      return [
        'fileSaveMenuItem',
        'fileSaveAsMenuItem',
        'file.export-file-pdf',
        'file.export-file-window-png',
        'filePrintMenuItem',
        'readOnlyModeMenuItem',
        'findMenuItem'
      ].map(id => appMenu.getMenuItemById(id)?.enabled)
    })
    expect(menu).toEqual([false, false, false, true, false, false, false])

    // Zoom 1:1, rotate clockwise, and copy original unrotated image to clipboard.
    await page.locator('.image-reader:visible .iv-ratio').click()
    await expect(page.locator('.image-reader:visible .iv-percent')).toHaveText('100%')
    await expect(page.locator('.image-reader:visible .iv-ratio')).toHaveAttribute('aria-pressed', 'true')

    await page.locator('.image-reader:visible .iv-rotate').click()
    await expect(photo).toHaveAttribute('style', /rotate\(90deg\)/)

    await page.locator('.image-reader:visible .iv-copy').click()
    await expect(page.locator('.image-reader:visible .iv-copy')).toHaveClass(/is-done/)
    expect(await readClipboardImageSize()).toEqual({ width: 1200, height: 800 })

    // Fit window via keyboard shortcut 0.
    await page.keyboard.press('0')
    await expect(page.locator('.image-reader:visible .iv-fit')).toHaveAttribute('aria-pressed', 'true')

    // Fullscreen overlay via F and exit via Escape without closing the window.
    await page.keyboard.press('f')
    await expect(page.locator('.image-reader.is-fullscreen[role="dialog"][aria-modal="true"]')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(page.locator('.image-reader.is-fullscreen')).toHaveCount(0)

    // Navigate to JPEG, rotate 90°, and verify copying produces unrotated original dimensions under packaged CSP.
    await page.keyboard.press('ArrowRight')
    await expectImageReady(page)
    await expect(page.locator('.tabs-container li.active')).toContainText(jpegName)
    await expect(page.locator('.tabs-container li.active')).toHaveAttribute('data-id', tabId)
    await expect(page.locator('.image-reader:visible .iv-index')).toHaveText('2 / 5')
    await expect(page.locator('.bottom-controls .image-meta')).toContainText('JPG')
    await expect(page.locator('.bottom-controls .image-meta')).toContainText('640 × 480 px')
    await expect(photo).not.toHaveClass(/checker/)
    await page.keyboard.press('r')
    await expect(photo).toHaveAttribute('style', /rotate\(90deg\)/)
    await page.locator('.image-reader:visible .iv-copy').click()
    await expect(page.locator('.image-reader:visible .iv-copy')).toHaveClass(/is-done/)
    expect(await readClipboardImageSize()).toEqual({ width: 640, height: 480 })

    // Navigate to SVG, rotate 90°, copy original dimensions, and verify scripts inside SVG never run.
    await page.keyboard.press('ArrowRight')
    await expectImageReady(page)
    await expect(page.locator('.tabs-container li.active')).toContainText(svgName)
    await expect(page.locator('.tabs-container li.active')).toHaveAttribute('data-id', tabId)
    await expect(page.locator('.image-reader:visible .iv-index')).toHaveText('3 / 5')
    await expect(page.locator('.bottom-controls .image-meta')).toContainText('SVG')
    await page.keyboard.press('r')
    await expect(photo).toHaveAttribute('style', /rotate\(90deg\)/)
    await page.locator('.image-reader:visible .iv-copy').click()
    await expect(page.locator('.image-reader:visible .iv-copy')).toHaveClass(/is-done/)
    expect(await readClipboardImageSize()).toEqual({ width: 320, height: 200 })
    const svgRanScript = await page.evaluate(() => Boolean((window as unknown as Record<string, unknown>).__svgScriptExecuted))
    expect(svgRanScript).toBe(false)

    // Navigate to GIF then corrupt PNG and verify recoverable error UI and wrap-around.
    await page.keyboard.press('ArrowRight')
    await expectImageReady(page)
    await expect(page.locator('.image-reader:visible .iv-index')).toHaveText('4 / 5')

    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.image-reader:visible .iv-message')).toBeVisible({ timeout: 10000 })
    await expect(page.locator('.image-reader:visible .iv-index')).toHaveText('5 / 5')

    // Wrap around back to image 1.
    await page.keyboard.press('ArrowRight')
    await expectImageReady(page)
    await expect(page.locator('.tabs-container li.active')).toContainText(specialPngName)
    await expect(page.locator('.image-reader:visible .iv-index')).toHaveText('1 / 5')

    // Source file must remain untouched.
    await sendIpcToRenderer(app, 'mt::editor-ask-file-save-as')
    await sendIpcToRenderer(app, 'mt::show-export-dialog', 'pdf')
    await expect(page.locator('.print-settings-dialog .el-dialog:visible')).toHaveCount(0)
    expect(readFileSync(specialPngPath)).toEqual(pngBytes)

    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('sidebar tree opens images, preserves view state across notes, avoids duplicate tabs, and recovers from deletion', async() => {
  test.setTimeout(65000)
  const info = test.info()
  const folder = info.outputPath('gallery')
  mkdirSync(folder, { recursive: true })
  const notePath = join(folder, 'Notes.md')
  const imgA = join(folder, 'alpha.png')
  const imgB = join(folder, 'beta.png')
  const pngA = createSolidRgbaPng(1000, 600, [40, 120, 200, 255])
  const pngB = createSolidRgbaPng(800, 800, [200, 90, 60, 255])
  writeFileSync(notePath, '# Notes\n\nKeep Markdown drag-and-drop intact.\n')
  writeFileSync(imgA, pngA)
  writeFileSync(imgB, pngB)

  const { app, page } = await launchElectron([], {
    suppressErrorDialog: true,
    preferences: { language: 'en', openFilesInPreviewMode: true, theme: 'violet-diary', followSystemTheme: false },
    windowLayout: { showSideBar: true, showTabBar: true }
  })

  try {
    await openProjectFolder(app, page, folder, notePath)
    const fileRowA = page.locator('.tree-wrapper').getByTitle(imgA, { exact: true })
    await expect(fileRowA.locator('.image-icon')).toBeVisible()
    await fileRowA.click()
    await expectImageReady(page)

    const tabA = page.locator('.tabs-container li.active')
    await expect(tabA).toHaveClass(/preview/)
    await fileRowA.dblclick()
    await expect(tabA).not.toHaveClass(/preview/)
    const tabAId = await tabA.getAttribute('data-id')

    // Zoom to 1:1 and rotate 90°, switch to Markdown note, then back to alpha.png -> view state retained.
    await page.locator('.image-reader:visible .iv-ratio').click()
    await page.locator('.image-reader:visible .iv-rotate').click()
    await expect(page.locator('.image-reader:visible .iv-percent')).toHaveText('100%')
    await expect(page.locator('.image-reader:visible .iv-photo')).toHaveAttribute('style', /rotate\(90deg\)/)

    await page.locator('.tree-wrapper').getByTitle(notePath, { exact: true }).click()
    await expect(page.locator('.mu-editor h1')).toContainText('Notes')
    await expect(page.locator('.image-reader:visible')).toHaveCount(0)

    // Verify dropping a real PNG file onto editable Markdown still inserts into the note instead of opening a tab.
    await page.locator('.mu-editor p').first().evaluate((node, b64) => {
      const dt = new DataTransfer()
      dt.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'insert.png', { type: 'image/png' }))
      const { x, y } = node.getBoundingClientRect()
      node.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: x + 2, clientY: y + 2, bubbles: true, cancelable: true }))
    }, createSolidRgbaPng(16, 16, [0, 128, 255, 255]).toString('base64'))
    await expect(page.locator('.mu-editor .mu-image-container, .mu-editor .mu-embedded-image')).toHaveCount(1, { timeout: 10000 })
    await expect(page.locator('.tabs-container li')).toHaveCount(2)
    await expect(page.locator('.tabs-container li.active')).toContainText('Notes.md')

    // Switch back to alpha.png and verify zoom + rotation were preserved.
    await page.locator('.tabs-container li').filter({ hasText: 'alpha.png' }).click()
    await expect(page.locator('.image-reader:visible .iv-percent')).toHaveText('100%')
    await expect(page.locator('.image-reader:visible .iv-photo')).toHaveAttribute('style', /rotate\(90deg\)/)

    // Next button reuses the same image tab and syncs sidebar current/active row.
    await page.locator('.image-reader:visible .iv-next').click()
    await expectImageReady(page)
    await expect(page.locator('.tabs-container li')).toHaveCount(2)
    await expect(page.locator('.tabs-container li.active')).toContainText('beta.png')
    await expect(page.locator('.tabs-container li.active')).toHaveAttribute('data-id', tabAId ?? '')
    await expect(page.locator('.tree-wrapper').getByTitle(imgB, { exact: true })).toHaveClass(/current/)
    await expect(page.locator('.image-reader:visible .iv-fit')).toHaveAttribute('aria-pressed', 'true')

    // Open alpha.png in a second tab, then navigate from beta.png to alpha.png -> switches without duplicating.
    await page.evaluate(path => window.electron.ipcRenderer.send('mt::open-file', path, {}), imgA)
    await expectImageReady(page)
    await expect(page.locator('.tabs-container li')).toHaveCount(3)
    await page.locator('.tabs-container li').filter({ hasText: 'beta.png' }).click()
    await page.locator('.image-reader:visible .iv-prev').click()
    await expect(page.locator('.tabs-container li')).toHaveCount(3)
    await expect(page.locator('.tabs-container li.active')).toContainText('alpha.png')

    // Delete alpha.png on disk -> missing recovery state -> restore and Retry recovers cleanly.
    unlinkSync(imgA)
    await expect(page.locator('.image-reader:visible .iv-message')).toContainText('deleted', { timeout: 10000 })
    writeFileSync(imgA, pngA)
    await page.locator('.image-reader:visible .iv-actions button').first().click()
    await expectImageReady(page)

    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('CLI startup, A→B sibling navigation checkpoint, and session restoration reopen image B without an editable buffer', async() => {
  test.setTimeout(60000)
  const info = test.info()
  const folder = info.outputPath('restore-gallery')
  mkdirSync(folder, { recursive: true })
  const firstImage = join(folder, '01-first.png')
  const secondImage = join(folder, '02-second.png')
  const profile = info.outputPath('image-profile')
  writeFileSync(firstImage, createSolidRgbaPng(900, 600, [52, 140, 110, 255]))
  writeFileSync(secondImage, createSolidRgbaPng(500, 400, [180, 90, 60, 255]))

  const options = {
    userDataDir: profile,
    suppressErrorDialog: true,
    preferences: { language: 'en', followSystemTheme: false, theme: 'pine-ink', defaultOpenMode: 'edit' }
  }

  const first = await launchElectron([firstImage], options)
  try {
    await expectImageReady(first.page)
    await expect(first.page.locator('.mu-editor:visible, .source-code:visible')).toHaveCount(0)
    await expect(first.page.locator('.tabs-container li.active')).toContainText('01-first.png')
    await expect(first.page.locator('.bottom-controls .image-meta')).toContainText('900 × 600 px')
    await expect(first.page.locator('.image-reader:visible .iv-index')).toHaveText('1 / 2')

    // Navigate from A (900x600) to B (500x400), then close so checkpoint persists B's identity and baseline.
    await first.page.keyboard.press('ArrowRight')
    await expectImageReady(first.page)
    await expect(first.page.locator('.tabs-container li')).toHaveCount(1)
    await expect(first.page.locator('.tabs-container li.active')).toContainText('02-second.png')
    await expect(first.page.locator('.bottom-controls .image-meta')).toContainText('500 × 400 px')

    const closed = first.page.waitForEvent('close')
    const quit = process.platform === 'darwin' ? null : first.app.waitForEvent('close')
    await first.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
    await closed
    if (quit) await quit
  } finally {
    await first.app.close().catch(() => {})
  }

  const restored = await launchElectron([], options)
  try {
    await expectImageReady(restored.page)
    await expect(restored.page.locator('.tabs-container li')).toHaveCount(1)
    await expect(restored.page.locator('.tabs-container li.active')).toHaveAttribute('title', secondImage)
    await expect(restored.page.locator('.bottom-controls .image-meta')).toContainText('500 × 400 px')
    await expectNoRendererErrors(restored.app)
  } finally {
    await restored.app.close()
  }
})
