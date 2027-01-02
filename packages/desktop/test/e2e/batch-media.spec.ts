import { expect, test, type Locator } from '@playwright/test'
import { copyFile, link, mkdir, mkdtemp, readFile, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import type { MenuTemplate } from '../../src/shared/types/menu'
import { enterSourceMode, getMarkdownContent, launchElectron, waitForEditor, expectNoRendererErrors, sendIpcToRenderer, setSourceMarkdown } from './helpers'

test('document backgrounds and image status convert only the current document', async() => {
  test.setTimeout(60_000)
  const root = await realpath(await mkdtemp(join(tmpdir(), 'autumnmark-document-media-')))
  const current = join(root, 'current.md')
  const sibling = join(root, 'sibling.md')
  const text = '![logo](picture.png)\n\n<video src="clip.mp4"></video>\n'
  await copyFile(resolve('static/logo-96px.png'), join(root, 'picture.png'))
  await copyFile(resolve('test/e2e/data/portrait.mp4'), join(root, 'clip.mp4'))
  await writeFile(current, text)
  await writeFile(sibling, text)
  const { app, page } = await launchElectron([current], {
    preferences: { language: 'zh-CN', autoSave: false, imageInsertAction: 'embed' },
    suppressErrorDialog: true
  })
  try {
    await waitForEditor(page)
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeAllListeners('mt::menu::popup')
      ipcMain.on('mt::menu::popup', (event, template: MenuTemplate) => {
        const action = template.find(item => item.label === '转换图片和视频')
        if (action?.enabled) event.sender.send('mt::menu::click', { id: action.id })
        event.sender.send('mt::menu::closed')
      })
    })
    const dialog = page.getByRole('dialog', { name: '转换图片和视频', exact: true })
    const close = async() => {
      await dialog.getByRole('button', { name: '关闭', exact: true }).last().click()
      await expect(dialog).toBeHidden()
    }
    await page.locator('.mu-editor').click({ button: 'right', position: { x: 8, y: 8 } })
    await expect(dialog.getByRole('radio')).toHaveCount(4)
    await expect(dialog.getByRole('radio', { name: 'Base64 内嵌' })).toBeChecked()
    await expect(dialog.getByRole('checkbox', { name: '将视频转为 Base64 内嵌（1）' })).not.toBeChecked()
    await dialog.getByRole('tab', { name: '图片格式' }).click()
    await dialog.getByRole('radio', { name: '将图片转换为 WebP' }).check()
    await expect(dialog.getByRole('checkbox')).toHaveCount(0)
    await expect(dialog.getByRole('button', { name: '转换 1 张图片' })).toBeEnabled()
    expect(await readFile(current, 'utf8')).toBe(text)
    await dialog.getByRole('button', { name: '转换 1 张图片' }).click()
    await expect(dialog.getByRole('status')).toHaveText('已转换 1 张图片')
    const converted = await readFile(current, 'utf8')
    expect(converted).toContain('data:image/webp;base64,')
    expect(converted).toContain('src="clip.mp4"')
    await close()

    const status = page.locator('.document-statistics-trigger')
    await expect(status).toHaveAttribute('aria-label', /图片已全部内嵌/)
    await status.click()
    await page.locator('.image-details:visible').getByRole('button', { name: '转换图片和视频' }).click()
    await expect(dialog.getByRole('checkbox', { name: '将视频转为 Base64 内嵌（1）' })).toBeChecked()
    await dialog.getByRole('radio', { name: '紧凑内嵌' }).check()
    await expect(dialog.getByRole('radio', { name: '紧凑内嵌' })).toHaveAccessibleDescription(/UTF-16LE/)
    await dialog.getByRole('button', { name: '转换 1 张图片' }).click()
    await expect(dialog.getByRole('status')).toHaveText('已转换 1 张图片')
    expect(await readFile(current, 'utf16le')).toContain('![logo](am3:')
    await close()

    await enterSourceMode(page, app)
    await page.locator('.source-code').click({ button: 'right', position: { x: 8, y: 8 } })
    await dialog.getByText('图片（1）', { exact: true }).click()
    await dialog.getByText('将视频转为 Base64 内嵌（1）', { exact: true }).click()
    await dialog.getByRole('button', { name: '开始转换（1）' }).click()
    await expect(dialog.getByRole('status')).toHaveText('已内嵌 1 处媒体引用')
    expect(await readFile(current, 'utf16le')).toContain('data:video/mp4;base64,')
    expect(await readFile(sibling, 'utf8')).toBe(text)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
    await rm(root, { recursive: true, force: true })
  }
})

