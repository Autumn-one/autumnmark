import { expect, test } from '@playwright/test'
import { createHash } from 'node:crypto'
import type * as FileSystem from 'node:fs/promises'
import { open, readFile, readdir, stat, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { encodeCompactImage } from '../../src/main/filesystem/compactImage/codec'
import {
  clickMenuById, enterSourceMode, exitSourceMode, expectNoRendererErrors, getMarkdownContent,
  launchElectron, launchWithDoc, launchWithMarkdown, setSourceMarkdown, waitForEditor
} from './helpers'

function bitmapHeader(width: number, height: number) {
  const header = Buffer.alloc(54)
  header.write('BM')
  header.writeUInt32LE(width * height * 4 + 54, 2)
  header.writeUInt32LE(54, 10)
  header.writeUInt32LE(40, 14)
  header.writeUInt32LE(width, 18)
  header.writeUInt32LE(height, 22)
  header.writeUInt16LE(1, 26)
  header.writeUInt16LE(32, 28)
  return header
}

test('two paged text saves keep compact images and undo without rescanning the document', async() => {
  const file = test.info().outputPath('paged-am3.md')
  const bytes = await readFile(resolve('static/logo-96px.png'))
  const picture = '![logo](' + encodeCompactImage(bytes, 'image/png') + ')'
  const body = '\n\n' + picture + '\n\n' + ('Long note. '.repeat(24) + '\n\n').repeat(66000) + picture
  const note = (heading: string) => '\uFEFF# ' + heading + body
  await writeFile(file, note('Start'), 'utf16le')
  const options = { preferences: { language: 'en', autoSave: false }, suppressErrorDialog: true }
  const { app, page } = await launchWithDoc(file, options)
  try {
    const editor = page.getByRole('textbox', { name: 'Document', exact: true })
    const heading = editor.locator('h1').first()
    await expect(heading).toHaveText('# Start')
    await expect(editor.locator('img[alt=logo]').first()).toHaveJSProperty('naturalWidth', 96)
    await app.evaluate((_, file) => {
      const fs = process.getBuiltinModule('node:fs/promises') as typeof FileSystem
      const open = fs.open
      let readBytes = 0
      Object.assign(globalThis, { savedBytesRead: () => readBytes })
      fs.open = async(...args: Parameters<typeof open>) => {
        const handle = await open(...args)
        if (args[0] === file && args[1] === 'r') {
          const read = handle.read.bind(handle)
          handle.read = (async(...params: Parameters<typeof read>) => {
            const result = await read(...params)
            readBytes += result.bytesRead
            return result
          }) as typeof handle.read
        }
        return handle
      }
    }, file)
    let title = 'Start'
    for (const change of [' here', ' 再次']) {
      await heading.click()
      await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowRight' : 'End')
      await page.keyboard.insertText(change)
      title += change
      await expect(heading).toHaveText('# ' + title)
      await clickMenuById(app, 'fileSaveMenuItem')
      await expect.poll(async() => (await stat(file)).size).toBe(note(title).length * 2)
      await expect(editor).toHaveAttribute('contenteditable', 'true')
      await page.keyboard.press('ControlOrMeta+z')
      await expect(heading).toHaveText('# ' + title.slice(0, -change.length))
      await page.keyboard.press('ControlOrMeta+Shift+z')
      await expect(heading).toHaveText('# ' + title)
    }
    const count = await app.evaluate(() => (globalThis as unknown as { savedBytesRead: () => number }).savedBytesRead())
    const size = (await stat(file)).size
    expect(count).toBeGreaterThan(size)
    expect(count).toBeLessThan(size * 3)
    expect((await readFile(file)).equals(Buffer.from(note(title), 'utf16le'))).toBe(true)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
  const reopened = await launchWithDoc(file, options)
  try {
    await expect(reopened.page.locator('.editor-component h1').first()).toHaveText('# Start here 再次')
    await expect(reopened.page.locator('.mu-embedded-image img[alt=logo]').first()).toHaveJSProperty('naturalWidth', 96)
  } finally {
    await reopened.app.close()
  }
})

test('a native image drag into the space after the last paragraph embeds the original file', async() => {
  const { app, page, filePath } = await launchWithMarkdown('Start\n', {
    preferences: { autoSave: true, autoSaveDelay: 1000, imageInsertAction: 'compact' }, suppressErrorDialog: true
  })
  try {
    const editor = page.locator('.editor-component')
    await expect(editor.locator('.mu-paragraph-content')).toHaveText('Start')
    const box = await editor.boundingBox()
    if (!box) throw new Error('Missing editor')
    // Inline Base64 for this picture alone would exceed the page draft limit.
    const path = test.info().outputPath('screen.bmp')
    const bytes = Buffer.concat([bitmapHeader(1024, 768), Buffer.alloc(1024 * 768 * 4, 0xff)])
    await writeFile(path, bytes)
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    const data = { items: [], files: [path], dragOperationsMask: 1 }
    const session = await page.context().newCDPSession(page)
    for (const type of ['dragEnter', 'dragOver'] as const) {
      await session.send('Input.dispatchDragEvent', { type, ...point, data })
    }
    await expect(page.locator('#mu-dragover-ghost')).toBeVisible()
    await session.send('Input.dispatchDragEvent', { type: 'drop', ...point, data })
    const picture = editor.locator('.mu-embedded-image img')
    await expect(picture).toHaveJSProperty('naturalWidth', 1024)
    const original = await picture.elementHandle()
    const source = encodeCompactImage(bytes, 'image/bmp')
    await expect.poll(() => readFile(filePath, 'utf16le'), { timeout: 15_000 }).toContain('Start\n\n![screen.bmp](' + source + ')')
    await expect(editor).toHaveAttribute('contenteditable', 'true')
    expect(await original?.evaluate(node => node.isConnected)).toBe(true)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('the first compact save keeps the pasted image, caret, scroll position and undo history', async() => {
  const note = 'A paragraph above the picture.\r\n\r\n'.repeat(4200) + 'Paste here\r\n\r\nEnd\r\n'
  const { app, page, filePath } = await launchWithMarkdown(note, {
    preferences: { autoSave: false, imageInsertAction: 'compact' }, suppressErrorDialog: true
  })
  try {
    const editor = page.locator('.editor-component')
    const paragraph = editor.locator('.mu-paragraph-content').filter({ hasText: 'Paste here' })
    await editor.locator('.mu-paragraph-content').first().click()
    await page.keyboard.press('ControlOrMeta+End')
    await expect(paragraph).toBeInViewport()
    await paragraph.click()
    await page.keyboard.press('End')
    const bytes = await readFile(resolve('static/logo-96px.png'))
    await paragraph.evaluate((node, data) => {
      const transfer = new DataTransfer()
      transfer.items.add(new File([Uint8Array.from(atob(data), c => c.charCodeAt(0))], 'pasted.png', { type: 'image/png' }))
      node.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }))
    }, bytes.toString('base64'))
    const picture = paragraph.locator('.mu-embedded-image img')
    await expect(picture).toHaveJSProperty('naturalWidth', 96)
    const original = await picture.elementHandle()
    const scroll = await editor.evaluate(node => node.scrollTop)
    expect(scroll).toBeGreaterThan(0)
    const source = encodeCompactImage(bytes, 'image/png')
    const markup = 'Paste here![pasted.png](' + source + ')'
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(() => readFile(filePath, 'utf16le')).toBe('\uFEFF' + note.replace('Paste here', markup))
    await expect(editor).toHaveAttribute('contenteditable', 'true')
    await expect(editor).toBeFocused()
    expect(await original?.evaluate(node => node.isConnected)).toBe(true)
    expect(await editor.evaluate(node => node.scrollTop)).toBe(scroll)
    await page.keyboard.type('!')
    await expect(paragraph).toContainText('!')
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(() => readFile(filePath, 'utf16le')).toBe('\uFEFF' + note.replace('Paste here', markup + '!'))
    await page.keyboard.press('ControlOrMeta+z')
    await expect(paragraph).not.toContainText('!')
    await page.keyboard.press('ControlOrMeta+z')
    await expect(picture).toHaveCount(0)
    await page.keyboard.press('ControlOrMeta+Shift+z')
    await expect(picture).toHaveJSProperty('naturalWidth', 96)
    await page.keyboard.press('ControlOrMeta+Shift+z')
    await expect(paragraph).toContainText('!')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('defers an offscreen compact image through text edits and loads it when scrolled into view', async() => {
  const path = test.info().outputPath('scroll.md')
  const top = await readFile(resolve('static/logo-96px.png'))
  const bottom = await readFile(resolve('static/icon.png'))
  const first = encodeCompactImage(top, 'image/png')
  const second = encodeCompactImage(bottom, 'image/png')
  const middle = 'Text between pictures.\n\n'.repeat(220)
  const note = 'Title\n\n![top](' + first + ')\n\n' + middle + '![bottom](' + second + ')\n'
  await writeFile(path, '\uFEFF' + note, 'utf16le')
  const { app, page } = await launchWithDoc(path, {
    preferences: { autoSave: false, language: 'en', imageInsertAction: 'embed' }, suppressErrorDialog: true
  })
  try {
    const folder = resolve(await app.evaluate(({ app }) => app.getPath('userData')), 'image-attachments')
    const bottomFile = createHash('sha256').update(bottom).digest('hex') + '.png'
    const pictures = page.locator('.mu-editor .mu-embedded-image img')
    await expect(pictures.first()).toHaveJSProperty('naturalWidth', 96)
    expect(await readdir(folder)).not.toContain(bottomFile)
    await page.locator('.mu-paragraph-content').first().click()
    await page.keyboard.press('End')
    await page.keyboard.type(' edited')
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(async() => (await readFile(path, 'utf16le')).startsWith('\uFEFFTitle edited')).toBe(true)
    const saved = await readFile(path, 'utf16le')
    expect(saved.includes(first) && saved.includes(second)).toBe(true)
    expect(saved).not.toContain('~ami-')
    expect(await readdir(folder)).not.toContain(bottomFile)
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+End' : 'Control+End')
    const visible = page.locator('.mu-editor .mu-embedded-image img[alt="bottom"]')
    await expect(visible).toHaveJSProperty('naturalWidth', 1024)
    expect(await readFile(resolve(folder, bottomFile))).toEqual(bottom)
    await visible.click()
    await page.getByRole('tab', { name: 'Embedded source' }).click()
    const source = await page.getByRole('textbox', { name: 'AM3' }).inputValue()
    expect(source).toBe(second.slice(0, 4096))
    await page.getByRole('button', { name: 'Base64', exact: true }).click()
    await expect(page.getByRole('textbox', { name: 'Base64' })).toHaveValue('data:image/png;base64,' + bottom.toString('base64'))
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('an untitled document shows and copies the AM3 source of a pasted screenshot before the first save', async() => {
  test.setTimeout(60_000)
  const path = test.info().outputPath('screenshot.md')
  const { page, app } = await launchElectron([], {
    preferences: { language: 'en', startUpAction: 'blank', imageInsertAction: 'compact', autoSave: false },
    suppressErrorDialog: true
  })
  try {
    await waitForEditor(page)
    const paragraph = page.locator('.mu-paragraph-content').first()
    await paragraph.click()
    await paragraph.evaluate(async node => {
      const canvas = document.createElement('canvas')
      canvas.width = 720
      canvas.height = 540
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Missing canvas context')
      const image = ctx.createImageData(canvas.width, canvas.height)
      for (let i = 0; i < image.data.length; i += 65536) crypto.getRandomValues(image.data.subarray(i, i + 65536))
      ctx.putImageData(image, 0, 0)
      const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
        if (blob) resolve(blob)
        else reject(new Error('Missing PNG data'))
      }))
      const transfer = new DataTransfer()
      transfer.items.add(new File([png], 'screen.png', { type: 'image/png' }))
      node.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }))
    })
    await page.locator('.mu-embedded-image').click()
    await page.getByRole('tab', { name: 'Embedded source' }).click()
    const field = page.getByRole('textbox', { name: 'AM3' })
    const preview = await field.inputValue({ timeout: 15_000 })
    expect(preview.startsWith('am3:')).toBe(true)
    await expect(page.locator('.source-pane .hint')).toContainText('full source')
    await app.evaluate(({ clipboard, dialog }, filePath) => {
      let copied = ''
      clipboard.writeText = async text => { copied = text }
      clipboard.readText = async() => copied
      dialog.showSaveDialog = async() => ({ canceled: false, filePath })
    }, path)
    await page.locator('.source-heading').getByRole('button', { name: 'Copy', exact: true }).click()
    await expect.poll(() => app.evaluate(async({ clipboard }) => (await clipboard.readText()).length)).toBeGreaterThan(100_000)
    const source = await app.evaluate(({ clipboard }) => clipboard.readText())
    expect(source.startsWith(preview)).toBe(true)
    await page.keyboard.press('Escape')
    const original = await page.locator('.mu-editor .mu-embedded-image img').elementHandle()
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(async() => {
      const markdown = await readFile(path, 'utf16le').catch(() => '')
      return markdown.includes('](' + source + ')')
    }, { timeout: 15_000 }).toBe(true)
    expect(await original?.evaluate(node => node.isConnected)).toBe(true)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('compact images survive a cold reopen, source edits and a switch back to portable Markdown', async() => {
  test.setTimeout(90_000)
  const path = test.info().outputPath('cold.md')
  const bytes = await readFile(resolve('static/logo-96px.png'))
  const src = 'data:image/png;base64,' + bytes.toString('base64')
  const image = '![leaf](' + src + ' "秋")'
  const opts = { preferences: { autoSave: false, language: 'en', imageInsertAction: 'compact' }, suppressErrorDialog: true }
  await writeFile(path, 'Before\n')
  const first = await launchWithDoc(path, opts)
  try {
    await setSourceMarkdown(first.page, first.app, 'Before\n\n' + image + '\n')
    await clickMenuById(first.app, 'fileSaveMenuItem')
    await expect.poll(async() => (await readFile(path, 'utf16le')).startsWith('\uFEFFBefore\n\n![leaf](am3:')).toBe(true)
    await expectNoRendererErrors(first.app)
  } finally {
    await first.app.close()
  }

  const { app, page } = await launchWithDoc(path, {
    ...opts, preferences: { ...opts.preferences, imageInsertAction: 'embed' }
  })
  try {
    const preview = page.locator('.mu-editor .mu-embedded-image img').first()
    await expect(preview).toHaveJSProperty('naturalWidth', 96)
    await expect(preview).toHaveAttribute('src', src)
    expect(await getMarkdownContent(page, app)).toContain(image)
    const onDisk = (await readFile(path, 'utf16le')).match(/am3:[^ ]+/)?.[0]
    if (!onDisk) throw new Error('Missing compact image')
    await enterSourceMode(page, app)
    await page.locator('.embedded-image-chip').first().click()
    await page.getByRole('tab', { name: 'Embedded source' }).click()
    await expect(page.getByRole('textbox', { name: 'AM3' })).toHaveValue(onDisk)
    await page.keyboard.press('Escape')
    await exitSourceMode(page, app)
    await setSourceMarkdown(page, app, 'After\n\n' + image + '\n')
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(async() => (await readFile(path, 'utf16le')).startsWith('\uFEFFAfter\n\n![leaf](am3:')).toBe(true)
    const result = await page.evaluate(async pathname => {
      const ipc = window.electron.ipcRenderer
      const info = await ipc.invoke('mt::media::inspect-images', pathname)
      return ipc.invoke('mt::media::convert-images', pathname, 'base64', info.hash)
    }, path)
    expect(result).toBe('saved')
    expect(await readFile(path, 'utf8')).toContain(image)
    await setSourceMarkdown(page, app, 'Portable\n\n' + image + '\n')
    await clickMenuById(app, 'fileSaveMenuItem')
    await expect.poll(() => readFile(path, 'utf8')).toContain('Portable\n\n' + image)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})

test('saves, reopens and converts a picture bigger than 64 MiB without the original or its cache', async() => {
  test.setTimeout(180_000)
  const path = test.info().outputPath('big.md')
  const imagePath = test.info().outputPath('source.bmp')
  const width = 4096
  const height = 4160
  const bitmapSize = width * height * 4
  const header = bitmapHeader(width, height)
  const block = createHash('shake256', { outputLength: 1024 ** 2 }).update('pixels').digest()
  const digest = createHash('sha256').update(header)
  const fixture = await open(imagePath, 'wx')
  try {
    await fixture.writeFile(header)
    for (let n = 0; n < bitmapSize; n += block.length) {
      digest.update(block)
      await fixture.writeFile(block)
    }
  } finally {
    await fixture.close()
  }
  const sha = digest.digest('hex')
  const prefs = { preferences: { autoSave: false, language: 'en', imageInsertAction: 'compact' }, suppressErrorDialog: true }
  await writeFile(path, 'Large\n')
  const first = await launchWithDoc(path, prefs)
  try {
    const src = await first.page.evaluate(file => window.electron.ipcRenderer.invoke('mt::media::import-image', file), imagePath)
    expect(src).toContain(sha)
    await setSourceMarkdown(first.page, first.app, 'Large\n\n![big](' + src + ')\n')
    await clickMenuById(first.app, 'fileSaveMenuItem')
    await expect.poll(async() => (await stat(path)).size, { timeout: 90_000 }).toBeGreaterThan(64 * 1024 ** 2)
    const handle = await open(path, 'r')
    try {
      const prefix = Buffer.alloc(128)
      await handle.read(prefix, 0, prefix.length, 0)
      expect(prefix.toString('utf16le')).toContain('![big](am3:ǿ')
    } finally {
      await handle.close()
    }
    await expectNoRendererErrors(first.app)
  } finally {
    await first.app.close()
  }
  await unlink(imagePath)
  // The second Electron instance receives a fresh userData directory.
  const { app, page } = await launchWithDoc(path, prefs)
  try {
    const preview = page.locator('.mu-editor .mu-embedded-image img').first()
    await expect(preview).toHaveJSProperty('naturalWidth', width, { timeout: 30_000 })
    await preview.click()
    await page.locator('#embedded-tab-source').click()
    await page.getByRole('button', { name: 'Base64', exact: true }).click({ timeout: 30_000 })
    const field = page.getByRole('textbox', { name: 'Base64' })
    await expect(field).toHaveValue('data:image/bmp;base64,' + Buffer.concat([header, block]).subarray(0, 3072).toString('base64'))
    await expect(field).toHaveJSProperty('readOnly', true)
    await page.keyboard.press('Escape')
    const marker = await getMarkdownContent(page, app)
    expect(marker.length).toBeLessThan(500)
    expect(marker).toContain(sha)
    const converted = await page.evaluate(async file => {
      const ipc = window.electron.ipcRenderer
      const { hash } = await ipc.invoke('mt::media::inspect-images', file)
      return ipc.invoke('mt::media::convert-images', file, 'base64', hash)
    }, path)
    expect(converted).toBe('saved')
    const handle = await open(path, 'r')
    try {
      const prefix = Buffer.alloc(128)
      await handle.read(prefix, 0, prefix.length, 0)
      expect(prefix.toString('utf8')).toContain('![big](data:image/bmp;base64,Qk')
    } finally {
      await handle.close()
    }
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
  }
})