test('only uploads on confirmation, reuses repeated images and leaves failed and remote links in place', async() => {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'autumnmark-hosted-images-')))
  const current = join(root, 'home.md')
  const file = join(root, 'images.md')
  const bytes = await readFile(resolve('static/logo-96px.png'))
  const data = 'data:image/png;base64,' + bytes.toString('base64')
  const original = [
    '![logo](local.png "logo") ![copy](local.png)',
    '<img src="' + data + '" width="96">',
    '![web](https://images.invalid/keep.png)',
    '![failed](failed.png)',
    '`![code](sample.png)`',
    '[unused]: data:image/png;base64,AA=='
  ].join('\n\n')
  await writeFile(current, 'Home\n')
  await writeFile(file, original)
  await writeFile(join(root, 'local.png'), bytes)
  await writeFile(join(root, 'failed.png'), bytes)
  const { app, page } = await launchElectron([current], {
    windowLayout: { showSideBar: true },
    preferences: { language: 'en', autoSave: false },
    suppressErrorDialog: true
  })
  try {
    await waitForEditor(page)
    await app.evaluate(({ ipcMain, BrowserWindow }, { root, size }) => {
      ipcMain.removeHandler('mt::cmd::exists')
      ipcMain.handle('mt::cmd::exists', (_, command) => command === 'picgo')
      ipcMain.removeHandler('mt::fs::is-executable')
      ipcMain.handle('mt::fs::is-executable', (_, file) => file === '/fixture/uploader')
      ipcMain.removeHandler('mt::uploader::upload')
      let count = 0
      ipcMain.handle('test-upload-count', () => count)
      ipcMain.handle('mt::uploader::upload', (_, request) => {
        count++
        if (request.preferences.currentUploader !== 'picgo' || request.image.data.length !== size)
          throw new Error('Unexpected image upload')
        if (count === 1) return 'https://images.invalid/a(1).png'
        if (count === 2) return 'https://images.invalid/b.png?w=96&h=96'
        return 'Not a URL'
      })
      ipcMain.removeAllListeners('mt::menu::popup')
      ipcMain.on('mt::menu::popup', (event, template: MenuTemplate) => {
        const action = template.find(item => item.id?.startsWith('convertBatchMedia-'))
        if (action) event.sender.send('mt::menu::click', { id: action.id })
        event.sender.send('mt::menu::closed')
      })
      ipcMain.emit('app-add-directory-by-id', BrowserWindow.getAllWindows()[0].id, root)
    }, { root, size: bytes.length })
    const uploadCount = () => page.evaluate(() =>
      (window.electron.ipcRenderer.invoke as (channel: string) => Promise<number>)('test-upload-count'))
    const dialog = page.getByRole('dialog', { name: 'Batch convert images and videos' })
    const project = page.locator('.project-root')
    await project.click({ button: 'right' })
    const hosted = dialog.getByRole('radio', { name: 'Hosted images' })
    await sendIpcToRenderer(app, 'mt::user-preference', { currentUploader: 'cliScript', cliScript: '/missing' })
    await expect(hosted).toBeDisabled()
    await sendIpcToRenderer(app, 'mt::user-preference', { cliScript: '/fixture/uploader' })
    await expect(hosted).toBeEnabled()
    await expect(hosted).toHaveAccessibleDescription(/CLI/)
    await hosted.check()
    const confirm = dialog.getByRole('button', { name: 'Upload images (4)' })
    await expect(confirm).toBeEnabled()
    expect(await uploadCount()).toBe(0)
    await writeFile(file, 'Changed after preview')
    await confirm.click()
    await expect(dialog.getByRole('status')).toHaveText('Images converted: 0')
    expect(await uploadCount()).toBe(0)
    expect(await readFile(file, 'utf8')).toBe('Changed after preview')
    await dialog.getByRole('button', { name: 'Close', exact: true }).last().click()
    await expect(dialog).toBeHidden()
    await writeFile(file, original)
    await sendIpcToRenderer(app, 'mt::user-preference', { currentUploader: 'picgo' })
    await project.click({ button: 'right' })
    await hosted.check()
    await confirm.click()
    await expect(dialog.getByRole('status')).toHaveText('Images converted: 3')
    expect(await uploadCount()).toBe(3)
    await dialog.getByText('Issues (1)').click()
    await expect(dialog.getByText(/failed.png.*valid HTTP/)).toBeVisible()
    const expected = original.replaceAll('local.png', 'https://images.invalid/a%281%29.png')
      .replace(data, 'https://images.invalid/b.png?w=96&amp;h=96')
    expect(await readFile(file, 'utf8')).toBe(expected)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
    await rm(root, { recursive: true, force: true })
  }
})

test('scans the selected folder, converts only checked media, and reopens on a single file', async() => {
  test.setTimeout(60000)
  const root = await realpath(await mkdtemp(join(tmpdir(), 'autumnmark-embed-')))
  const nested = join(root, 'nested')
  await mkdir(nested)
  const first = join(root, 'first.md')
  const second = join(nested, 'second.md')
  const alias = join(nested, 'copy.md')
  await copyFile(resolve('static/logo-96px.png'), join(root, 'picture.png'))
  await copyFile(resolve('test/e2e/data/portrait.mp4'), join(root, 'clip.mp4'))
  await writeFile(first, '![picture](picture.png)\n\n<video src="clip.mp4"></video>\n')
  const contents = '\uFEFF![leaf](../picture.png)\r\n\r\n<video controls src="../clip.mp4"></video>\n'
  await writeFile(second, contents)
  await link(second, alias)
  await symlink(root, join(nested, 'cycle'), 'junction')
  const { app, page } = await launchElectron([first], {
    windowLayout: { showSideBar: true, showTabBar: true },
    preferences: { language: 'en', autoSave: false, imageInsertAction: 'compact' },
    suppressErrorDialog: true
  })
  try {
    await waitForEditor(page)
    await app.evaluate(({ ipcMain, BrowserWindow }, pathname) => {
      ipcMain.removeAllListeners('mt::menu::popup')
      ipcMain.on('mt::menu::popup', (event, template: Array<{ id?: string }>) => {
        const action = template.find(item => item.id?.startsWith('convertBatchMedia-') || item.id?.startsWith('convertDocumentMedia-'))
        if (action) event.sender.send('mt::menu::click', { id: action.id })
        event.sender.send('mt::menu::closed')
      })
      ipcMain.emit('app-add-directory-by-id', BrowserWindow.getAllWindows()[0].id, pathname)
    }, root)
    const folder = page.locator('.project-root')
    const dialog = page.getByRole('dialog', { name: 'Batch convert images and videos' })
    await expect(folder).toBeVisible()
    await expect(page.locator('.root-status')).toHaveCount(0)
    await folder.click({ button: 'right' })
    const images = dialog.getByRole('checkbox', { name: 'Images (2)' })
    const videos = dialog.getByRole('checkbox', { name: 'Embed videos as Base64 (2)' })
    await expect(images).toBeChecked()
    await expect(videos).not.toBeChecked()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    expect(await readFile(second, 'utf8')).toBe(contents)
    await folder.click({ button: 'right' })
    await dialog.getByText('Images (2)', { exact: true }).click()
    await expect(dialog.getByRole('button', { name: 'Convert images (0)' })).toBeDisabled()
    await dialog.getByText('Embed videos as Base64 (2)', { exact: true }).click()
    await dialog.getByRole('button', { name: 'Embed selected (2)' }).click()
    await expect(dialog.getByRole('status')).toHaveText('Media references embedded: 2')
    const data = 'data:video/mp4;base64,' + (await readFile(join(root, 'clip.mp4'))).toString('base64')
    expect(await readFile(second, 'utf8') === contents.replace('../clip.mp4', data)).toBe(true)
    expect((await stat(alias, { bigint: true })).ino).toBe((await stat(second, { bigint: true })).ino)
    expect((await readFile(first, 'utf8')).includes(data)).toBe(true)
    await dialog.getByRole('button', { name: 'Close', exact: true }).last().click()
    await page.locator('.tabs-container > li.active').click({ button: 'right' })
    const documentDialog = page.getByRole('dialog', { name: 'Convert images and videos', exact: true })
    await expect(documentDialog.getByRole('radio', { name: 'Compact embedding' })).toBeChecked()
    await expect(documentDialog.getByRole('checkbox')).toHaveCount(0)
    await documentDialog.getByRole('button', { name: 'Convert images (1)' }).click()
    await expect(documentDialog.getByRole('status')).toHaveText('Images converted: 1')
    expect(await readFile(first, 'utf16le')).toContain('![picture](am3:')
    await documentDialog.getByRole('button', { name: 'Close', exact: true }).last().click()

    const saved = await readFile(first)
    await setSourceMarkdown(page, app, 'Unsaved note\n\n![new](picture.png)\n')
    await enterSourceMode(page, app)
    const row = page.locator('.side-bar-file').filter({ hasText: 'first.md' })
    if (!await row.isVisible()) await folder.click()
    await row.click({ button: 'right' })
    await dialog.getByRole('button', { name: 'Convert images (1)' }).click()
    await expect(dialog.getByRole('status')).toHaveText('Images converted: 1')
    expect(await readFile(first)).toEqual(saved)
    const draft = await getMarkdownContent(page, app)
    expect(draft).toContain('Unsaved note')
    expect(draft).toContain('data:image/png;base64,')
    await dialog.getByRole('button', { name: 'Close', exact: true }).last().click()

    await folder.click({ button: 'right' })
    await expect(dialog.getByRole('button', { name: 'Convert images (1)' })).toBeEnabled()
    await writeFile(second, 'Externally edited')
    await dialog.getByRole('button', { name: 'Convert images (1)' }).click()
    await expect(dialog.getByRole('status')).toHaveText('Images converted: 0')
    await expect(dialog.getByText('Issues (2)')).toBeVisible()
    expect(await readFile(alias, 'utf8')).toBe('Externally edited')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
    await rm(root, { recursive: true, force: true })
  }
})

test('converts embedded images in place from the sidebar for a file, nested folder and project root', async() => {
  test.setTimeout(90_000)
  const root = await realpath(await mkdtemp(join(tmpdir(), 'autumnmark-image-storage-')))
  const nested = join(root, 'nested')
  const first = join(root, 'first.md')
  const second = join(nested, 'second.md')
  const linked = join(root, 'linked.md')
  const picture = await readFile(resolve('static/logo-96px.png'))
  const url = 'data:image/png;base64,' + picture.toString('base64')
  const firstText = '秋天\r\n\r\n![logo](' + url + ')\r\n'
  const secondText = '<img src="' + url + '" width="96">\n'
  const linkedText = '![outside](images/photo.png)\n'
  await mkdir(nested)
  await writeFile(first, firstText)
  await writeFile(second, secondText)
  await writeFile(linked, linkedText)
  const { app, page } = await launchElectron([first], {
    windowLayout: { showSideBar: true, showTabBar: true },
    preferences: { language: 'en', autoSave: false },
    suppressErrorDialog: true
  })
  try {
    await waitForEditor(page)
    await app.evaluate(({ ipcMain, BrowserWindow }, pathname) => {
      ipcMain.removeAllListeners('mt::menu::popup')
      ipcMain.on('mt::menu::popup', (event, template: { id?: string; label?: string; enabled?: boolean }[]) => {
        const action = template.find(item => item.label === 'Batch convert images and videos')
        if (action?.enabled) event.sender.send('mt::menu::click', { id: action.id })
        event.sender.send('mt::menu::closed')
      })
      ipcMain.emit('app-add-directory-by-id', BrowserWindow.getAllWindows()[0].id, pathname)
    }, root)
    const project = page.locator('.project-root')
    await expect(project).toBeVisible()
    await expect(page.locator('.root-status')).toHaveCount(0)
    const file = page.locator('.side-bar-file').filter({ hasText: 'first.md' })
    const folder = page.locator('.side-bar-folder > .folder-name').filter({ hasText: 'nested' })
    const expanded = await file.isVisible()
    if (!expanded) await project.click()
    const select = async(target: Locator, storage: 'base64' | 'compact') => {
      await target.click({ button: 'right' })
      const dialog = page.getByRole('dialog', { name: 'Batch convert images and videos' })
      const option = storage === 'base64' ? 'Embed as Base64' : 'Compact embedding'
      await dialog.getByRole('radio', { name: option }).check()
      await expect(dialog.getByRole('radio', { name: option })).toHaveAccessibleDescription(storage === 'compact' ? /UTF-16LE/ : /UTF-8/)
      return dialog
    }
    const confirm = async(dialog: Locator, count: number, failed = 0) => {
      await dialog.getByRole('button', { name: 'Convert images (' + (count + failed) + ')' }).click()
      await expect(dialog.getByRole('status')).toHaveText('Images converted: ' + count)
      await dialog.getByRole('button', { name: 'Close', exact: true }).last().click()
      await expect(dialog).toBeHidden()
    }
    const cancelled = await select(project, 'compact')
    await cancelled.getByRole('button', { name: 'Cancel' }).click()
    await expect(cancelled).toBeHidden()
    expect(await readFile(first, 'utf8')).toBe(firstText)
    expect(await readFile(second, 'utf8')).toBe(secondText)
    await confirm(await select(project, 'compact'), 2, 1)
    expect(await readFile(first, 'utf16le')).toMatch(/^\uFEFF秋天\r\n\r\n!\[logo\]\(am3:/)
    expect(await readFile(second, 'utf16le')).toContain('<img src="am3:')
    expect(await readFile(linked, 'utf8')).toBe(linkedText)

    await confirm(await select(file, 'base64'), 1)
    expect(await readFile(first, 'utf8')).toBe(firstText)
    expect(await readFile(second, 'utf16le')).toContain('am3:')
    await confirm(await select(folder, 'base64'), 1)
    expect(await readFile(second, 'utf8')).toBe(secondText)

    await setSourceMarkdown(page, app, 'Pending edits\n\n![logo](' + url + ')\n')
    const remaining = await select(project, 'compact')
    await expect(remaining.getByText('Issues (1)')).toBeVisible()
    await confirm(remaining, 1, 1)
    expect(await readFile(first, 'utf8')).toBe(firstText)
    expect(await getMarkdownContent(page, app)).toContain('Pending edits')
    expect(await readFile(second, 'utf16le')).toContain('am3:')
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
    await rm(root, { recursive: true, force: true })
  }
})

test('converts a mixed folder to one storage format, then exports images beside each document', async() => {
  test.setTimeout(60_000)
  const root = await realpath(await mkdtemp(join(tmpdir(), 'autumnmark-local-images-')))
  const nested = join(root, 'nested')
  const first = join(root, 'note.md')
  const second = join(nested, 'detail.md')
  await mkdir(nested)
  const bytes = await readFile(resolve('static/logo-96px.png'))
  const data = 'data:image/png;base64,' + bytes.toString('base64')
  const filename = createHash('sha1').update(bytes).digest('hex') + '.png'
  await writeFile(join(root, 'original.png'), bytes)
  await writeFile(first, '![linked](original.png "logo")\n\n![embedded](' + data + ')\n')
  await writeFile(second, '<img src="https://images.invalid/icon.png" width="96">\r\n\r\n`![sample](ignore.png)`\r\n')
  const { app, page } = await launchElectron([first], {
    windowLayout: { showSideBar: true },
    preferences: { language: 'zh-CN', imageInsertAction: 'embed', imageRelativeDirectoryName: '${filename} (图)', autoSave: false },
    suppressErrorDialog: true
  })
  try {
    await waitForEditor(page)
    await app.evaluate(({ ipcMain, BrowserWindow }, { root, data }) => {
      ipcMain.removeHandler('mt::cmd::exists')
      ipcMain.handle('mt::cmd::exists', () => false)
      ipcMain.removeHandler('mt::media::import-image')
      ipcMain.handle('mt::media::import-image', (_, src) => {
        if (src !== 'https://images.invalid/icon.png') throw new Error('Unexpected download')
        return data
      })
      ipcMain.removeAllListeners('mt::menu::popup')
      ipcMain.on('mt::menu::popup', (event, template: MenuTemplate) => {
        const action = template.find(item => item.id?.startsWith('convertBatchMedia-'))
        if (action) event.sender.send('mt::menu::click', { id: action.id })
        event.sender.send('mt::menu::closed')
      })
      ipcMain.emit('app-add-directory-by-id', BrowserWindow.getAllWindows()[0].id, root)
    }, { root, data })
    const folder = page.locator('.project-root')
    const dialog = page.getByRole('dialog', { name: '批量转换图片和视频' })
    const select = async(name: string) => {
      await folder.click({ button: 'right' })
      await expect(dialog.getByRole('radio', { name: '网络图片（图床）' })).toBeDisabled()
      await dialog.getByRole('radio', { name }).check()
    }
    const convert = async() => {
      await dialog.getByRole('button', { name: '转换 3 张图片' }).click()
      await expect(dialog.getByRole('status')).toHaveText('已转换 3 张图片')
      await dialog.getByRole('button', { name: '关闭', exact: true }).last().click()
      await expect(dialog).toBeHidden()
    }
    await select('紧凑内嵌')
    await convert()
    expect((await readFile(first, 'utf16le')).match(/am3:/g)).toHaveLength(2)
    expect(await readFile(second, 'utf16le')).toContain('src="am3:')
    await select('本地相对路径')
    await convert()
    const reference = '%20%28%E5%9B%BE%29/' + filename
    const stored = await readFile(first, 'utf16le')
    expect(stored).toContain('![linked](note' + reference + ' "logo")')
    expect(stored).toContain('![embedded](note' + reference + ')')
    expect(await readFile(second, 'utf16le')).toContain('<img src="detail' + reference + '" width="96">\r\n\r\n`![sample](ignore.png)`')
    expect(await readFile(join(root, 'note (图)', filename))).toEqual(bytes)
    expect(await readFile(join(nested, 'detail (图)', filename))).toEqual(bytes)
    expect(await readFile(join(root, 'original.png'))).toEqual(bytes)
    await select('本地相对路径')
    await expect(dialog.getByRole('status')).toHaveText('没有需要转换的图片。')
    await dialog.getByRole('radio', { name: 'Base64 内嵌' }).check()
    await convert()
    expect((await readFile(first, 'utf8')).split(data)).toHaveLength(3)
    expect(await readFile(second, 'utf8')).toContain('src="' + data + '"')
    await folder.click({ button: 'right' })
    const opened = app.waitForEvent('window')
    await dialog.getByRole('button', { name: /配置 PicGo/ }).click()
    const settings = await opened
    await expect(settings.locator('#setting-imageUploader')).toBeVisible()
    await expect(settings).toHaveURL(/setting=imageUploader/)
    await expectNoRendererErrors(app)
  } finally {
    await app.close()
    await rm(root, { recursive: true, force: true })
  }
})
